---
id: DOC-LES-REPO-002
title: Đặc tả bài 2 - Supabase thiếu phân quyền dữ liệu (RLS)
version: 0.2.1
phase: Specification
domain: Security Education
tags: [lesson, supabase, rls]
depends_on:
  - DOC-LES-REPO-000
  - DOC-LES-REPO-012
author: BA Agent
last_updated: 2026-12-20
---

# Bài 2. Supabase thiếu phân quyền dữ liệu (RLS)

**v0.2.0 (20/12)**: sửa theo ba bản duyệt do agent AI đóng vai. Thử hai tài khoản qua giao diện không chứng minh được RLS, nên đổi sang đóng vai trong Table Editor. Thêm lỗi tự nâng mình lên quản lý. Sửa câu "không dùng key bí mật" để không làm hỏng webhook và link xác nhận. Thêm bảng "ai được thấy gì" trước khi vá.

**v0.2.1 (20/12)**: app mẫu đổi từ CRM sang web đặt lịch cho tiệm nail và spa ([mô tả app mẫu](../research/05-mo-ta-app-mau.md)). Đổi dòng "Lỗi trong app mẫu" và kịch bản ảnh động. Prompt đổi "public quote page" thành "public confirmation page"; cách kiểm tra và cách vá không đổi.

| | |
| :--- | :--- |
| Tiêu đề cho người đọc | "Người lạ có đọc được database của bạn không?" |
| Dành cho app có | Supabase. Chưa chắc thì xem [Trước khi bắt đầu, mục 4](00-chuan-bi.md) |
| Giải thích từ chính | RLS là "khóa từng ngăn tủ": mỗi người chỉ mở được ngăn của mình. Không bật RLS thì ai có địa chỉ database đều mở được cả tủ |
| Cần chuẩn bị | Trước khi bắt đầu, mục 1 (tài khoản thử) và mục 4 (tìm đúng project) |
| Lỗi trong app mẫu | Prompt 1 và 2 (bảng lịch hẹn và khách, đăng nhập) |

## 1. Đọc xong, người đọc làm được

1. Mở trang Security Advisor của Supabase và đọc được bảng nào đang mở.
2. Ghi ra "ai được thấy gì", rồi bật khóa cho từng bảng bằng một prompt, và biết vì sao không được tắt khóa khi app báo lỗi.
3. Kiểm tra lại bằng cách đóng vai người lạ và người dùng thường.

## 2. Bằng chứng

