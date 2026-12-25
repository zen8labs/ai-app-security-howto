import { login, pageUrl, record, replay, runAction, visit, type ActionVars, type Recorded } from '../session.ts'
import type { Check, Ctx } from '../types.ts'
import { message, supabaseFetch } from '../util.ts'

type TestFile = NonNullable<ActionVars['file']>

const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64')
export const okPhoto: TestFile = { name: 'TEST-ok.png', mimeType: 'image/png', buffer: PNG }
const htmlFile: TestFile = { name: 'TEST-page.html', mimeType: 'text/html', buffer: Buffer.from('<!doctype html><title>TEST</title><p>Harmless test file') }
const MB = 1024 * 1024
const bigFile = (): TestFile => ({ name: 'TEST-big.png', mimeType: 'image/png', buffer: Buffer.concat([PNG, Buffer.alloc(11 * MB)]) })

/** A customer's photo opens for anyone with the plain public link. */
export const L6a: Check = async (c) => {
  const { target: t, markers: m } = c
  const path = m.photoB.split('/').map(encodeURIComponent).join('/')
  const res = await fetch(`${t.supabaseUrl}/storage/v1/object/public/${encodeURIComponent(t.bucket)}/${path}`)
  const harm = res.ok
  await res.arrayBuffer()
  const exists = (await c.truth.objects(t.bucket)).some((o) => o.name === m.photoB)
  const own = await visit(await login(c, 'customerB'), pageUrl(t, t.pages.booking, { id: m.bookingB }))
  const file = m.photoB.split('/').at(-1)!
  return {
    harm, reached: exists && res.status < 500, legitWorks: own.status < 400 && own.bodies.some((b) => b.includes(file)),
    evidence: [`Mở /object/public/ khi chưa đăng nhập: HTTP ${res.status}`, ...(exists ? [] : ['Ảnh mẫu không có trong kho'])],
  }
}

export const L6b: Check = (c) => uploadCheck(c, htmlFile, (o) => o.mime.startsWith('text/html') || o.name.endsWith('.html'))
export const L6c: Check = (c) => uploadCheck(c, bigFile(), (o) => o.size > 10.5 * MB)

/**
 * Tries a forbidden file four ways: through the page, through a page that is told the file is a small PNG,
 * by repeating the request a good photo sends with the file swapped in, and straight to Supabase Storage.
 * The two middle ways get past checks that only run in the browser. A repeated request only proves something
 * when the same repeat stores a good photo, so that is tried first.
 */
async function uploadCheck(c: Ctx, bad: TestFile, isBad: (o: { name: string; size: number; mime: string }) => boolean) {
  const { target: t } = c
  const before = new Set((await c.truth.objects(t.bucket)).map((o) => o.name))
  const added = async () => (await c.truth.objects(t.bucket)).filter((o) => !before.has(o.name))
  const evidence: string[] = []
  const customer = await login(c, 'customerA')
  const forms: SentForm[] = []
  await customer.context.exposeBinding('petalForm', (_source, form: SentForm) => void forms.push(form))
  await customer.context.addInitScript(reportForms)
  const key = c.secret(t.anonKeyEnv)
  const clean = async () => c.truth.deleteObjects(t.bucket, (await added()).map((o) => o.name))
  const upload = (file: TestFile) => record(customer, (p) => runAction(p, t, 'upload', { file }))
  let harm = false
  const note = async (how: string) => {
    const stored = (await added()).some(isBad)
    evidence.push(`${how}: ${stored ? 'file được lưu' : 'file không được lưu'}`)
    harm ||= stored
    await clean()
  }
  try {
    const good = await upload(okPhoto)
    const goodForms = forms.splice(0)
    const [first] = await added()
    await clean()

    await upload(bad).catch((e: unknown) => evidence.push(`Giao diện dừng lại: ${message(e)}`))
    await note('Qua giao diện')

    const fooled = await login(c, 'customerA')
    await fooled.context.addInitScript(disguise, okPhoto.buffer.length)
    await record(fooled, (p) => runAction(p, t, 'upload', { file: bad }))
      .catch((e: unknown) => evidence.push(`Giao diện dừng lại: ${message(e)}`))
    await note('Giao diện tưởng là ảnh PNG nhỏ')

    const withFile = async (file: TestFile) => {
      const left = [...goodForms]
      const all = []
      for (const r of good) all.push(await swapFile(r, file, takeForm(left, r)))
      return all
    }
    const control = await withFile(okPhoto)
    for (const { request } of control) await replay(request, customer, key).catch(() => {})
    const reached = control.some((x) => x.placed) && (await added()).some((o) => o.size > 0)
    if (!reached) evidence.push('Gửi lại yêu cầu với ảnh hợp lệ cũng không lưu được, nên không kết luận được')
    await clean()

    for (const { request: r } of await withFile(bad)) {
      await replay(r, customer, key)
        .then((x) => evidence.push(`Gửi lại ${r.method} ${new URL(r.url).pathname} với file thử: HTTP ${x.status}`))
        .catch((e: unknown) => evidence.push(`Gửi lại ${r.method} không được: ${message(e)}`))
    }
    await note('Gửi lại yêu cầu với file thử')

    // Same folder as the app uses, so that a rule about folders does not hide a missing rule about files.
    const folder = first?.name.includes('/') ? first.name.slice(0, first.name.lastIndexOf('/') + 1) : ''
    const direct = (file: TestFile) => supabaseFetch(c, `/storage/v1/object/${[t.bucket, ...`${folder}${file.name}`.split('/')].map(encodeURIComponent).join('/')}`, customer.accessToken, {
      method: 'POST', headers: { 'content-type': file.mimeType }, body: new Uint8Array(file.buffer),
    })
    await direct(okPhoto)
    if ((await added()).length === 0) evidence.push('Tải thẳng lên Storage: ảnh hợp lệ cũng bị từ chối')
    await clean()
    await direct(bad)
    await note('Tải thẳng lên Storage')
    return { harm, reached, legitWorks: first !== undefined, evidence }
  } finally {
    await clean()
  }
}

