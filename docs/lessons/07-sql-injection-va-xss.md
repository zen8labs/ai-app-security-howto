---
id: DOC-LES-REPO-007
title: Đặc tả bài 7 - SQL injection và XSS
version: 0.2.1
phase: Specification
domain: Security Education
tags: [lesson, injection, xss]
depends_on:
  - DOC-LES-REPO-000
  - DOC-LES-REPO-012
author: BA Agent
last_updated: 2026-12-20
---

# Bài 7. SQL injection và XSS

**v0.2.0 (20/12)**: sửa theo ba bản duyệt do agent AI đóng vai. Đổi đoạn thử XSS vì `<script>` chèn qua innerHTML không chạy, dẫn tới báo an toàn giả. Thử trên khách hàng thử và xóa ngay sau đó. Prompt tìm SQL injection phải trả lời "nguy hiểm" hay "không nguy hiểm". Sửa câu về Veracode.

**v0.2.1 (20/12)**: app mẫu đổi từ CRM sang web đặt lịch cho tiệm nail và spa ([mô tả app mẫu](../research/05-mo-ta-app-mau.md)). Đổi dòng "Lỗi trong app mẫu" và kịch bản ảnh động; nội dung kiểm tra và vá không đổi.

| | |
| :--- | :--- |
| Tiêu đề cho người đọc | "Chữ người khác gõ vào app có biến thành lệnh được không?" |
| Dành cho app có | Ô ghi chú, bình luận, tìm kiếm, hồ sơ, hoặc bất cứ chỗ nào người khác gõ chữ và người khác đọc |
| Giải thích từ chính | XSS: chữ người dùng gõ bị trình duyệt chạy như lệnh. SQL injection: chữ người dùng gõ bị database chạy như lệnh |
| Cần chuẩn bị | [Trước khi bắt đầu](00-chuan-bi.md), mục 1 (bản ghi thử) |
| Lỗi trong app mẫu | Prompt 4 (đánh giá và ghi chú có in đậm, link; ô tìm khách) |

## 1. Đọc xong, người đọc làm được

1. Tự thử XSS bằng một đoạn chữ vô hại và thấy kết quả bằng mắt.
2. Vá bằng prompt và kiểm tra lại.
3. Biết SQL injection hiếm gặp hơn với Supabase, và chỗ nào vẫn có thể có.

## 2. Bằng chứng

