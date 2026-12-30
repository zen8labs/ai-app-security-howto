#!/usr/bin/env node
// Looks for secret keys in what your app sends to every visitor's browser.
//
//   node check-keys.mjs https://your-app.com
//   node check-keys.mjs https://your-app.com --tail 7f3a9c21     also look for the last 8 characters of your own key
//
// It only reads public pages and their code. It shows the last 8 characters of a key at most, and sends keys nowhere.
// Only use it on an app that is yours. Needs Node.js 20 or newer, and nothing to install.

const MAX_PAGES = 20, MAX_FILES = 300, TIMEOUT = 15_000, AT_ONCE = 4

const args = process.argv.slice(2)
const tailAt = args.indexOf('--tail')
const tail = tailAt >= 0 ? args.splice(tailAt, 2)[1] : null
const stop = (text) => { console.error(text); process.exit(2) }
if (args.length !== 1) stop('Use: node check-keys.mjs https://your-app.com [--tail LAST8CHARS]')
if (tailAt >= 0 && !/^[\w.+/=-]{8,16}$/.test(tail ?? '')) stop('After --tail, give the last 8 characters of your key, not the whole key.')
let start
try { start = new URL(/^https?:\/\//.test(args[0]) ? args[0] : `https://${args[0]}`) } catch { stop(`This is not a web address: ${args[0]}`) }

const mixed = (key) => /\d/.test(key) && /[A-Za-z]/.test(key) // class names such as "sk-circle-fade" are not keys
/** [what it is, how it looks, exposed or only "look closer"] */
const KINDS = [
  ['Stripe secret key', /(?<![\w-])sk_(?:live|test)_\w{10,}/g, 'exposed'],
  ['Stripe restricted key', /(?<![\w-])rk_(?:live|test)_\w{10,}/g, 'exposed'],
  ['Stripe webhook secret', /(?<![\w-])whsec_[\w+/=]{16,}/g, 'exposed'],
  ['Supabase secret key', /(?<![\w-])sb_secret_[\w-]{10,}/g, 'exposed'],
  ['Anthropic key', /(?<![\w-])sk-ant-[\w-]{20,}/g, 'exposed'],
  ['OpenAI key, or a similar AI key', /(?<![\w-])sk-(?!ant-)[\w-]{20,}/g, 'exposed'],
  ['SendGrid key', /(?<![\w-])SG\.[\w-]{16,}\.[\w-]{16,}/g, 'exposed'],
  ['Google key', /(?<![\w-])AIza[\w-]{35}/g, 'look'],
  ['Google AI key', /(?<=["'`=])AQ\.[\w-]{30,}/g, 'exposed'], // only right after a quote or =, because code can contain "AQ." too
  // A key of any other service, written straight into a request.
  ['Key sent by your page in "x-api-key"', /["'`]?x-api-key["'`]?\s*[:,]\s*["'`]([^"'`\s]{12,})["'`]/gi, 'exposed'],
]

const found = new Map() // key -> { kind, level, where }
function note(kind, level, key, where) {
  const old = found.get(key)
  if (old) old.where.add(where)
  else found.set(key, { kind, level, where: new Set([where]) })
}

function search(text, where) {
  for (const [kind, look, level] of KINDS) for (const m of text.matchAll(look)) {
    const key = m[1] ?? m[0]
    if (mixed(key) && !found.get(key)?.kind.startsWith('Supabase')) note(found.get(key)?.kind ?? kind, level, key, where)
  }
  // Older Supabase keys: the middle part says whether the key is the public one.
  for (const [jwt, body] of text.matchAll(/eyJ[\w-]{10,}\.(eyJ[\w-]{10,})\.[\w-]{10,}/g)) {
    try {
      const { role } = JSON.parse(Buffer.from(body, 'base64url').toString())
      if (role === 'service_role') note('Supabase service_role key', 'exposed', jwt, where)
    } catch { /* not a key we know */ }
  }
  if (tail && text.includes(tail) && ![...found.keys()].some((k) => k.endsWith(tail))) note('The key you gave with --tail', 'exposed', tail, where)
}

const problems = []
async function read(url) {
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(TIMEOUT), headers: { 'user-agent': 'check-keys' } })
    if (!res.ok) { problems.push(`${url}: HTTP ${res.status}`); return null }
    return { url: res.url, type: res.headers.get('content-type') ?? '', text: await res.text() }
  } catch (e) { problems.push(`${url}: ${e.cause?.code ?? e.name}`); return null }
}
async function each(list, work) {
  const left = [...list]
  await Promise.all(Array.from({ length: AT_ONCE }, async () => { while (left.length) await work(left.shift()) }))
}
const clean = (link, base) => { try { const u = new URL(link.replaceAll('&amp;', '&'), base); u.hash = ''; return /^https?:$/.test(u.protocol) ? u : null } catch { return null } }

const first = await read(start.href)
if (!first) stop(`Could not open ${start.href}. Is the address right, and is the app running?`)
const home = new URL(first.url).origin
const pages = new Set([first.url]), files = new Set()
let pagesRead = 0, filesRead = 0

function readPage({ url, text }) {
  pagesRead++; search(text, new URL(url).pathname)
  for (const [, link] of text.matchAll(/<(?:script|link)\b[^>]*?\b(?:src|href)=["']([^"']+)["']/gi)) { const u = clean(link, url); if (u && /\.m?js$/.test(u.pathname)) files.add(u.href) }
  const next = []
  for (const [, link] of text.matchAll(/<a\b[^>]*?\bhref=["']([^"']+)["']/gi)) {
    const u = clean(link, url)
    // Links that do something when opened are left alone.
    if (u?.origin === home && !/log-?out|sign-?out|delete|remove|cancel|unsubscribe|\/api\//i.test(u.pathname) && !/\.\w{2,5}$/.test(u.pathname)) { u.search = ''; next.push(u.href) }
  }
  return next
}
for (const link of readPage(first)) if (pages.size < MAX_PAGES) pages.add(link)
await each([...pages].slice(1), async (url) => { const p = await read(url); if (p && new URL(p.url).origin === home && p.type.includes('html')) readPage(p) })

// Code files can name more code files, which the page only loads after a click.
const done = new Set()
while (done.size < MAX_FILES) {
  const todo = [...files].filter((f) => !done.has(f)).slice(0, MAX_FILES - done.size)
  if (!todo.length) break
  todo.forEach((f) => done.add(f))
  await each(todo, async (url) => {
    const f = await read(url); if (!f || f.type.includes('html')) return
    filesRead++; search(f.text, new URL(url).pathname.split('/').pop())
    const at = url.indexOf('/_next/')
    if (at > 0) for (const [, path] of f.text.matchAll(/["'`](?:\/_next\/)?(static\/chunks\/[\w./~()[\]-]+\.js)["'`]/g)) files.add(`${url.slice(0, at)}/_next/${path}`)
  })
}

const exposed = [...found].filter(([, f]) => f.level === 'exposed'), look = [...found].filter(([, f]) => f.level === 'look')
const show = ([key, f]) => { console.log(`   ${f.kind}, ends in ${key.slice(-8)}`); console.log(`   Found in: ${[...f.where].slice(0, 3).join(', ')}${f.where.size > 3 ? ` and ${f.where.size - 3} more` : ''}\n`) }
const checked = `${pagesRead} ${pagesRead === 1 ? 'page' : 'pages'} and ${filesRead} code ${filesRead === 1 ? 'file' : 'files'}`
console.log(`\nChecked ${checked} on ${home}\n`)
if (exposed.length) { console.log(`✕ EXPOSED: ${exposed.length} secret ${exposed.length === 1 ? 'key' : 'keys'} in your visitors' browsers\n`); exposed.forEach(show); console.log('   Go to "Do this now if your key is exposed" in the lesson.\n') }
if (look.length) { console.log(`? LOOK CLOSER: ${look.length} Google ${look.length === 1 ? 'key' : 'keys'}\n`); look.forEach(show); console.log('   For a map or Firebase: fine, if you limit the key to your own website address.\n   For Gemini (AI): exposed.\n') }
if (problems.length) console.log(`! Could not read ${problems.length} ${problems.length === 1 ? 'address' : 'addresses'}:\n${problems.slice(0, 5).map((p) => `   ${p}`).join('\n')}\n`)
if (!exposed.length && filesRead === 0) stop('! NOT CHECKED: no code files could be read, so this says nothing about your app.')
if (!exposed.length && !look.length) console.log(`✓ No secret keys found in ${checked}.`)
if (!exposed.length) console.log('  This does not cover pages behind a login, or keys that are only sent after a click.\n  Part 2 of the lesson does.')
process.exitCode = exposed.length ? 1 : 0
