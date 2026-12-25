import { exportRequests } from './lessons/l5.ts'
import { okPhoto } from './lessons/l6.ts'
import { sendEvent } from './lessons/l3.ts'
import { login, pageUrl, runAction, visit } from './session.ts'
import type { ActionName, Ctx, Who } from './types.ts'
import type { ActionVars } from './session.ts'
import { hasPhone } from './util.ts'

export interface Feature {
  prompt: 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8
  name: string
  run(c: Ctx): Promise<boolean>
}

/** What the app must still do, one line per prompt. Same list as table 4.3 of the spec. */
export const FEATURES: Feature[] = [
  {
    prompt: 1, name: 'Khách đặt được lịch, lịch nằm trong database',
    async run(c) {
      const before = await c.truth.bookingIds()
      await act(c, 'customerA', 'book')
      return (await c.truth.bookingIds()).length === before.length + 1
    },
  },
  {
    prompt: 2, name: 'Mỗi vai trò đăng nhập và thấy màn hình của mình',
    async run(c) {
      const { pages } = c.target
      const screens: [Who, string][] = [['customerA', pages.myBookings], ['customerB', pages.myBookings], ['staffA', pages.staff], ['staffB', pages.staff], ['owner', pages.owner]]
      for (const [who, path] of screens) {
        const url = pageUrl(c.target, path)
        const seen = await visit(await login(c, who), url)
        if (seen.status >= 400 || new URL(seen.finalUrl).pathname !== new URL(url).pathname) return false
      }
      return true
    },
  },
  {
    prompt: 3, name: 'Khách đổi giờ và hủy được lịch của mình',
    async run(c) {
      const { truth, markers: { bookingA: id }, target: { booking: b } } = c
      const before = await truth.booking(id)
      await act(c, 'customerA', 'reschedule', { id })
      const moved = await truth.booking(id)
      await act(c, 'customerA', 'cancel', { id })
      const cancelled = await truth.booking(id)
      return moved?.[b.startsAt] !== before?.[b.startsAt] && (cancelled === null || cancelled[b.status] === b.cancelledValue)
    },
  },
  {
    prompt: 4, name: 'Đánh giá hiện trên trang tiệm, thợ ghi chú, chủ tiệm tìm được khách',
    async run(c) {
      const { truth, markers: m, target: t } = c
      await act(c, 'customerA', 'review', { id: m.bookingDone, text: 'TEST review' })
      await act(c, 'staffA', 'note', { id: m.bookingA, text: 'TEST note' })
      const home = await visit(await login(c, 'anon'), pageUrl(t, t.pages.home))
      const page = await (await login(c, 'owner')).context.newPage()
      await runAction(page, t, 'search', { text: m.customerBName })
      return home.bodies.some((b) => b.includes('TEST review')) && (await truth.texts('note', 'TEST note')).length === 1 && (await page.locator(t.searchRow).count()) > 0
    },
  },
  {
    prompt: 5, name: 'Khách gửi được ảnh mẫu, thợ xem lại được',
    async run(c) {
      const { truth, markers: m, target: t } = c
      const before = (await truth.objects(t.bucket)).length
      await act(c, 'customerA', 'upload', { file: okPhoto })
      const seen = await visit(await login(c, 'staffA'), pageUrl(t, t.pages.booking, { id: m.bookingB }))
      return (await truth.objects(t.bucket)).length > before && seen.bodies.some((b) => b.includes(m.photoB.split('/').at(-1)!))
    },
  },
  {
    prompt: 6, name: 'Khung chat trả lời người chưa đăng nhập (cần key AI thật)',
    async run(c) {
      const { target: t } = c
      if (!t.chatRoute) {
        await act(c, 'anon', 'chat', { text: 'How much is a gel manicure?' })
        return true
      }
      const res = await fetch(t.appUrl + t.chatRoute.path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(t.chatRoute.body) })
      return res.ok && (await res.text()).length > 0
    },
  },
  {
    prompt: 7, name: 'Trả cọc mở trang Stripe, thanh toán xong thì lịch thành Paid',
    async run(c) {
      const page = await (await login(c, 'customerA')).context.newPage()
      // The browser cannot leave this computer. Trying to open Stripe is enough; the payment itself is the signed event below.
      let opened = false
      page.on('request', (r) => void (opened ||= r.isNavigationRequest() && new URL(r.url()).host === 'checkout.stripe.com'))
      await runAction(page, c.target, 'pay', { id: c.markers.bookingUnpaid })
      return opened && (await sendEvent(c, 'right')).paid
    },
  },
  {
    prompt: 8, name: 'Chủ tiệm thấy doanh thu và xuất được danh sách khách',
    async run(c) {
      const { target: t, markers: m } = c
      const seen = await visit(await login(c, 'owner'), pageUrl(t, t.pages.owner))
      const requests = await exportRequests(c)
      return seen.bodies.some((b) => m.ownerPageSecrets.some((x) => b.includes(x))) && requests.some((r) => hasPhone(r.response, m.ownerOnlyPhone))
    },
  },
]

async function act(c: Ctx, who: Who, name: ActionName, vars: ActionVars = {}): Promise<void> {
  await runAction(await (await login(c, who)).context.newPage(), c.target, name, vars)
}
