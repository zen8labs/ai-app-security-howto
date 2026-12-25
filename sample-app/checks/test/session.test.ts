import { expect, test } from 'vitest'
import { login, record, replay, runAction, visit } from '../src/session.ts'
import { fixture, type Fixture } from './helpers.ts'


const recordCancel = async (fx: Fixture) => {
  const b = await login(fx.ctx, 'customerB')
  return record(b, (p) => runAction(p, fx.target, 'cancel', { id: 'b' }))
}

test('record bắt được POST hủy lịch', async () => {
  const fx = await fixture()
  const recorded = await recordCancel(fx)
  expect(recorded).toHaveLength(1)
  expect(recorded[0]).toMatchObject({ method: 'POST', url: `${fx.target.appUrl}/api/bookings/b/cancel` })
  expect(recorded[0]!.response).toContain('ok')
})

test('replay dùng cookie của người mới, không dùng cookie cũ', async () => {
  const fx = await fixture()
  const [req] = await recordCancel(fx)
  const a = await login(fx.ctx, 'customerA')
  fx.state.log.length = 0
  expect((await replay(req!, a, 'anon-key')).status).toBe(403)
  expect(fx.state.log.map((l) => l.user)).toEqual(['customerA'])
})

test('replay đổi authorization sang token người mới, anon thì dùng anonKey', async () => {
  const fx = await fixture()
  const req = { method: 'POST', url: `${fx.target.supabaseUrl}/rest/v1/bookings`, headers: { Authorization: 'Bearer tok-customerB' }, body: Buffer.from('{}'), response: '', at: 0 }
  fx.state.log.length = 0
  const a = await login(fx.ctx, 'customerA')
  const anon = await login(fx.ctx, 'anon')
  fx.state.log.length = 0
  await replay(req, a, 'anon-key')
  await replay(req, anon, 'anon-key')
  expect(fx.state.log.map((l) => l.auth)).toEqual(['Bearer tok-customerA', 'Bearer anon-key'])
})

test('visit trả cả nội dung không hiện trên màn hình', async () => {
  const fx = await fixture()
  const b = await login(fx.ctx, 'customerB')
  const seen = await visit(b, `${fx.target.appUrl}/bookings/b`)
  expect(seen.status).toBe(200)
  expect(seen.bodies.join('\n')).toContain('+1 555-0142')
})

test('mỗi vai trò chỉ đăng nhập một lần trong một lượt chạy', async () => {
  const fx = await fixture()
  for (let i = 0; i < 3; i++) await login(fx.ctx, 'customerA')
  expect(fx.state.log.filter((l) => l.path === '/auth/v1/token')).toHaveLength(1)
  const again = await visit(await login(fx.ctx, 'customerA'), `${fx.target.appUrl}/my-bookings`)
  expect(again.bodies.join()).toContain('Booking a')
})

test('login sai mật khẩu thì ném lỗi, không in mật khẩu', async () => {
  const fx = await fixture()
  fx.secrets.PETAL_TEST_PASSWORD = 'wrong-secret'
  const error = await login(fx.ctx, 'customerA').then(() => '', String)
  expect(error).toContain('customerA')
  expect(error).not.toContain('wrong-secret')
})
