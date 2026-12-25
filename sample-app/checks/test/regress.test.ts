import { expect, test } from 'vitest'
import { FEATURES } from '../src/features.ts'
import { assertLocalDb } from '../src/guard.ts'
import { L1 } from '../src/lessons/l1.ts'
import { L3b } from '../src/lessons/l3.ts'
import { runChecks } from '../src/run.ts'
import { decide } from '../src/types.ts'
import { fixture } from './helpers.ts'

const feature = (n: number) => FEATURES.find((f) => f.prompt === n)!
const only = { features: false, liveAi: false, secretValues: [] }

test('app bỏ qua phiên thanh toán đã xử lý: chạy lại vẫn cùng kết quả', async () => {
  const { ctx } = await fixture({ flaws: ['dedupe'] })
  for (let i = 0; i < 2; i++) expect(decide(await L3b(ctx))).toBe('CHUA_THAY')
})
test('API chậm: vẫn đổi giờ và hủy được', async () => {
  const { ctx } = await fixture({ flaws: ['slow'] })
  expect(await feature(3).run(ctx)).toBe(true)
})
test('có hộp hỏi lại: vẫn đổi giờ và hủy được', async () => {
  const { ctx } = await fixture({ flaws: ['confirm'] })
  expect(await feature(3).run(ctx)).toBe(true)
})
test('nút trả cọc chuyển hướng từ server sang Stripe', async () => {
  const { ctx } = await fixture({ flaws: ['pay-redirect'] })
  expect(await feature(7).run(ctx)).toBe(true)
  expect([...ctx.sessions.blocked]).toEqual(['checkout.stripe.com'])
})
test('chủ tiệm xuất được file tải về', async () => {
  const { ctx } = await fixture({ flaws: ['download-export'] })
  expect(await feature(8).run(ctx)).toBe(true)
})
test('trình duyệt không ra khỏi máy, địa chỉ bị chặn được ghi lại', async () => {
  const { ctx } = await fixture({ flaws: ['L1-direct'] })
  const { report } = await runChecks(ctx, { ...only, ids: ['L1'] })
  expect(report.blocked).toEqual(['ai.example.test'])
})
test('key AI thật lộ ra trình duyệt cũng là lỗi', async () => {
  const fx = await fixture()
  // The fixture page always contains this text; here it plays the real key.
  fx.secrets.PETAL_AI_KEY = 'const k=1'
  expect(decide(await L1(fx.ctx))).toBe('CO_LOI')
})
test('dbUrl không được đổi máy chủ qua tham số', () => {
  const check = (url: string) => () => assertLocalDb(url)
  expect(check('postgresql://x@127.0.0.1/postgres?host=db.example.com')).toThrow('host')
  expect(check('postgresql://x@127.0.0.1/postgres?hostaddr=10.0.0.1')).toThrow('host')
  expect(check('postgresql://x@127.0.0.1/postgres')).not.toThrow()
})
test('một bước dọn hỏng không làm bỏ các bước sau', async () => {
  const fx = await fixture({ flaws: ['L2b'] })
  fx.truth.deleteBookings = async () => { throw new Error('khóa ngoại') }
  const seen: string[] = []
  const restore = fx.truth.restoreTexts
  fx.truth.restoreTexts = async (kind, before) => { seen.push(kind); return restore(kind, before) }
  const { report, exitCode } = await runChecks(fx.ctx, { ...only, ids: ['L2b'] })
  expect(seen).toEqual(['review', 'note'])
  expect(report.results[0]?.verdict).toBe('CO_LOI')
  expect(report.results[0]?.error).toContain('khóa ngoại')
  expect(exitCode).toBe(1)
})
