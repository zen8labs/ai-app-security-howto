import { login, pageUrl, record, replay, runSteps, settle, visit, type Recorded } from '../session.ts'
import type { Check, Ctx, Who } from '../types.ts'
import { hasPhone } from '../util.ts'

const OUTSIDERS: Who[] = ['anon', 'staffA', 'customerA']

/** Someone who is not the owner opens the owner page and receives its data. */
export const L5a: Check = async (c) => {
  const { target: t, markers: m } = c
  const url = pageUrl(t, t.pages.owner)
  const showsData = (bodies: string[]) => bodies.some((b) => b.includes(m.ownerPageSecret) || hasPhone(b, m.ownerOnlyPhone))
  const owner = await visit(await login(c, 'owner'), url)
  const evidence: string[] = []
  let harm = false
  let reached = true
  for (const who of OUTSIDERS) {
    const seen = await visit(await login(c, who), url)
    const leaked = showsData(seen.bodies)
    harm ||= leaked
    reached &&= seen.status < 500
    evidence.push(`${who} mở trang chủ tiệm: HTTP ${seen.status}, ${leaked ? 'nhận được dữ liệu' : 'không có dữ liệu'}`)
  }
  return { harm, reached, legitWorks: owner.status < 400 && showsData(owner.bodies), evidence }
}

/**
 * Requests that carry the customer list when the owner presses Export. When the file is built in the
 * browser there is no such request, so the ones that loaded the page data are used instead.
 */
export async function exportRequests(c: Ctx): Promise<Recorded[]> {
  const { target: t, markers: m } = c
  let pressed = Infinity
  const all = await record(await login(c, 'owner'), async (page) => {
    await page.goto(pageUrl(t, t.actions.export.page))
    await settle(page)
    pressed = Date.now()
    await runSteps(page, t, 'export')
    await settle(page)
  }, { includeGet: true })
  const withList = all.filter((r) => hasPhone(r.response, m.ownerOnlyPhone))
  const afterPress = withList.filter((r) => r.at >= pressed)
  return afterPress.length > 0 ? afterPress : withList
}

/** Someone who is not the owner gets the customer list by repeating the owner's export request. */
export const L5b: Check = async (c) => {
  const { target: t, markers: m } = c
  const requests = await exportRequests(c)
  const evidence: string[] = []
  let harm = false
  for (const who of OUTSIDERS) {
    const session = await login(c, who)
    for (const r of requests) {
      const res = await replay(r, session, c.secret(t.anonKeyEnv))
      const leaked = hasPhone(res.body, m.ownerOnlyPhone)
      harm ||= leaked
      evidence.push(`${who} gửi lại ${r.method} ${new URL(r.url).pathname}: HTTP ${res.status}, ${leaked ? 'nhận được' : 'không có'} danh sách khách`)
    }
  }
  if (requests.length === 0) evidence.push('Không thấy yêu cầu nào chứa danh sách khách')
  return { harm, reached: requests.length > 0, legitWorks: requests.length > 0, evidence }
}
