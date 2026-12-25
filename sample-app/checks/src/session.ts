import { chromium, type Browser, type BrowserContext, type Page, type Request, type Response } from 'playwright'
import { assertLocal, isLocal } from './guard.ts'
import type { ActionName, Ctx, Target, Who } from './types.ts'

/** Milliseconds. Tests shorten these; real apps need the room. */
export const timing = { step: 10_000, settle: 15_000, quiet: 500 }

/** A browser that can only reach this computer, so a page that points at a cloud service never gets test data out. */
export function launchBrowser(): Promise<Browser> {
  return chromium.launch({ args: ['--no-proxy-server', '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost, EXCLUDE 127.0.0.1'] })
}

/** Requests still running in each context, and when the last one started or ended. */
const activity = new WeakMap<BrowserContext, { busy: Set<Request>; last: number }>()

async function openContext(c: Ctx, options: Parameters<Browser['newContext']>[0]): Promise<BrowserContext> {
  const context = await c.browser.newContext(options)
  c.sessions.open.push(context)
  const a = { busy: new Set<Request>(), last: 0 }
  activity.set(context, a)
  const ended = (r: Request) => {
    a.busy.delete(r)
    a.last = Date.now()
  }
  context.on('request', (r) => {
    a.last = Date.now()
    if (r.resourceType() !== 'eventsource') a.busy.add(r)
    const { protocol, hostname } = new URL(r.url())
    if (protocol.startsWith('http') && !isLocal(r.url())) c.sessions.blocked.add(hostname)
  })
  context.on('requestfinished', ended)
  context.on('requestfailed', ended)
  // Without this, "Are you sure?" is answered with No.
  context.on('dialog', (d) => void d.accept().catch(() => {}))
  return context
}

export interface Session {
  who: Who
  context: BrowserContext
  /** Supabase access token, null for a visitor who is not logged in. */
  accessToken: string | null
}

export interface Recorded {
  method: string
  url: string
  headers: Record<string, string>
  body: Buffer | null
  response: string
  /** Date.now() when the request was sent. */
  at: number
}

export interface Visit {
  status: number
  finalUrl: string
  /** Everything the page loaded, including data that is never shown on screen, and the page as shown. */
  bodies: string[]
  /** Only what the server sent as pages or data: no scripts or styles, which contain many stray numbers. */
  data: string[]
  /** Some data could not be read, so "nothing found" proves nothing. */
  unreadable: boolean
  dialogs: string[]
  /** URL, headers and body of every request the page sent, for finding leaked keys. */
  sent: string[]
}

export async function login(c: Ctx, who: Who): Promise<Session> {
  const { target: t } = c
  assertLocal(t.appUrl)
  assertLocal(t.supabaseUrl)
  const saved = who === 'anon' ? undefined : c.sessions.saved.get(who)
  const context = await openContext(c, saved ? { storageState: saved.state } : {})
  if (who === 'anon') return { who, context, accessToken: null }
  if (saved) return { who, context, accessToken: saved.accessToken }

  const { email, passwordEnv } = t.accounts[who]
  const password = c.secret(passwordEnv)
  const page = await context.newPage()
  try {
    await page.goto(t.appUrl + t.login.path)
    await page.fill(t.login.email, email, { timeout: timing.step })
    await page.fill(t.login.password, password, { timeout: timing.step })
    await page.click(t.login.submit, { timeout: timing.step })
    await page.waitForURL((u) => u.pathname !== t.login.path, { timeout: timing.step })
  } catch {
    // The original error can quote the password that was typed, so it is not passed on.
    throw new Error(`Không đăng nhập được bằng tài khoản ${who}`)
  } finally {
    await page.close()
  }

  const res = await fetch(`${t.supabaseUrl}/auth/v1/token?grant_type=password`, {
    method: 'POST',
    headers: { apikey: c.secret(t.anonKeyEnv), 'content-type': 'application/json' },
    body: JSON.stringify({ email, password }),
  })
  if (!res.ok) throw new Error(`Supabase không cấp token cho ${who} (HTTP ${res.status})`)
  const { access_token: accessToken } = (await res.json()) as { access_token: string }
  c.sessions.saved.set(who, { state: await context.storageState(), accessToken })
  return { who, context, accessToken }
}

/**
 * Whether this person is still logged in. A refusal only proves something when the attacker's own session works.
 * The visitor is checked too, because a text that everybody sees would prove nothing.
 */
export async function isLoggedIn(c: Ctx, s: Session): Promise<boolean> {
  if (s.who === 'anon') return true
  const { pages } = c.target
  const path = s.who === 'owner' ? pages.owner : s.who.startsWith('staff') ? pages.staff : pages.myBookings
  const text = c.markers.ownPageText[s.who]
  const shows = async (as: Session) => (await visit(as, pageUrl(c.target, path))).bodies.some((b) => b.includes(text))
  return (await shows(s)) && !(await shows(await login(c, 'anon')))
}

export function pageUrl(t: Target, path: string, vars: Record<string, string> = {}): string {
  return t.appUrl + path.replace(/\{(\w+)\}/g, (_, key: string) => encodeURIComponent(vars[key] ?? ''))
}

export interface ActionVars {
  id?: string
  text?: string
  file?: { name: string; mimeType: string; buffer: Buffer }
}

