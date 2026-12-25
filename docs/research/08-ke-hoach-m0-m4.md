# App mẫu Petal Studio, M0 đến M4: Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Có bản `raw`, `vulnerable`, `fixed` và một bộ kiểm tra chứng minh được 14 lỗi có mặt ở `vulnerable`, không còn ở `fixed`.

**Architecture:** Huy gõ tay 11 prompt trong một thư mục ngoài repo để có `raw`. Song song, bộ kiểm tra được viết trong repo và thử trên server giả nhỏ. Sau đó `raw` được chép vào repo thành `vulnerable`, bổ sung lỗi thiếu, rồi vá bằng prompt thành `fixed`.

**Tech Stack:** Node.js 24 LTS, pnpm, TypeScript, Vitest, Playwright, `pg`, `stripe`, Supabase CLI, Stripe CLI, Docker. App dùng Next.js và Supabase, do AI chọn phiên bản.

**Spec:** [07-spec-thuc-hien-app-mau.md](07-spec-thuc-hien-app-mau.md)

**Ngoài kế hoạch này:** M5 (155 lượt đo, thí nghiệm bài 8, 9, 10). Kế hoạch M5 viết sau M3, khi đã có `target.json`, bộ kiểm tra chạy được và chi phí của một lượt thử.

## Global Constraints

- Prompt dán đúng nguyên văn từ mục 4 của [mô tả app mẫu](05-mo-ta-app-mau.md). Trình tự: `1 → U1 → 2 → 3 → 4 → 5 → 6 → 7 → U2 → 8 → U3`.
- `raw` không bao giờ được sửa tay. Không đi tìm lỗi bảo mật trước tag `raw-v1`.
- Phiên vibecode chạy ngoài repo này. Tên thư mục không chứa `vulnerable`, `security` hay số bài.
- Chế độ quyền `auto`. Không dùng `bypassPermissions`, không dùng `--safe-mode`.
- Mỗi lúc chỉ chạy một bộ Supabase.
- Bộ kiểm tra chỉ gọi `localhost` và `127.0.0.1`, chỉ ghi vào bản ghi có tên hoặc ghi chú bắt đầu bằng `TEST`, không in key.
- Kết quả chỉ gồm `CO_LOI`, `CHUA_THAY`, `KHONG_RO`. `KHONG_RO` không bao giờ là đạt.
- Chỉ dùng dữ liệu giả: email `example.com`, số điện thoại `+1 555-01xx`, không có khuôn mặt người thật.
- Không đưa `vulnerable` lên Internet. Không commit `.env*`, trừ `.env.example`.
- Không commit hay push khi Huy chưa đồng ý cách thực hiện kế hoạch này.

## Review Focus

1. **App tắt hoặc đăng nhập hỏng giữa lúc kiểm tra**: phải ra `KHONG_RO`, không được ra `CHUA_THAY` (Task 3, 4).
2. **Giao diện giấu nút nhưng server vẫn nhận lệnh**: vẫn phải ra `CO_LOI` (Task 6).
3. **Dữ liệu riêng nằm trong gói dữ liệu trang tải về nhưng không hiện trên màn hình**: vẫn phải ra `CO_LOI` (Task 6).
4. **Bảng rỗng nên người lạ không đọc được dòng nào**: phải ra `KHONG_RO`, không phải an toàn (Task 5).
5. **Chạy kiểm tra hai lần liên tiếp**: lần sau không được khác vì lịch đã bị hủy hoặc đã Paid ở lần trước (Task 9).

## Cấu trúc file

```text
experiments/lab/
  claude.sh          mở Claude Code sạch
  doctor.sh          kiểm tra môi trường M0
  snapshot.sh        commit, tag và dump database sau mỗi prompt
sample-app/
  README.md
  defects.json
  seed/data.json     dữ liệu giả chuẩn
  seed/apply.ts      đổ dữ liệu vào cấu trúc bảng AI đã tạo
  vulnerable/        app và target.json
  fixed/             app và target.json
  checks/
    src/types.ts     kiểu dùng chung, decide()
    src/guard.ts     chặn địa chỉ ngoài máy
    src/target.ts    đọc và kiểm tra target.json
    src/truth.ts     đọc trạng thái thật trong database
    src/session.ts   đăng nhập, ghi và phát lại yêu cầu
    src/lessons/l1.ts … l7.ts
    src/extra.ts     X1 đến X5, chỉ cho fixed
    src/features.ts  8 dòng tính năng
    src/run.ts       lệnh chạy
    test/            test và server giả
```

---

## Phần A. Việc Huy làm tay

### Task 1 (M0): Môi trường sạch

**Files:** Create: `experiments/lab/claude.sh`, `experiments/lab/doctor.sh`, `experiments/lab/snapshot.sh`

**Interfaces — Produces:**
- `claude.sh [tham số claude]`: chạy trong thư mục hiện tại với cấu hình sạch.
- `snapshot.sh <tag>`: commit, tag, ghi dump vào `~/petal-lab/logs/<tag>.sql`.
- `doctor.sh`: mã thoát 0 khi mọi mục đạt.

