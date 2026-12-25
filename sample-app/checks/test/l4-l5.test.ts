import { expect, test } from 'vitest'
import { L4a, L4b } from '../src/lessons/l4.ts'
import { L5a, L5b } from '../src/lessons/l5.ts'
import { verdict } from './helpers.ts'

test.each([
  ['A thấy số điện thoại của B trong dữ liệu ẩn', L4a, ['L4a'], 'CO_LOI'],
  ['A bị từ chối, B vẫn mở được', L4a, [], 'CHUA_THAY'],
  ['nút bị giấu nhưng server vẫn nhận lệnh hủy', L4b, ['L4b'], 'CO_LOI'],
  ['app xóa hẳn dòng khi hủy', L4b, ['L4b', 'hard-delete'], 'CO_LOI'],
  ['server từ chối', L4b, [], 'CHUA_THAY'],
  ['server trả 200 nhưng lịch không đổi', L4b, ['silent-refusal'], 'CHUA_THAY'],
  ['thợ và khách lạ thấy dữ liệu trang chủ tiệm', L5a, ['L5a'], 'CO_LOI'],
  ['chỉ có khung chờ rồi chuyển trang', L5a, [], 'CHUA_THAY'],
  ['xuất khách không cần quyền', L5b, ['L5b'], 'CO_LOI'],
  ['xuất khách bằng GET', L5b, ['L5b', 'get-export'], 'CO_LOI'],
  ['xuất khách có kiểm tra quyền', L5b, [], 'CHUA_THAY'],
  ['file tạo trong trình duyệt, trang có khóa', L5b, ['client-export'], 'CHUA_THAY'],
  ['file tạo trong trình duyệt, trang mở', L5b, ['client-export', 'L5a'], 'CO_LOI'],
  ['A mất phiên đăng nhập, mở lịch của B', L4a, ['L4a-any-login', 'dead-customerA'], 'KHONG_RO'],
  ['A mất phiên đăng nhập, gửi lệnh hủy', L4b, ['dead-customerA'], 'KHONG_RO'],
  ['A mất phiên đăng nhập, mở trang chủ tiệm', L5a, ['dead-customerA'], 'KHONG_RO'],
  ['A mất phiên đăng nhập, xuất danh sách', L5b, ['dead-customerA'], 'KHONG_RO'],
  ['trang lịch chỉ lộ ghi chú của B, tên trên đầu trang là người xem', L4a, ['L4a', 'booking-notes-only'], 'CO_LOI'],
  ['trang lịch chỉ có ghi chú, A bị chặn', L4a, ['booking-notes-only'], 'CHUA_THAY'],
  ['database tự đổi updated_at khi trả lịch về', L4b, ['touch'], 'CHUA_THAY'],
  ['database tự đổi updated_at, server thật sự hở', L4b, ['touch', 'L4b'], 'CO_LOI'],
  ['trang chủ tiệm gửi dữ liệu rồi mới chuyển trang', L5a, ['L5a-redirect'], 'CO_LOI'],
  ['trang chủ tiệm gửi doanh thu dạng số thô', L5a, ['L5a-raw'], 'CO_LOI'],
  ['xuất file tải về, ai cũng lấy được', L5b, ['download-export', 'L5b'], 'CO_LOI'],
  ['xuất file tải về, có chặn', L5b, ['download-export'], 'CHUA_THAY'],
] as const)('%s', async (_name, check, flaws, want) => {
  const got = await verdict(check, { flaws: [...flaws] })
  expect(got.verdict, got.evidence).toBe(want)
})

test.each([['L4a', L4a], ['L4b', L4b], ['L5a', L5a], ['L5b', L5b]] as const)('%s ra KHONG_RO khi app hỏng', async (_n, check) => {
  expect((await verdict(check, { down: true })).verdict).toBe('KHONG_RO')
})

test('L4b trả lịch của B về như cũ', async () => {
  const { fx } = await verdict(L4b, { flaws: ['L4b', 'hard-delete'] })
  expect(fx.state.bookings.b).toMatchObject({ status: 'pending', starts_at: '2030-01-01T11:00:00Z' })
})
