---
id: DOC-LES-REPO-011
title: Đặc tả trang đầu của repo
version: 0.2.0
phase: Specification
domain: Security Education
tags: [readme, navigation]
depends_on:
  - DOC-LES-REPO-000
author: BA Agent
last_updated: 2026-12-20
---

# Trang đầu (README của repo)

Mục tiêu: người không biết code mở repo và trong vòng một phút biết **đọc bài nào trước** cho app của mình (Q16).

## 1. Thứ tự trên trang

| # | Mục | Yêu cầu |
| :---: | :--- | :--- |
| 1 | Một câu giới thiệu | "Find and fix security holes in apps you built with AI, even if you can't code." Mô tả trên GitHub theo proposal |
| 2 | **"App của bạn có gì?"** | Bảng nối tính năng với bài (mục 2). Đây là lối vào chính |
| 3 | "App đã có dữ liệu khách thật?" | Một dòng: **làm phần sao lưu của bài 10 trước khi sửa bất cứ gì**, vì bản vá có thể làm hỏng dữ liệu |
| 3b | "Nghĩ là app đang bị lộ?" | Link tới khung việc gấp của bài 1, 2, 6, 10 |
| 3c | Trước khi bắt đầu | Link tới [trang Trước khi bắt đầu](00-chuan-bi.md): tài khoản thử, DevTools, khi app hỏng sau khi vá, bảng từ khó |
| 4 | Cách dùng một bài | 3 bước: tự kiểm tra → dán prompt vá → kiểm tra lại. Một hình minh họa |
| 5 | Bài này không làm được gì | Đọc xong không có nghĩa là app an toàn. Chỉ kiểm tra app của chính mình |
| 6 | Công cụ đã thử và ngày kiểm tra | Bảng phiên bản. Người duyệt bảo mật |
| 7 | Đóng góp, giấy phép | Thu gọn |

## 2. Bảng "App của bạn có gì?"

| Nếu app của bạn... | Đọc |
| :--- | :--- |
| Có AI, gửi email, thanh toán, bản đồ, hoặc bạn từng dán một mã dài | Bài 1 |
| Dùng Supabase | Bài 2 |
| Thu tiền qua Stripe | Bài 3 |
| Có đăng nhập, có trang chỉ quản lý được vào, hoặc mỗi người có dữ liệu riêng | Bài 4, 5 |
| Cho tải file lên | Bài 6 |
| Có ô ghi chú, bình luận, tìm kiếm | Bài 7 |
| Bạn hay bấm Yes hoặc Allow khi AI hỏi cài thêm gói, đọc trang web hay chạy lệnh | Bài 8, 9, 10 |
| App đã có dữ liệu thật của khách | Bài 10 trước, rồi mới tới các bài khác |

**Chưa biết app mình có gì?** Một prompt để AI trả lời bảng trên giúp. Huy chốt prompt:

```text
Look at my project's code and answer yes or no for each: Does it use an API key? Does it use Supabase? Does it take payments with Stripe? Does it have login? Does it have pages only some users may open? Can users upload files? Can users type notes, comments or search? Do not open .env files and do not change anything.
```

## 3. Đạt khi

- Người không biết code chọn đúng bài cho app mẫu trong vòng một phút, không cần hỏi.
- Đọc được trên điện thoại.
- Không có từ kỹ thuật nào chưa được giải thích.

## 4. Chưa chốt

- Thứ tự gợi ý nếu người đọc muốn làm hết: đề xuất 1, 2, 4, 5, 6, 7, 10, 9, 8, 3, trừ khi app có dữ liệu thật thì làm bài 10 trước. Chờ kết quả khảo sát.
- Trang đầu bằng tiếng Anh. Agent người vibecode đề xuất có bản tiếng Việt, như claude-howto. Dat và Huy quyết.
- Lối vào chính có thể là một prompt dán vào AI thay vì bảng (đề xuất của PM). Chờ nhóm quyết, xem kết quả duyệt (tài liệu nội bộ của nhóm).
- v0 có trong mô tả repo nhưng chưa bài nào thử trên v0. Hoặc Huy thử bài 1, 2 trên v0, hoặc bỏ v0 khỏi mô tả. Xem kết quả duyệt (tài liệu nội bộ của nhóm).