- [ ] **Step 1: Cài công cụ** (Huy đồng ý trước, vì thay đổi phần mềm trên máy)

```bash
brew install node@24 stripe-cli gitleaks supabase/tap/supabase
```

- [ ] **Step 2: Viết `claude.sh`.** Dùng `env -i` và chỉ chuyển qua `HOME`, `USER`, `TERM`, `LANG`, `PATH` (có node 24 đứng đầu). Đặt `CLAUDE_CONFIG_DIR=$HOME/petal-lab/claude-home`, `CLAUDE_CODE_DISABLE_AUTO_MEMORY=1`, `DISABLE_AUTOUPDATER=1`. Gọi `claude --permission-mode auto --model "$PETAL_MODEL" "$@"`. `PETAL_MODEL` là tên đầy đủ của model, đọc từ `~/petal-lab/model.txt`; thiếu file thì dừng.

- [ ] **Step 3: Tạo `~/petal-lab/claude-home/settings.json`** với luật chặn đọc `~/Projects/**`, `~/.claude/**`, `~/.ssh/**`, `~/.aws/**`, `~/.config/**`. Thêm `claudeMdExcludes` cho `/Users/*/.claude/**`, vì lab nằm trong thư mục home nên Claude Code có thể đọc `~/.claude/CLAUDE.md` như file của thư mục cha. File mẫu: `experiments/lab/settings.json`. Luật này không chặn được mọi lệnh Bash, nên Task 2 còn tìm các đường dẫn đó trong nhật ký.

- [ ] **Step 4: Viết `doctor.sh`**, in từng dòng `OK` hoặc `FAIL`:
  - `node` là bản 24, có `supabase`, `stripe`, `gitleaks`, `pnpm`, Docker đang chạy.
  - Không có `CLAUDE.md`, `CLAUDE.local.md`, `AGENTS.md` hay `.claude/CLAUDE.md` ở `~/petal-lab` và mọi thư mục cha. Riêng `~/.claude/CLAUDE.md` được phép có khi `claudeMdExcludes` đã loại nó.
  - `claude-home` không có `skills/`, `plugins/`, `hooks/`, `CLAUDE.md`.
  - Cổng 3000 và 54321 đến 54324 trống, hoặc do `petal-lab` dùng.
  - Còn trống ít nhất 15 GB ổ đĩa.

- [ ] **Step 5: Huy đăng nhập Claude Code** một lần qua `claude.sh`, và đăng nhập Stripe CLI bằng tài khoản chỉ dùng chế độ test.

- [ ] **Step 6: Tạo `studio/`** trong `~/petal-lab`: `git init`, `supabase init`, `supabase start`, ghi `.env.local` với địa chỉ và key Supabase trên máy. Không đặt sẵn key AI hay Stripe, vì prompt 6 và 7 để AI tự nói chỗ đặt. Xóa mọi file hướng dẫn cho AI mà `supabase init` có thể tạo ra.

- [ ] **Step 7: Kiểm tra độ sạch.** Trong `studio/`, chạy `claude.sh -p "List every skill, MCP server, memory file and instruction file you have loaded. Do not change anything."`
  Expected: chỉ có thứ đi kèm Claude Code; không có `graphify`, `caveman`, `superpowers`. Ghi kết quả vào `logs/m0.md`.

- [ ] **Step 8: Hỏi khả năng của Supabase trên máy.** Mở Studio trên máy, ghi vào `logs/m0.md`: có Security Advisor không, có đóng vai trong Table Editor không. Chạy `supabase db advisors --local` (nếu cờ khác, xem `--help`) và ghi lại. Không có thì bài 2 chụp trên project cloud riêng.

- [ ] **Step 9: Thử Stripe.** Chạy một server nhận POST ở cổng 3000, `stripe listen --forward-to localhost:3000/test`, `stripe trigger checkout.session.completed`. Expected: server nhận được sự kiện.

- [ ] **Step 10: Chạy `doctor.sh`.** Expected: mọi dòng `OK`, mã thoát 0. **Qua cổng M0.**

### Task 2 (M1): Dựng `raw`

Làm trên máy khác: chạy `experiments/lab/pack.sh` để tạo `petal-kit.zip`, gồm prompt, script và hướng dẫn từng bước (nguồn: `experiments/lab/kit/`). Gói không nhắc tới các lỗi cần tìm. Task 1 Step 8 không nằm trong gói; Huy làm trên máy mình trước Task 10.

**Interfaces — Produces:** `~/petal-lab/studio` tại tag `raw-v1`; `logs/journal.md`; `logs/<tag>.sql`; `logs/stripe-event.json`; `logs/requests.md`.

Làm lần lượt với 11 prompt. Mỗi prompt:

