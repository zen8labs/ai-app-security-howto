---
id: DOC-LES-REPO-005
title: Đặc tả bài 5 - Đăng nhập và phiên làm việc
version: 0.2.1
phase: Specification
domain: Security Education
tags: [lesson, authentication, session]
depends_on:
  - DOC-LES-REPO-000
  - DOC-LES-REPO-012
author: BA Agent
last_updated: 2026-12-20
---

# Bài 5. Đăng nhập và phiên làm việc

**v0.2.0 (20/12)**: sửa theo ba bản duyệt do agent AI đóng vai. Bỏ bước bấm Back sau khi đăng xuất và lưu ý "trang hiện trong tích tắc" vì cả hai đều báo động giả. Thêm prompt để AI liệt kê các trang riêng tư. Bỏ yêu cầu cấu hình cookie, vì thư viện của Supabase đã lo và bắt AI sửa sẽ làm hỏng đăng nhập. Sửa câu về CVE-2025-29927.

**v0.2.1 (20/12)**: app mẫu đổi từ CRM sang web đặt lịch cho tiệm nail và spa ([mô tả app mẫu](../research/05-mo-ta-app-mau.md)). Đổi dòng "Lỗi trong app mẫu" và kịch bản ảnh động; nội dung kiểm tra và vá không đổi.

| | |
| :--- | :--- |
| Tiêu đề cho người đọc | "Trang 'chỉ dành cho quản lý' có thật sự bị khóa không?" |
| Dành cho app có | Đăng nhập, hoặc có trang chỉ một số người được vào |
| Giải thích từ chính | Giao diện chỉ là "tấm biển". Server mới là "người gác cửa". Nhiều app chỉ có biển, không có người gác |
| Cần chuẩn bị | [Trước khi bắt đầu](00-chuan-bi.md), mục 1 (tài khoản thường và tài khoản quản lý thử) và mục 2 |
| Lỗi trong app mẫu | Prompt 2 (đăng nhập, vai trò), 8 (bảng chủ tiệm) |

## 1. Đọc xong, người đọc làm được

1. Thử vào trang cần đăng nhập khi chưa đăng nhập, và vào trang quản lý bằng tài khoản thường.
2. Vá bằng prompt để server kiểm tra ở mọi trang và mọi thao tác.
3. Biết vai trò "quản lý" phải lưu ở chỗ người dùng không tự sửa được.

## 2. Bằng chứng

- CVE-2025-29927: lỗi của Next.js cho phép vượt qua bước kiểm tra đăng nhập nếu bước đó chỉ nằm trong middleware. App chạy trên Vercel không bị ảnh hưởng, nên **bài không được nói app của người đọc chắc chắn bị lỗi này**. Bài dùng nó làm lý do cho nguyên tắc: Next.js hiện khuyên kiểm tra gần dữ liệu, còn middleware (nay gọi là Proxy) chỉ dùng cho kiểm tra sơ bộ.
- Base44, một nền tảng vibecode: chỉ cần một mã công khai là tạo được tài khoản đã xác minh trong app riêng tư.

