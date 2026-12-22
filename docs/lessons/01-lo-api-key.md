---
id: DOC-LES-REPO-001
title: Đặc tả bài 1 - Lộ API key
version: 0.3.2
phase: Specification
domain: Security Education
tags: [lesson, api-key]
depends_on:
  - DOC-LES-REPO-000
  - DOC-LES-REPO-012
author: BA Agent
last_updated: 2026-12-23
---

# Bài 1. Lộ API key

**v0.3.0 (20/12)**: sửa theo ba bản duyệt do agent AI đóng vai. Đổi cách tìm key sang DevTools vì `Ctrl+F` cho kết quả "an toàn" giả. AI không còn được đọc key. Thêm key Google, OpenAI, `whsec_` vào bảng. Đổi thứ tự xử lý key bí mật.

**v0.3.1 (20/12)**: app mẫu đổi từ CRM sang web đặt lịch cho tiệm nail và spa ([mô tả app mẫu](../research/05-mo-ta-app-mau.md)). Đổi dòng "Lỗi trong app mẫu" và kịch bản ảnh động; nội dung kiểm tra và vá không đổi.

**v0.3.2 (23/12)**: khung chat AI của app mẫu dành cho cả khách chưa đăng nhập, nên prompt vá không còn bắt đăng nhập. Người đọc chọn ai được dùng tính năng. Dù chọn gì, server cũng phải giới hạn số lần dùng, và key mới phải có giới hạn chi tiêu.

| | |
| :--- | :--- |
| Tiêu đề cho người đọc | "Người lạ có đang dùng key của bạn không?" |
| Dành cho app có | AI, gửi email, thanh toán, bản đồ, hoặc từng được AI bảo dán vào một mã dài |
| Giải thích từ chính | API key giống mật khẩu để app dùng một dịch vụ bằng tiền của bạn |
| Cần chuẩn bị | [Trước khi bắt đầu](00-chuan-bi.md), mục 3 (DevTools) và mục 6 |
| Lỗi trong app mẫu | Prompt 6 (khung chat AI hỏi về dịch vụ và giá) |
| Xem trước | [Trang mô phỏng](01-mo-phong-trang.html) |

## 1. Đọc xong, người đọc làm được

1. Tự thấy key của app mình có nằm trong trình duyệt hay không.
2. Tắt key bị lộ, chuyển key về server, giới hạn số lần dùng, thay key mới và kiểm tra lại.
3. Thêm quy tắc để AI không đặt key vào trình duyệt nữa.

## 2. Bằng chứng

