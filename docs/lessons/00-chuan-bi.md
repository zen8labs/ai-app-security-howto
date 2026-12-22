---
id: DOC-LES-REPO-012
title: Đặc tả trang "Trước khi bắt đầu" và bảng từ khó
version: 0.1.0
phase: Specification
domain: Security Education
tags: [lesson, setup, glossary]
depends_on:
  - DOC-LES-REPO-000
author: BA Agent
last_updated: 2026-12-20
---

# Trang "Trước khi bắt đầu" (dùng chung cho 10 bài)

**Vì sao có trang này**: agent đóng vai người vibecode bị kẹt ở cùng những chỗ trong nhiều bài: tạo hai tài khoản thử, mở công cụ của trình duyệt, tìm trang Supabase, và không biết làm gì khi app hỏng sau khi vá. Gom các việc đó vào một trang. Mỗi bài chỉ cần một dòng: "Cần chuẩn bị: mục 1, 3 của trang Trước khi bắt đầu".

**Dat** viết lời. **Huy** xác nhận phím tắt, tên menu và chụp ảnh trên Mac và Windows.

## 1. Hai tài khoản thử

- Tạo hai tài khoản chỉ dùng để thử, gọi là A và B. Nếu app có vai trò quản lý, tạo thêm một tài khoản quản lý thử.
- Mẹo với Gmail: `ten+a@gmail.com` và `ten+b@gmail.com` đều gửi thư về hộp thư `ten@gmail.com`, nên không phải tạo email mới. Huy xác nhận app mẫu nhận được kiểu địa chỉ này.
- **Chỉ thử trên bản ghi thử**: tạo khách hàng, ghi chú hoặc file có tên bắt đầu bằng `TEST`, và **xóa ngay sau khi thử**. Không thử trên dữ liệu của khách thật.

## 2. Cửa sổ ẩn danh

Cửa sổ ẩn danh giống "một người lạ chưa đăng nhập". Chrome: `Cmd+Shift+N` (Mac), `Ctrl+Shift+N` (Windows).

## 3. Công cụ của trình duyệt (DevTools)

| Việc | Mac | Windows |
| :--- | :--- | :--- |
| Mở DevTools | `Cmd+Option+I` | `F12` |
| Tìm trong mọi file trang đã tải (tab Sources) | `Cmd+Option+F` | `Ctrl+Shift+F` |
| Tìm trong các yêu cầu trang gửi đi và nhận về (tab Network) | Bấm biểu tượng kính lúp trong tab Network | Như Mac |

**Cảnh báo phải có trong trang**: `Cmd+F` hay `Ctrl+F` thường chỉ tìm trong chữ đang hiện trên trang, không tìm trong code. Dùng nó để tìm key sẽ cho kết quả "không thấy" dù key đang lộ.

## 4. Tìm đúng project Supabase

1. Mở app trên Chrome, mở DevTools, vào tab Network, tải lại trang.
2. Tìm một yêu cầu tới địa chỉ có dạng `xxxx.supabase.co`. Phần `xxxx` là mã project của app.
3. Vào trang quản lý Supabase, chọn project có cùng mã đó.

Không có địa chỉ nào như vậy thì app có thể không dùng Supabase: bỏ qua bài 2 và phần Supabase của bài 6.

## 5. Dán prompt ở đâu

- Dán vào ô chat của công cụ bạn dùng để làm app (Claude Code, Cursor, v0, Lovable...).
- Prompt **kiểm tra** thì mở cuộc trò chuyện mới, để AI không bị ảnh hưởng bởi những gì vừa làm.
- Chữ trong `[ngoặc vuông]` là chỗ bạn tự điền trước khi dán.

## 6. Hai việc không bao giờ làm

1. **Không dán key vào khung chat.** Mọi thứ trong khung chat được gửi tới nhà cung cấp AI.
2. **Không nhờ AI mở hay in file chứa key** (`.env`, `.env.local`). Khi AI mở file, cả key bị gửi đi. Cần xem key thì tự mở file đó trong trình soạn thảo.

## 7. Trước khi vá, và khi app hỏng sau khi vá

Mục này áp dụng cho phần 3 của mọi bài.

**Trước khi vá**
1. Lưu lại bản hiện tại. Nếu dùng git, nhờ AI: `Commit all my current changes with the message "before security fix". Do not change any code.` Nếu không dùng git, Huy chỉ cách lưu tương đương cho từng công cụ.
2. Vá vào lúc ít người dùng, và báo team trước: app có thể tạm hỏng vài phút.

**App hỏng sau khi vá**
1. Không đồng ý khi AI đề xuất "tắt bảo mật cho app chạy được". Mỗi bài có bảng "cách sửa sai mà AI hay đề xuất" để đối chiếu.
2. Dán lỗi cho AI kèm câu: `Fix this error without turning off the security change you just made.`
3. Vẫn không được thì quay về bản đã lưu: `Go back to the commit "before security fix".` Rồi nhờ người có chuyên môn xem.

Huy xác nhận: nút "quay lại" (checkpoint) của Claude Code chỉ hoàn tác file AI sửa, không hoàn tác thay đổi trong database hay trên trang quản lý của dịch vụ. Trang này phải nói rõ điều đó.

## 8. Bảng từ khó

Mỗi bài vẫn giải thích từ chính ngay lần đầu dùng. Bảng này để tra lại.

| Từ | Giải thích một câu |
| :--- | :--- |
| Trình duyệt | Chrome, Safari... trên máy người dùng. Mọi thứ gửi xuống trình duyệt, ai cũng xem được |
| Server | Máy chạy code của app ở chỗ người dùng không xem được, ví dụ Vercel |
| API | Cửa để app và dịch vụ gửi yêu cầu cho nhau |
| API key | Mật khẩu để app dùng một dịch vụ, thường bằng tiền của bạn |
| `.env`, `.env.local` | File chứa key của app. Không được đưa lên GitHub |
| Deploy lại (redeploy) | Đưa app lên lại để thay đổi có hiệu lực. Đổi key trên Vercel phải deploy lại |
| Database | Nơi app lưu dữ liệu, giống một tủ nhiều ngăn |
| Bucket | Kho chứa file trong Supabase Storage |
| Webhook | Tin nhắn một dịch vụ (ví dụ Stripe) tự gửi cho app khi có việc xảy ra |
| Gói (package), npm | Món đồ làm sẵn mà app tải về để dùng; npm là chợ lớn nhất cho các gói này |
| `package.json` | Danh sách các gói app đang dùng |
| Terminal | Cửa sổ gõ lệnh. Một số công cụ AI chạy lệnh ở đây thay bạn |
| git, commit | Cách lưu lại từng phiên bản code. Mỗi lần lưu là một commit |
| MCP | Cách nối AI với công cụ khác như Slack, GitHub, database. Nối càng nhiều, AI làm được càng nhiều việc |
| Chế độ chạy | Cài đặt quyết định AI được tự làm gì mà không hỏi bạn. Claude Code gọi là permission mode; Cursor gọi là Run Mode (Huy xác nhận tên hiện tại) |
| Sandbox | "Phòng kín" giới hạn những gì lệnh do AI chạy được đụng tới |
| localhost | App đang chạy trên chính máy của bạn, người ngoài không vào được |

## 9. Đạt khi

- Người không biết code làm được mục 1 đến 4 trên máy của mình mà không cần hỏi.
- Đủ ảnh chụp cho Mac và Windows ở mục 2, 3, 4.
