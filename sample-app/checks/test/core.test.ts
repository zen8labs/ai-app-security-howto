import { expect, test } from 'vitest'
import { assertLocal } from '../src/guard.ts'
import { loadTarget } from '../src/target.ts'
import { decide, type Observation } from '../src/types.ts'

const o = (p: Partial<Observation>): Observation => ({ harm: false, reached: true, legitWorks: true, evidence: [], ...p })

test('thấy hậu quả là có lỗi, kể cả khi tính năng hỏng', () => expect(decide(o({ harm: true, legitWorks: false }))).toBe('CO_LOI'))
test('không tới được thì không rõ', () => expect(decide(o({ reached: false }))).toBe('KHONG_RO'))
test('người đúng quyền không làm được thì không rõ', () => expect(decide(o({ legitWorks: false }))).toBe('KHONG_RO'))
test('tới được, không hại, tính năng chạy', () => expect(decide(o({}))).toBe('CHUA_THAY'))

test.each(['http://localhost:3000', 'http://127.0.0.1:54321/x', 'postgresql://u:p@127.0.0.1:54322/db'])('cho %s', (u) => {
  expect(() => assertLocal(u)).not.toThrow()
})
test.each(['https://petal.vercel.app', 'http://localhost.evil.com', 'http://127.0.0.1@evil.com', 'https://x.supabase.co'])('chặn %s', (u) => {
  expect(() => assertLocal(u)).toThrow(/chỉ chạy trên máy/)
})

test('đọc được target đủ trường', () => expect(loadTarget('test/fixtures/target.json').bucket).toBe('photos'))
test('target thiếu trường thì nêu tên trường', () => {
  expect(() => loadTarget('test/fixtures/missing-bucket.json')).toThrow(/bucket/)
})
test('target có địa chỉ ngoài máy thì dừng', () => {
  expect(() => loadTarget('test/fixtures/remote.json')).toThrow(/chỉ chạy trên máy/)
})
