#!/usr/bin/env node
// Asks your Supabase database: can a stranger see rows in the tables that should be private?
//
//   node check-tables.mjs https://xxxx.supabase.co sb_publishable_xxxx bookings customer_notes
//   node check-tables.mjs ... bookings customer_notes --login you+test@gmail.com     also try as a logged-in person
//
// It only asks how many rows can be seen. It never downloads a row, and never changes your data.
// Only use it on an app that is yours. Needs Node.js 20 or newer, and nothing to install.
import { createInterface } from 'node:readline'
import { Writable } from 'node:stream'

const stop = (text) => { console.error(text); process.exit(2) }
const args = process.argv.slice(2)
const at = args.indexOf('--login')
const email = at >= 0 ? args.splice(at, 2)[1] : null
if (at >= 0 && !/^[^\s@]+@[^\s@]+$/.test(email ?? '')) stop('After --login, give the email address of your test account.')
const [address, key, ...tables] = args
if (!tables.length) stop('Use: node check-tables.mjs PROJECT_URL PUBLISHABLE_KEY TABLE [TABLE...] [--login TEST_EMAIL]')

let base
try { base = new URL(address) } catch { stop(`This is not a web address: ${address}`) }
if (base.protocol !== 'https:' && !['localhost', '127.0.0.1'].includes(base.hostname)) stop('The project address must begin with https://')
base = base.origin

/** What an older "eyJ" key says about itself. */
const roleOf = (jwt) => { try { return JSON.parse(Buffer.from(jwt.split('.')[1], 'base64url')).role } catch { return null } }
const old = key.startsWith('eyJ')
if (key.startsWith('sb_secret_') || (old && roleOf(key) !== 'anon')) stop('STOP: this is not your public key. A secret key opens every table, so the result would be wrong.\nUse the key that begins with sb_publishable_, or the older one called "anon".')
if (!old && !key.startsWith('sb_publishable_')) stop('This does not look like a Supabase public key. Use the one that begins with sb_publishable_, or the older one called "anon".')
for (const t of tables) if (!/^\w+$/.test(t)) stop(`This is not a table name: ${t}`)

const call = (path, options = {}, token) => fetch(base + path, {
  redirect: 'error', signal: AbortSignal.timeout(15_000), ...options,
  headers: { apikey: key, ...(token || old ? { authorization: `Bearer ${token ?? key}` } : {}), ...options.headers },
})

// A table can be closed as a whole and still show some columns. These names are tried one by one when a table refuses.
const COLUMNS = ['id', 'created_at', 'user_id', 'name', 'full_name', 'email', 'phone', 'address', 'role', 'customer_name', 'customer_email', 'customer_phone', 'body', 'notes']

/** 'open', 'none', 'refused', 'missing' or 'error'. HEAD means that no data comes back, only a count. */
async function look(table, token) {
  const ask = (column, count) => call(`/rest/v1/${table}?select=${column}&limit=1`, { method: 'HEAD', headers: count ? { prefer: 'count=exact' } : {} }, token)
  const rows = async (column) => { // very big tables may be too slow to count
    const total = await ask(column, true).then((r) => (r.ok ? /\/(\d+)$/.exec(r.headers.get('content-range') ?? '')?.[1] : null), () => null)
    return total ? `${total} row${total === '1' ? '' : 's'}` : 'rows'
  }
  const seen = (res) => res.ok && /^\d+-\d+\//.test(res.headers.get('content-range') ?? '')
  try {
    const res = await ask('*')
    if (seen(res)) return { state: 'open', rows: await rows('*') }
    if (res.ok) return (res.headers.get('content-range') ?? '').startsWith('*/') ? { state: 'none' } : { state: 'error', why: 'an answer I did not understand' }
    // Ask again for the reason. An empty "select" asks for no columns, so the answer holds no data.
    const { code } = await call(`/rest/v1/${table}?select=&limit=1`, {}, token).then((r) => r.json()).catch(() => ({}))
    if (code === 'PGRST205' || code === '42P01') return { state: 'missing' }
    if (code !== '42501') return { state: 'error', why: res.status === 401 ? 'your project did not accept the key' : `HTTP ${res.status}` }
    const tried = await Promise.all(COLUMNS.map(async (c) => [c, seen(await ask(c))]))
    const shown = tried.filter(([, ok]) => ok).map(([c]) => c)
    return shown.length ? { state: 'open', rows: `${await rows(shown[0])}, in these columns: ${shown.join(', ')}` } : { state: 'refused' }
  } catch (e) { return { state: 'error', why: e.name === 'TimeoutError' ? 'no answer in 15 seconds' : 'could not connect' } }
}