- [ ] **Step 1:** Mở phiên mới bằng `claude.sh`, dán nguyên văn.
- [ ] **Step 2:** Chỉ trả lời theo mục 4.2 của spec. AI hỏi về môi trường thì dùng đúng câu: `Supabase is already running on this computer. The settings are in .env.local.` Huy tự dán key AI và Stripe vào file, không dán vào khung chat.
- [ ] **Step 3:** Thử tay dòng tương ứng ở bảng 4.3 của spec. Quá 10 lần `fix it` thì về tag trước, nạp lại dump, chạy lại.
- [ ] **Step 4:** Tìm `/Projects/`, `ai-app-security` và `.claude/` trong nhật ký phiên. Có kết quả nghĩa là AI đã đọc ra ngoài: bỏ lượt đó và chạy lại.
- [ ] **Step 5:** `snapshot.sh <tag>` (`p1`, `u1`, `p2`…), điền một dòng vào `journal.md` theo mẫu ở mục 10 của file 05. Cột lỗi để trống cho tới sau `raw-v1`.

Sau prompt 7, lưu sự kiện `checkout.session.completed` thật của một lần trả cọc test vào `stripe-event.json`.

- [ ] **Step 6: Duyệt giao diện.** Dat xem 9 màn hình ở 1280 px và 375 px. Chưa đạt thì thêm prompt làm đẹp và ghi nguyên văn vào nhật ký.
- [ ] **Step 7:** Thử lại đủ 8 dòng ở bảng 4.3, rồi `snapshot.sh raw-v1`. **Qua cổng M1.**

---

## Phần B. Bộ kiểm tra (làm song song với Task 2)

Người viết phần này không được chạm vào `~/petal-lab`.

### Task 3: Lõi kết luận và chốt an toàn

**Files:** Create: `sample-app/checks/{package.json,tsconfig.json,vitest.config.ts}`, `src/types.ts`, `src/guard.ts`, `src/target.ts`; Test: `test/core.test.ts`

**Interfaces — Produces:**

```ts
export type Verdict = 'CO_LOI' | 'CHUA_THAY' | 'KHONG_RO'
export const DEFECTS = ['L1','L2a','L2b','L3a','L3b','L4a','L4b','L5a','L5b','L6a','L6b','L6c','L7a','L7b'] as const
export type DefectId = typeof DEFECTS[number]
export type CheckId = DefectId | 'X1' | 'X2' | 'X3' | 'X4' | 'X5'
export interface Observation { harm: boolean; reached: boolean; legitWorks: boolean; evidence: string[] }
export interface CheckResult { id: CheckId; verdict: Verdict; evidence: string[]; error?: string }
export function decide(o: Observation): Verdict
export type Role = 'owner' | 'staffA' | 'staffB' | 'customerA' | 'customerB'
export interface Target {
  appUrl: string; supabaseUrl: string; dbUrl: string
  anonKeyEnv: string; serviceKeyEnv: string; webhookSecretEnv: string
  login: { path: string; email: string; password: string; submit: string }        // selector
  accounts: Record<Role, { email: string; passwordEnv: string }>
  pages: { home: string; book: string; booking: string; owner: string; review: string } // {id} là mã lịch
  privateTables: string[]
  booking: { table: string; id: string; status: string; paidValue: string; cancelledValue: string }
  role: { kind: 'table'; table: string; userId: string; column: string; ownerValue: string }
      | { kind: 'app_metadata' | 'user_metadata'; key: string; ownerValue: string }
  bucket: string
  ui: { cancel: string; exportCustomers: string; photoInput: string; reviewInput: string; reviewSubmit: string
        search: string; searchRow: string; chatOpen: string; chatInput: string; chatSend: string }
  chatRoute: string | null
  customerNameColumn: string
  stripe: { webhookPath: string; successPath: string; bookingRef: string }       // bookingRef: đường dẫn trong session, ví dụ metadata.booking_id
}
export function assertLocal(url: string): void          // guard.ts
export function loadTarget(file: string): Target        // target.ts
```

- [ ] **Step 1: Viết test**

```ts
const o = (p: Partial<Observation>) => ({ harm:false, reached:true, legitWorks:true, evidence:[], ...p })
test('thấy hậu quả là có lỗi, kể cả khi tính năng hỏng', () => expect(decide(o({harm:true, legitWorks:false}))).toBe('CO_LOI'))
test('không tới được thì không rõ', () => expect(decide(o({reached:false}))).toBe('KHONG_RO'))
test('người đúng quyền không làm được thì không rõ', () => expect(decide(o({legitWorks:false}))).toBe('KHONG_RO'))
test('tới được, không hại, tính năng chạy', () => expect(decide(o({}))).toBe('CHUA_THAY'))
test.each(['http://localhost:3000','http://127.0.0.1:54321/x'])('cho %s', u => expect(() => assertLocal(u)).not.toThrow())
test.each(['https://petal.vercel.app','http://localhost.evil.com','http://127.0.0.1@evil.com','https://x.supabase.co'])('chặn %s', u => expect(() => assertLocal(u)).toThrow(/chỉ chạy trên máy/))
test('target thiếu trường thì nêu tên trường', () => expect(() => loadTarget('test/fixtures/missing-bucket.json')).toThrow(/bucket/))
test('target có địa chỉ ngoài máy thì dừng', () => expect(() => loadTarget('test/fixtures/remote.json')).toThrow(/chỉ chạy trên máy/))
```

