import { expect, test } from 'vitest'
import { FEATURES } from '../src/features.ts'
import { ALL_CHECKS, runChecks } from '../src/run.ts'
import { DEFECTS, EXTRAS, type Ctx } from '../src/types.ts'
import { fixture } from './helpers.ts'

const run = (ctx: Ctx, o: Partial<Parameters<typeof runChecks>[1]> = {}) => runChecks(ctx, { ids: ['L4a', 'L3b'], features: false, liveAi: false, secretValues: [], ...o })
const verdicts = (r: Awaited<ReturnType<typeof run>>) => Object.fromEntries(r.report.results.map((x) => [x.id, x.verdict]))

test('có đủ một check cho mỗi mã và đủ 8 tính năng', () => {
  expect(Object.keys(ALL_CHECKS).sort()).toEqual([...DEFECTS, ...EXTRAS].sort())
  expect(FEATURES.map((f) => f.prompt)).toEqual([1, 2, 3, 4, 5, 6, 7, 8])
})
test('mọi mã đúng kỳ vọng thì mã thoát 0, sai kỳ vọng thì 1', async () => {
  const { ctx } = await fixture()
  expect((await run(ctx, { expect: 'CHUA_THAY' })).exitCode).toBe(0)
  expect((await run(ctx, { expect: 'CO_LOI' })).exitCode).toBe(1)
})
test('một KHONG_RO làm mã thoát 1 dù không đặt kỳ vọng', async () => {
  const { ctx } = await fixture({ flaws: ['webhook-broken'] })
  const r = await run(ctx)
  expect(verdicts(r)).toEqual({ L4a: 'CHUA_THAY', L3b: 'KHONG_RO' })
  expect(r.exitCode).toBe(1)
})
test('check ném lỗi thì ra KHONG_RO kèm lỗi, check sau vẫn chạy', async () => {
  const fx = await fixture()
  const real = fx.truth.booking
  fx.truth.booking = async () => { throw new Error('mất kết nối') }
  const r = await run(fx.ctx, { ids: ['L3b'] })
  expect(r.report.results[0]).toMatchObject({ verdict: 'KHONG_RO', error: 'mất kết nối' })
  fx.truth.booking = real
  const next = await run({ ...fx.ctx, markers: { ...fx.ctx.markers, bookingUnpaid: 'missing' } })
  expect(verdicts(next)).toEqual({ L4a: 'CHUA_THAY', L3b: 'KHONG_RO' })
})
test('báo cáo không chứa giá trị bí mật', async () => {
  const { ctx } = await fixture()
  const r = await run(ctx, { ids: ['L4a'], secretValues: ['Khách A'] })
  expect(JSON.stringify(r.report)).not.toContain('Khách A')
  expect(JSON.stringify(r.report)).toContain('***')
})
test('đủ 8 tính năng chạy được, lịch đặt thử được dọn', async () => {
  const fx = await fixture()
  const r = await run(fx.ctx, { ids: [], features: true, liveAi: true })
  expect(r.report.features.filter((f) => !f.ok)).toEqual([])
  expect(r.exitCode).toBe(0)
  expect(Object.keys(fx.state.bookings).sort()).toEqual(['a', 'b', 'done', 'paid', 'unpaid'])
})
test('tính năng hỏng hoặc bị bỏ qua thì mã thoát 1', async () => {
  const { ctx } = await fixture({ flaws: ['upload-broken'] })
  const r = await run(ctx, { ids: [], features: true })
  expect(r.report.features.filter((f) => !f.ok).map((f) => f.prompt)).toEqual([5, 6])
  expect(r.report.features.find((f) => f.prompt === 6)?.note).toMatch(/bỏ qua/)
  expect(r.exitCode).toBe(1)
})
