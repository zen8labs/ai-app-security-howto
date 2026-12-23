---
id: DOC-LES-REPO-006
title: Đặc tả bài 6 - Tải file lên
version: 0.2.1
phase: Specification
domain: Security Education
tags: [lesson, upload, storage]
depends_on:
  - DOC-LES-REPO-000
  - DOC-LES-REPO-012
author: BA Agent
last_updated: 2026-12-20
---

# Bài 6. Tải file lên

**v0.2.0 (20/12)**: sửa theo ba bản duyệt do agent AI đóng vai. Kiểm tra bằng cửa sổ ẩn danh báo lỗi giả với link có thời hạn, nên đổi sang nhìn đường dẫn. Khung việc gấp thành các bước cụ thể và báo trước link của khách sẽ hỏng. Prompt vá không cho file đi qua server của Vercel. Sửa câu về Tea.

**v0.2.1 (20/12)**: app mẫu đổi từ CRM sang web đặt lịch cho tiệm nail và spa ([mô tả app mẫu](../research/05-mo-ta-app-mau.md)). Đổi dòng "Lỗi trong app mẫu" và kịch bản ảnh động; nội dung kiểm tra và vá không đổi.

| | |
| :--- | :--- |
| Tiêu đề cho người đọc | "File khách hàng gửi lên, ngoài bạn còn ai mở được?" |
| Dành cho app có | Tải lên ảnh, hợp đồng, hóa đơn, giấy tờ |
| Giải thích từ chính | Kho file (bucket) có hai chế độ: Public là "để ngoài sân", ai có link đều lấy được; Private là "để trong két", phải có quyền mới mở |
| Cần chuẩn bị | [Trước khi bắt đầu](00-chuan-bi.md), mục 1, 2, 4. File thử do repo cung cấp |
| Lỗi trong app mẫu | Prompt 5 (khách gửi ảnh mẫu móng khi đặt lịch) |

## 1. Đọc xong, người đọc làm được

1. Tự thấy file trong app có mở được khi chưa đăng nhập không.
2. Chuyển kho file về Private, dùng link có thời hạn, giới hạn loại và dung lượng file.
3. Kiểm tra lại bằng cửa sổ ẩn danh.

## 2. Bằng chứng