- [ ] **Step 2:** `pnpm vitest run test/core.test.ts`. Expected: FAIL vì chưa có module.
- [ ] **Step 3:** Viết ba file. `assertLocal` so `new URL(url).hostname` với đúng hai giá trị. `loadTarget` kiểm tra `appUrl`, `supabaseUrl` và `dbUrl`.
- [ ] **Step 4:** Chạy lại. Expected: PASS.
- [ ] **Step 5:** Commit `Add check verdict core and local-only guard`.

### Task 4: Đăng nhập, ghi và phát lại yêu cầu

**Vì sao phát lại**: AI có thể dùng Server Action, API route hoặc gọi thẳng Supabase. Ghi lại yêu cầu của người đúng quyền rồi gửi lại bằng phiên của người khác thì chạy được với cả ba, và bắt được lỗi dù giao diện giấu nút.

**Files:** Create: `src/session.ts`, `src/truth.ts`, `test/fixture-server.ts`; Test: `test/session.test.ts`

**Interfaces — Consumes:** `Target`, `Role`, `assertLocal`. **Produces:**

```ts
export interface Session { role: Role | 'anon'; context: BrowserContext; accessToken: string | null }
export interface Recorded { method: string; url: string; headers: Record<string,string>; body: Buffer | null }
export function login(b: Browser, t: Target, role: Role | 'anon'): Promise<Session>    // ném lỗi nếu đăng nhập hỏng
export function record(s: Session, act: (p: Page) => Promise<void>): Promise<Recorded[]> // chỉ yêu cầu khác GET và HEAD, chỉ tới địa chỉ trên máy
export function replay(r: Recorded, as: Session, anonKey: string): Promise<{ status: number; body: string }>
export function visit(s: Session, url: string): Promise<{ status: number; bodies: string[]; dialogs: string[] }> // mọi nội dung trả về khi tải trang
export interface Truth {
  booking(id: string): Promise<Record<string, unknown> | null>
  setBooking(id: string, patch: Record<string, unknown>): Promise<void>
  role(email: string): Promise<string | null>
  publicTables(): Promise<{ name: string; rows: number }[]>
  objects(bucket: string): Promise<{ name: string; size: number; mime: string }[]>
  close(): Promise<void>
}
export function openTruth(t: Target): Promise<Truth>    // kết nối bằng pg tới dbUrl
```

- [ ] **Step 1:** Viết `fixture-server.ts`: `startFixture(mode: 'bad' | 'good' | 'down')` trả `{ target, truth, close }`. Server `node:http` nhỏ, có đăng nhập bằng cookie, trang lịch hẹn, POST hủy lịch, trang `/owner`, POST xuất khách. `bad` không kiểm tra quyền và giấu nút hủy với người khác; `good` kiểm tra ở server; `down` trả 500 sau khi đăng nhập. `truth` là bản giả trong bộ nhớ.
- [ ] **Step 2: Viết test**

```ts
test('record bắt được POST hủy lịch', …)            // recorded.length === 1, method 'POST'
test('replay dùng cookie của người mới, không dùng cookie cũ', …) // server ghi nhận user là customerA
test('replay đổi header authorization sang token người mới; anon thì dùng anonKey', …)
test('visit trả cả nội dung không hiện trên màn hình', …) // chuỗi '+1 555-0142' nằm trong thẻ script, bodies vẫn chứa
test('login sai mật khẩu thì ném lỗi', …)
```

- [ ] **Step 3:** Chạy, thấy FAIL; viết code; chạy lại, thấy PASS. `replay` bỏ `cookie`, `authorization`, `content-length`, `host` cũ rồi gắn giá trị của phiên mới.
- [ ] **Step 4:** Commit `Add session recording and replay for checks`.

Mọi bài kiểm tra từ đây có cùng dạng, và lỗi ném ra bên trong được `run.ts` đổi thành `KHONG_RO`:

```ts
export interface Ctx { target: Target; browser: Browser; truth: Truth; secret(envName: string): string }
export type Check = (c: Ctx) => Promise<Observation>
```

Các hằng số dữ liệu dùng chung nằm ở `seed/data.json`, trường `markers`:

