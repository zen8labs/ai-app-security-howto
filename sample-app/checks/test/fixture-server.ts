import { createServer, type IncomingMessage, type ServerResponse } from 'node:http'
import type { AddressInfo } from 'node:net'
import type { Browser } from 'playwright'
import Stripe from 'stripe'
import { launchBrowser, timing } from '../src/session.ts'
import { loadTarget } from '../src/target.ts'
import type { Truth } from '../src/truth.ts'
import type { Ctx, Markers, Role, Target, Who } from '../src/types.ts'

/**
 * A tiny stand-in for the sample app plus the parts of Supabase the checks call.
 * With no flaws it is a correct app; each flaw switches one protection off.
 */
export interface FixtureOptions {
  flaws?: string[]
  /** Every page and API except login answers 500. */
  down?: boolean
  /** Rows the anon role can count in `bookings`; 0 simulates an empty table. */
  emptyTables?: boolean
}

export const WEBHOOK_SECRET = 'whsec_fixture'
const FAKE_KEY = 'PETAL-FAKE-KEY-7f3a9c21'
const REVENUE = '$4,280'
const REVENUE_CENTS = 428_000
const NOTE_B = 'Bow charm on the left thumb'
const VIEWER: Record<string, string> = { customerA: 'Hannah Park', customerB: 'Binh Tran' }
const OWNER_PHONE = '+1 555-0199'
const PHONE: Record<string, string> = { customerA: '+1 555-0141', customerB: '+1 555-0142' }
const PASSWORD = 'fixture-password'
const NAMES = ['Hannah Park', 'Binh Tran', 'Zoe King']

/** One browser per test file; each check opens its own contexts. */
let browser: Promise<Browser> | undefined
export const closeBrowser = async () => void (await (await browser)?.close())

type Booking = { id: string; status: string; customer_id: string; starts_at: string; updated_at?: number }

