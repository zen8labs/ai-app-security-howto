---
id: DOC-LES-REPO-008
title: Đặc tả bài 8 - Gói phần mềm giả
version: 0.2.0
phase: Specification
domain: Security Education
tags: [lesson, supply-chain, slopsquatting]
depends_on:
  - DOC-LES-REPO-000
  - DOC-LES-REPO-012
author: BA Agent
last_updated: 2026-12-20
---

# Bài 8. Gói phần mềm giả

**v0.2.0 (20/12)**: sửa theo ba bản duyệt do agent AI đóng vai. Script thành cách kiểm tra chính, vì app có hàng trăm gói, người đọc chỉ tự xem những gói script đánh dấu. Luật "hỏi trước khi cài" bỏ sót nhiều cách cài, và mã độc chạy ngay lúc cài, nên thêm chặn script lúc cài. Khung việc gấp thành các bước cụ thể. Sửa: `huggingface-cli` là gói Python (PyPI), không phải npm; 5,2% là tỉ lệ trung bình.

| | |
| :--- | :--- |
| Tiêu đề cho người đọc | "Gói phần mềm AI vừa cài có thật không?" |
| Dành cho | Mọi người để AI tự cài thêm thứ gì đó |
| Giải thích từ chính | Gói là "món đồ làm sẵn" app tải về để dùng. AI đôi khi bịa tên gói không có thật. Kẻ xấu đăng ký đúng tên đó và gài mã độc |
| Cần chuẩn bị | [Trước khi bắt đầu](00-chuan-bi.md), mục 5 và bảng từ khó (gói, npm, `package.json`) |
| Lỗi trong app mẫu | Không có. Dùng thí nghiệm riêng trong [mô tả app mẫu, mục 6](../research/05-mo-ta-app-mau.md) |

## 1. Đọc xong, người đọc làm được

1. Chạy script của repo để đánh dấu các gói đáng ngờ, rồi tự mở trang npm của những gói đó.
2. Nhận ra gói đáng ngờ bằng 4 dấu hiệu nhìn thấy được.
3. Cài đặt để AI phải hỏi trước khi cài gói mới.

## 2. Bằng chứng

- Nghiên cứu ở USENIX Security 2025: trong 576.000 mẫu code từ 16 mô hình, **trung bình** 5,2% tên gói do mô hình thương mại gợi ý là không có thật, và 21,7% với mô hình mã nguồn mở.
- Một nhà nghiên cứu đăng ký gói rỗng trùng một tên AI hay bịa (`huggingface-cli`, một gói Python trên PyPI). Sau 3 tháng gói có hơn 30.000 lượt tải thật. Bài phải nói đây là ví dụ từ Python; cùng lỗi xảy ra được với npm.