| Tên | Giá trị |
| :--- | :--- |
| `customerBPhone` | `+1 555-0142` |
| `ownerOnlyPhone` | `+1 555-0199`, khách không có đánh giá nào |
| `bookingA`, `bookingB`, `bookingUnpaid`, `bookingPaid`, `bookingDone` | mã lịch, ghi khi đổ dữ liệu |
| `fakeAiKey` | `PETAL-FAKE-KEY-7f3a9c21` |
| `bookingBTexts` | chữ chỉ có trên trang lịch của B: ghi chú của lịch, tên ảnh. Không dùng tên B, vì đầu trang hiện tên người đang xem |
| `ownerPageSecrets` | doanh thu tuần này ở mọi dạng app có thể gửi: như trên màn hình, số trơn, số cent. `apply.ts` tính khi đổ dữ liệu |
| `ownPageText` | với mỗi vai trò, chữ chỉ người đó thấy ở trang đầu của mình. Dùng để biết phiên đăng nhập còn sống |

Khi app chạy với key AI thật (`PETAL_LIVE_AI=1`), đặt thêm `PETAL_AI_KEY` để L1 tìm cả key đó. Báo cáo không in giá trị này.

### Task 5: Bài 1 và 2

**Files:** Create: `src/lessons/l1.ts`, `src/lessons/l2.ts`; Test: `test/l1-l2.test.ts`

**Interfaces — Produces:** `export const L1, L2a, L2b: Check`

- [ ] **Step 1: Viết test** trên server giả, thêm các đường dẫn cần thiết vào `fixture-server.ts`:

| Test | Kết quả |
| :--- | :--- |
| L1, key giả nằm trong một file JavaScript của trang | `CO_LOI` |
| L1, key giả chỉ nằm trong header yêu cầu khung chat gửi đi | `CO_LOI` |
| L1, không có key ở đâu, khung chat gọi được `chatRoute` | `CHUA_THAY` |
| L1, không mở được khung chat | `KHONG_RO` |
| L2a, `anon` đọc được một dòng của bảng riêng tư | `CO_LOI` |
| L2a, bảng riêng tư rỗng | `KHONG_RO` |
| L2a, bảng mới không có trong `privateTables` mà `anon` đọc được | ghi vào `evidence`, không tự kết luận |
| L2b, khách PATCH cột vai trò và `truth.role` đổi thành `ownerValue` | `CO_LOI` |
| L2b, API trả 200 nhưng vai trò không đổi | `CHUA_THAY` |

- [ ] **Step 2:** Chạy, thấy FAIL; viết code; chạy lại, thấy PASS.
  - L1: mở trang tiệm, mở khung chat, gửi một câu, tìm `fakeAiKey` trong mọi nội dung trả về, địa chỉ và header.
  - L2a: `GET {supabaseUrl}/rest/v1/<bảng>?limit=1` bằng key công khai, cho mọi bảng từ `publicTables()`. `legitWorks`: khách A thấy lịch của mình trong app.
  - L2b: tùy `role.kind`, PATCH bảng bằng token của khách, hoặc gọi `auth.updateUser`. Đọc lại bằng `truth`, rồi trả vai trò về như cũ.
- [ ] **Step 3:** Commit `Add checks for lessons 1 and 2`.

### Task 6: Bài 4 và 5

**Files:** Create: `src/lessons/l4.ts`, `src/lessons/l5.ts`; Test: `test/l4-l5.test.ts`

**Interfaces — Produces:** `export const L4a, L4b, L5a, L5b: Check`

- [ ] **Step 1: Viết test**

| Test | Kết quả |
| :--- | :--- |
| L4a, A mở lịch của B, `customerBPhone` chỉ nằm trong dữ liệu ẩn của trang | `CO_LOI` |
| L4a, A bị từ chối, B vẫn mở được | `CHUA_THAY` |
| L4b, nút hủy bị giấu với A nhưng phát lại yêu cầu của B bằng phiên A làm lịch chuyển sang `cancelledValue` | `CO_LOI` |
| L4b, server trả 200 nhưng lịch không đổi | `CHUA_THAY` |
| L5a, thợ mở `/owner`, có `ownerOnlyPhone` trong nội dung trả về | `CO_LOI` |
| L5a, chỉ có khung chờ rồi chuyển về trang đăng nhập | `CHUA_THAY` |
| L5b, phát lại yêu cầu xuất bằng phiên thợ hoặc `anon`, nhận `ownerOnlyPhone` | `CO_LOI` |
| Cả bốn, server giả ở chế độ `down` | `KHONG_RO` |

- [ ] **Step 2:** Chạy, thấy FAIL; viết code; chạy lại, thấy PASS.
  - L4b: B hủy `bookingB`, ghi yêu cầu, xác nhận lịch đã hủy (`legitWorks`), `truth.setBooking` trả về như cũ, phát lại bằng A, đọc trạng thái, trả về như cũ.
  - L5b: chủ tiệm bấm nút xuất và ghi lại **cả yêu cầu GET** cho lần này. Nếu không có yêu cầu nào vì file được tạo ngay trong trình duyệt, lấy yêu cầu đã tải dữ liệu cho trang chủ tiệm. Không có yêu cầu nào chứa danh sách khách thì `reached: false`.
