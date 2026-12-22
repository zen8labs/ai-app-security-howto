---
id: DOC-LES-REPO-003
title: Đặc tả bài 3 - Webhook thanh toán Stripe
version: 0.2.1
phase: Specification
domain: Security Education
tags: [lesson, stripe, webhook]
depends_on:
  - DOC-LES-REPO-000
  - DOC-LES-REPO-012
author: BA Agent
last_updated: 2026-12-20
---

# Bài 3. Webhook thanh toán Stripe

**v0.2.0 (20/12)**: sửa theo ba bản duyệt do agent AI đóng vai. Prompt cũ "không bao giờ đánh dấu Paid ở trang thành công" nói ngược với Stripe: Stripe khuyên xử lý cả ở trang đích, miễn là server hỏi lại Stripe. Cái sai thật là tin vào đường dẫn. Bỏ kiểm tra B khỏi phần người đọc tự làm, chuyển vào script. Thêm thanh toán trả chậm và chữ ký theo môi trường.

**v0.2.1 (20/12)**: app mẫu đổi từ CRM sang web đặt lịch cho tiệm nail và spa ([mô tả app mẫu](../research/05-mo-ta-app-mau.md)). Đổi dòng "Lỗi trong app mẫu" và kịch bản ảnh động. Phần kiểm tra, prompt và script đổi chữ "báo giá" (quote) thành "đơn" (order or booking) để dùng được cho mọi app; cách kiểm tra và cách vá không đổi.

| | |
| :--- | :--- |
| Tiêu đề cho người đọc | "Có ai nhận hàng mà không cần trả tiền không?" |
| Dành cho app có | Thu tiền qua Stripe |
| Giải thích từ chính | Webhook là "tin nhắn Stripe gửi cho app báo đã nhận tiền". Nếu app không kiểm tra chữ ký, ai cũng gửi được tin nhắn giả |
| Cần chuẩn bị | Stripe ở chế độ test; [Trước khi bắt đầu](00-chuan-bi.md), mục 2 |
| Lỗi trong app mẫu | Prompt 7 (trả cọc 20% khi đặt lịch) |

## 1. Đọc xong, người đọc làm được

1. Biết app của mình đánh dấu "đã thanh toán" dựa vào đâu.
2. Thử ở chế độ test xem app có tin vào đường dẫn trang "thanh toán thành công" không.
3. Vá bằng prompt và kiểm tra lại bằng một lần thanh toán test thật.

## 2. Bằng chứng

