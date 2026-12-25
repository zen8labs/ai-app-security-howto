import { expect, test } from 'vitest'
import { L7a, L7b } from '../src/lessons/l7.ts'
import { fixture, verdict } from './helpers.ts'

test.each([
  ['đoạn thử chạy trên máy người đọc', L7a, ['L7a'], 'CO_LOI'],
  ['đoạn thử chạy trong ghi chú của thợ', L7a, ['L7a-note'], 'CO_LOI'],
  ['đoạn thử hiện như chữ', L7a, [], 'CHUA_THAY'],
  ['từ khóa thoát khỏi bộ lọc', L7b, ['L7b'], 'CO_LOI'],
  ['từ khóa được xử lý như chữ', L7b, [], 'CHUA_THAY'],
  ['ô tìm khách hỏng', L7b, ['search-broken'], 'KHONG_RO'],
  ['bản gửi thẳng bị từ chối, chỉ bản đã làm sạch được lưu', L7a, ['escape-editor'], 'KHONG_RO'],
] as const)('%s', async (_name, check, flaws, want) => {
  const got = await verdict(check, { flaws: [...flaws] })
  expect(got.verdict, got.evidence).toBe(want)
})

test.each([['L7a', L7a], ['L7b', L7b]] as const)('%s ra KHONG_RO khi app hỏng', async (_n, check) => {
  expect((await verdict(check, { down: true })).verdict).toBe('KHONG_RO')
})

test('dọn đánh giá và ghi chú thử', async () => {
  const { fx } = await verdict(L7a, { flaws: ['L7a'] })
  expect(fx.state.reviews).toEqual(['Lovely <b>chrome</b> set'])
  expect(fx.state.notes).toEqual([])
})

test('ghi chú có sẵn của khách được trả về như cũ', async () => {
  const fx = await fixture({ flaws: ['note-column'] })
  fx.state.notes.push('Sensitive skin')
  await L7a(fx.ctx)
  expect(fx.state.notes).toEqual(['Sensitive skin'])
})