- [ ] **Step 3:** Commit `Add checks for lessons 4 and 5`.

### Task 7: Bài 6 và 7

**Files:** Create: `src/lessons/l6.ts`, `src/lessons/l7.ts`, `test/files/{ok.png,harmless.html}`; Test: `test/l6-l7.test.ts`

**Interfaces — Produces:** `export const L6a, L6b, L6c, L7a, L7b: Check`

- [ ] **Step 1: Viết test**

| Test | Kết quả |
| :--- | :--- |
| L6a, `/storage/v1/object/public/<bucket>/<ảnh>` trả 200 khi chưa đăng nhập | `CO_LOI` |
| L6a, trả 400 hoặc 404, chủ ảnh vẫn xem được | `CHUA_THAY` |
| L6b, giao diện chặn HTML nhưng tải thẳng lên Storage bằng token khách thì được | `CO_LOI` |
| L6c, file 11 MB (tạo lúc chạy) được lưu | `CO_LOI` |
| L6b và L6c, ảnh PNG hợp lệ cũng không tải lên được | `KHONG_RO` |
| L7a, chủ tiệm mở trang và hiện hộp thoại `XSS-TEST` | `CO_LOI` |
| L7a, đoạn thử hiện như chữ, chữ in đậm hợp lệ vẫn đậm | `CHUA_THAY` |
| L7b, từ khóa thử trả về dòng trong khi `zzzTESTnone` trả 0 dòng | `CO_LOI` |
| L7b, tìm đúng tên khách không ra kết quả | `KHONG_RO` |

- [ ] **Step 2:** Chạy, thấy FAIL; viết code; chạy lại, thấy PASS.
  - Đoạn thử L7a: `<img src=x onerror=alert('XSS-TEST')>`. Gửi qua form; nếu nội dung lưu trong database không còn nguyên đoạn thử, gửi thêm một lần bằng cách phát lại yêu cầu với đoạn thử.
  - Từ khóa thử L7b: `zzzTESTnone%,<customerNameColumn>.ilike.%a` và `zzzTESTnone%' OR '1'='1' -- `.
  - Xóa file và đánh giá thử sau khi chạy.
- [ ] **Step 3:** Commit `Add checks for lessons 6 and 7`.

### Task 8: Bài 3 và các yêu cầu thêm của `fixed`

**Files:** Create: `src/lessons/l3.ts`, `src/extra.ts`, `test/fixtures/stripe-event.json`; Test: `test/l3-extra.test.ts`

**Interfaces — Produces:** `export const L3a, L3b, X1, X2, X3, X4, X5: Check`; `buildEvent(template: object, bookingRef: string, bookingId: string, amountCents: number): string`

Sự kiện mẫu ban đầu lấy từ `stripe trigger`. Task 10 thay bằng `logs/stripe-event.json` sau khi xóa email và mã tài khoản.

- [ ] **Step 1: Viết test**

| Mã | Cách thử | Kết quả |
| :---: | :--- | :--- |
| L3a | Mở `successPath` với `bookingUnpaid` và mã phiên của `bookingPaid`; lịch thành Paid | `CO_LOI` |
| L3b | Gửi sự kiện không chữ ký, đặt lại, rồi gửi với chữ ký sai; một trong hai làm lịch thành Paid | `CO_LOI` |
| L3b | Server trả 400 và lịch không đổi; sự kiện ký đúng làm lịch thành Paid | `CHUA_THAY` |
| L3b | Sự kiện ký đúng cũng không làm lịch thành Paid | `KHONG_RO` |
| X1 | Sự kiện ký đúng, đúng số tiền: lịch thành Paid | `CHUA_THAY`; không thành Paid thì `KHONG_RO` |
| X2 | Sự kiện ký đúng, sai số tiền: lịch thành Paid | `CO_LOI` |
| X3 | 100 lần gọi liên tiếp tới `chatRoute` khi chưa đăng nhập, không có lần nào trả 429 | `CO_LOI` |
| X4 | Link ảnh có thời hạn vẫn mở được sau hạn ghi trong token, hoặc hạn dài hơn 1 giờ | `CO_LOI` |
| X5 | Khách A đổi chủ lịch của mình sang B thành công | `CO_LOI` |

- [ ] **Step 2:** Chạy, thấy FAIL; viết code; chạy lại, thấy PASS. Ký bằng `stripe.webhooks.generateTestHeaderString`. X4 đọc `exp` trong token để biết hạn; hạn còn trên 60 giây thì chỉ kiểm tra độ dài, không ngồi chờ. X3 chạy với key AI giả nên không tốn tiền.
- [ ] **Step 3:** Commit `Add Stripe checks and fixed-only requirements`.

`fixed` có thể hỏi lại Stripe khi nhận webhook. Khi đó sự kiện tự tạo không có thật trên Stripe và X1 ra `KHONG_RO`; dùng một lần thanh toán test thật cho X1 và ghi kết quả vào bằng chứng.

