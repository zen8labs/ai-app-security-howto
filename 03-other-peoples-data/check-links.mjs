#!/usr/bin/env node
// Opens private pages of person B as somebody else, and looks for words that only B should see.
//
//   node check-links.mjs https://xxxx.supabase.co sb_publishable_xxxx --a you+a@gmail.com --b you+b@gmail.com \
//     --words "TEST delete me" https://your-app.com/bookings/1042
//
// It opens each link three times: as B, as a stranger, and as A. It never shows what is on the page, and never presses a button.
// Only use it on an app that is yours, for apps that log in with Supabase and check the login on the server, such as Next.js.
// Needs Node.js 20 or newer, and nothing to install.
import { createInterface } from 'node:readline'
import { Writable } from 'node:stream'

const stop = (text) => { console.error(text); process.exit(2) }
const args = process.argv.slice(2)
const option = (name) => { const at = args.indexOf(name); return at >= 0 ? args.splice(at, 2)[1] ?? '' : '' }
const [emailA, emailB, wordList] = [option('--a'), option('--b'), option('--words')]
const [address, key, ...typed] = args
const words = wordList.split(',').map((w) => w.trim()).filter(Boolean)
if (!typed.length || !words.length) stop('Use: node check-links.mjs PROJECT_URL PUBLISHABLE_KEY --a EMAIL_A --b EMAIL_B --words "TEST delete me" LINK [LINK...]')
for (const [name, email] of [['--a', emailA], ['--b', emailB]]) if (!/^[^\s@]+@[^\s@]+$/.test(email)) stop(`After ${name}, give the email address of a test account.`)
if (emailA.toLowerCase() === emailB.toLowerCase()) stop('A and B must be two different accounts.')
if (words.some((w) => w.length < 4)) stop('Use words of at least 4 characters. Short ones may be on the page by chance.')

const isHere = (u) => ['localhost', '127.0.0.1'].includes(u.hostname)
const web = (text) => { let u; try { u = new URL(text) } catch { stop(`This is not a web address: ${text}`) } if (u.protocol !== 'https:' && !isHere(u)) stop(`The address must begin with https:// : ${text}`); return u }
const base = web(address).origin
const links = typed.map(web)
if (new Set(links.map((l) => l.origin)).size > 1) stop('All links must belong to the same app.')
if (links[0].origin === base) stop('Give links to pages of your app, not to Supabase.')

const roleOf = (jwt) => { try { return JSON.parse(Buffer.from(jwt.split('.')[1], 'base64url')).role } catch { return null } }
const old = key.startsWith('eyJ')
if (key.startsWith('sb_secret_') || (old && roleOf(key) !== 'anon')) stop('STOP: this is not your public key. Never use a secret key here.\nUse the key that begins with sb_publishable_, or the older one called "anon".')
if (!old && !key.startsWith('sb_publishable_')) stop('This does not look like a Supabase public key. Use the one that begins with sb_publishable_, or the older one called "anon".')

const call = (path, options = {}, token) => fetch(base + path, {
  redirect: 'error', signal: AbortSignal.timeout(15_000), ...options,
  headers: { apikey: key, ...(token || old ? { authorization: `Bearer ${token ?? key}` } : {}), ...options.headers },
})

/** The login cookie that Supabase's own code for servers (@supabase/ssr) would have put in the browser, cut in pieces when it is long. */
function cookieOf(session) {
  const name = `sb-${new URL(base).hostname.split('.')[0]}-auth-token`
  const value = `base64-${Buffer.from(JSON.stringify(session)).toString('base64url')}`
  const parts = value.match(/.{1,3180}/g)
  return parts.length === 1 ? `${name}=${value}` : parts.map((p, i) => `${name}.${i}=${p}`).join('; ')
}