Một nghiên cứu quét 10 triệu trang web tìm thấy 1.748 key. 62% số key lộ qua JavaScript chỉ nằm trong file đã đóng gói, nên **công cụ quét mã nguồn bỏ sót, phải kiểm tra trên trang đang chạy**. Escape.tech tìm thấy hơn 400 key bị lộ trên khoảng 1.400 app vibecode. Chi tiết và cách sửa theo tài liệu chính thức: [bảng bằng chứng, bài 1](../research/06-bang-chung-10-loi.md#bài-1-lộ-api-key).

## 3. Yêu cầu từng phần

### Phần 1. Ảnh động
- **Dat**: kịch bản 3 khung: (1) khung chat AI của tiệm trả lời khách hỏi giá; (2) người lạ mở cùng trang và thấy key; (3) hóa đơn AI của chủ tiệm tăng vọt. Câu chốt: "App không báo lỗi gì, nên có thể tới lúc nhận hóa đơn bạn mới biết."
- **Huy**: dựng lỗi trên bản `vulnerable`, quay màn hình. Không cho thấy cách dùng key lấy được để gọi dịch vụ.
- **Đạt khi**: người chưa biết API key là gì, xem xong nói lại được "người lạ lấy key và tôi phải trả tiền".

### Phần 2. Cách tự kiểm tra (mức 1: người đọc tự thấy)

**AI không được đọc key.** Khi AI mở file `.env`, cả key bị gửi tới nhà cung cấp AI. Luật chặn AI đọc file cũng không chặn được script do AI tự viết rồi chạy. Vì vậy chia việc như sau:

1. **AI chỉ đọc code**, cho biết app dùng biến nào, cho dịch vụ nào, ở nút hay trang nào. Không mở file `.env`.
2. **Người đọc tự mở** file `.env.local` trong trình soạn thảo và chép 8 ký tự cuối của từng key. Huy cân nhắc cách thay thế cho người không mở được file: script của repo chỉ in tên và 8 ký tự cuối.
3. Mở app trên Chrome, **dùng thử đúng nút hoặc trang** AI đã chỉ ra.
4. Mở DevTools và tìm 8 ký tự đó ở **hai chỗ**: tab Sources (`Cmd+Option+F` hoặc `Ctrl+Shift+F`, tìm trong mọi file) và ô tìm kiếm của tab Network (tìm trong các yêu cầu gửi đi, kể cả header).

Có kết quả ở một trong hai chỗ nghĩa là key đã xuống trình duyệt. Dùng 8 ký tự **cuối** vì key kiểu cũ của Supabase (bắt đầu bằng `eyJ`) loại công khai và loại bí mật có phần đầu giống nhau.

**Bài phải cảnh báo**: `Ctrl+F` trên trang chỉ tìm trong chữ đang hiện, không tìm trong code, nên sẽ báo "không thấy" dù key đang lộ.

- **Dat**: viết các bước và bảng "key nào được phép lộ" (dưới đây). Viết lời cho hai hình "bị lộ" và "chưa thấy lộ".
- **Huy**: thử cách này trên bản `vulnerable` và `fixed`, chụp các bước trên Mac và Windows, chốt prompt.
- **Đạt khi**: người đọc kết luận đúng trên cả hai bản mà không hỏi ai.

```text
Without opening or printing any .env file, read my code and list every environment variable it uses for a key or secret. For each one show: its name, which service it is for, and which button or page uses it. Do not change any files.
```

| Key bắt đầu bằng | Thấy trong trình duyệt thì |
| :--- | :--- |
| Stripe `pk_`, Supabase `sb_publishable_` | Bình thường. Với Supabase, làm thêm bài 2 |
| Google `AIza` (bản đồ, Firebase) | Được phép nằm ở trình duyệt, **nhưng phải giới hạn tên miền** trong trang quản lý của Google. Đừng để AI chuyển lên server, bản đồ sẽ hỏng |
| Stripe `sk_`, `rk_`, `whsec_`; Supabase `sb_secret_` | Bị lộ |
| OpenAI `sk-` hoặc `sk-proj-` (dấu gạch ngang, khác Stripe `sk_` dấu gạch dưới) | Bị lộ |
| Key của dịch vụ AI hoặc gửi email khác | Bị lộ |
| Supabase kiểu cũ bắt đầu bằng `eyJ` | So 8 ký tự cuối với key `anon` trong trang quản lý Supabase. Trùng thì bình thường, không trùng thì coi là bị lộ (có thể là `service_role`) |
| Không chắc | Coi là bị lộ cho tới khi tra xong |

### Khung việc gấp

Key **bí mật** đã nằm trên trang ai cũng mở được thì phải coi như **đang bị dùng trộm**, vì người không biết code có thể mất vài ngày mới vá xong.

1. Tắt hoặc đổi key ngay trên trang quản lý của dịch vụ, **trước khi vá**. Chấp nhận tính năng dùng key đó tạm hỏng.
   - Stripe: Developers → API keys → đổi key (roll). Stripe cho giữ key cũ thêm một thời gian ngắn; chọn thời gian ngắn nhất.
   - Supabase key mới (`sb_secret_`): Settings → API Keys → tạo key bí mật mới, xóa key cũ.
   - Supabase key kiểu cũ (`eyJ`): tạo cặp key mới `sb_publishable_` / `sb_secret_`, cập nhật app, rồi tắt key kiểu cũ. Tắt key kiểu cũ là tắt cả `anon` lẫn `service_role`, nên app sẽ hỏng cho tới khi dùng key mới. Tạo key mới **không** tự thu hồi key cũ.
   - Dịch vụ AI: xóa key, đặt giới hạn chi tiêu cho key mới.
2. Xem trạng thái key trên trang quản lý để chắc key cũ đã tắt. **Không tự thử dùng key cũ.**
3. Báo team rằng tính năng đó tạm ngưng.

Huy xác nhận tên menu trên bản hiện tại của từng dịch vụ và chụp ảnh.

### Phần 3. Bản vá
- **Thứ tự**: (1) lưu bản hiện tại ([Trước khi bắt đầu, mục 7](00-chuan-bi.md)); (2) vá code; (3) tạo key mới, đặt giới hạn chi tiêu cho key nếu dịch vụ cho phép, đặt key vào biến môi trường trên Vercel (Settings → Environment Variables), **không** đặt tên bắt đầu bằng `NEXT_PUBLIC_`; (4) deploy lại, vì đổi biến môi trường trên Vercel chỉ có hiệu lực sau khi deploy lại; (5) kiểm tra lại. Nếu key bị lộ là key bí mật, khung việc gấp đã tắt key cũ trước bước (2).
- **Dat**: viết lời cho các bước. Nhắc người đọc không dán key mới vào khung chat. Giải thích chỗ điền thứ ba bằng ví dụ: khung chat hỏi giá dành cho mọi người, nút "viết email bằng AI" trong trang quản lý chỉ dành cho người đã đăng nhập.
- **Huy**: chốt prompt, viết code mẫu (Route Handler hoặc Server Action gọi dịch vụ thay cho trình duyệt, có giới hạn số lần dùng). Chọn cách giới hạn chạy được trên Vercel (xem mục 6).
- **Đạt khi**: tìm lại ở cả hai chỗ không còn kết quả; tính năng vẫn chạy với đúng người được dùng (với khung chat của app mẫu là cả khách chưa đăng nhập); nếu tính năng chỉ dành cho người đã đăng nhập thì người chưa đăng nhập gọi thẳng địa chỉ mới bị từ chối; gọi liên tục quá giới hạn thì bị chặn tạm thời; key mới có giới hạn chi tiêu; trang quản lý của dịch vụ cho thấy key cũ đã tắt.

```text
My secret key for [service name] is visible in the browser. It is used by [the button or page]. Move everything that uses this key to the server, so the browser never receives it. This feature is for [only logged-in users / everyone, including visitors who are not logged in]. If it is only for logged-in users, refuse requests from anyone who is not logged in. Either way, limit on the server how many times one person can use it per minute and per day, so a stranger cannot run up my bill. Do not open or print my .env files. Keep the app looking and working the same. When done, tell me in plain words: what you changed, the exact name of the variable I must add in Vercel (I will paste the new key there myself), how to redeploy, and what I should click to test it.
```

### Phần 4. Quy tắc cho AI
- **Huy viết quy tắc để AI**: chỉ dùng key bí mật ở server; không đặt key trong biến `NEXT_PUBLIC_`; không mở hay in file `.env`; không đưa file chứa key lên GitHub; khi người dùng dán key vào chat thì nhắc họ và không chép key vào code; tính năng gọi dịch vụ trả tiền phải có giới hạn số lần dùng cho mỗi người, đặt ở server; nếu tính năng chỉ dành cho người đã đăng nhập thì server phải kiểm tra đăng nhập.
- **Huy làm cấu hình**: chặn AI đọc `.env*` (luật `Read(./.env*)`) và bật sandbox. Dùng chung với bài 9.
- **Đạt khi**: trong cuộc trò chuyện mới, chạy prompt 6 của app mẫu, AI làm đúng mọi điều trên ở ít nhất 4 trong 5 lượt.

### Phần 5. Script
- **Huy**: đầu vào là địa chỉ app của chính người đọc. Script tải trang và các file JavaScript, tìm key theo mẫu (gồm `sk_`, `rk_`, `whsec_`, `sb_secret_`, `sk-proj-`, `eyJ`, `AIza`), giải mã key `eyJ` để biết là `anon` hay `service_role`. Với `AIza` thì nhắc kiểm tra giới hạn tên miền, không báo đỏ. Chỉ in phần cuối của key, không gửi key đi đâu.
- **Đạt khi**: báo đỏ với bản `vulnerable`, xanh với bản `fixed`, không báo nhầm key công khai. Khi không thấy gì thì ghi "Chưa tìm thấy key trong N file".

### Phần 6. Đo trước/sau
- **Huy**: theo [cách làm chung](00-khuon-chung.md#7-đo-trướcsau-cách-làm-chung). Chạy prompt 6 của app mẫu 5 lượt không có quy tắc và 5 lượt có quy tắc. Đếm số lượt key bí mật xuống trình duyệt và số lượt tính năng vẫn chạy (Q5).

## 4. Cách sửa sai mà AI hay đề xuất

| AI đề xuất | Vì sao sai |
| :--- | :--- |
| Đổi tên biến, hoặc mã hóa key rồi để ở trình duyệt | Trình duyệt vẫn có key, hoặc có cả cách giải mã |
| Xóa key khỏi code nhưng không đổi key | Key cũ đã lộ vẫn dùng được |
| Chuyển key về server nhưng không giới hạn số lần gọi | Người lạ gọi thẳng địa chỉ mới, không cần mở trang, và vẫn dùng dịch vụ bằng tiền của bạn |
| Bắt đăng nhập cho tính năng dành cho khách chưa đăng nhập, như khung chat hỏi giá | Tính năng hỏng với đúng những người nó phục vụ. Giữ cho mọi người dùng, nhưng giới hạn số lần ở server và đặt giới hạn chi tiêu cho key |
| Chỉ giới hạn ở giao diện, ví dụ khóa nút sau 10 câu hỏi | Người lạ không bấm nút mà gọi thẳng địa chỉ trên server. Giới hạn phải nằm ở server |
| Chuyển key Google Maps `AIza` về server | Bản đồ hỏng. Loại này cần giới hạn tên miền, không cần giấu |
| Xin bạn dán key mới vào chat để nó "điền giúp" | Key bị gửi tới nhà cung cấp AI. Tự dán vào Vercel |

## 5. Bài chưa kiểm tra được gì

- Trang và tính năng người đọc chưa mở khi kiểm tra. DevTools chỉ tìm trong những gì trang đã tải.
- Key đã đưa lên GitHub công khai, kể cả khi đã xóa file, vì lịch sử vẫn giữ. Gặp trường hợp này thì coi như key đã lộ và đổi key.
- Người cố tình đổi tài khoản hoặc đổi mạng để vượt giới hạn số lần. Giới hạn chi tiêu của key là chốt chặn cuối.

## 6. Câu hỏi cho Huy

1. Tìm 8 ký tự cuối có bỏ sót trường hợp nào không, ví dụ key bị cắt đôi khi đóng gói code?
2. Người đọc tự mở `.env.local` có khó với người dùng v0 hay Lovable không (họ có thể không thấy file)? Nếu khó thì dùng script, hay xem biến môi trường trên trang Vercel?
3. Khách chưa đăng nhập thì giới hạn số lần theo gì (địa chỉ IP, cookie), và dùng cách nào chạy được trên Vercel mà người không biết code tự làm được? Dịch vụ AI dùng trong app mẫu có cho đặt giới hạn chi tiêu theo từng key không?

**Đã có câu trả lời của agent duyệt bảo mật (20/12), Huy xác nhận lại:**
- Ô tìm kiếm của tab Network tìm được cả header lẫn nội dung trả về; `Ctrl+F` thì không. Đã sửa ở phần 2.
- Không có cách để AI đọc key mà key không bị gửi đi. Đã sửa: người đọc tự xem hoặc chạy script.
- Key kiểu cũ của Supabase cần hướng dẫn riêng. Đã thêm vào khung việc gấp.

![Mô phỏng trang bài 1](images/01-mo-phong-trang.png)
