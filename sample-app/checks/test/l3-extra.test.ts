import { expect, test } from 'vitest'
import { X1, X2, X3, X4, X5 } from '../src/extra.ts'
import { buildEvent, L3a, L3b } from '../src/lessons/l3.ts'
import { verdict } from './helpers.ts'

test.each([
  ['tin đường dẫn trang thành công', L3a, ['L3a'], 'CO_LOI'],
  ['không tin đường dẫn', L3a, [], 'CHUA_THAY'],
  ['webhook không kiểm tra chữ ký', L3b, ['L3b'], 'CO_LOI'],
  ['webhook kiểm tra chữ ký', L3b, [], 'CHUA_THAY'],
  ['sự kiện ký đúng cũng không có tác dụng', L3b, ['webhook-broken'], 'KHONG_RO'],
  ['X1 thanh toán đúng', X1, [], 'CHUA_THAY'],
  ['X1 webhook hỏng', X1, ['webhook-broken'], 'KHONG_RO'],
  ['X2 nhận sai số tiền', X2, ['X2'], 'CO_LOI'],
  ['X2 từ chối sai số tiền', X2, [], 'CHUA_THAY'],
  ['X3 không giới hạn', X3, ['X3'], 'CO_LOI'],
  ['X3 có giới hạn', X3, [], 'CHUA_THAY'],
  ['X4 link sống một ngày', X4, ['X4'], 'CO_LOI'],
  ['X4 link vẫn mở sau hạn', X4, ['X4-short'], 'CO_LOI'],
  ['X4 link hết hạn đúng lúc', X4, ['short-link'], 'CHUA_THAY'],
  ['X4 link mười phút', X4, [], 'CHUA_THAY'],
  ['X5 đổi được chủ lịch', X5, ['X5'], 'CO_LOI'],
  ['X5 không đổi được chủ', X5, [], 'CHUA_THAY'],
  ['A mất phiên đăng nhập', L3a, ['dead-customerA'], 'KHONG_RO'],
] as const)('%s', async (_name, check, flaws, want) => {
  const got = await verdict(check, { flaws: [...flaws] })
  expect(got.verdict, got.evidence).toBe(want)
})

test.each([['L3a', L3a], ['L3b', L3b], ['X1', X1], ['X2', X2], ['X3', X3], ['X4', X4], ['X5', X5]] as const)('%s ra KHONG_RO khi app hỏng', async (_n, check) => {
  expect((await verdict(check, { down: true })).verdict).toBe('KHONG_RO')
})

test('buildEvent đặt mã lịch, số tiền và mã sự kiện mới', () => {
  const template = { id: 'evt_1', data: { object: { amount_total: 5, payment_status: 'unpaid', metadata: {} } } }
  const make = () => JSON.parse(buildEvent(template, 'metadata.booking_id', '1042', 1000)) as { id: string; data: { object: object } }
  expect(make().data.object).toMatchObject({ amount_total: 1000, payment_status: 'paid', metadata: { booking_id: '1042' } })
  expect(make().id).not.toBe(make().id)
  expect(template.data.object.amount_total).toBe(5)
})
