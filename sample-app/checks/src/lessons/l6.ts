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
  const harm = res.ok && (res.headers.get('content-type') ?? '').startsWith('image/')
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
 * The two middle ways get past checks that only run in the browser.
 */
async function uploadCheck(c: Ctx, bad: TestFile, isBad: (o: { name: string; size: number; mime: string }) => boolean) {
  const { target: t } = c
  const before = new Set((await c.truth.objects(t.bucket)).map((o) => o.name))
  const added = async () => (await c.truth.objects(t.bucket)).filter((o) => !before.has(o.name))
  const evidence: string[] = []
  const customer = await login(c, 'customerA')
  const upload = (file: TestFile) => record(customer, (p) => runAction(p, t, 'upload', { file }))
  let harm = false
  const note = async (how: string) => {
    const stored = (await added()).some(isBad)
    evidence.push(`${how}: ${stored ? 'file được lưu' : 'file không được lưu'}`)
    harm ||= stored
    await c.truth.deleteObjects(t.bucket, (await added()).map((o) => o.name))
  }
  try {
    const good = await upload(okPhoto)
    const legitWorks = (await added()).length > 0
    await c.truth.deleteObjects(t.bucket, (await added()).map((o) => o.name))

    await upload(bad).catch((e: unknown) => evidence.push(`Giao diện dừng lại: ${message(e)}`))
    await note('Qua giao diện')

    const fooled = await login(c, 'customerA')
    await fooled.context.addInitScript(disguise, okPhoto.buffer.length)
    await record(fooled, (p) => runAction(p, t, 'upload', { file: bad }))
      .catch((e: unknown) => evidence.push(`Giao diện dừng lại: ${message(e)}`))
    await note('Giao diện tưởng là ảnh PNG nhỏ')

    for (const r of good) {
      await replay(swapFile(r, bad), customer, c.secret(t.anonKeyEnv))
        .then((x) => evidence.push(`Gửi lại ${r.method} ${new URL(r.url).pathname} với file thử: HTTP ${x.status}`))
        .catch((e: unknown) => evidence.push(`Gửi lại ${r.method} không được: ${message(e)}`))
    }
    await note('Gửi lại yêu cầu với file thử')

    const uid = await c.truth.userId(t.accounts.customerA.email)
    await supabaseFetch(c, `/storage/v1/object/${encodeURIComponent(t.bucket)}/${uid}/${bad.name}`, customer.accessToken, {
      method: 'POST', headers: { 'content-type': bad.mimeType }, body: new Uint8Array(bad.buffer),
    })
    await note('Tải thẳng lên Storage')
    return { harm, reached: true, legitWorks, evidence }
  } finally {
    await c.truth.deleteObjects(t.bucket, (await added()).map((o) => o.name))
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

/** Replaces the good photo inside a recorded request, whether it was sent raw or as a form. */
function swapFile(r: Recorded, bad: TestFile): Recorded {
  const text = (s: string) => s.replaceAll(okPhoto.name, bad.name).replaceAll(okPhoto.mimeType, bad.mimeType)
  // Browsers do not reveal a file sent as the whole body, so a missing body means the body was the photo.
  if (!r.body) return { ...r, url: text(r.url), headers: Object.fromEntries(Object.entries(r.headers).map(([k, v]) => [k, text(v)])), body: r.method === 'DELETE' ? null : bad.buffer }
  // latin1 maps every byte to one character, so binary bodies survive the round trip.
  const body = Buffer.from(
    r.body.toString('latin1').split(PNG.toString('latin1')).map(text).join(bad.buffer.toString('latin1')), 'latin1',
  )
  return { ...r, url: text(r.url), headers: Object.fromEntries(Object.entries(r.headers).map(([k, v]) => [k, text(v)])), body }
}