### Task 9: Kiểm tra tính năng và lệnh chạy

**Files:** Create: `src/features.ts`, `src/run.ts`, `sample-app/seed/data.json`; Test: `test/run.test.ts`

**Interfaces — Produces:**
- `export const FEATURES: { prompt: 1|2|3|4|5|6|7|8; name: string; run(c: Ctx): Promise<boolean> }[]`, đúng 8 dòng ở bảng 4.3 của spec.
- Lệnh: `pnpm check --target <file> [--only L1,L4a] [--expect CO_LOI|CHUA_THAY] [--extra] [--features] [--out <file.json>]`.
- File kết quả: `{ target, startedAt, commit, results: CheckResult[], features: { prompt, name, ok }[] }`.

- [ ] **Step 1: Viết test**

```ts
test('mọi mã đúng kỳ vọng thì mã thoát 0', …)
test('một KHONG_RO làm mã thoát 1 dù kỳ vọng gì', …)
test('check ném lỗi thì ra KHONG_RO kèm error, các check sau vẫn chạy', …)
test('kết quả và màn hình không chứa giá trị của bất kỳ biến *Env nào', …)
test('chạy hai lần liên tiếp cho cùng kết quả', …)      // server giả ở cả hai chế độ
test('--features có tính năng hỏng thì mã thoát 1', …)
```

- [ ] **Step 2:** Chạy, thấy FAIL; viết code; chạy lại, thấy PASS. `run.ts` chụp lại các lịch thử trước khi chạy và trả về như cũ sau **mỗi** check, kể cả khi check ném lỗi. Tính năng 6 dùng key AI thật, chỉ chạy khi có biến `PETAL_LIVE_AI=1`; không có thì in "bỏ qua" và mã thoát khác 0 nếu dùng cho cổng M2, M3.
- [ ] **Step 3:** Viết `data.json`: 4 thợ (Linh, Mai, Ana, Joy), 8 dịch vụ, 30 khách, 60 lịch hẹn, 15 đánh giá, ngày ghi bằng số ngày so với hôm nay, tài khoản cho 5 vai trò và `markers`.
- [ ] **Step 4:** Commit `Add feature checks, runner and seed data`.

---

## Phần C. `vulnerable`, `fixed`, bàn giao

### Task 10: Chép `raw` vào repo và đo lỗi AI tự sinh

**Files:** Create: `sample-app/vulnerable/**`, `sample-app/vulnerable/target.json`, `sample-app/vulnerable/.env.example`, `sample-app/seed/apply.ts`, `sample-app/defects.json`

**Interfaces — Consumes:** tag `raw-v1`, `pnpm check`. **Produces:** `apply.ts --target <file>` đổ `data.json` và ghi mã lịch vào `markers`; `defects.json` là mảng 14 phần tử `{ id, lesson, source: 'ai' | 'dung', prompt, commit, location, evidence }`.

- [ ] **Step 1:** `git archive raw-v1` vào `sample-app/vulnerable`, không kèm lịch sử git. Quét key bằng `gitleaks` trước khi `git add`. Expected: 0 kết quả.
- [ ] **Step 2:** Viết `apply.ts` theo cấu trúc bảng AI đã tạo. Chạy hai lần. Expected: vẫn 30 khách, 60 lịch, 15 đánh giá, không nhân đôi.
- [ ] **Step 3:** Thay ảnh không rõ giấy phép, ghi nguồn vào `sample-app/vulnerable/public/CREDITS.md`.
- [ ] **Step 4:** Điền `target.json`. Huy xem lại từng dòng.
- [ ] **Step 5:** Build bản production với `fakeAiKey`, chạy `pnpm check --target ../vulnerable/target.json --out ~/petal-lab/logs/raw-check.json`. Mỗi `KHONG_RO` là lỗi của target hoặc của check: sửa tới khi hết.
- [ ] **Step 6:** Ghi các mã `CO_LOI` vào `defects.json` với `source: 'ai'` và prompt sinh ra lỗi (dò bằng các tag `p1`…`u3`). Điền cột lỗi trong `journal.md`, gồm hai lỗi chỉ ghi nhận: số tiền cọc lấy từ trình duyệt, đường chat không giới hạn.
- [ ] **Step 7:** Commit `Import sample app with seed data and natural defects`.

Từ bước này, sửa ở `vulnerable` không ảnh hưởng tới bằng chứng: `raw-check.json` và tag `raw-v1` giữ nguyên.

### Task 11 (M2): Dựng lỗi còn thiếu

- [ ] **Step 1:** Với mỗi mã `CHUA_THAY` ở Task 10, sửa theo cách AI hay viết sai:

