---
id: DOC-LES-REPO-000
title: Khuôn chung cho 10 bài
version: 0.2.0
phase: Specification
domain: Security Education
tags: [lesson, template]
depends_on:
  - DOC-PED-REPO-001
  - DOC-EVD-REPO-001
author: BA Agent
last_updated: 2026-12-20
---

# Khuôn chung cho 10 bài

Mọi bài dùng chung khuôn này. Đặc tả từng bài chỉ ghi phần riêng của bài đó. Lý do của các quy tắc ở đây: Cách dạy và cách sửa (tài liệu nội bộ của nhóm).

Những việc chuẩn bị dùng chung cho nhiều bài (tài khoản thử, DevTools, tìm project Supabase, khi app hỏng sau khi vá, bảng từ khó) nằm ở [trang Trước khi bắt đầu](00-chuan-bi.md).

**v0.2.0 (20/12)**: sửa theo ba bản duyệt do agent AI đóng vai (người vibecode, dev bảo mật, PM), không phải người thật. Xem kết quả duyệt (tài liệu nội bộ của nhóm).

## 1. Ai làm gì

**Dat Bui chỉ làm nội dung. Mọi bước kỹ thuật do Huy làm**, vì Huy là người có chuyên môn bảo mật.

| Việc | Dat Bui | Huy |
| :--- | :--- | :--- |
| Lời văn, câu chuyện, tiêu đề, chú thích hình | Viết | Kiểm tra đúng kỹ thuật |
| Kịch bản cho ảnh động và ảnh chụp | Viết: mỗi khung cho thấy gì, chú thích gì | Dựng lỗi trên app mẫu, quay và chụp |
| Cách tự kiểm tra | Viết lời cho từng bước, theo cách Huy đã thử được | Thiết kế cách kiểm tra, thử trên bản lỗi và bản đã sửa |
| Bản vá | Viết lời cho phần việc gấp và các bước | Viết và thử prompt vá, viết code mẫu |
| Quy tắc cho AI | Viết câu giới thiệu | Viết nội dung quy tắc, cấu hình và hook |
| Script kiểm tra | Viết câu giải thích kết quả đỏ và xanh | Viết và thử script |
| Kết quả đo | Viết câu kết luận dễ hiểu | Chạy đo, ghi số liệu |
| Đọc thử với người không biết code | Tổ chức, ghi lại chỗ người đọc bị kẹt | Sửa phần kỹ thuật nếu cần |
| Duyệt bảo mật | | Một dev khác đọc lại phần Huy viết (Q15) |

Prompt trong bài vừa là nội dung vừa là kỹ thuật. Đặc tả có sẵn prompt nháp; **Huy chịu trách nhiệm bản cuối**, vì prompt phải chạy đúng.

## 2. Thứ tự trên trang