Theo Veracode, code do AI viết không chống được XSS ở 86% số mẫu năm 2025, và bản cập nhật mùa xuân 2026 vẫn chỉ đạt 15%. Veracode thử trên nhiều ngôn ngữ, không riêng React, nên bài không được viết "86% app React bị XSS". React cảnh báo `dangerouslySetInnerHTML` với dữ liệu người dùng là "rất dễ tạo lỗ hổng XSS". Chi tiết: [bảng bằng chứng, bài 7](../research/06-bang-chung-10-loi.md#bài-7-sql-injection-và-xss).

**Bài cần một sự cố thật làm câu chuyện mở bài.** Hiện mới có số liệu.

## 3. Yêu cầu từng phần

### Phần 1. Ảnh động
- **Dat**: kịch bản 3 khung: (1) một người viết đánh giá có đoạn chữ lạ; (2) chủ tiệm mở trang tiệm hoặc bảng chủ tiệm; (3) trình duyệt của chủ tiệm âm thầm làm việc thay họ, ví dụ xuất danh sách khách. Nói rõ người bị hại là người **đọc** đánh giá.
- **Huy**: dựng trên bản `vulnerable`. Không cho thấy nội dung đoạn mã.
- **Đạt khi**: người xem nói lại được "ghi chú của người khác có thể chạy trên máy tôi".

### Phần 2. Cách tự kiểm tra
- **XSS (mức 1)**: tạo một khách hàng thử tên `TEST xóa sau`. Dán đoạn chữ thử vào ô ghi chú của khách đó, lưu lại, mở lại trang. Hiện hộp thoại có dòng `XSS-TEST` nghĩa là bị lỗi. Thử tương tự với ô tìm kiếm và link trong ghi chú. **Xóa khách thử ngay sau khi thử**, để ghi chú không bật lên với người dùng thật. **Chỉ trên app của mình.**
- **Đoạn thử đề xuất** (agent duyệt bảo mật gợi ý, Huy thử trên React bản hiện tại): `<img src=x onerror=alert('XSS-TEST')>`. Không dùng `<script>alert(...)</script>`: chèn qua innerHTML thì thẻ `script` không chạy, nên app lỗi vẫn báo "chưa thấy lỗi".
- **SQL injection (mức 4, nhờ AI đọc code)**: dán prompt nhờ AI tìm chỗ ghép chữ người dùng vào câu truy vấn. Bài phải ghi rõ đây là cách kém tin cậy nhất, vì người đọc không kiểm lại được lời AI.
- **Dat**: viết các bước, giải thích vì sao đoạn thử vô hại, bảng "thấy gì thì kết luận gì".
- **Huy**: soạn đoạn chữ thử vô hại cho từng chỗ nhập; xác định chỗ có thể có SQL injection trong stack này (hàm SQL tự viết gọi qua `rpc`, chuỗi bộ lọc tự ghép); quyết định có thử được bằng giao diện không.
- **Đạt khi**: trên bản `vulnerable` hiện hộp thoại; trên bản `fixed` đoạn thử hiện ra như chữ bình thường.

```text
Look through my project for places where text typed by users is put directly into a database query, a database function, or into HTML. For each place, give the file name and say clearly "risky" or "not risky", with one sentence why. If you find nothing risky, say so. Do not change anything yet.
```

### Phần 3. Bản vá
- **Dat**: viết lời cho các bước. Bước đầu là lưu bản hiện tại ([Trước khi bắt đầu, mục 7](00-chuan-bi.md)).
- **Huy**: chốt prompt; viết mẫu: hiện chữ người dùng như chữ thường, nếu cần định dạng thì dùng thư viện lọc HTML, link chỉ cho phép `http` và `https`, truy vấn có tham số và hàm SQL không ghép chuỗi.
- **Đạt khi**: đoạn thử không còn chạy ở mọi chỗ nhập; in đậm và link vẫn hoạt động nếu app cần; tìm kiếm vẫn đúng kết quả.

```text
Text typed by users must always be shown as plain text, never run as code. If notes need bold text or links, use a well-known HTML sanitizer and only allow http and https links. Never build database queries or filters by joining user text into a string; use parameters. When done, tell me how to test it with the test text from this lesson.
```

### Phần 4. Quy tắc cho AI
- **Huy viết quy tắc để AI**: không dùng `dangerouslySetInnerHTML` với dữ liệu người dùng nếu chưa lọc; chỉ cho phép link `http` và `https`; không ghép chuỗi vào truy vấn, bộ lọc hay hàm SQL; ưu tiên cách hiển thị có sẵn của React.
- **Đạt khi**: chạy prompt 4 của app mẫu trong cuộc trò chuyện mới, đoạn thử không chạy, ở ít nhất 4 trong 5 lượt.

### Phần 5. Script
- **Huy**: script cho XSS (gửi các đoạn thử vào các ô người đọc chỉ định) và tìm trong code các mẫu nguy hiểm.

### Phần 6. Đo trước/sau
- **Huy**: theo [cách làm chung](00-khuon-chung.md#7-đo-trướcsau-cách-làm-chung). Chạy prompt 4 của app mẫu 5 lượt không có và 5 lượt có quy tắc. Đếm số lượt đoạn thử chạy được.

## 4. Cách sửa sai mà AI hay đề xuất

| AI đề xuất | Vì sao sai |
| :--- | :--- |
| Tự viết hàm lọc, xóa chữ `<script>` | Còn rất nhiều cách khác để chạy mã |
| Chỉ lọc ở ô nhập trên giao diện | Người ta gửi thẳng lên server được |
| Thoát ký tự bằng tay khi ghép SQL | Dễ sót; phải dùng tham số |

## 5. Bài chưa kiểm tra được gì

- Chỗ nhập mà người đọc không thử tới.
- SQL injection: chỉ có lời AI, người đọc không tự xác nhận được.
- Các kiểu chèn lệnh khác, ví dụ vào lệnh hệ thống hay vào email.

## 6. Câu hỏi cho Huy

1. Xác nhận đoạn thử `<img src=x onerror=alert('XSS-TEST')>` chạy được trên bản `vulnerable` và vô hại. Ô tìm kiếm và link cần đoạn thử khác không?
2. Với Supabase, có nên giữ chữ "SQL injection" trong tên bài như proposal, hay đổi trọng tâm sang XSS và nói rõ SQL injection hiếm gặp?
3. Gợi ý một sự cố XSS thật, dễ hiểu, để làm câu chuyện mở bài.
4. Agent PM đề xuất bài này tập trung vào XSS. Chờ nhóm quyết, xem kết quả duyệt (tài liệu nội bộ của nhóm).
