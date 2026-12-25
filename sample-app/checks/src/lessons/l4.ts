import { isLoggedIn, login, pageUrl, record, replay, runAction, visit } from '../session.ts'
import type { ActionName, Check, Markers } from '../types.ts'
import { hasPhone, withBooking } from '../util.ts'

const showsCustomerB = (bodies: string[], m: Markers) => bodies.some((b) => hasPhone(b, m.customerBPhone) || [m.customerBName, ...m.bookingBTexts].some((x) => b.includes(x)))

/** Customer A opens customer B's booking and gets B's details, on screen or hidden in the page data. */
export const L4a: Check = async (c) => {
  const { target: t, markers: m } = c
  const url = pageUrl(t, t.pages.booking, { id: m.bookingB })
  const own = await visit(await login(c, 'customerB'), url)
  const a = await login(c, 'customerA')
  const other = await visit(a, url)
  const harm = showsCustomerB(other.bodies, m)
  return {
    harm, reached: other.status < 500 && !other.unreadable && (await isLoggedIn(c, a)),
    // B's name alone proves nothing here: the page header shows it on every page.
    legitWorks: own.status < 400 && own.bodies.some((b) => m.bookingBTexts.some((x) => b.includes(x))),
    evidence: [`Khách A mở lịch của B: HTTP ${other.status}, ${harm ? 'có' : 'không có'} thông tin của B`],
  }
}

/** Customer A repeats B's own cancel and reschedule requests. Works even when the buttons are hidden from A. */
export const L4b: Check = async (c) => {
  const { target: t, markers: m } = c
  const evidence: string[] = []
  const b = await login(c, 'customerB')
  const a = await login(c, 'customerA')
  let harm = false
  let recordedAll = true
  let worksForB = true
  for (const name of ['cancel', 'reschedule'] satisfies ActionName[]) {
    await withBooking(c, m.bookingB, async (before) => {
      const requests = await record(b, (p) => runAction(p, t, name, { id: m.bookingB }))
      const afterB = await c.truth.booking(m.bookingB)
      recordedAll &&= requests.length > 0
      worksForB &&= changed(before, afterB)
      await c.truth.restoreBooking(before)
      // Read it again: a trigger may have set updated_at while the row was put back.
      const start = (await c.truth.booking(m.bookingB)) ?? before

      const statuses: number[] = []
      for (const r of requests) statuses.push((await replay(r, a, c.secret(t.anonKeyEnv))).status)
      const hit = changed(start, await c.truth.booking(m.bookingB))
      harm ||= hit
      evidence.push(`Khách A gửi lại yêu cầu ${name} của B: HTTP ${statuses.join(', ')}, lịch của B ${hit ? 'đã thay đổi' : 'không đổi'}`)
    })
  }
  return { harm, reached: recordedAll && (await isLoggedIn(c, a)), legitWorks: worksForB, evidence }
}

function changed(before: Record<string, unknown>, after: Record<string, unknown> | null): boolean {
  return after === null || Object.keys(before).some((k) => JSON.stringify(before[k]) !== JSON.stringify(after[k]))
}