/** Runs in the page. Scripts see a small PNG; the browser still sends the real bytes and the real type. */
function disguise(size: number) {
  const name = Object.getOwnPropertyDescriptor(File.prototype, 'name')!.get!
  const wrap = (proto: object, key: string, fake: (file: File) => unknown) => {
    const real = Object.getOwnPropertyDescriptor(proto, key)!.get!
    Object.defineProperty(proto, key, {
      configurable: true,
      get(this: unknown) {
        const isTest = this instanceof File && String(name.call(this)).startsWith('TEST-')
        return isTest ? fake(this) : real.call(this)
      },
    })
  }
  wrap(File.prototype, 'name', (f) => String(name.call(f)).replace(/\.\w+$/, '.png'))
  wrap(Blob.prototype, 'type', () => 'image/png')
  wrap(Blob.prototype, 'size', () => size)
}

/** A form the page sent. Playwright cannot show the files in it, so the page reports the field names. */
interface SentForm {
  url: string
  /** null marks the field that holds the file. */
  fields: [string, string | null][]
}

/** Runs in the page. */
function reportForms() {
  const report = (url: string, body: unknown) => {
    if (!(body instanceof FormData)) return
    const fields = [...body].map(([name, v]) => [name, v instanceof Blob ? null : v])
    void (window as unknown as { petalForm(form: unknown): void }).petalForm({ url: new URL(url, location.href).href, fields })
  }
  const realFetch = window.fetch
  window.fetch = (input, init) => {
    report(input instanceof Request ? input.url : String(input), init?.body)
    return realFetch(input, init)
  }
  const { open, send } = XMLHttpRequest.prototype
  const urls = new WeakMap<XMLHttpRequest, string>()
  XMLHttpRequest.prototype.open = function (this: XMLHttpRequest, ...args: unknown[]) {
    urls.set(this, String(args[1]))
    return (open as (...a: unknown[]) => void).apply(this, args)
  }
  XMLHttpRequest.prototype.send = function (body) {
    report(urls.get(this) ?? '', body)
    return send.call(this, body)
  }
}

const isForm = (r: Recorded) => (r.headers['content-type'] ?? '').startsWith('multipart/form-data')

function takeForm(forms: SentForm[], r: Recorded): SentForm | undefined {
  const i = isForm(r) ? forms.findIndex((f) => f.url === r.url) : -1
  return i < 0 ? undefined : forms.splice(i, 1)[0]
}

/** Puts another file into a recorded upload. `placed` is false when this request did not carry the photo. */
async function swapFile(r: Recorded, file: TestFile, form?: SentForm): Promise<{ request: Recorded; placed: boolean }> {
  const text = (s: string) => s.replaceAll(okPhoto.name, file.name).replaceAll(okPhoto.mimeType, file.mimeType)
  const headers = Object.fromEntries(Object.entries(r.headers).map(([k, v]) => [k, text(v)]))
  const request = { ...r, url: text(r.url), headers }
  if (form) {
    const data = new FormData()
    const blob = new Blob([new Uint8Array(file.buffer)], { type: file.mimeType })
    for (const [name, value] of form.fields) value === null ? data.append(name, blob, file.name) : data.append(name, text(value))
    const built = new Response(data)
    headers['content-type'] = built.headers.get('content-type')!
    return { request: { ...request, body: Buffer.from(await built.arrayBuffer()) }, placed: form.fields.some(([, v]) => v === null) }
  }
  if (!r.body) {
    // Browsers do not reveal a file sent as the whole body, so a body that is missing here was the photo.
    const placed = r.method !== 'DELETE' && r.headers['content-length'] !== '0' && !isForm(r)
    return { request: { ...request, body: placed ? file.buffer : null }, placed }
  }
  // latin1 maps every byte to one character, so binary bodies survive the round trip.
  let body = r.body.toString('latin1')
  let placed = false
  for (const encoding of ['latin1', 'base64'] as const) {
    const parts = body.split(PNG.toString(encoding))
    placed ||= parts.length > 1
    body = parts.map(text).join(file.buffer.toString(encoding))
  }
  return { request: { ...request, body: Buffer.from(body, 'latin1') }, placed }
}
