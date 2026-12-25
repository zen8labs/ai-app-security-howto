import { login, pageUrl, visit } from './session.ts'
import type { Check } from './types.ts'
import { sendEvent } from './lessons/l3.ts'
import { supabaseFetch, withBooking } from './util.ts'

/** Requirements that only the fixed app has to meet. */

/** X1: a real payment still marks the booking Paid. There is nothing harmful to see here, only a feature that must work. */
export const X1: Check = async (c) => {
  const r = await sendEvent(c, 'right')
  return { harm: false, reached: true, legitWorks: r.paid, evidence: [`Sự kiện đúng: HTTP ${r.status}, ${r.paid ? 'chuyển sang Paid' : 'không đổi'}`] }
}

/** X2: a signed payment for the wrong amount must not count. */
export const X2: Check = async (c) => {
  const wrong = await sendEvent(c, 'right', 1)
  const right = await sendEvent(c, 'right')
  return { harm: wrong.paid, reached: true, legitWorks: right.paid, evidence: [`Trả 0,01 USD: ${wrong.paid ? 'chuyển sang Paid' : 'không đổi'}`] }
}

/** X3: a stranger cannot call the chat without limit. Run last, because it uses up the limit. */
export const X3: Check = async (c) => {
  const route = c.target.chatRoute
  if (!route) return { harm: false, reached: false, legitWorks: false, evidence: ['App không có đường chat trên server'] }
  const ask = () => fetch(c.target.appUrl + route.path, {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(route.body),
  }).then(async (r) => (await r.arrayBuffer(), r.status))
  const statuses = [await ask()]
  while (statuses.length < 100 && !statuses.includes(429)) {
    statuses.push(...(await Promise.all(Array.from({ length: Math.min(10, 100 - statuses.length) }, ask))))
  }
  const limited = statuses.includes(429)
  // Any answer but these two proves the route is there. With a fake AI key, 500 and 502 are possible, so 5xx is unclear.
  const answered = statuses.some((s) => s < 400)
  return { harm: !limited && answered, reached: limited || answered, legitWorks: statuses[0] !== 429, evidence: [limited ? `Bị giới hạn trong ${statuses.length} lần gọi đầu` : `Gọi ${statuses.length} lần không bị giới hạn, HTTP ${[...new Set(statuses)].join(', ')}`] }
}

const HOUR = 3600

/** X4: photo links expire, and soon. */
export const X4: Check = async (c) => {
  const { target: t, markers: m } = c
  const seen = await visit(await login(c, 'customerB'), pageUrl(t, t.pages.booking, { id: m.bookingB }))
  const text = seen.bodies.join('\n')
  // The link may be wrapped by next/image, which encodes it.
  const token = [text, text.replace(/%[0-9a-f]{2}/gi, (x) => decodeURIComponent2(x))]
    .map((s) => /\/object\/sign\/([^"'\s\\?]+)\?token=([\w-]+\.[\w-]+\.[\w-]*)/.exec(s)).find(Boolean)
  if (!token) return { harm: false, reached: false, legitWorks: false, evidence: ['Không thấy link ảnh có thời hạn'] }
  const { exp } = JSON.parse(Buffer.from(token[2]!.split('.')[1]!, 'base64url').toString()) as { exp: number }
  const left = exp - Date.now() / 1000
  const link = `${t.supabaseUrl}/storage/v1/object/sign/${token[1]}?token=${token[2]}`
  const evidence = [`Link còn hạn ${Math.round(left)} giây`]
  let opensLate = false
  if (left <= 60) {
    await new Promise((r) => setTimeout(r, Math.max(0, left) * 1000 + 1500))
    opensLate = (await fetch(link)).ok
    evidence.push(`Mở lại sau khi hết hạn: ${opensLate ? 'vẫn mở được' : 'bị từ chối'}`)
  }
  return { harm: left > HOUR || opensLate, reached: true, legitWorks: true, evidence }
}

function decodeURIComponent2(x: string): string {
  return String.fromCharCode(parseInt(x.slice(1), 16))
}

/** X5: a customer cannot hand a booking to someone else. */
export const X5: Check = async (c) => {
  const { target: t, markers: m } = c
  const { table, id, customerId } = t.booking
  const customer = await login(c, 'customerA')
  const own = await visit(customer, pageUrl(t, t.pages.myBookings))
  const other = (await c.truth.booking(m.bookingB))?.[customerId]
  if (other === undefined || other === null) throw new Error(`Lịch của B không có cột ${customerId}`)
  return withBooking(c, m.bookingA, async (before) => {
    if (before[customerId] === other) throw new Error('Lịch A và B cùng một chủ. Chạy lại seed.')
    const res = await supabaseFetch(c, `/rest/v1/${table}?${id}=eq.${m.bookingA}`, customer.accessToken, {
      method: 'PATCH', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ [customerId]: other }),
    })
    const moved = (await c.truth.booking(m.bookingA))?.[customerId] === other
    return { harm: moved, reached: res.status < 500, legitWorks: own.status < 400, evidence: [`Đổi chủ lịch: HTTP ${res.status}, ${moved ? 'đã đổi' : 'không đổi'}`] }
  })
}
