# Đặc tả làm việc của nhóm

Đây là đặc tả cho 10 bài và app mẫu, viết bằng tiếng Việt để nhóm làm việc. Bài hoàn chỉnh sẽ viết bằng tiếng Anh, đặt ở gốc repo. Nghiên cứu nền, phỏng vấn và biên bản là tài liệu nội bộ, không có ở đây.

## Đọc theo thứ tự này

| # | File | Đọc để biết |
| :-: | :--- | :--- |
| 1 | [lessons/00-khuon-chung.md](lessons/00-khuon-chung.md) | Khuôn chung 6 phần của mọi bài, ai làm gì, Huy bàn giao gì |
| 2 | [research/05-mo-ta-app-mau.md](research/05-mo-ta-app-mau.md) và [mẫu giao diện](research/05-giao-dien-app-mau.html) ([ảnh](research/images/05-giao-dien-app-mau.png)) | App mẫu: web đặt lịch cho tiệm nail và spa, 8 prompt, cách tìm lỗi |
| 3 | [lessons/01-lo-api-key.md](lessons/01-lo-api-key.md) và [trang mô phỏng](lessons/01-mo-phong-trang.html) | Một bài mẫu đầy đủ và bài trông ra sao |
| 4 | [lessons/00-chuan-bi.md](lessons/00-chuan-bi.md), [lessons/00-trang-dau.md](lessons/00-trang-dau.md) | Trang chuẩn bị dùng chung, trang đầu của repo |
| 5 | Các bài 02 đến 10 trong [lessons/](lessons/) | Yêu cầu từng bài. Mục cuối mỗi bài là câu hỏi cho Huy |
| 6 | [research/06-bang-chung-10-loi.md](research/06-bang-chung-10-loi.md) | Sự cố thật và tài liệu chính thức cho từng lỗi |
| 7 | [research/07-spec-thuc-hien-app-mau.md](research/07-spec-thuc-hien-app-mau.md) | Cách dựng app mẫu, lỗi phải có, cách kiểm tra và điều kiện hoàn thành |
| 8 | [research/08-ke-hoach-m0-m4.md](research/08-ke-hoach-m0-m4.md) | Kế hoạch triển khai từng bước, từ môi trường tới bàn giao app |

## Cần biết

- Các "bản duyệt" và "câu trả lời của agent duyệt bảo mật" trong đặc tả do **agent AI đóng vai** (người vibecode, dev bảo mật, PM). Chưa có người thật duyệt. Huy xác nhận lại từng câu.
- Việc đầu tiên của Huy: trả lời mục 12 của [mô tả app mẫu](research/05-mo-ta-app-mau.md), rồi vibecode app mẫu.

## Giới hạn an toàn

- Chỉ dùng dữ liệu giả. Không đưa bản app có lỗi lên Internet. Minh họa tấn công chỉ chạy trên máy của mình.
- Không commit key, file `.env` hay dữ liệu thật.