| # | Mục | Có trong proposal? | Yêu cầu |
| :---: | :--- | :---: | :--- |
| 0 | Tiêu đề dạng câu hỏi, thời gian đọc, cần chuẩn bị gì | Thêm | Tiêu đề dùng lời của người đọc, ví dụ "Người lạ có đang dùng key của bạn không?". "Cần chuẩn bị" trỏ tới mục của [trang Trước khi bắt đầu](00-chuan-bi.md) |
| 0 | "Bài này dành cho bạn nếu..." | Thêm | Tối đa 3 dòng, nêu tính năng của app. Giải thích từ kỹ thuật chính ở đây |
| 1 | Ảnh động minh họa lỗi | Có | 3 khung: app chạy bình thường → người lạ làm một việc đơn giản → hậu quả. Kèm một hình tĩnh cùng nội dung. Có một câu nói về sự cố thật |
| 2 | Cách tự kiểm tra | Có | Phải nằm ngay sau phần 1. Theo thứ tự ưu tiên ở mục 2 của tài liệu cách dạy (tài liệu nội bộ của nhóm) |
| | Bảng "thấy gì thì kết luận gì" | Thêm | Khi kết quả có thể gây hiểu nhầm |
| | Khung "việc gấp" | Thêm | Việc làm ngay khi đã có người khai thác lỗi, không cần sửa code. **Phải là các bước cụ thể** (bấm gì, ở trang nào, hậu quả là gì), không viết "nhờ Huy" hay "nhờ chuyên gia". Huy xác nhận từng bước |
| 3 | Bản vá | Có | Lưu bản hiện tại → prompt → kiểm tra lại → code mẫu thu gọn. Có danh sách cách sửa sai mà AI hay đề xuất. Trỏ tới mục "App hỏng sau khi vá" của trang Trước khi bắt đầu |
| 4 | Quy tắc cho AI | Có | Một prompt để AI tự thêm vào project, giữ nguyên nội dung cũ |
| 5 | Script kiểm tra | Có | Thu gọn |
| 6 | Kết quả đo trước/sau | Có | Thu gọn, chỉ lộ một câu kết luận |
| 7 | "Bài này chưa kiểm tra được gì" | Thêm | Bắt buộc, theo mục rủi ro của proposal |
| 8 | Ngày kiểm tra, công cụ và phiên bản, người duyệt | Thêm | Ghi tên chuyên gia đã duyệt bảo mật |

## 3. Quy tắc viết

1. **Mỗi đoạn dọa phải đi kèm việc làm được ngay.** Không kết thúc phần nào bằng nỗi sợ.
2. **Câu chuyện mở bài kể về người giống người đọc.** Chỉ dùng sự cố đã có trong [bảng bằng chứng](../research/06-bang-chung-10-loi.md), ghi nguồn. Không nêu tên người bình thường.
3. **Từ kỹ thuật được giải thích ngay lần đầu dùng**, bằng một câu so sánh đời thường.
4. **Mỗi bước một thao tác.** Đánh số. Bước nào có bấm thì có ảnh chụp.
5. **Mỗi bước có dòng "nếu bạn thấy khác"** để người đọc tự gỡ khi bị kẹt.
6. **Kết quả kiểm tra phải thấy bằng mắt.** Khi không có kết quả, viết "chưa thấy lỗi", không viết "app an toàn".
7. **Đọc trong khoảng 10 phút**, không tính thời gian AI sửa code.
8. **Chỉ kiểm tra app của chính mình.** Phần kiểm tra ghi rõ điều này. Thanh toán chỉ thử ở chế độ test.
9. **Thử trên bản ghi thử và xóa ngay sau khi thử.** Không thử trên dữ liệu khách thật.
10. **Không bao giờ để AI đọc key.** Prompt không được yêu cầu AI mở hay in file `.env`. Việc cần xem key thì người đọc tự làm, hoặc chạy script của repo (script chỉ in phần cuối của key).
11. **Prompt có chỗ để điền** thì dùng `[ngoặc vuông]`, ví dụ `[tên nút dùng key]`.
12. **Không dọa thêm trong prompt.** Viết "If you see a permission error, fix the rules instead of turning the protection off", không viết "even if something breaks".

## 4. Hình ảnh

| Loại | Dùng khi | Yêu cầu |
| :--- | :--- | :--- |
| Ảnh động | Câu chuyện ở phần 1 | Khoảng 10 giây, dưới 10 MB, đúng 3 khung. GitHub cho người dùng tắt ảnh động, nên luôn kèm hình tĩnh |
| Ảnh chụp có khoanh đỏ | Bước có thao tác | Một chỗ khoanh mỗi hình. Có bản Mac và Windows khi hai bên khác nhau |
| Hai hình cạnh nhau | Kết quả "có lỗi" và "chưa thấy lỗi" | Phân biệt bằng chữ và ký hiệu ✕ ✓, không chỉ bằng màu |

Mọi hình có mô tả bằng chữ (alt text) và chỉ dùng dữ liệu giả. Key giả viết sao cho công cụ quét không nhận nhầm là key thật (Huy chọn cách viết).