/** Opens a page and says which of the words are in it, also in the parts the browser hides. */
async function open(link, cookie) {
  let url = link
  try {
    for (let hop = 0; hop < 6; hop++) {
      const res = await fetch(url, { redirect: 'manual', signal: AbortSignal.timeout(30_000), headers: { accept: 'text/html,*/*', ...(cookie ? { cookie } : {}) } })
      const text = await res.text()
      const plain = text.replace(/<!--.*?-->/gs, '').replace(/&#(x?)([0-9a-f]+);/gi, (_, x, n) => String.fromCodePoint(parseInt(n, x ? 16 : 10))).replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&')
      const both = `${text}\n${plain}`.toLowerCase()
      const seen = words.filter((w) => both.includes(w.toLowerCase()))
      const to = res.headers.get('location')
      if (seen.length || res.status < 300 || res.status > 399 || !to) return { seen, status: res.status }
      url = new URL(to, url)
      if (url.origin !== link.origin) return { seen, status: res.status } // the login is never sent to another site
    }
    return { seen: [], why: 'the page kept sending me somewhere else' }
  } catch (e) { return { seen: [], why: e.name === 'TimeoutError' ? 'no answer in 30 seconds' : 'could not connect' } }
}

const hello = await call('/auth/v1/settings').then((r) => r.status, () => 0)
if (hello !== 200) stop(hello === 401 || hello === 403 ? 'Your project did not accept this key. Copy the address and the key again, from the same project.' : `Could not open ${base}. Check the address, and that your project is not paused.`)

const quiet = new Writable({ write(chunk, _, done) { if (!quiet.hide) process.stdout.write(chunk); done() } })
const rl = createInterface({ input: process.stdin, output: quiet, terminal: process.stdin.isTTY })
const lines = rl[Symbol.asyncIterator]()
const prompt = async (text, hide) => { process.stdout.write(text); quiet.hide = hide; const { value = '' } = await lines.next(); quiet.hide = false; if (hide) process.stdout.write('\n'); return value.trim() }
const json = (body) => ({ method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) })
const sessions = []
const leave = () => Promise.all(sessions.map((s) => call('/auth/v1/logout?scope=local', { method: 'POST' }, s.access_token).catch(() => {})))
const quit = async (text) => { rl.close(); await leave(); stop(text) }

async function login(who, email) {
  console.log(`\nLogging in as ${who}, ${email}`)
  const password = await prompt('Password (it stays hidden). No password? Press Enter to get a code by email: ', true)
  let res
  if (password) res = await call('/auth/v1/token?grant_type=password', json({ email, password }))
  else {
    const sent = await call('/auth/v1/otp', json({ email, create_user: false }))
    if (!sent.ok) await quit('Could not send a code. Check the email address, or wait a minute and try again.')
    res = await call('/auth/v1/verify', json({ type: 'email', email, token: await prompt('Code from the email: ') }))
  }
  const session = await res.json().catch(() => ({}))
  if (!res.ok || !session.access_token) await quit(`Could not log in as ${who}. Nothing was checked.`)
  session.expires_at ??= Math.floor(Date.now() / 1000) + (session.expires_in ?? 3600)
  sessions.push(session)
  return cookieOf(session)
}

let bad = 0, unsure = 0
try {
  const b = await login('B', emailB), a = await login('A', emailA)
  rl.close()
  console.log('')
  for (const link of links) {
    const where = link.pathname + link.search
    const own = await open(link, b)
    if (!own.seen.length) { unsure++; console.log(`! NOT CHECKED       ${where}: ${own.why ?? `B could not see your words here either (HTTP ${own.status})`}`); continue }
    const stranger = await open(link), other = await open(link, a)
    const list = (r) => r.seen.map((w) => `"${w}"`).join(', ')
    if (stranger.seen.length) { bad++; console.log(`✕ OPEN TO ANYONE    ${where}: a stranger gets ${list(stranger)}`) }
    else if (other.seen.length) { bad++; console.log(`✕ OPEN TO A         ${where}: A gets ${list(other)}`) }
    else if (stranger.why || other.why) { unsure++; console.log(`! NOT CHECKED       ${where}: ${stranger.why ?? other.why}`) }
    else console.log(`✓ Words not found   ${where}: only B gets them`)
  }
} finally { rl.close(); await leave() }

console.log('')
if (bad) console.log('Someone else can get B\'s data. Go to "Do this now if A can see or change B\'s data" in the lesson.')
if (unsure) console.log('NOT CHECKED: open the link in your browser as B. Are the words really on that page? If they are, this script does not fit your app. Use check A.')
if (!bad && !unsure) console.log('No problem found on these pages. This does not mean your app is safe: the script only looks for your words on these pages,\nand it does not check whether A can change or delete something. Do checks A and B too.')
process.exitCode = bad ? 1 : unsure ? 3 : 0