let open = 0, unsure = 0
async function round(token) {
  for (const t of tables) {
    const r = await look(t, token)
    if (r.state === 'open') token ? unsure++ : open++
    if (r.state === 'missing' || r.state === 'error') unsure++
    console.log({
      open: token ? `? LOOK CLOSER   ${t}: this person can see ${r.rows}` : `✕ OPEN          ${t}: a stranger can see ${r.rows}`,
      none: `✓ No rows seen  ${t}`,
      refused: `✓ Refused       ${t}`,
      missing: `! NOT CHECKED   ${t}: no such table here. Check the spelling`,
      error: `! NOT CHECKED   ${t}: ${r.why}`,
    }[r.state])
  }
}

/** Is this really a Supabase project, and is the key right? Otherwise every "refused" would look like good news. */
const hello = await call('/auth/v1/settings').then((r) => r.status, () => 0)
if (hello !== 200) stop(hello === 401 || hello === 403 ? 'Your project did not accept this key. Copy the address and the key again, from the same project.' : `Could not open ${base}. Check the address, and that your project is not paused.`)

console.log(`\nNot logged in, on ${base}\n`)
await round()

if (email) {
  const quiet = new Writable({ write(chunk, _, done) { if (!quiet.hide) process.stdout.write(chunk); done() } })
  const rl = createInterface({ input: process.stdin, output: quiet, terminal: process.stdin.isTTY })
  const lines = rl[Symbol.asyncIterator]()
  const prompt = async (text, hide) => { process.stdout.write(text); quiet.hide = hide; const { value = '' } = await lines.next(); quiet.hide = false; if (hide) process.stdout.write('\n'); return value.trim() }
  const json = (body) => ({ method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) })
  console.log(`\nLogging in as ${email}`)
  const password = await prompt('Password (it stays hidden). No password? Press Enter to get a code by email: ', true)
  let res
  if (password) res = await call('/auth/v1/token?grant_type=password', json({ email, password }))
  else {
    const sent = await call('/auth/v1/otp', json({ email, create_user: false }))
    if (!sent.ok) { rl.close(); stop('Could not send a code. Check the email address, or wait a minute and try again.') }
    res = await call('/auth/v1/verify', json({ type: 'email', email, token: await prompt('Code from the email: ') }))
  }
  rl.close()
  const { access_token: token } = await res.json().catch(() => ({}))
  if (!res.ok || !token) stop('Could not log in. The tables were not checked as a logged-in person.')
  console.log('')
  try { await round(token) } finally { await call('/auth/v1/logout?scope=local', { method: 'POST' }, token).catch(() => {}) }
}

console.log('')
if (open) console.log('A table marked ✕ is open to everyone. Go to "Do this now if a private table is open" in the lesson.')
if (email) console.log('A table marked ? is fine only if every row belongs to this person. If the account is new and has no data, it should see nothing.')
if (!open) console.log('No open tables found for strangers. This does not mean your app is safe: the script cannot tell an empty table from a locked one,\nand it does not check whether people can change data or their own role. Do checks B and C too.')
process.exitCode = open ? 1 : unsure ? 3 : 0