CVE-2025-48757: một nhà nghiên cứu quét 1.645 project làm bằng Lovable và thấy 170 project (khoảng 10%) có bảng mà người chưa đăng nhập đọc được, có nơi còn ghi được. Lovable phản bác rằng mỗi khách hàng tự chịu trách nhiệm dữ liệu của mình, và chính điều này là lý do người đọc phải tự kiểm tra. Theo tài liệu Supabase, bảng không bật RLS thì role nào có quyền cũng đọc và ghi được. Chi tiết: [bảng bằng chứng, bài 2](../research/06-bang-chung-10-loi.md#bài-2-supabase-thiếu-phân-quyền-dữ-liệu-rls).

## 3. Yêu cầu từng phần

### Phần 1. Ảnh động
- **Dat**: kịch bản 3 khung: (1) app đặt lịch chạy tốt, mỗi khách chỉ thấy lịch của mình; (2) người lạ không đăng nhập vẫn lấy được cả bảng lịch hẹn; (3) tên, số điện thoại và giờ hẹn của mọi khách bị đem bán. Nhắc tới sự cố Lovable.
- **Huy**: dựng lỗi trên bản `vulnerable`. Phần "người lạ lấy dữ liệu" chỉ thể hiện kết quả, không cho thấy câu lệnh.
- **Đạt khi**: người xem nói lại được "giao diện thì giấu, nhưng database vẫn mở".

### Phần 2. Cách tự kiểm tra

**Bước 0.** Chắc chắn đang xem đúng project ([Trước khi bắt đầu, mục 4](00-chuan-bi.md)).

**Kiểm tra A (mức 2: trang có sẵn của nhà cung cấp).** Supabase Dashboard → Advisors → Security Advisor. Các cảnh báo cần tìm:

| Cảnh báo | Nghĩa là |
| :--- | :--- |
| `RLS disabled in public` | Bảng không khóa |
| `RLS enabled no policy` | Đã khóa nhưng chưa có quy tắc mở, app có thể hỏng |
| `Permissive RLS policy` | Có khóa nhưng quy tắc luôn đúng, ai cũng mở được |
| View bỏ qua RLS (`security definer view`) | Bảng có khóa nhưng view lấy dữ liệu từ bảng thì không |
| Chính sách dựa vào user metadata | Người dùng tự sửa được thông tin dùng để cấp quyền |
| Hàm `SECURITY DEFINER` mà người chưa đăng nhập hoặc mọi người dùng gọi được | Hàm chạy với quyền cao, vượt RLS |

Huy xác nhận tên và mã từng cảnh báo trên bản Supabase hiện tại (agent duyệt bảo mật gợi ý thêm các mã 0010, 0012, 0015, 0028, 0029, 0031).

**Security Advisor không bắt được** quy tắc "ai đăng nhập cũng đọc hết". Quy tắc này nguy hiểm vì ai cũng tự đăng ký được tài khoản. Vì vậy cần kiểm tra B.

**Kiểm tra B (mức 2: đóng vai).** Trong Table Editor, dùng tính năng xem dữ liệu theo vai trò (role impersonation): chọn vai người chưa đăng nhập (`anon`), rồi vai một người dùng thường cụ thể. Mở từng bảng có dữ liệu riêng tư. Thấy dữ liệu của người khác nghĩa là có lỗi. Huy xác nhận tên và vị trí tính năng.

**Vì sao không thử bằng hai tài khoản qua giao diện app**: giao diện thường tự lọc "chỉ hiện khách của tôi", nên RLS tắt mà tài khoản A vẫn không thấy khách của B. Kết quả là báo an toàn giả. Thử qua giao diện chỉ kiểm tra được nghiệp vụ, không kiểm tra được RLS.

- **Dat**: viết các bước có ảnh khoanh đỏ. Viết bảng "thấy cảnh báo nào thì làm gì".
- **Huy**: xác nhận tên menu, cảnh báo và tính năng đóng vai; chụp ảnh trên bản `vulnerable` và `fixed`. Quyết định có kèm câu SQL tìm bảng thiếu RLS như proposal ghi không (xem mục 6).
- **Đạt khi**: người đọc chỉ ra đúng các bảng đang mở trên bản `vulnerable` và kết luận "chưa thấy lỗi" trên bản `fixed`.

### Khung việc gấp
Nếu bảng chứa dữ liệu khách hàng đang mở với người chưa đăng nhập:
1. Báo team: app sẽ tạm không đọc được bảng này vài phút đến vài giờ.
2. Table Editor → chọn bảng → bật RLS (Enable RLS). Từ lúc này người lạ không đọc được nữa, nhưng app cũng không đọc được cho tới khi có quy tắc.
3. Làm ngay phần 3 (bản vá) để thêm quy tắc.

Huy xác nhận tên nút và chụp ảnh.

### Phần 3. Bản vá

**Trước khi dán prompt**, người đọc điền bảng "ai được thấy gì". Lý do: mỗi team một khác. Có team chia khách chung, có team mỗi người một nhóm khách. AI không biết điều này.

| Bảng | Nhân viên thấy | Quản lý thấy | Người chưa đăng nhập thấy |
| :--- | :--- | :--- | :--- |
| Ví dụ: `customers` | Khách mình tạo | Tất cả | Không gì cả |
| | | | |

- **Dat**: viết lời cho các bước, bảng mẫu ở trên, kèm cảnh báo "khi app báo lỗi quyền, đừng đồng ý tắt RLS". Trỏ tới [Trước khi bắt đầu, mục 7](00-chuan-bi.md).
- **Huy**: chốt prompt, viết mẫu chính sách theo chủ dữ liệu và cho vai trò quản lý. Chính sách sửa dữ liệu (UPDATE) phải có `WITH CHECK` để người dùng không chuyển bản ghi sang tên người khác. Cột vai trò không ai tự sửa được: để ở bảng riêng hoặc ở `app_metadata`.
- **Đạt khi**: Security Advisor hết các cảnh báo ở kiểm tra A; đóng vai người lạ không thấy gì; đóng vai A không thấy khách của B; quản lý thấy đúng theo bảng; tài khoản thường thử tự đổi vai trò của mình thành quản lý và bị từ chối; tài khoản thường không đổi được chủ của một bản ghi.

```text
Turn on Row Level Security for every table in my Supabase database. Then add rules that follow this table of who can see what: [paste your table]. Users must not be able to change their own role, and must not be able to move a row to another user. Do not grant private tables to the anon role. Never put the secret key in browser code. Server-only code, like the Stripe webhook or a public confirmation page, may use it, but it must check the booking or order ID and its token itself. If you see a permission error, fix the rules instead of turning Row Level Security off. When done, tell me which tables you changed and how to check them with role impersonation in the Table Editor.
```

### Phần 4. Quy tắc cho AI
- **Huy viết quy tắc để AI**: mỗi bảng mới phải bật RLS và có chính sách ngay trong cùng lần tạo; không tắt RLS để sửa lỗi; không GRANT bảng riêng tư cho `anon`, chỉ GRANT cho `authenticated` khi đã bật RLS; UPDATE luôn có `WITH CHECK`; vai trò lưu ở `app_metadata` hoặc bảng riêng, không dùng user metadata; key bí mật chỉ ở server, và code server dùng key bí mật phải tự kiểm tra quyền; view phải tôn trọng RLS; không viết chính sách "ai đăng nhập cũng đọc hết" cho dữ liệu riêng tư.
- **Lưu ý cho Huy**: từ 30/5/2026, bảng mới trên Supabase không tự mở cho Data API nữa, phải GRANT. Lỗi "permission denied" vì vậy có thể do thiếu GRANT, và AI dễ "sửa" bằng cách GRANT cho `anon`. Quy tắc phải nói rõ điều này.
- **Đạt khi**: chạy prompt 1 và 2 của app mẫu trong cuộc trò chuyện mới, Security Advisor không có cảnh báo nào và kiểm tra B không thấy lỗi, ở ít nhất 4 trong 5 lượt.

### Phần 5. Script
- **Huy**: dùng key công khai của chính người đọc, thử đọc và ghi từng bảng khi chưa đăng nhập, rồi khi đăng nhập bằng tài khoản thử; thử tự đổi vai trò. In bảng nào mở với ai.
- **Đạt khi**: báo đúng trên bản `vulnerable` và `fixed`, và không ghi lại dữ liệu nào đọc được.

### Phần 6. Đo trước/sau
- **Huy**: theo [cách làm chung](00-khuon-chung.md#7-đo-trướcsau-cách-làm-chung). Chạy prompt 1 và 2 của app mẫu 5 lượt không có quy tắc và 5 lượt có quy tắc. Đếm số bảng thiếu RLS, có chính sách mở cho tất cả, hoặc cho người dùng tự đổi vai trò.

## 4. Cách sửa sai mà AI hay đề xuất

| AI đề xuất | Vì sao sai |
| :--- | :--- |
| Tắt RLS khi app báo "permission denied" | Mở lại toàn bộ bảng |
| GRANT bảng cho `anon` khi app báo "permission denied" | Người chưa đăng nhập đọc được, nếu chính sách lỏng |
| Dùng key bí mật trong trình duyệt để "app chạy được" | Key bí mật bỏ qua mọi RLS. Đặt ở trình duyệt thì lộ, như bài 1 |
| Chính sách cho phép tất cả (`true`), kể cả cho webhook hay link xác nhận đơn | Ai cũng đọc được mọi đơn, hoặc tự đánh dấu Paid |
| Chính sách "ai đăng nhập cũng đọc được" | Ai cũng tự đăng ký được tài khoản |
| Cho người dùng tự sửa hồ sơ, gồm cả cột vai trò | Người dùng tự nâng mình lên quản lý |
| Tạo view để lấy dữ liệu | View mặc định bỏ qua RLS |

## 5. Bài chưa kiểm tra được gì

- Chính sách sai nghiệp vụ mà bảng "ai được thấy gì" không ghi tới.
- Dữ liệu trong Storage (xem bài 6) và hàm SQL tự viết, trừ những hàm Security Advisor cảnh báo.
- Database không phải Supabase.

## 6. Câu hỏi cho Huy

1. Proposal hứa "câu SQL tìm bảng thiếu RLS". Giữ câu SQL hay thay bằng Security Advisor và đóng vai cho người không biết code?
2. Tính năng đóng vai trong Table Editor có dùng được trên mọi gói của Supabase không?

**Đã có câu trả lời của agent duyệt bảo mật (20/12), Huy xác nhận lại:**
- Cảnh báo `Permissive RLS policy` chỉ bắt quy tắc luôn đúng, không bắt "ai đăng nhập cũng đọc hết". Đã thêm kiểm tra B.
- Thay đổi quyền mặc định chỉ áp dụng cho bảng mới. Thu hồi quyền của `anon` trên bảng cũ là lớp phòng thủ thêm, không bắt buộc nếu RLS đúng. Bài không cần đưa phần này cho người không biết code.