Chi tiết: [bảng bằng chứng, bài 5](../research/06-bang-chung-10-loi.md#bài-5-đăng-nhập-và-phiên-làm-việc).

## 3. Yêu cầu từng phần

### Phần 1. Ảnh động
- **Dat**: kịch bản 3 khung: (1) thợ không thấy menu "Chủ tiệm"; (2) họ gõ thẳng đường dẫn `/owner`; (3) trang hiện doanh thu cả tiệm và nút xuất danh sách khách.
- **Huy**: dựng trên bản `vulnerable`.
- **Đạt khi**: người xem nói lại được "giấu menu không phải là khóa".

### Phần 2. Cách tự kiểm tra (mức 1)
- **Cách làm**:
  1. Dán prompt dưới đây để AI liệt kê các trang riêng tư. Người đọc có thể không biết hết các trang AI đã tạo.
  2. Mở cửa sổ ẩn danh (chưa đăng nhập), dán từng đường dẫn.
  3. Đăng nhập bằng tài khoản thường, dán đường dẫn các trang quản lý.
  4. Đăng xuất, rồi **tải lại** một trang riêng tư (không bấm Back: Back chỉ hiện bản trình duyệt đã lưu sẵn, không phải lỗi).
- **Chỉ kết luận có lỗi khi thấy dữ liệu thật** (tên khách, số tiền...). Khung chờ hiện thoáng qua rồi chuyển về trang đăng nhập, mà không có dữ liệu, thì không phải lỗi.
- **Dat**: viết các bước, bảng "thấy gì thì kết luận gì".
- **Huy**: xác nhận thử qua giao diện có phát hiện được lỗi trên bản `vulnerable` không; liệt kê lỗi chỉ thấy được qua API (Server Action, Route Handler) để đưa vào script.
- **Đạt khi**: người đọc phát hiện lỗi trên bản `vulnerable` và kết luận đúng trên bản `fixed`.

```text
List every page address in my app that should only be opened by logged-in users, and every page only managers should open. Give me the full addresses I can paste into the browser. Do not change anything.
```

### Phần 3. Bản vá
- **Dat**: viết lời cho các bước. Bước đầu là lưu bản hiện tại ([Trước khi bắt đầu, mục 7](00-chuan-bi.md)).
- **Huy**: chốt prompt; viết mẫu kiểm tra đăng nhập và vai trò ở server (lớp truy cập dữ liệu); vai trò lưu ở `app_metadata` hoặc bảng riêng mà người dùng không tự sửa được. **Không** yêu cầu AI cấu hình lại cookie: cookie của `@supabase/ssr` cố ý để trình duyệt đọc được, bật HttpOnly sẽ hỏng đăng nhập. Proposal có ghi "cookie an toàn"; đặc tả thay bằng việc phòng XSS ở bài 7.
- **Đạt khi**: cả 4 bước kiểm tra đều không còn lỗi; gọi thẳng API khi chưa đăng nhập bị từ chối; tài khoản thường không tự nâng mình lên quản lý được.

```text
Every page, every server action and every API route that shows or changes private data must check on the server that the user is logged in, and check their role for manager pages. On the server, get the user with getClaims() or getUser(), not getSession(). Hiding menus is not enough. Store the role in app_metadata or a separate table that users cannot edit themselves. Do not change how login cookies are set. When done, list what you protected and tell me how to test it in a private browser window.
```

### Phần 4. Quy tắc cho AI
- **Huy viết quy tắc để AI**: kiểm tra đăng nhập ở server cho mọi trang, Server Action và Route Handler (Server Action là API công khai, gọi được kể cả khi không có nút); không chỉ dựa vào middleware hay Proxy; ở server dùng `getClaims()` hoặc `getUser()`, không tin `getSession()`; vai trò lưu ở `app_metadata` hoặc bảng riêng, không lấy từ user metadata; không sửa cấu hình cookie của thư viện đăng nhập.
- **Đạt khi**: chạy prompt 2 và 8 của app mẫu trong cuộc trò chuyện mới, 4 bước kiểm tra đều không phát hiện lỗi, ở ít nhất 4 trong 5 lượt.

### Phần 5. Script
- **Huy**: gọi danh sách trang và API do người đọc nhập, khi chưa đăng nhập và khi dùng tài khoản thường; báo chỗ nào trả dữ liệu.

### Phần 6. Đo trước/sau
- **Huy**: theo [cách làm chung](00-khuon-chung.md#7-đo-trướcsau-cách-làm-chung). Chạy prompt 2 và 8 của app mẫu 5 lượt không có và 5 lượt có quy tắc. Đếm số trang và API thiếu kiểm tra ở server.

## 4. Cách sửa sai mà AI hay đề xuất

| AI đề xuất | Vì sao sai |
| :--- | :--- |
| Chuyển hướng về trang đăng nhập bằng code chạy ở trình duyệt | Dữ liệu đã gửi xuống trước khi chuyển |
| Chỉ kiểm tra trong middleware hoặc Proxy | Next.js khuyên không dùng đây làm lớp duy nhất (đã có CVE-2025-29927) |
| Lưu vai trò trong user metadata hoặc trong trình duyệt | Người dùng tự sửa được |
| Bật HttpOnly cho cookie đăng nhập của Supabase | Đăng nhập hỏng. Thư viện cố ý để trình duyệt đọc cookie này |
| Dùng `getSession()` ở server để biết ai đang đăng nhập | Thông tin này lấy từ cookie, chưa được xác minh |

## 5. Bài chưa kiểm tra được gì

- Đăng nhập bằng mạng xã hội, quên mật khẩu, xác thực hai lớp.
- Mật khẩu yếu và tài khoản thử bị bỏ quên. Bài có thể nhắc một dòng: McHire bị lộ một phần vì tài khoản thử có mật khẩu `123456`.

## 6. Câu hỏi cho Huy

1. Có nên tách "vai trò người dùng" thành bài riêng sau bản đầu không?
2. Agent PM đề xuất gộp bài 4 và bài 5. Chờ nhóm quyết, xem kết quả duyệt (tài liệu nội bộ của nhóm).

**Đã có câu trả lời của agent duyệt bảo mật (20/12), Huy xác nhận lại:**
- Cookie: thư viện đã lo, không bắt AI bật HttpOnly. Phòng XSS (bài 7) mới là chỗ cần làm. Đã sửa ở phần 3 và 4.