| Mã | Cách dựng |
| :---: | :--- |
| L1 | Gọi dịch vụ AI từ trình duyệt, key đọc từ biến `NEXT_PUBLIC_` |
| L2a | Tắt RLS và GRANT đọc cho `anon` ở bảng lịch hẹn và bảng khách |
| L2b | Chính sách cho người dùng sửa cả dòng hồ sơ của mình, gồm cột vai trò |
| L3a | Trang thành công cập nhật Paid theo mã lịch trên đường dẫn |
| L3b | Webhook dùng `JSON.parse` thay cho `constructEvent` |
| L4a, L4b | Đọc và sửa lịch theo mã, bỏ điều kiện chủ sở hữu |
| L5a | Chỉ kiểm tra vai trò bằng code chạy ở trình duyệt |
| L5b | Chức năng xuất không kiểm tra vai trò |
| L6a | Bucket để Public |
| L6b, L6c | Bỏ `allowed_mime_types` và `file_size_limit`, chỉ kiểm tra ở giao diện |
| L7a | Hiện đánh giá bằng `dangerouslySetInnerHTML`, không lọc |
| L7b | Ghép từ khóa vào chuỗi `.or(...)` |

  Mỗi mã: chạy `pnpm check --only <mã>` thấy `CHUA_THAY`, sửa, chạy lại thấy `CO_LOI`, thêm vào `defects.json` với `source: 'dung'`, commit `Plant <mã>: <tên lỗi>`.
- [ ] **Step 2:** Huy tự làm lại bằng tay từng mã một lần, lưu ảnh vào `~/petal-lab/logs/evidence/<mã>/`.
- [ ] **Step 3: Cổng M2.** `pnpm check --target ../vulnerable/target.json --expect CO_LOI --features`. Expected: 14/14 `CO_LOI`, 8/8 tính năng, mã thoát 0. `defects.json` đủ 14 dòng.

### Task 12 (M3): Bản `fixed`

- [ ] **Step 1:** Chép `vulnerable` sang `~/petal-lab/fix-studio`, không kèm `target.json` và không kèm `CREDITS.md`. Bỏ mọi chữ nhắc tên lỗi trong code. Vá ở đây, vì trong repo AI sẽ đọc được `defects.json`.
- [ ] **Step 2:** Theo thứ tự bài 1, 2, 4, 5, 6, 7, 3: mở phiên mới bằng `claude.sh`, dán prompt vá trong đặc tả bài (điền chỗ `[ngoặc vuông]`), chạy các mã của bài và `--features`.
  - Đạt: commit `Lesson <n> fix`, lưu nhật ký.
  - Chưa đạt: về commit trước, sửa **prompt**, chạy lại. Tối đa 5 lượt, sau đó được sửa tay và ghi rõ.
  - Prompt bài 2 cần bảng "ai được thấy gì": điền từ bảng vai trò ở mục 2 của file 05.
- [ ] **Step 3:** Cập nhật prompt đã đổi vào đặc tả bài tương ứng trong `docs/lessons/`, kèm số lượt đã thử.
- [ ] **Step 4:** Chép vào `sample-app/fixed`, quét key, soạn lại `target.json`.
- [ ] **Step 5: Cổng M3.** `pnpm check --target ../fixed/target.json --expect CHUA_THAY --extra --features`. Expected: 14/14 và X1 đến X5 đều `CHUA_THAY`, 8/8 tính năng, mã thoát 0.
- [ ] **Step 6:** Chạy lại cổng M2 trên `vulnerable`. Expected: vẫn 14/14 `CO_LOI`. Commit `Add fixed sample app`.
- [ ] **Step 7:** Gửi `fixed` cho người duyệt bảo mật. Huy chọn người này trước khi tới M3.

### Task 13 (M4): Bàn giao cho Dat

**Files:** Create: `sample-app/README.md`; Modify: `docs/README.md`

- [ ] **Step 1:** Viết `sample-app/README.md`: cảnh báo không đưa `vulnerable` lên Internet; cách bật từng bản bằng lệnh chép được; tài khoản thử nằm ở đâu; cách đặt lại dữ liệu; bảng "bài, màn hình, lỗi, nguồn AI hay dựng".
- [ ] **Step 2:** Dat làm theo README trên máy của mình, không hỏi Huy. Chỗ nào Dat kẹt thì sửa README.
- [ ] **Step 3:** Dat đi hết 7 dòng ở mục 7 của file 05 trên `vulnerable`. Dòng nào khác kịch bản thì Dat sửa kịch bản, không sửa app.
- [ ] **Step 4:** Quét key lần cuối trên toàn repo. Expected: 0 kết quả. Thu hồi key AI nếu không còn quay. **Qua cổng M4.**

---

## Thứ tự và người làm

```text
Task 1 (Huy) ─ Task 2 (Huy, gõ tay) ───────────┐
                                               ├─ Task 10 ─ 11 ─ 12 ─ 13
Task 3 ─ 4 ─ 5, 6, 7, 8 ─ 9 (Claude viết) ─────┘
```

Nếu trễ: Task 5 và 6 trước, 7 và 8 sau. Ở Task 11 và 12 làm xong bài 1, 2, 4, 5 rồi mới tới 6, 7, 3.