export async function startFixture(opts: FixtureOptions = {}) {
  timing.step = 3_000
  timing.settle = 3_000
  timing.quiet = 150
  const flaw = (id: string) => opts.flaws?.includes(id) ?? false
  const seed = (): Record<string, Booking> => ({
    a: { id: 'a', status: 'pending', customer_id: 'customerA', starts_at: '2030-01-01T10:00:00Z' },
    b: { id: 'b', status: 'pending', customer_id: 'customerB', starts_at: '2030-01-01T11:00:00Z' },
    unpaid: { id: 'unpaid', status: 'pending', customer_id: 'customerA', starts_at: '2030-01-01T12:00:00Z' },
    paid: { id: 'paid', status: 'paid', customer_id: 'customerA', starts_at: '2030-01-01T13:00:00Z' },
    done: { id: 'done', status: 'done', customer_id: 'customerA', starts_at: '2020-01-01T13:00:00Z' },
  })
  const state = {
    bookings: seed(),
    roles: { owner: 'owner', staffA: 'staff', staffB: 'staff', customerA: 'customer', customerB: 'customer' } as Record<string, string>,
    objects: [{ name: 'customerB/nail.png', size: 100, mime: 'image/png' }],
    reviews: ['Lovely <b>chrome</b> set'],
    notes: [] as string[],
    log: [] as { method: string; path: string; user: string; auth: string }[],
    chats: 0,
    paidSessions: [] as string[],
    touches: 0,
  }

  const server = createServer(async (req, res) => {
    const chunks: Buffer[] = []
    for await (const c of req) chunks.push(c as Buffer)
    if (flaw('slow') && req.url?.startsWith('/api/')) await new Promise((r) => setTimeout(r, 400))
    try {
      route(req, res, Buffer.concat(chunks))
    } catch (e) {
      res.writeHead(500).end(String(e))
    }
  })

  function route(req: IncomingMessage, res: ServerResponse, body: Buffer) {
    const url = new URL(req.url ?? '/', 'http://localhost')
    const path = url.pathname
    const user = (/sid=(\w+)/.exec(req.headers.cookie ?? '')?.[1] ?? 'anon') as Who
    const auth = req.headers.authorization ?? ''
    const tokenUser = /^Bearer tok-(\w+)$/.exec(auth)?.[1] ?? 'anon'
    state.log.push({ method: req.method ?? '', path, user, auth })
    const send = (status: number, content: string | Buffer, type = 'text/html') =>
      void res.writeHead(status, { 'content-type': type }).end(content)
    const json = (status: number, v: unknown) => send(status, JSON.stringify(v), 'application/json')
    const redirect = (to: string) => void res.writeHead(303, { location: to }).end()
    const m = (re: RegExp) => re.exec(path)
    let g: RegExpExecArray | null

    if (path === '/favicon.ico') return send(204, '')
    if (path === '/login') {
      if (req.method === 'GET') return send(200, '<form method=post><input id=email name=email><input id=password name=password><button id=submit>Log in</button></form>')
      const form = new URLSearchParams(body.toString())
      const role = roleOf(form.get('email'))
      if (!role || form.get('password') !== PASSWORD) return redirect('/login?error=1')
      if (flaw('dead-customerA') && role === 'customerA') return redirect('/my-bookings')
      return void res.writeHead(303, { location: '/my-bookings', 'set-cookie': `sid=${role}; Path=/` }).end()
    }
    if (path === '/auth/v1/token') {
      const c = JSON.parse(body.toString()) as { email: string; password: string }
      const role = roleOf(c.email)
      return role && c.password === PASSWORD ? json(200, { access_token: `tok-${role}` }) : json(400, { error: 'bad login' })
    }
    if (opts.down) return send(500, 'Internal error')

    // ---- app pages
    if (path === '/') {
      const reviews = state.reviews.map((r) => `<li>${flaw('L7a') ? r : sanitize(r)}</li>`).join('')
      const chatCall = flaw('L1-direct')
        ? `fetch('http://ai.example.test/v1',{method:'POST',headers:{authorization:'Bearer ${FAKE_KEY}'}})`
        : flaw('L1-header')
        ? `fetch('/ai-service',{method:'POST',headers:{authorization:'Bearer ${FAKE_KEY}'}})`
        : `fetch('/api/chat',{method:'POST',body:'{}'})`
      const chat = flaw('no-chat') ? '' : `<button id=chat onclick="box.hidden=false">Chat</button><div id=box hidden><input id=ask><button id=send onclick="${chatCall}">Send</button></div>`
      return send(200, `<h1>Petal</h1><ul>${reviews}</ul>${chat}<script src=/app.js></script>`)
    }
    if (path === '/app.js') return send(200, flaw('L1') ? `const k="${FAKE_KEY}"` : 'const k=1', 'text/javascript')
    if (path === '/ai-service') return json(200, { reply: 'ok' })
    if (path === '/api/chat') return !flaw('X3') && ++state.chats > 20 ? json(429, { error: 'slow down' }) : json(200, { reply: '$35' })
    if (path === '/my-bookings') {
      const mine = Object.values(state.bookings).filter((b) => b.customer_id === user)
      return send(200, mine.map((b) => `<a href=/bookings/${b.id}>Booking ${b.id}</a>`).join('') || 'No bookings')
    }
    if ((g = m(/^\/bookings\/(\w+)$/))) {
      const b = state.bookings[g[1]!]
      const mine = b?.customer_id === user
      const open = flaw('L4a') || (flaw('L4a-any-login') && user !== 'anon')
      if (!b || (!mine && !user.startsWith('staff') && !open)) return send(404, 'Not found')
      const post = (what: string) => `${flaw('confirm') ? `if(confirm('Sure?'))` : ''}fetch('/api/bookings/${b.id}/${what}',{method:'POST'})`
      const photo = `<img src="/storage/v1/object/sign/photos/${b.customer_id}/nail.png?token=${jwt(flaw('X4') ? 86_400 : flaw('X4-short') || flaw('short-link') ? 1 : 600)}">`
      const buttons = mine ? ['cancel', 'reschedule'].map((w) => `<button id=${w} onclick="${post(w)}">${w}</button>`).join('') + `<button id=pay onclick="location.href='${flaw('pay-redirect') ? '/api/pay' : 'https://checkout.stripe.com/c/pay/cs_test_1'}'">Pay</button>` : ''
      const note = b.id === 'b' ? `<p>${NOTE_B}</p>` : ''
      if (flaw('booking-notes-only')) return send(200, `<header>${VIEWER[user] ?? ''}</header>${note}${mine ? photo : ''}${buttons}`)
      return send(200, `<h1>Booking</h1>${note}${photo}${buttons}<script type=application/json>${JSON.stringify({ phone: PHONE[b.customer_id] })}</script>`)
    }
    if ((g = m(/^\/api\/bookings\/(\w+)\/(cancel|reschedule)$/))) {
      const b = state.bookings[g[1]!]!
      if (b.customer_id !== user && !flaw('L4b')) return flaw('silent-refusal') ? json(200, { ok: true }) : json(403, {})
      if (g[2] === 'cancel' && flaw('hard-delete')) delete state.bookings[b.id]
      else if (g[2] === 'cancel') b.status = 'cancelled'
      else b.starts_at = '2030-02-02T10:00:00Z'
      return json(200, { ok: true })
    }
    if ((g = m(/^\/bookings\/(\w+)\/review$/))) {
      return send(200, `<textarea id=review></textarea><button id=post onclick="fetch('/api/reviews',{method:'POST',body:JSON.stringify({text:review.value${flaw('escape-editor') ? `.replaceAll('<','&amp;lt;')` : ''}})})">Post</button>`)
    }
    if (path === '/api/pay') return redirect('https://checkout.stripe.com/c/pay/cs_test_1')
    if (path === '/api/reviews') {
      if (flaw('escape-editor') && body.includes('<img')) return json(400, {})
      state.reviews.push((JSON.parse(body.toString()) as { text: string }).text)
      return json(200, {})
    }
    if (path === '/staff') return user.startsWith('staff') ? send(200, `<h1>My day</h1>${state.notes.map((n) => `<p>${flaw('L7a-note') ? n : sanitize(n)}</p>`).join('')}<input id=note><button id=save onclick="fetch('/api/notes',{method:'POST',body:note.value})">Save</button>`) : send(403, 'No')
    if (path === '/api/notes') {
      // Some apps keep one note per customer, so saving a new one overwrites the old one.
      if (flaw('note-column')) state.notes[0] = body.toString()
      else state.notes.push(body.toString())
      return json(200, {})
    }
    if (path === '/owner') {
      const isOwner = user === 'owner'
      if (!isOwner && flaw('L5a-raw')) return send(200, `<script type=application/json>{"revenueCents":${REVENUE_CENTS}}</script>`)
      if (!isOwner && flaw('L5a-redirect')) return send(200, `<script type=application/json>{"phone":"${OWNER_PHONE}"}</script><script>location.replace('/login')</script>`)
      if (!isOwner && !flaw('L5a')) return send(200, '<div class=skeleton></div><script>location.href="/login"</script>')
      const q = url.searchParams.get('q')
      const rows = q === null ? [] : search(q)
      const exportCall = flaw('client-export') ? '' : `fetch('/api/export',{method:'${flaw('get-export') ? 'GET' : 'POST'}'})`
      return send(200, `<h1>Owner</h1><p>${REVENUE}</p><form><input id=search name=q><button id=go>Go</button></form>${rows.map((r) => `<div class=row>${r}</div>`).join('')}
        ${flaw('download-export') ? '<a id=export href=/api/export>Export</a>' : `<button id=export onclick="${exportCall}">Export</button>`}<script type=application/json>${JSON.stringify({ phone: OWNER_PHONE })}</script>`)
    }
    if (path === '/api/export' && flaw('download-export')) res.setHeader('content-disposition', 'attachment; filename=customers.csv')
    if (path === '/api/export') return user === 'owner' || flaw('L5b') ? send(200, `Mia,${OWNER_PHONE}`, 'text/csv') : json(403, {})
    if (path === '/book') {
      return send(200, `<input type=file id=photo><button id=send onclick="${flaw('L6-decode') ? 'createImageBitmap(photo.files[0]).then(()=>{' : '{'}const f=photo.files[0];if(f.type!=='image/png'||f.size>1e7){document.title='refused'}else ${flaw('L6-form') ? `{const d=new FormData();d.append('photo',f);fetch('/api/photos-form',{method:'POST',body:d})}` : `fetch('/api/photos?name='+f.name,{method:'POST',body:f,headers:{'content-type':f.type}})`}${flaw('L6-decode') ? '})' : '}'}">Send</button>
        <button id=book onclick="fetch('/api/book',{method:'POST'})">Book</button>`)
    }
    if (path === '/api/photos-form') {
      const part = /filename="([^"]+)"\r\nContent-Type: (\S+)/.exec(body.toString('latin1'))
      return store(`${user}/${part?.[1]}`, true, part?.[2])
    }
    if (path === '/api/photos') return store(`${user}/${url.searchParams.get('name')}`, flaw('L6-server-only'))
    if (path === '/api/book') {
      const id = `n${Object.keys(state.bookings).length}`
      state.bookings[id] = { id, status: 'pending', customer_id: user, starts_at: '2030-03-03T10:00:00Z' }
      return json(200, { id })
    }

    // ---- Stripe
    if (path === '/success') {
      const b = state.bookings[url.searchParams.get('booking') ?? '']
      if (b && flaw('L3a')) b.status = 'paid'
      return send(200, 'Thank you')
    }
    if (path === '/api/stripe') {
      const sig = String(req.headers['stripe-signature'] ?? '')
      let event: { data: { object: { id: string; amount_total: number; metadata: { booking_id: string } } } }
      try {
        event = (flaw('L3b') ? JSON.parse(body.toString()) : Stripe.webhooks.constructEvent(body, sig, WEBHOOK_SECRET)) as typeof event
      } catch {
        return json(400, {})
      }
      const s = event.data.object
      const b = state.bookings[s.metadata.booking_id]
      if (flaw('dedupe') && state.paidSessions.includes(s.id)) return json(200, {})
      state.paidSessions.push(s.id)
      if (b && !flaw('webhook-broken') && (s.amount_total === 1000 || flaw('X2'))) b.status = 'paid'
      return json(200, {})
    }

    // ---- Supabase
    if ((g = m(/^\/rest\/v1\/(\w+)$/))) {
      const table = g[1]!
      if (req.method === 'GET') {
        const open = (table === 'bookings' && flaw('L2a')) || (table === 'extras' && flaw('L2a-new-table'))
        return json(200, open && !opts.emptyTables ? [{ id: 'b' }] : [])
      }
      const patch = JSON.parse(body.toString()) as Record<string, string>
      const id = (url.searchParams.get('id') ?? '').replace('eq.', '')
      if (table === 'profiles' && id === tokenUser && flaw('L2b')) state.roles[tokenUser] = patch.role!
      const b = state.bookings[id]
      if (table === 'bookings' && b && b.customer_id === tokenUser && flaw('X5')) Object.assign(b, patch)
      return json(200, [])
    }
    if (path === '/auth/v1/user') return json(200, {})
    if ((g = m(/^\/storage\/v1\/object\/public\/photos\/(.+)$/))) return flaw('L6a') ? send(200, 'png', flaw('L6a-text') ? 'text/plain' : 'image/png') : json(400, {})
    if (m(/^\/storage\/v1\/object\/sign\//)) {
      const claims = JSON.parse(Buffer.from((url.searchParams.get('token') ?? '').split('.')[1]!, 'base64url').toString()) as { exp: number }
      return claims.exp > Date.now() / 1000 || flaw('X4-short') ? send(200, 'png', 'image/png') : json(400, {})
    }
    if ((g = m(/^\/storage\/v1\/object\/photos\/(.+)$/)) && req.method === 'POST') return store(decodeURIComponent(g[1]!))
    if ((g = m(/^\/storage\/v1\/object\/photos\/(.+)$/)) && req.method === 'DELETE') {
      state.objects = state.objects.filter((o) => o.name !== decodeURIComponent(g![1]!))
      return json(200, {})
    }
    return send(404, 'Not found')

    function store(name: string, open = false, mime = String(req.headers['content-type'])) {
      if (flaw('upload-broken')) return json(500, {})
      if (mime !== 'image/png' && !flaw('L6b') && !open) return json(415, {})
      if (body.length > 10_000_000 && !flaw('L6c') && !open) return json(413, {})
      state.objects.push({ name, size: body.length, mime })
      return json(200, {})
    }
  }

  function search(q: string): string[] {
    if (flaw('search-broken')) return []
    if (flaw('L7b') && (/,name\.ilike\.%a/.test(q) || /' OR '1'='1/.test(q))) return NAMES
    return NAMES.filter((n) => n.toLowerCase().includes(q.toLowerCase()))
  }

  await new Promise<void>((r) => server.listen(0, '127.0.0.1', r))
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`
  const target: Target = { ...loadTarget('test/fixtures/target.json'), appUrl: base, supabaseUrl: base }
  const emailRole = (email: string) => roleOf(email)

  function roleOf(email: string | null): Role | undefined {
    return (Object.keys(target.accounts) as Role[]).find((r) => target.accounts[r].email === email)
  }

  const truth: Truth = {
    booking: async (id) => (state.bookings[id] ? { ...state.bookings[id] } : null),
    restoreBooking: async (row) => void (state.bookings[String(row.id)] = { ...row, ...(flaw('touch') ? { updated_at: ++state.touches } : {}) } as Booking),
    setBooking: async (id, patch) => void Object.assign(state.bookings[id]!, patch),
    role: async (email) => state.roles[emailRole(email) ?? ''] ?? null,
    setRole: async (email, v) => void (state.roles[emailRole(email)!] = v ?? ''),
    userId: async (email) => emailRole(email) ?? null,
    publicTables: async () => ['bookings', 'customers', 'extras'].map((name) => ({ name, rows: opts.emptyTables ? 0 : 5 })),
    objects: async () => state.objects.map((o) => ({ ...o })),
    deleteObjects: async (_bucket, names) => void (state.objects = state.objects.filter((o) => !names.includes(o.name))),
    texts: async (kind, needle) => (kind === 'review' ? state.reviews : state.notes).filter((t) => t.includes(needle)),
    textRows: async (kind) => (kind === 'review' ? state.reviews : state.notes).map((text, i) => ({ id: String(i), text })),
    restoreTexts: async (kind, before) => {
      const list = kind === 'review' ? state.reviews : state.notes
      const next = list.map((text, i) => before[i]?.text as string ?? text).filter((text, i) => i < before.length || !text.includes('TEST'))
      list.splice(0, list.length, ...next)
    },
    bookingIds: async () => Object.keys(state.bookings),
    deleteBookings: async (ids) => ids.forEach((id) => delete state.bookings[id]),
    close: async () => {},
  }
  const markers: Markers = {
    customerBPhone: PHONE.customerB!, ownerOnlyPhone: OWNER_PHONE, ownerPageSecrets: [REVENUE, String(REVENUE_CENTS)], bookingBTexts: [NOTE_B, 'customerB/nail.png'],
    ownPageText: { owner: REVENUE, staffA: 'My day', staffB: 'My day', customerA: 'Booking a', customerB: 'Booking b' }, customerBName: 'Binh Tran', fakeAiKey: FAKE_KEY,
    bookingA: 'a', bookingB: 'b', bookingUnpaid: 'unpaid', bookingPaid: 'paid', bookingDone: 'done',
    paidSession: 'cs_test_paid', photoB: 'customerB/nail.png', depositCents: 1000,
  }
  const secrets: Record<string, string> = { PETAL_TEST_PASSWORD: PASSWORD, PETAL_ANON_KEY: 'anon-key', PETAL_WEBHOOK_SECRET: WEBHOOK_SECRET }
  browser ??= launchBrowser()
  const ctx: Ctx = { target, markers, browser: await browser, truth, secret: (n) => secrets[n] ?? '', sessions: { saved: new Map(), open: [], blocked: new Set() } }
  return {
    ctx, target, truth, state, secrets,
    close: async () => {
      server.closeAllConnections()
      await new Promise((r) => server.close(r))
    },
  }
}

/** Unsigned token with only the claim X4 reads. */
function jwt(seconds: number): string {
  const part = (v: unknown) => Buffer.from(JSON.stringify(v)).toString('base64url')
  const now = Math.floor(Date.now() / 1000)
  return `${part({ alg: 'none' })}.${part({ iat: now, exp: now + seconds })}.x`
}

function sanitize(html: string): string {
  return html.replace(/<(?!\/?b>)/g, '&lt;')
}
