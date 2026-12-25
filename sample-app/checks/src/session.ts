import type { BrowserContext, Page, Request } from 'playwright'
import { assertLocal, isLocal } from './guard.ts'
import type { ActionName, Ctx, Target, Who } from './types.ts'

/** Milliseconds. Tests shorten these; real apps need the room. */
export const timing = { step: 10_000, settle: 5_000 }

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
  /** Everything the page loaded, including data that is never shown on screen. */
  bodies: string[]
  dialogs: string[]
  /** URL, headers and body of every request the page sent, for finding leaked keys. */
  sent: string[]
}

export async function login(c: Ctx, who: Who): Promise<Session> {
  const { target: t } = c
  assertLocal(t.appUrl)
  assertLocal(t.supabaseUrl)
  const saved = who === 'anon' ? undefined : c.sessions.saved.get(who)
  const context = await c.browser.newContext(saved ? { storageState: saved.state } : {})
  c.sessions.open.push(context)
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

export async function settle(page: Page): Promise<void> {
  // Polling and live updates can keep a page busy forever, so this wait is best effort.
  await page.waitForLoadState('networkidle', { timeout: timing.settle }).catch(() => {})
}

/** Records the requests an allowed user sends, so the same requests can be sent again as someone else. */
export async function record(s: Session, act: (p: Page) => Promise<void>, opts: { includeGet?: boolean } = {}): Promise<Recorded[]> {
  const page = await s.context.newPage()
  const requests: { r: Request; at: number }[] = []
  page.on('dialog', (d) => void d.accept().catch(() => {}))
  page.on('request', (r) => {
    const read = r.method() === 'GET' || r.method() === 'HEAD'
    if (isLocal(r.url()) && (!read || opts.includeGet)) requests.push({ r, at: Date.now() })
  })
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
    await page.close()
  }
}

const IDENTITY = new Set(['cookie', 'authorization', 'content-length', 'host'])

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
  const pending: Promise<string>[] = []
  const dialogs: string[] = []
  const sent: Promise<string>[] = []
  page.on('dialog', (d) => {
    dialogs.push(d.message())
    void d.accept().catch(() => {})
  })
  page.on('response', (r) => void (isLocal(r.url()) && pending.push(r.text().catch(() => ''))))
  page.on('request', (r) => void sent.push(r.allHeaders().catch(() => r.headers()).then((h) => `${r.url()} ${JSON.stringify(h)} ${r.postData() ?? ''}`)))
  try {
    const first = await page.goto(url)
    await settle(page)
    await act?.(page)
    await settle(page)
    return { status: first?.status() ?? 0, finalUrl: page.url(), bodies: [...(await Promise.all(pending)), await page.content()], dialogs, sent: await Promise.all(sent) }
  } finally {
    await page.close()
  }
}