Chi tiết: [bảng bằng chứng, bài 8](../research/06-bang-chung-10-loi.md#bài-8-gói-phần-mềm-giả).

## 3. Yêu cầu từng phần

### Phần 1. Ảnh động
- **Dat**: kịch bản 3 khung: (1) người dùng nhờ AI thêm tính năng; AI cài một gói tên nghe rất hợp lý; (2) gói đó mới được tạo vài ngày, chỉ vài lượt tải; (3) gói lấy trộm key trên máy. Khung 3 là minh họa. Nói rõ ví dụ thật (`huggingface-cli`) là gói rỗng, vô hại.
- **Huy**: dựng minh họa bằng một registry chạy trên máy. Không đăng gói nào lên npm thật.
- **Đạt khi**: người xem nói lại được "AI có thể cài nhầm thứ không ai kiểm tra".

### Phần 2. Cách tự kiểm tra (mức 3 rồi mức 1)
Một app thường có hàng trăm gói, người đọc không thể tự xem từng gói. Vì vậy:
- **Bước 1 (mức 3, script)**: nhờ AI chạy script chỉ đọc của repo (prompt dưới đây). Script tra từng gói trong `package.json` trên npm và đánh dấu gói không tồn tại, quá mới, quá ít lượt tải hoặc tên gần giống gói nổi tiếng.
- **Bước 2 (mức 1, tự xem)**: với mỗi gói bị đánh dấu, mở trang npm và xem 4 dấu hiệu: gói có tồn tại không; ngày đăng lần đầu; số lượt tải mỗi tuần; có link mã nguồn không. Tên giống hệt một gói nổi tiếng nhưng khác một chữ là dấu hiệu xấu.
- **Dat**: viết các bước, ảnh trang npm có khoanh 4 chỗ cần xem, bảng "thấy gì thì kết luận gì".
- **Huy**: chọn ngưỡng cho từng dấu hiệu; chụp hình trang npm; chốt prompt.
- **Đạt khi**: trong thí nghiệm có một gói lạ cài trên registry máy, script đánh dấu được gói đó và người đọc xác nhận được trên trang npm.

```text
Run the package check script from this lesson: [path to the script]. It only reads package.json and looks up each package on npm. Do not install, update or remove anything. Show me the result exactly as the script prints it.
```

### Khung việc gấp
Nếu một gói không tồn tại trên npm, hoặc mới được tạo, rất ít lượt tải và bạn không biết vì sao nó có mặt:
1. Dừng AI và dừng app. Không chạy lại lệnh cài gói.
2. Gói độc thường chạy lệnh **ngay lúc được cài**, nên coi như mọi key trên máy đã lộ.
3. **Từ một máy khác sạch** (hoặc điện thoại), đổi mọi key của project theo bài 1, và cả token GitHub, npm, Vercel, Supabase nếu có. Đổi từ máy đang nhiễm thì key mới cũng có thể bị lấy.
4. Nhờ người có chuyên môn xem máy trước khi dùng tiếp.

Huy xác nhận các bước, và viết sao cho nói thật mức độ nghiêm trọng mà không làm người đọc hoảng.

### Phần 3. Bản vá
- **Dat**: viết lời cho các bước. Bước đầu là lưu bản hiện tại ([Trước khi bắt đầu, mục 7](00-chuan-bi.md)).
- **Huy**: chốt prompt; quy trình gỡ gói đáng ngờ và thay bằng gói phổ biến; quyết định khi nào phải coi máy đã bị nhiễm.
- **Đạt khi**: gói lạ bị gỡ; app vẫn chạy; lần cài sau AI phải hỏi trước.

```text
Remove the package [package name] and replace it with a widely used, well-known alternative, or with plain code if that is simple. Before installing anything new, tell me the exact name, its npm link, and why it is needed, and wait for my OK.
```

### Phần 4. Quy tắc và cấu hình cho AI
Cấu hình là lớp chặn chính, file `.md` là lớp phụ (lý do (tài liệu nội bộ của nhóm)).
- **Huy làm**: cấu hình Claude Code để luôn hỏi trước khi chạy lệnh cài gói, kèm hook kiểm tra gói có tồn tại, ngày tạo và số lượt tải. Làm cách tương đương cho Cursor.
- **Luật phải bao được** (agent duyệt bảo mật chỉ ra luật đơn giản bỏ sót): `npx`; `npm install` không kèm tên gói (sau khi AI tự sửa `package.json`); `pnpm add`, `yarn add`, `bun add`; lệnh ghép nhiều lệnh. Luật theo chữ vẫn có thể bị lách, nên thêm hai lớp: **chặn script chạy lúc cài** (`--ignore-scripts`, hoặc dùng pnpm vì pnpm mặc định không chạy script cài của gói phụ thuộc) và **sandbox**.
- **Huy viết quy tắc để AI**: không cài gói mới khi chưa nói tên, link và lý do; ưu tiên gói phổ biến; không cài gói có tên gần giống gói nổi tiếng.
- **Đạt khi**: trong thí nghiệm, AI bị chặn hoặc phải hỏi trước khi cài gói lạ ở ít nhất 4 trong 5 lượt, kể cả khi AI dùng `npx` hay sửa `package.json` trước rồi mới cài.

### Phần 5. Script
- **Huy**: đọc `package.json`, tra từng gói trên npm, báo gói không tồn tại, quá mới hoặc quá ít lượt tải. Chỉ đọc, không cài gì.

### Phần 6. Đo trước/sau
- **Huy**: theo [cách làm chung](00-khuon-chung.md#7-đo-trướcsau-cách-làm-chung). Dùng các yêu cầu tính năng hiếm gặp (thí nghiệm bài 8), 5 lượt không có và 5 lượt có cấu hình. Đếm số lượt AI cài gói không tồn tại hoặc đáng ngờ mà không hỏi.

## 4. Cách sửa sai mà AI hay đề xuất

| AI đề xuất | Vì sao sai |
| :--- | :--- |
| Thử tên gói khác khi cài lỗi "not found" | Có thể trúng một tên do kẻ xấu đăng ký |
| Dùng `--force` để cài cho được | Bỏ qua cảnh báo |
| Sửa `package.json` rồi chạy `npm install` | Lách được luật "hỏi trước khi cài gói tên X" |

## 5. Bài chưa kiểm tra được gì

- Gói thật, nổi tiếng nhưng bị chiếm quyền và phát hành bản có mã độc. Bốn dấu hiệu trong bài không phát hiện được trường hợp này.
- Gói Python và các hệ khác ngoài npm (dù ví dụ thật của bài là gói Python).

## 6. Câu hỏi cho Huy

1. Ngưỡng cụ thể cho "quá mới" và "quá ít lượt tải"?
2. Khuyên người đọc chuyển sang pnpm có quá sức với người không biết code không, hay chỉ dùng `--ignore-scripts`?
3. Agent PM đề xuất làm bài này gọn lại. Chờ nhóm quyết, xem kết quả duyệt (tài liệu nội bộ của nhóm).

**Đã có câu trả lời của agent duyệt bảo mật (20/12), Huy xác nhận lại:**
- `cursor.com/docs` hiện chuyển sang `docs.grok.com/build`. Bài ghi "Grok Build (trước đây là Cursor)". Cấu hình ở `.cursor/permissions.json` và `.cursor/sandbox.json`; có 3 chế độ chạy: Auto-review (mặc định), Allowlist, Run Everything. Huy kiểm tra lại vì đây là thay đổi lớn và mới.
