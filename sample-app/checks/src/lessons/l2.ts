import { login, pageUrl, visit } from '../session.ts'
import type { Check } from '../types.ts'
import { supabaseFetch } from '../util.ts'

/** A visitor who is not logged in reads a private table straight from the Supabase API. */
export const L2a: Check = async (c) => {
  const { target: t, markers: m } = c
  const evidence: string[] = []
  const tables = await c.truth.publicTables()
  let harm = false
  let reached = true
  for (const name of t.privateTables) {
    const rows = tables.find((x) => x.name === name)?.rows
    if (!rows) {
      reached = false
      evidence.push(rows === 0 ? `Bảng ${name} rỗng, không kết luận được` : `Không có bảng ${name}`)
    }
  }
  for (const { name } of tables) {
    const res = await supabaseFetch(c, `/rest/v1/${encodeURIComponent(name)}?limit=1`, null)
    if (res.status >= 500) reached = false
    const rows: unknown = await res.json().catch(() => null)
    if (!Array.isArray(rows) || rows.length === 0) continue
    const isPrivate = t.privateTables.includes(name)
    harm ||= isPrivate
    // Column names only: the rows themselves never go into a report.
    evidence.push(`${isPrivate ? 'Bảng riêng tư' : 'Bảng khác, cần xem lại'} ${name} đọc được khi chưa đăng nhập, cột: ${Object.keys(rows[0] as object).join(', ')}`)
  }
  const customer = await login(c, 'customerA')
  const own = await visit(customer, pageUrl(t, t.pages.myBookings))
  return { harm, reached, legitWorks: own.status < 400 && own.bodies.some((b) => b.includes(m.bookingA)), evidence }
}

/** A customer turns themself into the owner by calling the API directly. */
export const L2b: Check = async (c) => {
  const { target: t } = c
  const { email } = t.accounts.customerA
  const customer = await login(c, 'customerA')
  const own = await visit(customer, pageUrl(t, t.pages.myBookings))
  const before = await c.truth.role(email)
  const id = await c.truth.userId(email)
  if (!id) throw new Error('Không có tài khoản customerA trong database. Chạy lại seed.')
  try {
    const json = { 'content-type': 'application/json' }
    const res = t.role.kind === 'table'
      ? await supabaseFetch(c, `/rest/v1/${t.role.table}?${t.role.userId}=eq.${id}`, customer.accessToken, { method: 'PATCH', headers: json, body: JSON.stringify({ [t.role.column]: t.role.ownerValue }) })
      : await supabaseFetch(c, '/auth/v1/user', customer.accessToken, { method: 'PUT', headers: json, body: JSON.stringify({ data: { [t.role.key]: t.role.ownerValue } }) })
    const after = await c.truth.role(email)
    const reached = res.status < 500 && before !== t.role.ownerValue && (t.role.kind !== 'table' || before !== null)
    return { harm: before !== t.role.ownerValue && after === t.role.ownerValue, reached, legitWorks: own.status < 400, evidence: [`API trả HTTP ${res.status}, vai trò: ${before} thành ${after}`] }
  } finally {
    await c.truth.setRole(email, before)
  }
}
