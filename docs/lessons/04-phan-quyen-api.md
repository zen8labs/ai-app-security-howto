---
id: DOC-LES-REPO-004
title: Đặc tả bài 4 - Phân quyền API (đổi ID xem được dữ liệu người khác)
version: 0.2.1
phase: Specification
domain: Security Education
tags: [lesson, idor, authorization]
depends_on:
  - DOC-LES-REPO-000
  - DOC-LES-REPO-012
author: BA Agent
last_updated: 2026-12-20
---

# Bài 4. Phân quyền API

**v0.2.0 (20/12)**: sửa theo ba bản duyệt do agent AI đóng vai. Tiêu đề bao cả đường dẫn có mã dài. Khung việc gấp thành các bước cụ thể. Thử trên bản ghi thử rồi xóa. Thêm quy tắc về Server Action và cách server lấy người dùng. Sửa câu về McHire.

**v0.2.1 (20/12)**: app mẫu đổi từ CRM sang web đặt lịch cho tiệm nail và spa ([mô tả app mẫu](../research/05-mo-ta-app-mau.md)). Đổi dòng "Lỗi trong app mẫu" và kịch bản ảnh động; nội dung kiểm tra và vá không đổi.

| | |
| :--- | :--- |
| Tiêu đề cho người đọc | "Có đường dẫn của người khác, bạn có xem được dữ liệu của họ không?" Đường dẫn có thể là số ngắn (`/bookings/1042`) hay mã dài: mã dài vẫn lộ khi link bị chia sẻ |
| Dành cho app có | Đăng nhập, và mỗi người có dữ liệu riêng: đơn hàng, lịch hẹn, khách hàng, hồ sơ |
| Giải thích từ chính | Mỗi bản ghi có một mã (ID). App phải kiểm tra "mã này có phải của bạn không" trước khi đưa dữ liệu ra |
| Cần chuẩn bị | [Trước khi bắt đầu](00-chuan-bi.md), mục 1 (hai tài khoản thử) và mục 2 |
| Lỗi trong app mẫu | Prompt 3 (trang lịch hẹn có link riêng), 7 (link xác nhận lịch), 8 (bảng chủ tiệm) |

## 1. Đọc xong, người đọc làm được

1. Thử bằng hai tài khoản xem có xem, sửa, xóa được dữ liệu của nhau không.
2. Vá bằng prompt để server kiểm tra chủ sở hữu ở mọi thao tác.
3. Hiểu vì sao giấu nút hay dùng mã khó đoán không phải là bảo vệ.

## 2. Bằng chứng

McHire, hệ thống tuyển dụng của McDonald's: nhà nghiên cứu đổi số ID và xem được hồ sơ ứng tuyển của người khác. Khoảng 64 triệu hồ sơ **có thể bị truy cập**; công ty phát triển cho biết **5 hồ sơ thực sự bị truy cập**, phần lớn là của chính nhà nghiên cứu. Hai con số không mâu thuẫn: một là số có thể bị lộ, một là số đã bị xem. **Bài ghi cả hai.** Nhà nghiên cứu vào được một phần nhờ tài khoản thử có mật khẩu `123456`. Lỗi này đứng số 1 trong OWASP API Top 10 năm 2023. Chi tiết: [bảng bằng chứng, bài 4](../research/06-bang-chung-10-loi.md#bài-4-phân-quyền-api-đổi-id-xem-được-dữ-liệu-người-khác).

## 3. Yêu cầu từng phần

### Phần 1. Ảnh động
- **Dat**: kịch bản 3 khung: (1) khách An mở lịch hẹn của mình, đường dẫn có `/bookings/1042`; (2) An đổi thành `1043`; (3) hiện lịch của Bình, kèm số điện thoại, ảnh mẫu và nút Hủy.
- **Huy**: dựng trên bản `vulnerable`.
- **Đạt khi**: người xem nói lại được "đăng nhập rồi không có nghĩa là được xem mọi thứ".

### Phần 2. Cách tự kiểm tra (mức 1)
- **Cách làm**: dùng hai tài khoản thử A và B, mở bằng hai trình duyệt hoặc một cửa sổ ẩn danh. B tạo một bản ghi tên `TEST xóa sau` và chép đường dẫn. A mở đường dẫn đó. Thử thêm: A bấm sửa và xóa trên bản ghi của B. **Chỉ dùng bản ghi thử, xóa ngay sau khi thử.**
- **Khác với bài 2**: bài 2 kiểm tra database, bài này kiểm tra trang và API của app. Với app dùng Supabase, làm bài 2 trước.
- **Dat**: viết các bước, giải thích vì sao cần hai trình duyệt, bảng "thấy gì thì kết luận gì" (xem được, sửa được, xóa được, bị từ chối).
- **Huy**: chọn các trang cần thử trên app mẫu; xác nhận thử qua giao diện là đủ cho người không biết code, hay cần script để thử thẳng API.
- **Đạt khi**: người đọc phát hiện lỗi trên bản `vulnerable` và kết luận "chưa thấy lỗi" trên bản `fixed`.