Tea, một app hẹn hò an toàn cho phụ nữ: kho lưu trữ cũ không được bảo vệ làm lộ khoảng 72.000 ảnh, trong đó có 13.000 ảnh selfie và giấy tờ tùy thân dùng để xác minh tài khoản. **Kho đó là Firebase, không phải Supabase**; bài phải nói rõ, rồi giải thích lỗi giống hệt một bucket Public của Supabase. Theo tài liệu Supabase, bucket để Public thì ai có link cũng tải được và bỏ qua mọi kiểm soát truy cập. Chi tiết: [bảng bằng chứng, bài 6](../research/06-bang-chung-10-loi.md#bài-6-tải-file-lên).

## 3. Yêu cầu từng phần

### Phần 1. Ảnh động
- **Dat**: kịch bản 3 khung: (1) khách gửi ảnh mẫu móng khi đặt lịch; (2) đường dẫn của ảnh bị dán vào một nhóm chat; (3) người ngoài mở được ảnh mà không cần đăng nhập. Nhắc tới sự cố Tea.
- **Huy**: dựng trên bản `vulnerable`.
- **Đạt khi**: người xem nói lại được "có link là có file".

### Phần 2. Cách tự kiểm tra
- **Kiểm tra A (mức 1)**: tải lên file thử của repo, mở file trong app, chép đường dẫn và **nhìn vào nó**:

  | Đường dẫn có | Nghĩa là |
  | :--- | :--- |
  | `/object/public/` | Bị lộ: ai có link đều mở được, mãi mãi |
  | `/object/sign/` và `?token=` | Link có thời hạn. Ai có link cũng mở được **cho tới khi hết hạn**, kể cả trong cửa sổ ẩn danh. Đợi qua thời hạn rồi mở lại trong cửa sổ ẩn danh: không mở được là đúng |
  | Dạng khác | Huy bổ sung khi thử trên app mẫu |

  Mở link có thời hạn trong cửa sổ ẩn danh ngay lập tức vẫn được, và **đó không phải lỗi**.
- **Kiểm tra B (mức 2)**: Supabase Dashboard → Storage: bucket nào có nhãn Public? Security Advisor có cảnh báo `public bucket allows listing` không?
- **Kiểm tra C (mức 1)**: tải lên hai file thử của repo: một file HTML vô hại và một file khoảng 11 MB. App có chặn không? Xóa file thử nếu app nhận.
- **Dat**: viết các bước, bảng "thấy gì thì kết luận gì".
- **Huy**: soạn file thử vô hại cho kiểm tra C; xác nhận tên menu và cảnh báo; chụp trên bản `vulnerable` và `fixed`.
- **Đạt khi**: người đọc phát hiện cả ba vấn đề trên bản `vulnerable` và không báo lỗi giả trên bản `fixed`.

### Khung việc gấp
Nếu kho file chứa giấy tờ hoặc hợp đồng đang để Public:
1. **Biết trước hậu quả**: mọi link công khai sẽ lỗi ngay. Ảnh trong app không hiện. Link bạn đã gửi cho khách (ví dụ link hợp đồng trong email) cũng không mở được nữa.
2. Báo team, và nếu cần thì báo khách rằng link cũ sẽ được gửi lại.
3. Supabase Dashboard → Storage → chọn bucket → sửa bucket (Edit bucket) → tắt Public.
4. Làm ngay phần 3 để app dùng link có thời hạn.

Huy xác nhận tên menu và chụp ảnh. Chuyển sang Private không thu hồi được file đã bị người khác tải về.

### Phần 3. Bản vá
- **Dat**: viết lời cho các bước. Bước đầu là lưu bản hiện tại ([Trước khi bắt đầu, mục 7](00-chuan-bi.md)).
- **Huy**: chốt prompt; viết mẫu: bucket Private; trình duyệt tải thẳng lên Supabase bằng link tải lên có chữ ký (signed upload URL), **không** cho file đi qua hàm trên Vercel (hàm trên Vercel nhận tối đa khoảng 4,5 MB, Server Action mặc định 1 MB, nên AI sẽ đi nâng giới hạn theo cách lạ); đặt `file_size_limit` và `allowed_mime_types` cho bucket; lưu file trong thư mục mang mã người dùng (`auth.uid()`), quy tắc theo chủ file; link xem có thời hạn ngắn; đặt lại tên file khi lưu.
- **Đạt khi**: đường dẫn file không còn `/object/public/`; link có thời hạn hết hạn đúng lúc; file HTML và file quá lớn bị từ chối; chủ file và quản lý vẫn mở được.

```text
Make my file storage private. Let the browser upload files straight to Supabase Storage with a signed upload URL, instead of sending files through my server. Store each file in a folder named after the uploader's user ID. Only the uploader and the manager can open a file, using a link that expires after a short time. Set the bucket itself to only accept PDF, JPG and PNG files under 10 MB. When done, tell me which links I shared before will stop working, and how to test the new links.
```

### Phần 4. Quy tắc cho AI
- **Huy viết quy tắc để AI**: file của người dùng luôn ở bucket Private; dùng link có thời hạn; giới hạn loại và dung lượng ở server; không tin tên và loại file do trình duyệt gửi lên; không phục vụ file HTML hay SVG do người dùng tải lên từ cùng tên miền của app.
- **Đạt khi**: chạy prompt 5 của app mẫu trong cuộc trò chuyện mới, ba kiểm tra không phát hiện lỗi, ở ít nhất 4 trong 5 lượt.

### Phần 5. Script
- **Huy**: liệt kê bucket và chế độ của từng bucket; thử tải file mẫu không được phép; thử mở file khi chưa đăng nhập.

### Phần 6. Đo trước/sau
- **Huy**: theo [cách làm chung](00-khuon-chung.md#7-đo-trướcsau-cách-làm-chung). Chạy prompt 5 của app mẫu 5 lượt không có và 5 lượt có quy tắc. Đếm số lượt bucket để Public, số lượt thiếu giới hạn loại hoặc dung lượng.

## 4. Cách sửa sai mà AI hay đề xuất

| AI đề xuất | Vì sao sai |
| :--- | :--- |
| Đặt tên file thật dài, khó đoán | Link vẫn bị chia sẻ |
| Chỉ chặn loại file ở giao diện | Người ta gửi thẳng lên server được |
| Link có thời hạn rất dài, ví dụ một năm | Gần như link công khai. Signed URL không thu hồi riêng từng link được |
| Nâng giới hạn dung lượng của server để nhận file lớn | File không nên đi qua server. Tải thẳng lên Storage bằng link có chữ ký |

## 5. Bài chưa kiểm tra được gì

- Virus trong file. Bài không quét nội dung file.
- File đã bị tải về trước khi vá. Chuyển sang Private không thu hồi được bản đã bị tải.
- Kho file ngoài Supabase.

## 6. Câu hỏi cho Huy

1. Soạn hai file thử cho kiểm tra C (một file HTML vô hại, một file khoảng 11 MB) và đặt trong repo.
2. Ngoài hai dạng đường dẫn ở kiểm tra A, AI có hay tạo dạng nào khác không (ví dụ link đi qua app)?

**Đã có câu trả lời của agent duyệt bảo mật (20/12), Huy xác nhận lại:**
- Chuyển sang Private thì mọi link công khai lỗi, ảnh không hiện; phải đổi code sang link có hạn. Đã đưa vào khung việc gấp.
- 10 MB là hợp lý, nhưng file không nên đi qua hàm trên Vercel. Đã sửa prompt.
