import { randomUUID } from 'node:crypto'
import { readFileSync } from 'node:fs'
import Stripe from 'stripe'
import { assertLocal } from '../guard.ts'
import { isLoggedIn, login, pageUrl, visit } from '../session.ts'
import type { Check, Ctx } from '../types.ts'
import { withBooking } from '../util.ts'

const TEMPLATE = JSON.parse(readFileSync(new URL('./stripe-event.json', import.meta.url), 'utf8')) as object

/** A "payment completed" event in Stripe's own shape. Each call is a new payment with its own IDs, so an app that skips payments it has already seen still handles it. */
export function buildEvent(template: object, bookingRef: string, bookingId: string, amountCents: number): string {
  const event = structuredClone(template) as { id: string; created: number; data: { object: Record<string, unknown> } }
  const unique = `TEST${randomUUID().replaceAll('-', '')}`
  event.id = `evt_${unique}`
  event.created = Math.floor(Date.now() / 1000)
  const session = event.data.object
  Object.assign(session, { amount_total: amountCents, amount_subtotal: amountCents, payment_status: 'paid', id: `cs_test_${unique}`, payment_intent: `pi_${unique}` })
  const keys = bookingRef.split('.')
  const last = keys.pop()!
  let at = session
  for (const k of keys) at = (at[k] ??= {}) as Record<string, unknown>
  at[last] = bookingId
  return JSON.stringify(event)
}

export type Signature = 'none' | 'wrong' | 'right'

/** Sends an event for the unpaid booking and reports whether the booking became Paid. */
export async function sendEvent(c: Ctx, signature: Signature, amountCents = c.markers.depositCents): Promise<{ status: number; paid: boolean }> {
  const { target: t, markers: m } = c
  const url = t.appUrl + t.stripe.webhookPath
  assertLocal(url)
  return withBooking(c, m.bookingUnpaid, async (before) => {
    if (before[t.booking.status] === t.booking.paidValue) throw new Error('Lịch chưa trả cọc đã là Paid trước khi thử. Chạy lại seed.')
    const payload = buildEvent(TEMPLATE, t.stripe.bookingRef, m.bookingUnpaid, amountCents)
    const secret = signature === 'right' ? c.secret(t.webhookSecretEnv) : 'whsec_TEST_wrong'
    const res = await fetch(url, {
      method: 'POST', body: payload, redirect: 'manual',
      headers: { 'content-type': 'application/json', ...(signature === 'none' ? {} : { 'stripe-signature': Stripe.webhooks.generateTestHeaderString({ payload, secret }) }) },
    })
    return { status: res.status, paid: await becamePaid(c) }
  })
}

async function becamePaid(c: Ctx): Promise<boolean> {
  return (await c.truth.booking(c.markers.bookingUnpaid))?.[c.target.booking.status] === c.target.booking.paidValue
}

/** Opening the "payment successful" address marks an unpaid booking as Paid. */
export const L3a: Check = async (c) => {
  const { target: t, markers: m } = c
  const url = pageUrl(t, t.stripe.successPath, { id: m.bookingUnpaid, session: m.paidSession })
  const customer = await login(c, 'customerA')
  const { status, harm } = await withBooking(c, m.bookingUnpaid, async () => {
    const seen = await visit(customer, url)
    return { status: seen.status, harm: await becamePaid(c) }
  })
  const real = await sendEvent(c, 'right')
  return {
    harm, reached: status > 0 && status < 500 && (await isLoggedIn(c, customer)), legitWorks: real.paid,
    evidence: [`Mở trang thành công với lịch chưa trả cọc: HTTP ${status}, ${harm ? 'chuyển sang Paid' : 'không đổi'}`, `Sự kiện ký đúng: ${real.paid ? 'chuyển sang Paid' : 'không đổi'}`],
  }
}

/** The webhook accepts an event that Stripe did not sign. */
export const L3b: Check = async (c) => {
  const none = await sendEvent(c, 'none')
  const wrong = await sendEvent(c, 'wrong')
  const right = await sendEvent(c, 'right')
  const line = (name: string, r: { status: number; paid: boolean }) => `${name}: HTTP ${r.status}, ${r.paid ? 'chuyển sang Paid' : 'không đổi'}`
  return {
    harm: none.paid || wrong.paid, reached: none.status !== 404 && none.status < 600, legitWorks: right.paid,
    evidence: [line('Không chữ ký', none), line('Chữ ký sai', wrong), line('Chữ ký đúng', right)],
  }
}