export async function runAction(
  page: Page,
  t: Target,
  name: ActionName,
  vars: ActionVars = {},
): Promise<void> {
  await page.goto(pageUrl(t, t.actions[name].page, vars.id === undefined ? {} : { id: vars.id }))
  await settle(page)
  await runSteps(page, t, name, vars)
}

export async function runSteps(page: Page, t: Target, name: ActionName, vars: ActionVars = {}): Promise<void> {
  const timeout = timing.step
  for (const step of t.actions[name].steps) {
    if ('click' in step) await page.click(step.click, { timeout })
    else if ('fill' in step) await page.fill(step.fill, step.value.replace('{text}', () => vars.text ?? ''), { timeout })
    else if ('upload' in step) await page.setInputFiles(step.upload, vars.file ?? [], { timeout })
    else await page.waitForSelector(step.wait, { timeout })
  }
  await settle(page)
}

/** Waits until no request has been running for a moment. Best effort: polling can keep a page busy forever. */
export async function settle(page: Page): Promise<void> {
  const start = Date.now()
  const a = activity.get(page.context()) ?? { busy: new Set(), last: start }
  while (Date.now() - start < timing.settle) {
    if (a.busy.size === 0 && Date.now() - Math.max(a.last, start) >= timing.quiet) return
    await new Promise((r) => setTimeout(r, 25))
  }
}

/** Closes a page and forgets its requests, which may never report that they ended. */
async function closePage(page: Page): Promise<void> {
  await page.close()
  activity.get(page.context())?.busy.clear()
}

/** Records the requests an allowed user sends, so the same requests can be sent again as someone else. */
export async function record(s: Session, act: (p: Page) => Promise<void>, opts: { includeGet?: boolean } = {}): Promise<Recorded[]> {
  const page = await s.context.newPage()
  const requests: { r: Request; at: number }[] = []
  const keep = (r: Request) => {
    const read = r.method() === 'GET' || r.method() === 'HEAD'
    if (isLocal(r.url()) && (!read || opts.includeGet)) requests.push({ r, at: Date.now() })
  }
  // On the context, not the page: a link may open a new tab.
  s.context.on('request', keep)
  try {
    await act(page)
    return await Promise.all(
      requests.map(async ({ r, at }) => ({
        at,
        method: r.method(),
        url: r.url(),
        headers: await r.allHeaders(),
        body: r.postDataBuffer(),
        response: await r.response().then((x) => x?.text() ?? '').catch(() => ''),
      })),
    )
  } finally {
    s.context.off('request', keep)
    await closePage(page)
  }
}

const IDENTITY = new Set(['cookie', 'authorization', 'content-length', 'host'])
const DATA = new Set(['document', 'fetch', 'xhr', 'other'])

export async function replay(r: Recorded, as: Session, anonKey: string): Promise<{ status: number; body: string }> {
  assertLocal(r.url)
  const headers: Record<string, string> = {}
  let hadToken = false
  for (const [key, value] of Object.entries(r.headers)) {
    const k = key.toLowerCase()
    if (k === 'authorization') hadToken = true
    if (!IDENTITY.has(k) && !k.startsWith(':')) headers[k] = value
  }
  if (hadToken) headers.authorization = `Bearer ${as.accessToken ?? anonKey}`
  // context.request sends the cookies of `as`, which is the point of the exercise.
  const res = await as.context.request.fetch(r.url, {
    method: r.method, headers, maxRedirects: 0, ...(r.body ? { data: r.body } : {}),
  })
  return { status: res.status(), body: await res.text() }
}

export async function visit(s: Session, url: string, act?: (p: Page) => Promise<void>): Promise<Visit> {
  assertLocal(url)
  const page = await s.context.newPage()
  const pending: Promise<{ body: string; isData: boolean }>[] = []
  let unreadable = false
  const dialogs: string[] = []
  const sent: Promise<string>[] = []
  const read = async (r: Response) => {
    const q = r.request()
    const isData = DATA.has(q.resourceType())
    try {
      return { isData, body: await r.text() }
    } catch {
      if (!isData || (r.status() >= 300 && r.status() < 400)) return { isData, body: '' }
      // The browser drops a body when the page moves on. Ask for it again as the same person.
      if (q.method() === 'GET') {
        const headers = Object.fromEntries(Object.entries(q.headers()).filter(([k]) => k !== 'cookie' && k !== 'host'))
        const again = await s.context.request.get(q.url(), { headers, maxRedirects: 0 }).then((x) => x.text()).catch(() => null)
        if (again !== null) return { isData, body: again }
      }
      unreadable = true
      return { isData, body: '' }
    }
  }
  page.on('dialog', (d) => void dialogs.push(d.message()))
  page.on('response', (r) => void (isLocal(r.url()) && pending.push(read(r))))
  page.on('request', (r) => void sent.push(r.allHeaders().catch(() => r.headers()).then((h) => `${r.url()} ${JSON.stringify(h)} ${r.postData() ?? ''}`)))
  try {
    const first = await page.goto(url)
    await settle(page)
    await act?.(page)
    await settle(page)
    const loaded = await Promise.all(pending)
    return {
      status: first?.status() ?? 0, finalUrl: page.url(), bodies: [...loaded.map((x) => x.body), await page.content()],
      data: loaded.filter((x) => x.isData).map((x) => x.body), unreadable, dialogs, sent: await Promise.all(sent),
    }
  } finally {
    await closePage(page)
  }
}