## 5. Bài hoàn thành khi

- [ ] Có đủ các mục ở mục 2, và khung việc gấp là các bước cụ thể đã được Huy thử.
- [ ] Cách tự kiểm tra cho kết quả đúng trên cả bản `vulnerable` và `fixed` của app mẫu.
- [ ] Prompt vá chạy được trên bản `vulnerable` **ít nhất 4 trong 5 lượt**, mỗi lượt một cuộc trò chuyện mới, và cách tự kiểm tra cho kết quả "chưa thấy lỗi" sau khi vá.
- [ ] Quy tắc ở phần 4 đạt ít nhất 4 trong 5 lượt (mục "Đạt khi" của phần 4 trong từng bài hiểu theo nghĩa này).
- [ ] Không prompt nào yêu cầu AI mở file chứa key.
- [ ] Ít nhất một người không biết code làm được phần kiểm tra và phần vá mà không cần hỏi ai.
- [ ] Từ kỹ thuật nào cũng được giải thích ở lần dùng đầu tiên.
- [ ] Sự cố thật trong bài có trong bảng bằng chứng và ghi nguồn.
- [ ] Một người không viết phần code đã duyệt bảo mật.
- [ ] Có ngày kiểm tra, công cụ, phiên bản và tên người duyệt.

## 6. Huy bàn giao gì cho mỗi bài

|  #  | Sản phẩm                                         | Ghi chú                               |
| :-: | :----------------------------------------------- | :------------------------------------ |
|  1  | Ảnh động và hình tĩnh cùng nội dung              | Theo kịch bản 3 khung của Dat         |
|  2  | Ảnh chụp từng bước, có khoanh đỏ, Mac và Windows | Chụp trên bản `vulnerable` và `fixed` |
|  3  | Bản cuối của mọi prompt trong bài                | Kèm số lượt chạy đạt trên 5           |
|  4  | Code mẫu của bản vá                              | Thu gọn trong bài                     |
|  5  | File quy tắc và file cấu hình để chép            | Bài 8, 9, 10: cấu hình là chính       |
|  6  | Script, kèm câu lệnh chạy và mẫu kết quả đỏ/xanh | Thử trên cả hai bản                   |
|  7  | Bảng số liệu đo trước/sau (mục 7)                |                                       |
|  8  | Ghi chú công cụ, phiên bản, ngày thử             | Dùng cho mục 8 của trang bài          |
|  9  | Tên người duyệt bảo mật và ngày duyệt            | Q15                                   |

## 7. Đo trước/sau: cách làm chung

Đề xuất, Huy chốt:

- Mỗi bên 5 lượt, mỗi lượt một cuộc trò chuyện mới, cùng công cụ, cùng model, cùng phiên bản. Ghi lại cả ba.
- Báo số thô dạng "4/5 lượt", không đổi sang phần trăm vì mẫu quá nhỏ.
- Chỉ viết "quy tắc giúp giảm lỗi" khi số lượt có lỗi giảm **từ 3 lượt trở lên**. Chênh ít hơn thì viết "chưa thấy khác biệt rõ".
- Ghi thêm số lượt tính năng vẫn chạy đúng, để thấy quy tắc có làm hỏng app không.
- Agent PM đề xuất chỉ đo kỹ một bài với ba nhóm (không quy tắc, nhắc ngắn, quy tắc đầy đủ). Việc này chờ nhóm quyết, xem kết quả duyệt (tài liệu nội bộ của nhóm).

## 8. Cách đọc đặc tả từng bài

Mỗi đặc tả có các mục: người đọc làm được gì, bằng chứng, yêu cầu cho từng phần (Dat viết gì, Huy làm gì, đạt khi nào), điều chưa kiểm tra được, cách sửa sai mà AI hay đề xuất, và câu hỏi cho Huy. Prompt trong đặc tả là bản nháp bằng tiếng Anh, vì bài viết bằng tiếng Anh.
