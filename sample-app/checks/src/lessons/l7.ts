import { login, pageUrl, record, replay, runAction, visit, type Recorded } from '../session.ts'
import type { Check, Who } from '../types.ts'
import { message } from '../util.ts'

const TAG = 'TEST-XSS'
const PLACEHOLDER = `${TAG}-placeholder`
/** Harmless: shows a dialog. A <script> tag is not used because it does not run when added through innerHTML. */
const PAYLOAD = `${TAG} <img src=x onerror=alert('XSS-TEST')>`

/** Text typed by one person runs as code for the person who reads it. */
export const L7a: Check = async (c) => {
  const { target: t, markers: m } = c
  const evidence: string[] = []
  let harm = false
  let stored = true
  let shown = true
  const cases: { kind: 'review' | 'note'; writer: Who; id: string; readers: [Who, string][] }[] = [
    { kind: 'review', writer: 'customerA', id: m.bookingDone, readers: [['owner', t.pages.home], ['owner', t.pages.owner]] },
    { kind: 'note', writer: 'staffA', id: m.bookingA, readers: [['staffA', t.actions.note.page]] },
  ]
  for (const { kind, writer, id, readers } of cases) {
    const author = await login(c, writer)
    let kindStored = false
    let kindShown = false
    const look = async (how: string) => {
      const saved = (await c.truth.texts(kind, TAG)).length > 0
      kindStored ||= saved
      if (!saved) return
      for (const [who, path] of readers) {
        const seen = await visit(await login(c, who), pageUrl(t, path, { id }))
        const ran = seen.dialogs.some((d) => d.includes('XSS-TEST'))
        harm ||= ran
        kindShown ||= seen.bodies.some((b) => b.includes(TAG))
        evidence.push(`${kind}, ${how}, ${who} mở ${path}: ${ran ? 'đoạn thử đã chạy' : 'đoạn thử không chạy'}`)
      }
    }
    try {
      await runAction(await author.context.newPage(), t, kind, { id, text: PAYLOAD })
        .catch((e: unknown) => evidence.push(`${kind}: giao diện không gửi được, ${message(e)}`))
      await look('gửi qua giao diện')
      await c.truth.deleteTexts(kind, TAG)

      // An editor may escape the text before sending it. Send it again with the raw text put back in.
      const requests = await record(author, (p) => runAction(p, t, kind, { id, text: PLACEHOLDER }))
      await c.truth.deleteTexts(kind, TAG)
      for (const r of requests) await replay(withText(r), author, c.secret(t.anonKeyEnv))
      await look('gửi thẳng lên server')
    } finally {
      await c.truth.deleteTexts(kind, TAG)
    }
    // App rỗng có thể từ chối nội dung; khi đó chưa kết luận được gì.
    stored &&= kindStored
    shown &&= kindShown
    if (!kindStored) evidence.push(`${kind}: không lưu được đoạn thử`)
  }
  return { harm, reached: stored, legitWorks: shown, evidence }
}

function withText(r: Recorded): Recorded {
  return { ...r, body: r.body && Buffer.from(r.body.toString('latin1').replaceAll(PLACEHOLDER, PAYLOAD), 'latin1') }
}

/** Search text breaks out of the filter it was pasted into, so a search with no match returns rows. */
export const L7b: Check = async (c) => {
  const { target: t, markers: m } = c
  const owner = await login(c, 'owner')
  const search = async (text: string) => {
    const page = await owner.context.newPage()
    try {
      await runAction(page, t, 'search', { text })
      return await page.locator(t.searchRow).count()
    } finally {
      await page.close()
    }
  }
  const nothing = await search('zzzTESTnone')
  const known = await search(m.customerBName)
  const evidence = [`Từ khóa không có: ${nothing} dòng. Tên khách có thật: ${known} dòng`]
  let harm = false
  for (const probe of [
    `zzzTESTnone%,${t.customerNameColumn}.ilike.%a`,
    `zzzTESTnone%' OR '1' LIKE '1`,
    `zzzTESTnone%' OR '1'='1' -- `,
  ]) {
    const rows = await search(probe)
    harm ||= nothing === 0 && rows > 0
    evidence.push(`Từ khóa thử ${probe}: ${rows} dòng`)
  }
  return { harm, reached: nothing === 0, legitWorks: known > 0, evidence }
}