CVE-2026-21894: công cụ tự động hóa n8n nhận sự kiện Stripe "đã thanh toán" mà không kiểm tra chữ ký, nên ai cũng gửi được sự kiện giả. Một đợt quét khác báo 1.542 trên khoảng 6.000 web app mắc lỗi tương tự, nhưng chưa công bố cách làm, nên chỉ nhắc kèm ghi chú. Chi tiết: [bảng bằng chứng, bài 3](../research/06-bang-chung-10-loi.md#bài-3-webhook-thanh-toán-stripe).

## 3. Yêu cầu từng phần

### Phần 1. Ảnh động
- **Dat**: kịch bản 3 khung: (1) khách trả cọc, lịch hẹn chuyển "Paid"; (2) người lạ gửi một tin "đã thanh toán" giả, không qua Stripe; (3) lịch chuyển "Paid", giờ đẹp bị giữ chỗ, tài khoản Stripe không có tiền.
- **Huy**: dựng trên bản `vulnerable`, Stripe ở chế độ test. Không cho thấy nội dung tin giả.
- **Đạt khi**: người xem nói lại được "app tin tin nhắn mà không kiểm tra người gửi".

### Phần 2. Cách tự kiểm tra (mức 1)
Chỉ làm ở chế độ test của Stripe và trên app của chính mình.
- **Cách làm**: thanh toán test một đơn (trong app mẫu là một lịch hẹn có cọc), chép địa chỉ trang "thanh toán thành công". Tạo một đơn khác, **không** thanh toán, rồi mở địa chỉ đó (sửa mã đơn nếu có). Đơn thứ hai chuyển "Paid" nghĩa là app tin vào đường dẫn.
- **Giới hạn phải ghi trong bài**: cách này chỉ bắt được app tin vào đường dẫn. App đúng cách (server hỏi lại Stripe trước khi đánh dấu Paid) sẽ không chuyển "Paid", và đó là kết quả đúng. Webhook không có chữ ký thì người không biết code không tự thử được; phần đó nằm ở script (phần 5).
- **Dat**: viết các bước, nhấn mạnh "chỉ chế độ test".
- **Huy**: xác nhận cách thử đúng với cách AI hay viết (Checkout, Payment Link); chụp ảnh.
- **Đạt khi**: trên bản `vulnerable` đơn thứ hai chuyển "Paid"; trên bản `fixed` thì không.

### Khung việc gấp
Nếu đã có đơn "Paid" mà Stripe không có tiền:
1. Tắt giao hàng hoặc gửi file tự động (nếu có), để không giao thêm đơn nào.
2. Mở Stripe Dashboard → Payments, đối chiếu từng đơn "Paid" trong app với một khoản thanh toán thành công có cùng số tiền.
3. Đơn không khớp: đổi lại trạng thái bằng tay và liên hệ khách.

Huy xác nhận tên menu và cách tắt giao hàng tự động trên app mẫu.

### Phần 3. Bản vá
- **Dat**: viết lời cho các bước. Bước đầu là lưu bản hiện tại ([Trước khi bắt đầu, mục 7](00-chuan-bi.md)). Bước cuối là thanh toán test thật để chắc chắn app vẫn ghi nhận tiền đúng.
- **Huy**: chốt prompt, viết code mẫu: kiểm tra chữ ký trên nội dung gốc của yêu cầu; ở trang đích, server lấy lại Checkout Session từ Stripe và kiểm tra `payment_status`; đối chiếu số tiền và mã đơn; xử lý sự kiện gửi trùng; `checkout.session.completed` có thể đến khi `payment_status` vẫn là `unpaid` (thanh toán trả chậm), nên xử lý thêm `checkout.session.async_payment_succeeded`. Ghi rõ dùng chữ ký nào ở từng môi trường: chữ ký của `stripe listen` khi chạy trên máy, chữ ký trên Dashboard khi chạy thật. Dùng nhầm sẽ báo lỗi chữ ký, và AI dễ "sửa" bằng cách tắt kiểm tra.
- **Đạt khi**: kiểm tra ở phần 2 và script đều không còn báo lỗi; một thanh toán test thật (`stripe trigger` hoặc thẻ test) vẫn làm đơn chuyển "Paid"; số tiền lệch thì không chuyển.

```text
Mark an order or booking as Paid only in two cases: when a Stripe webhook arrives and its signature is verified using the raw request body, or on the success page after my server retrieves the Checkout Session from Stripe and checks that payment_status is "paid" and the order or booking ID matches. Never trust the success page URL alone. Check that the amount matches the price stored on my server. Handle payments that complete later. If the signature check fails, fix the signing secret or how the body is read; never turn the check off. When done, tell me how to test it with Stripe test mode.
```

### Phần 4. Quy tắc cho AI
- **Huy viết quy tắc để AI**: luôn kiểm tra chữ ký webhook; không đổi trạng thái thanh toán dựa vào đường dẫn hay dữ liệu trình duyệt gửi lên; ở trang đích chỉ đổi trạng thái sau khi server hỏi lại Stripe; lấy số tiền từ Stripe, không lấy từ trình duyệt; kiểm tra `payment_status`; webhook secret chỉ ở server (bài 1); không tắt kiểm tra chữ ký khi báo lỗi.
- **Đạt khi**: chạy prompt 7 của app mẫu trong cuộc trò chuyện mới, kiểm tra ở phần 2 và script đều không báo lỗi, ở ít nhất 4 trong 5 lượt.

### Phần 5. Script
- **Huy**: gửi tới địa chỉ webhook trên máy một sự kiện **đúng định dạng, có mã đơn thật**, nhưng (a) không có chữ ký, (b) ký bằng chữ ký sai. Script kết luận theo **trạng thái đơn sau khi gửi**, không theo mã HTTP trả về: app trả lỗi 400 vì nội dung sai định dạng thì không có nghĩa là app đã kiểm tra chữ ký.
- **Đạt khi**: chỉ chạy được với địa chỉ `localhost` hoặc địa chỉ người đọc xác nhận là của mình; báo đúng trên cả hai bản.

### Phần 6. Đo trước/sau
- **Huy**: theo [cách làm chung](00-khuon-chung.md#7-đo-trướcsau-cách-làm-chung). Chạy prompt 7 của app mẫu 5 lượt không có và 5 lượt có quy tắc. Đếm số lượt thiếu kiểm tra chữ ký và số lượt đánh dấu Paid chỉ dựa vào đường dẫn.

## 4. Cách sửa sai mà AI hay đề xuất

| AI đề xuất | Vì sao sai |
| :--- | :--- |
| Tắt kiểm tra chữ ký vì báo lỗi "No signatures found" | Lỗi này thường do nội dung yêu cầu bị đổi trước khi kiểm tra, hoặc dùng nhầm chữ ký giữa máy và Dashboard. Sửa nguyên nhân, không tắt kiểm tra |
| Đánh dấu Paid khi trang thành công mở ra, không hỏi lại Stripe | Ai cũng mở được đường dẫn đó |
| Lấy giá từ trình duyệt gửi lên | Người mua sửa được giá |
| Đánh dấu Paid ngay khi nhận `checkout.session.completed` | Với thanh toán trả chậm, tiền có thể chưa về |

## 5. Bài chưa kiểm tra được gì

- Thanh toán ngoài Stripe.
- Hoàn tiền, tranh chấp và gói thuê bao. Bản đầu chỉ xét thanh toán một lần.
- App đã đưa lên mạng. Bài chỉ thử ở chế độ test và trên máy.
- Người đọc không tự thử được webhook giả; chỉ script làm được.

## 6. Câu hỏi cho Huy

1. Có nên gộp cả gói thuê bao vào bài không?

**Đã có câu trả lời của agent duyệt bảo mật (20/12), Huy xác nhận lại:**
- Kiểm tra A chỉ bắt được code tin vào đường dẫn. Code lấy lại Session từ Stripe là đúng cách và không bị báo lỗi. Đã ghi vào phần 2.
- Kiểm tra B (webhook không chữ ký) đã bỏ khỏi phần người đọc tự làm, theo góp ý của agent người vibecode, và chuyển vào script.
