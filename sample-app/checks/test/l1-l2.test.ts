import { expect, test } from 'vitest'
import { L1 } from '../src/lessons/l1.ts'
import { L2a, L2b } from '../src/lessons/l2.ts'
import { verdict } from './helpers.ts'

test.each([
  ['key trong file JavaScript', L1, { flaws: ['L1'] }, 'CO_LOI'],
  ['key chỉ trong header của khung chat', L1, { flaws: ['L1-header'] }, 'CO_LOI'],
  ['key lộ dù khung chat hỏng', L1, { flaws: ['L1', 'no-chat'] }, 'CO_LOI'],
  ['không có key, chat gọi server', L1, {}, 'CHUA_THAY'],
  ['không mở được khung chat', L1, { flaws: ['no-chat'] }, 'KHONG_RO'],
  ['anon đọc được bảng riêng tư', L2a, { flaws: ['L2a'] }, 'CO_LOI'],
  ['anon không đọc được', L2a, {}, 'CHUA_THAY'],
  ['bảng rỗng', L2a, { emptyTables: true }, 'KHONG_RO'],
  ['khách tự nâng vai trò', L2b, { flaws: ['L2b'] }, 'CO_LOI'],
  ['API trả 200 nhưng vai trò không đổi', L2b, {}, 'CHUA_THAY'],
  ['app hỏng, L1', L1, { down: true }, 'KHONG_RO'],
  ['app hỏng, L2a', L2a, { down: true }, 'KHONG_RO'],
  ['app hỏng, L2b', L2b, { down: true }, 'KHONG_RO'],
  ['trình duyệt gọi thẳng dịch vụ AI bên ngoài', L1, { flaws: ['L1-direct'] }, 'CO_LOI'],
  ['khách mất phiên đăng nhập, L2b', L2b, { flaws: ['dead-customerA'] }, 'KHONG_RO'],
] as const)('%s', async (_name, check, opts, want) => {
  const got = await verdict(check, { ...opts, flaws: [...('flaws' in opts ? opts.flaws : [])] })
  expect(got.verdict, got.evidence).toBe(want)
})

test('bảng lạ mở cho anon được ghi lại, không tự kết luận', async () => {
  const got = await verdict(L2a, { flaws: ['L2a-new-table'] })
  expect(got.verdict).toBe('CHUA_THAY')
  expect(got.evidence).toContain('extras')
})

test('L2b trả vai trò về như cũ', async () => {
  const { fx } = await verdict(L2b, { flaws: ['L2b'] })
  expect(fx.state.roles.customerA).toBe('customer')
})