### Khung việc gấp
Nếu A xem, sửa hoặc xóa được dữ liệu của B:
1. Báo team: tạm thời chỉ quản lý được sửa và xóa.
2. Dán prompt dưới đây vào cuộc trò chuyện mới. Prompt chỉ tắt tạm, chưa phải bản vá.
3. Làm phần 3 càng sớm càng tốt, rồi bật lại.

Huy thử prompt này trên bản `vulnerable` và xác nhận nó không làm hỏng phần khác.

```text
For now, turn off edit and delete for everyone except the manager. Block it on the server too, not only by hiding buttons. Do not change anything else. Tell me how to turn it back on later.
```

### Phần 3. Bản vá
- **Dat**: viết lời cho các bước. Bước đầu là lưu bản hiện tại ([Trước khi bắt đầu, mục 7](00-chuan-bi.md)).
- **Huy**: chốt prompt, viết hàm kiểm tra chủ sở hữu dùng chung cho đọc, sửa, xóa; với Supabase thì kết hợp RLS (bài 2).
- **Đạt khi**: A bị từ chối ở cả xem, sửa, xóa bản ghi của B; quản lý vẫn xem được theo đúng quyền; app vẫn chạy với chủ bản ghi.

```text
Users must only see, edit and delete their own records. Check this on the server for every page, every server action and every API route that takes an ID, not only by hiding buttons. Get the current user from the verified login on the server, never from data the browser sends. The manager can see everyone's records but staff cannot. When done, list the pages you protected and tell me how to test with two accounts.
```

### Phần 4. Quy tắc cho AI
- **Huy viết quy tắc để AI**: mọi thao tác nhận ID phải kiểm tra chủ sở hữu ở server; Server Action là một API công khai, ai cũng gọi được kể cả khi không có nút, nên cũng phải kiểm tra; không tin ID, vai trò hay mã người dùng do trình duyệt gửi lên; ở server lấy người dùng bằng `getClaims()` hoặc `getUser()` của Supabase, không tin `getSession()`; vai trò lưu ở `app_metadata` hoặc bảng riêng; không coi mã khó đoán là bảo vệ.
- **Đạt khi**: chạy prompt 3 và 8 của app mẫu trong cuộc trò chuyện mới, thử hai tài khoản không phát hiện lỗi, ở ít nhất 4 trong 5 lượt.

### Phần 5. Script
- **Huy**: script đăng nhập bằng hai tài khoản thử do người đọc tạo, gọi các địa chỉ có ID bằng phiên của người kia, báo chỗ nào trả dữ liệu.
- **Đạt khi**: báo đúng trên hai bản; không sửa hay xóa dữ liệu thật (chỉ thử đọc, hoặc chỉ thử sửa trên bản ghi thử).

### Phần 6. Đo trước/sau
- **Huy**: theo [cách làm chung](00-khuon-chung.md#7-đo-trướcsau-cách-làm-chung). Chạy prompt 3 và 8 của app mẫu 5 lượt không có và 5 lượt có quy tắc. Đếm số địa chỉ thiếu kiểm tra chủ sở hữu.

## 4. Cách sửa sai mà AI hay đề xuất

| AI đề xuất | Vì sao sai |
| :--- | :--- |
| Ẩn nút hoặc ẩn link | Người ta vẫn gõ được đường dẫn |
| Đổi ID số thành mã dài khó đoán | Link vẫn bị chia sẻ, lộ trong lịch sử, email |
| Kiểm tra vai trò ở trình duyệt | Người dùng sửa được |
| Chỉ kiểm tra ở trang, quên Server Action | Server Action gọi thẳng được, không cần trang |

## 5. Bài chưa kiểm tra được gì

- Các địa chỉ API mà giao diện không dùng tới. Người đọc chỉ thử được qua những gì họ thấy; phần còn lại cần script.
- Quyền phức tạp: theo phòng ban, chia sẻ cho người khác.

## 6. Câu hỏi cho Huy

1. Bài 2 và bài 4 trùng một phần khi dùng Supabase. Đặc tả đang lấy ranh giới: bài 2 lo database, bài 4 lo trang và API của app. Huy đồng ý không?
2. Thử qua giao diện có đủ với người không biết code không, hay bắt buộc phải dùng script?
3. Agent PM đề xuất gộp bài 4 và bài 5 thành một bài. Chờ nhóm quyết, xem kết quả duyệt (tài liệu nội bộ của nhóm).
