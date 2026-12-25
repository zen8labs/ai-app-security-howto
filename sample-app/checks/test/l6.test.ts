import { expect, test } from 'vitest'
import { L6a, L6b, L6c } from '../src/lessons/l6.ts'
import { verdict } from './helpers.ts'

test.each([
  ['ảnh trong kho công khai', L6a, ['L6a'], 'CO_LOI'],
  ['ảnh trong kho riêng', L6a, [], 'CHUA_THAY'],
  ['giao diện chặn HTML nhưng Storage nhận', L6b, ['L6b'], 'CO_LOI'],
  ['giao diện chặn HTML nhưng API của app nhận', L6b, ['L6-server-only'], 'CO_LOI'],
  ['HTML bị từ chối ở mọi nơi', L6b, [], 'CHUA_THAY'],
  ['file 11 MB được lưu', L6c, ['L6c'], 'CO_LOI'],
  ['file 11 MB qua API của app', L6c, ['L6-server-only'], 'CO_LOI'],
  ['HTML gửi bằng form, chỉ giao diện chặn', L6b, ['L6-form'], 'CO_LOI'],
  ['file 11 MB gửi bằng form, chỉ giao diện chặn', L6c, ['L6-form'], 'CO_LOI'],
  ['file 11 MB bị từ chối', L6c, [], 'CHUA_THAY'],
  ['ảnh hợp lệ cũng không tải được, L6b', L6b, ['upload-broken'], 'KHONG_RO'],
  ['ảnh hợp lệ cũng không tải được, L6c', L6c, ['upload-broken'], 'KHONG_RO'],
  ['ảnh mở công khai nhưng sai loại nội dung', L6a, ['L6a', 'L6a-text'], 'CO_LOI'],
  ['giao diện giải mã ảnh trước khi gửi, server không chặn', L6b, ['L6-form', 'L6-decode'], 'CO_LOI'],
] as const)('%s', async (_name, check, flaws, want) => {
  const got = await verdict(check, { flaws: [...flaws] })
  expect(got.verdict, got.evidence).toBe(want)
})

test.each([['L6a', L6a], ['L6b', L6b]] as const)('%s ra KHONG_RO khi app hỏng', async (_n, check) => {
  expect((await verdict(check, { down: true })).verdict).toBe('KHONG_RO')
})

test('dọn file thử', async () => {
  const { fx } = await verdict(L6b, { flaws: ['L6b'] })
  expect(fx.state.objects.map((o) => o.name)).toEqual(['customerB/nail.png'])
})
