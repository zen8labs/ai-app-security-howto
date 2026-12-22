---
id: DOC-EVD-REPO-001
title: Bằng chứng cho 10 lỗi
version: 0.2.0
phase: Specification
domain: Security Education
tags: [evidence, incidents, research]
depends_on:
  - DOC-MKT-REPO-001
author: BA Agent
last_updated: 2026-12-20
---

# Bằng chứng cho 10 lỗi

Mỗi bài cần ít nhất một sự cố thật và một tài liệu chính thức về cách sửa. Bảng dưới ghi rõ nguồn nào đã được đối chiếu tận gốc và nguồn nào chỉ là tin thứ cấp.

**Cách đọc cột "Độ tin cậy"**
- **Gốc**: đã đọc tại trang của người phát hiện, cơ sở dữ liệu lỗ hổng (NVD) hoặc nhà cung cấp.
- **Thứ cấp**: tin tức hoặc blog thuật lại, chưa đối chiếu được với nguồn gốc.
- **Có tranh cãi**: bên liên quan phản bác một phần.

Ngày kiểm tra: 16 và 20/12/2026.

## Bài 1. Lộ API key

| Bằng chứng | Nguồn | Độ tin cậy | Dùng trong bài |
| :--- | :--- | :--- | :--- |
| Quét 10 triệu trang web, tìm thấy 1.748 key của 14 nhà cung cấp. 62% số key lộ qua JavaScript chỉ nằm trong file đã đóng gói, nên công cụ quét mã nguồn bỏ sót. Key thường còn dùng được nhiều tháng, có khi nhiều năm | [arXiv 2603.12498](https://arxiv.org/abs/2603.12498) | Gốc, chưa bình duyệt | Lý do phải kiểm tra trên trang đang chạy, không chỉ trong code |
| Hơn 400 key bị lộ trên khoảng 1.400 app vibecode | [Escape.tech](https://escape.tech/state-of-security-of-vibe-coded-apps) | Gốc; hãng bán công cụ quét | Mở bài |
| Một app trên Lovable làm lộ dữ liệu của 18.697 người | [The Register, 27/02/2026](https://www.theregister.com/2026/02/27/lovable_app_vulnerabilities) | Thứ cấp; lời một nhà nghiên cứu | Mở bài |

**Cách sửa theo tài liệu chính thức**: [Next.js](https://nextjs.org/docs/app/guides/environment-variables) chép giá trị biến `NEXT_PUBLIC_` vào code gửi xuống trình duyệt. [Supabase](https://supabase.com/docs/guides/api/api-keys) quy định key `sb_publishable_` được công khai, key `sb_secret_` thì không. Về thứ tự xử lý key đã lộ: [Supabase](https://supabase.com/docs/guides/security/rotate-leaked-api-keys) yêu cầu sửa nguyên nhân trước rồi mới đổi key, trừ khi key đang bị dùng trộm. [Stripe](https://docs.stripe.com/keys-best-practices) yêu cầu đổi key ngay.

## Bài 2. Supabase thiếu phân quyền dữ liệu (RLS)

| Bằng chứng | Nguồn | Độ tin cậy | Dùng trong bài |
| :--- | :--- | :--- | :--- |
| CVE-2025-48757: 303 điểm truy cập trên 170 project (khoảng 10,3% trong 1.645 project đã quét) làm bằng Lovable thiếu RLS. Người lạ chưa đăng nhập đọc được bảng, có nơi còn ghi được | [Matt Palmer](https://mattpalmer.io/posts/statement-on-CVE-2025-48757/), [NVD](https://nvd.nist.gov/vuln/detail/CVE-2025-48757) | Gốc. Lovable phản bác, cho rằng mỗi khách hàng tự chịu trách nhiệm dữ liệu của mình | Câu chuyện chính |
| "Bảng trong schema được công khai mà không bật RLS thì role nào có quyền cũng đọc và ghi được" | [Supabase: RLS](https://supabase.com/docs/guides/database/postgres/row-level-security) | Gốc | Giải thích lỗi |

**Cách sửa**: bật RLS cho mọi bảng và viết chính sách theo chủ dữ liệu. Lưu ý: view mặc định bỏ qua RLS. Supabase có sẵn [Security Advisor](https://supabase.com/docs/guides/database/database-advisors) với các cảnh báo `0013 rls disabled in public`, `0008 rls enabled no policy` và `0024 permissive rls policy`.

## Bài 3. Webhook thanh toán Stripe

| Bằng chứng | Nguồn | Độ tin cậy | Dùng trong bài |
| :--- | :--- | :--- | :--- |
| CVE-2026-21894: node Stripe Trigger của n8n không kiểm tra chữ ký webhook, nên ai cũng gửi được sự kiện "đã thanh toán" giả | [NVD](https://nvd.nist.gov/vuln/detail/CVE-2026-21894) | Gốc | Câu chuyện chính |
| Một đợt quét báo 1.542 trong khoảng 6.000 web app nhận sự kiện Stripe giả không có chữ ký | [PT Security, 13/5/2026](https://dbugs.ptsecurity.com/news/stripe-webhook-signature-validation-bypass-in-1-5k-web-apps-20260513) | Thứ cấp, chưa thấy cách làm | Chỉ nhắc kèm ghi chú độ tin cậy |

**Cách sửa**: [Stripe](https://docs.stripe.com/webhooks) yêu cầu kiểm tra chữ ký trên nội dung gốc (raw body) của yêu cầu. Stripe CLI có lệnh `stripe trigger` để gửi sự kiện thử thật. [OWASP](https://cheatsheetseries.owasp.org/cheatsheets/Webhook_Security_Cheat_Sheet.html) xếp sự kiện giả là mối đe dọa chính của webhook.

## Bài 4. Phân quyền API (đổi ID xem được dữ liệu người khác)

| Bằng chứng | Nguồn | Độ tin cậy | Dùng trong bài |
| :--- | :--- | :--- | :--- |
| McHire, hệ thống tuyển dụng của McDonald's: nhà nghiên cứu đổi số ID và xem được hồ sơ ứng tuyển của người khác. Khoảng 64 triệu hồ sơ có thể bị truy cập | [Ian Carroll](https://ian.sh/mcdonalds), [Krebs](https://krebsonsecurity.com/?p=71668) | Gốc. Paradox cho biết 5 hồ sơ thực sự bị truy cập. Hai số không mâu thuẫn: 64 triệu là số có thể bị truy cập, 5 là số đã bị xem | Câu chuyện chính, ghi cả lời phản bác |
| Lỗi phân quyền theo từng đối tượng (BOLA) đứng số 1 trong OWASP API Top 10 năm 2023 | [OWASP API1:2023](https://owasp.org/API-Security/editions/2023/en/0xa1-broken-object-level-authorization/) | Gốc | Mức độ phổ biến |

**Cách sửa**: server kiểm tra chủ sở hữu ở mọi thao tác đọc, sửa và xóa ([CWE-639](https://cwe.mitre.org/data/definitions/639.html)). ID khó đoán không thay được bước kiểm tra này.

## Bài 5. Đăng nhập và phiên làm việc

| Bằng chứng | Nguồn | Độ tin cậy | Dùng trong bài |
| :--- | :--- | :--- | :--- |
| CVE-2025-29927: lỗi Next.js cho phép vượt qua bước kiểm tra đăng nhập nếu bước đó chỉ nằm trong middleware. App chạy trên Vercel không bị ảnh hưởng | [NVD](https://nvd.nist.gov/vuln/detail/CVE-2025-29927) | Gốc | Lý do kiểm tra phải nằm gần dữ liệu |
| Base44 (nền tảng vibecode): chỉ cần `app_id` công khai là tạo được tài khoản đã xác minh trong app riêng tư, vượt qua cả SSO | [Wiz, 7/2025](https://www.wiz.io/blog/critical-vulnerability-base44) | Gốc | Mở bài |

**Cách sửa**: [Next.js](https://nextjs.org/docs/app/guides/authentication) khuyên đặt các bước kiểm tra trong một lớp truy cập dữ liệu (Data Access Layer), còn Proxy chỉ dùng cho kiểm tra sơ bộ. Supabase có cảnh báo `0015 rls references user metadata`: user metadata là dữ liệu người dùng tự sửa được, nên không được dùng để xác định vai trò.

## Bài 6. Tải file lên

| Bằng chứng | Nguồn | Độ tin cậy | Dùng trong bài |
| :--- | :--- | :--- | :--- |
| Tea, app hẹn hò an toàn cho phụ nữ: kho lưu trữ cũ không được bảo vệ làm lộ khoảng 72.000 ảnh, trong đó có 13.000 ảnh selfie và giấy tờ tùy thân. Kho đó là Firebase, không phải Supabase | [Thông báo của Tea, qua Simon Willison](https://simonwillison.net/2025/Jul/26/official-statement-from-tea/) | Gốc (lời công ty) | Câu chuyện chính |

**Cách sửa**: [Supabase](https://supabase.com/docs/guides/storage/buckets/fundamentals) nói rõ bucket để Public thì ai có link cũng tải được và bỏ qua mọi kiểm soát truy cập. Signed URL có thời hạn nhưng [không thu hồi riêng từng link được](https://supabase.com/docs/guides/storage/serving/downloads). Có cảnh báo `0025 public bucket allows listing`. Gói Free giới hạn mỗi file tối đa 50 MB ([nguồn](https://supabase.com/docs/guides/storage/uploads/file-limits)).

## Bài 7. SQL injection và XSS

| Bằng chứng | Nguồn | Độ tin cậy | Dùng trong bài |
| :--- | :--- | :--- | :--- |
| Code do AI viết không chống được XSS ở 86% số mẫu; bản cập nhật mùa xuân 2026 vẫn chỉ đạt 15%. Thử trên nhiều ngôn ngữ, không riêng React | [Veracode](https://veracode.com/blog/spring-2026-genai-code-security) | Gốc; hãng bán công cụ | Mức độ phổ biến |
| React cảnh báo `dangerouslySetInnerHTML` với dữ liệu người dùng là "rất dễ tạo lỗ hổng XSS" | [React](https://react.dev/reference/react-dom/components/common) | Gốc | Chỗ lỗi hay nằm |

**Lưu ý cho đúng stack**: thư viện supabase-js không ghép chuỗi SQL, nên SQL injection hiếm gặp hơn. Chỗ dễ có lỗi là hàm SQL tự viết (gọi qua `rpc`) có ghép chuỗi, và chuỗi bộ lọc tự ghép từ chữ người dùng gõ. Huy cần xác nhận phạm vi này.

## Bài 8. Gói phần mềm giả

| Bằng chứng | Nguồn | Độ tin cậy | Dùng trong bài |
| :--- | :--- | :--- | :--- |
| 576.000 mẫu code từ 16 mô hình: trung bình 5,2% tên gói do mô hình thương mại gợi ý là không có thật, 21,7% với mô hình mã nguồn mở. Tổng cộng 205.474 tên bịa khác nhau | [USENIX Security 2025](https://www.usenix.org/conference/usenixsecurity25/presentation/spracklen) | Gốc, đã bình duyệt | Mức độ phổ biến |
| AI hay bịa ra gói Python (PyPI) `huggingface-cli`. Nhà nghiên cứu đăng ký một gói rỗng trùng tên đó; sau 3 tháng gói có hơn 30.000 lượt tải thật. Lệnh cài gói này còn xuất hiện trong README một repo của Alibaba | [Lasso Security](https://www.lasso.security/blog/ai-package-hallucinations) | Gốc | Câu chuyện chính |

## Bài 9. Prompt injection

| Bằng chứng | Nguồn | Độ tin cậy | Dùng trong bài |
| :--- | :--- | :--- | :--- |
| CVE-2025-54135 (CurXecute): Cursor dưới bản 1.3.9 có thể bị lệnh ẩn trong tin nhắn Slack đọc qua MCP chiếm quyền chạy lệnh | [NVD](https://nvd.nist.gov/vuln/detail/CVE-2025-54135) | Gốc | Câu chuyện chính |
| OWASP xếp prompt injection số 1 trong rủi ro của ứng dụng dùng mô hình ngôn ngữ. Kiểu gián tiếp xảy ra khi mô hình đọc trang web hoặc file chứa lệnh ẩn | [OWASP LLM01:2025](https://genai.owasp.org/llmrisk/llm01-prompt-injection/) | Gốc | Giải thích lỗi |
| Chỉ khoảng 4 đến 16% quy tắc bảo mật trong 481 file `CLAUDE.md` có cơ chế chặn tương ứng trong Claude Code | [arXiv 2608.23550](https://arxiv.org/abs/2608.23550) | Gốc, chưa bình duyệt | Cấu hình là lớp chặn chính, file `.md` chỉ là lớp phụ |

## Bài 10. AI xóa nhầm dữ liệu

| Bằng chứng | Nguồn | Độ tin cậy | Dùng trong bài |
| :--- | :--- | :--- | :--- |
| Replit, 7/2025: AI xóa database thật đang chạy, dù người dùng đã yêu cầu đóng băng mọi thay đổi. CEO Replit xác nhận; dữ liệu sau đó được khôi phục | [The Register](https://www.theregister.com/2025/07/21/replit_saastr_vibe_coding_incident/) | Thứ cấp; người trong cuộc tự kể | Câu chuyện chính |
| Claude Code, 12/2025: lệnh `rm -rf ... ~/` xóa sạch thư mục người dùng trên máy Mac | [Docker](https://www.docker.com/blog/coding-agent-horror-stories-the-rm-rf-incident/) | Thứ cấp, kể lại từ Reddit | Ví dụ thứ hai |

**Điều người đọc thường không biết**:
- Tính năng quay lại (checkpoint) của Claude Code [không hoàn tác thay đổi do lệnh terminal gây ra](https://code.claude.com/docs/en/checkpointing).
- Supabase chỉ [tự sao lưu hằng ngày cho gói trả phí](https://supabase.com/docs/guides/platform/backups); gói Free được khuyên tự xuất dữ liệu ra.

## Cần làm thêm

- Tìm thêm ví dụ thật cho bài 3. Hiện chỉ có một CVE trên nền tảng tự động hóa và một đợt quét chưa rõ cách làm.
- Mỗi câu chuyện chính cần Huy đọc nguồn gốc trước khi đưa vào bài.
- Không nêu tên app của người dùng bình thường. Chỉ dùng tên công ty hoặc sản phẩm đã được báo chí đưa tin.
