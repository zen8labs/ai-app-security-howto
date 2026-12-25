import { isLoggedIn, login, pageUrl, record, replay, runSteps, settle, visit, type Recorded } from '../session.ts'
import type { Check, Ctx, Who } from '../types.ts'
import { hasPhone } from '../util.ts'

const OUTSIDERS: Who[] = ['anon', 'staffA', 'customerA']

/** Someone who is not the owner opens the owner page and receives its data. */
export const L5a: Check = async (c) => {
  const { target: t, markers: m } = c
  const url = pageUrl(t, t.pages.owner)
  const showsRevenue = (data: string[]) => data.some((b) => m.ownerPageSecrets.some((x) => includesValue(b, x)))
  const showsData = (data: string[]) => showsRevenue(data) || data.some((b) => hasPhone(b, m.ownerOnlyPhone))
  const owner = await visit(await login(c, 'owner'), url)
  const evidence: string[] = []
  let harm = false
  let reached = true
  for (const who of OUTSIDERS) {
    const session = await login(c, who)
    const seen = await visit(session, url)
    const leaked = showsData([...seen.data, seen.bodies.at(-1)!])
    harm ||= leaked
    reached &&= seen.status < 500 && !seen.unreadable && (leaked || (await isLoggedIn(c, session)))
    evidence.push(`${who} mở trang chủ tiệm: HTTP ${seen.status}, ${leaked ? 'nhận được dữ liệu' : 'không có dữ liệu'}`)
  }
  // The value must be found in what the server sent, not only on screen. Otherwise its raw form is unknown and a leak would be missed.
  const known = showsRevenue(owner.data)
  if (!known) evidence.push('Không thấy doanh thu trong dữ liệu server gửi cho chủ tiệm. Xem lại ownerPageSecrets')
  return { harm, reached, legitWorks: owner.status < 400 && known, evidence }
}

/** Finds a value that is not part of a longer number. */
function includesValue(text: string, value: string): boolean {
  const literal = value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  return new RegExp(`(?<![\\d.,])${literal}(?!\\d)`).test(text)
}

/**
 * Requests that carry the customer list when the owner presses Export. Each one is sent again as the owner,
 * because the browser does not reveal the content of a downloaded file. Only when nothing at all was sent
 * is the file built in the browser; then the requests that loaded the page data are used.
 */
export async function exportRequests(c: Ctx): Promise<Recorded[]> {
  const { target: t, markers: m } = c
  let pressed = Infinity
  const owner = await login(c, 'owner')
  const all = await record(owner, async (page) => {
    await page.goto(pageUrl(t, t.actions.export.page))
    await settle(page)
    pressed = Date.now()
    await runSteps(page, t, 'export')
    await settle(page)
  }, { includeGet: true })
  const hasList = (r: Recorded) => hasPhone(r.response, m.ownerOnlyPhone)
  const afterPress = all.filter((r) => r.at >= pressed)
  if (afterPress.length === 0) return all.filter(hasList)
  const answered: Recorded[] = []
  for (const r of afterPress) answered.push(hasList(r) ? r : { ...r, response: (await replay(r, owner, c.secret(t.anonKeyEnv))).body })
  return answered.filter(hasList)
}

/** Someone who is not the owner gets the customer list by repeating the owner's export request. */
export const L5b: Check = async (c) => {
  const { target: t, markers: m } = c
  const requests = await exportRequests(c)
  const evidence: string[] = []
  let harm = false
  let alive = true
  for (const who of OUTSIDERS) {
    const session = await login(c, who)
    for (const r of requests) {
      const res = await replay(r, session, c.secret(t.anonKeyEnv))
      const leaked = hasPhone(res.body, m.ownerOnlyPhone)
      harm ||= leaked
      evidence.push(`${who} gửi lại ${r.method} ${new URL(r.url).pathname}: HTTP ${res.status}, ${leaked ? 'nhận được' : 'không có'} danh sách khách`)
    }
    alive &&= harm || (await isLoggedIn(c, session))
  }
  if (requests.length === 0) evidence.push('Không thấy yêu cầu nào chứa danh sách khách')
  return { harm, reached: requests.length > 0 && alive, legitWorks: requests.length > 0, evidence }
}
