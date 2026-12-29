---
serve-purpose: Bộ sưu tập (màn ghi nhận thành tích), tiến độ trực quan theo kỹ năng, chuỗi mốc và cấp độ.
status: implemented
decided-by: chủ dự án
decided-on: 2026-10-09
updated-on: 2026-12-17
implementation: code sửa AC-2, AC-8 và cắt tuần heatmap trong cây làm việc (chưa commit); không cờ riêng; migration V3__activity.sql; chạy dev local và prod
verification: 2026-12-17; ./mvnw -B test (386 pass, 0 fail, 0 error, 2 skipped); npm run lint (exit 0), TZ=UTC npm test (401 pass, 53 file), npm run build (pass); AC-1..AC-12 met; local dev, Testcontainers Postgres 17, jsdom
related-docs:
  - docs/features/mastery.md
  - docs/features/activity.md
  - docs/features/kana/overview.md
  - docs/features/garden.md
---

# Feature — Bộ sưu tập

## Mục tiêu

Trang duy nhất trả lời "tôi đã đạt được gì". Ba màn khác đã lo việc khác: `/kana` để tra và luyện, `/kana/typing` và `/kana/writing` để làm, `/` để xem nhịp học dạo này.

Nguyên tắc chi phối: **trực quan hoá, không bảng số**. Sau một phiên học, nhìn vào đây phải nhẹ — không thêm việc đọc. Đây cũng là lý do không có bảng nhiều cột: đó là thứ dễ nghĩ ra nhất và cũng dễ nhàm nhất.

## Phạm vi

Trong phạm vi:

- Route `/collection`, chỉ để nhìn: bấm một dòng thì sang màn luyện tương ứng, không thao tác gì khác.
- Khối **Nhịp học**: số ngày liên tiếp, lửa, dải 7 ngày gần nhất, và heatmap mật độ 24 tuần. Hình hài ở `DESIGN.md` §4. Chế độ **Vườn** của heatmap là **khu vườn 3D** — spec riêng ở `docs/features/garden.md`.
- Khối **tiến độ theo kỹ năng**: mỗi kỹ năng một dòng — tên, một thanh mực dài (đầy theo tỉ lệ chữ đã đạt Thuần thục), **một** con số `x/104`, và ba vạch chia nhóm `46 · 71 · 104` trên thanh. Vạch này là ranh giới nội dung (hết Cơ bản, hết âm đục, hết bộ), **không** phải mốc thành tích.
- Khối **danh hiệu**: mỗi mốc đã đạt là một danh hiệu, kèm thời điểm đạt. Không liệt kê mốc chưa đạt. Bấm một danh hiệu mở popup: dấu, tên, mô tả, ngày đạt.
- Khối **cấp độ**: số cấp và thanh EXP.

Ngoài phạm vi:

- Bảng số liệu nhiều cột, phần trăm, đồ thị — đã loại vì lý do ở trên.
- Vật phẩm sưu tầm kiểu game, độ hiếm, mua bán.
- **Gắn danh hiệu vào hồ sơ**: danh hiệu đã có, nhưng chưa có mặt hồ sơ nào để gắn vào. Làm khi có trang hồ sơ.
- **Hình hài danh hiệu**: bố cục, kích thước, cách bày trong khối — để lượt visual, cùng streak và thanh tiến độ.
- Nội dung ngoài kana: hiện chỉ hiện dòng trống, thêm khi có module.

## Mô hình

**Tiến độ kỹ năng** suy ra từ điểm thông thạo, không lưu riêng: `đã đạt Thuần thục` = điểm ≥ ngưỡng bậc Thuần thục trong `mastery.md`. Ngưỡng lấy từ đó, không khai lại ở đây.

Server trả **số chữ đã đạt** mỗi bộ (`{ key, mastered }`); **tổng số chữ do client biết** — nội dung nằm ở frontend, backend không kiểm tra danh sách chữ. Cùng nguyên tắc với `item_id`.

**Mốc** lưu trong `user_milestone` (`backend/docs/activity.md`) kèm **thời điểm đạt**. Ghi một lần khi đạt, **không bao giờ xoá** — kể cả sau này điểm tụt vì giảm dần, mốc đã đạt vẫn còn. Đây là lý do phải lưu chứ không tính lại mỗi lần đọc.

Mỗi mốc đã đạt là một **danh hiệu**. Tên, mô tả, chuỗi và ngưỡng nằm ở bảng danh mục `milestone` (`backend/docs/activity.md`) — **nội dung của chung**, không nhân bản vào từng người dùng. Đổi tên danh hiệu hay chỉnh ngưỡng là sửa dữ liệu, không sửa code; khi có trang quản trị thì sửa từ đó.

Mốc xếp thành **chuỗi**, theo kiểu thành tích trong game — mốc sau chỉ có nghĩa khi mốc trước đã qua. Nội dung seed của danh mục (21 mốc), không phải hằng số trong code; `chain` của mỗi bảng là tên trong tiêu đề, `mark` là chữ Hán in trên dấu:

### Chuỗi `kana-hiragana` — đo số chữ hiragana đạt Thuần thục

| `key` | `mark` | `name` | `description` | `sort_order` | `target` |
| --- | --- | --- | --- | --- | --- |
| `kana-hiragana-1` | 一 | Chữ đầu tiên | Một chữ hiragana đạt Thuần thục | 1 | 1 |
| `kana-hiragana-10` | 十 | Mười chữ hiragana | Mười chữ hiragana đạt Thuần thục | 2 | 10 |
| `kana-hiragana-25` | 廿 | Hai mươi lăm chữ | Hai mươi lăm chữ hiragana đạt Thuần thục | 3 | 25 |
| `kana-hiragana-50` | 半 | Nửa bộ hiragana | Năm mươi chữ hiragana đạt Thuần thục | 4 | 50 |
| `kana-hiragana-100` | 百 | Trăm chữ hiragana | Một trăm chữ hiragana đạt Thuần thục | 5 | 100 |
| `kana-hiragana-104` | 完 | Trọn bộ hiragana | Cả 104 chữ hiragana đạt Thuần thục | 6 | 104 |

### Chuỗi `kana-katakana` — đo số chữ katakana đạt Thuần thục

| `key` | `mark` | `name` | `description` | `sort_order` | `target` |
| --- | --- | --- | --- | --- | --- |
| `kana-katakana-1` | 一 | Katakana đầu tiên | Một chữ katakana đạt Thuần thục | 1 | 1 |
| `kana-katakana-10` | 十 | Mười chữ katakana | Mười chữ katakana đạt Thuần thục | 2 | 10 |
| `kana-katakana-25` | 廿 | Hai mươi lăm chữ | Hai mươi lăm chữ katakana đạt Thuần thục | 3 | 25 |
| `kana-katakana-50` | 半 | Nửa bộ katakana | Năm mươi chữ katakana đạt Thuần thục | 4 | 50 |
| `kana-katakana-100` | 百 | Trăm chữ katakana | Một trăm chữ katakana đạt Thuần thục | 5 | 100 |
| `kana-katakana-104` | 完 | Trọn bộ katakana | Cả 104 chữ katakana đạt Thuần thục | 6 | 104 |

### Chuỗi `streak` — đo `streak.longest`

| `key` | `mark` | `name` | `description` | `sort_order` | `target` |
| --- | --- | --- | --- | --- | --- |
| `streak-7` | 七 | Tuần đầu tiên | Bảy ngày học liên tiếp | 1 | 7 |
| `streak-30` | 卅 | Một tháng không nghỉ | Ba mươi ngày học liên tiếp | 2 | 30 |
| `streak-100` | 百 | Trăm ngày | Một trăm ngày học liên tiếp | 3 | 100 |
| `streak-365` | 年 | Một năm | Ba trăm sáu mươi lăm ngày học liên tiếp | 4 | 365 |

### Chuỗi `answers` — đo luỹ kế `answers_correct`

| `key` | `mark` | `name` | `description` | `sort_order` | `target` |
| --- | --- | --- | --- | --- | --- |
| `answers-100` | 百 | Trăm câu đúng | Một trăm câu trả lời đúng | 1 | 100 |
| `answers-500` | 五 | Năm trăm câu | Năm trăm câu trả lời đúng | 2 | 500 |
| `answers-1000` | 千 | Một nghìn câu | Một nghìn câu trả lời đúng | 3 | 1000 |
| `answers-5000` | 万 | Năm nghìn câu | Năm nghìn câu trả lời đúng | 4 | 5000 |

### Chuỗi `start` — đo "đã có lượt học đầu tiên chưa"

| `key` | `mark` | `name` | `description` | `sort_order` | `target` |
| --- | --- | --- | --- | --- | --- |
| `start-first-round` | 始 | Ngày đầu tiên | Hoàn thành lượt học đầu tiên | 1 | 1 |

Hiragana và katakana là **hai bộ thành tích riêng**: mỗi bộ có chuỗi của nó, mốc cuối là trọn bộ của chính bộ đó. Không có mốc nào tính trên tổng hai bộ — học hết hiragana không tự động cho mốc nào của katakana.

Hai chuỗi đếm (`Chuỗi ngày học`, `Câu trả lời đúng`) **tạm** để toàn cục — không tách theo bộ chữ. Chưa chốt: khi có quiz và challenges mới biết cần đếm theo loại nội dung nào; xem câu hỏi mở.

Hai thứ khác nhau, đừng để chúng lặp nhau: **thanh tiến độ** nói nội dung còn bao nhiêu (cấu trúc bộ chữ, có vạch nhóm), **chuỗi mốc** nói đã đạt được gì (cột mốc, có ngày). Cùng một con số không xuất hiện ở cả hai chỗ.

Đã chốt về hiển thị: **chỉ mốc đã đạt được bày ra**, dưới dạng danh hiệu kèm thời điểm đạt. Không liệt kê mốc chưa đạt, không hiện phần trăm, không hiện "còn N".

Chốt luôn: **không** hiện mốc kế tiếp ở đâu cả — khối danh hiệu chỉ có thứ đã đạt. Bố cục và hình hài danh hiệu đã chốt ở `DESIGN.md` §4.

## Cấp độ & EXP

EXP là **tổng tích luỹ**, chỉ tăng, không bao giờ giảm — khác hẳn điểm thông thạo (điểm tụt khi trả lời sai hoặc bỏ lâu).

- Nguồn: mỗi lần trả lời đúng cộng EXP **bằng đúng mức cộng theo công thức của lần trả lời đó** (`gainForAttempt` trong `mastery.md`, chia theo lần kiểm ở Xếp chữ), kể cả khi điểm thông thạo đã ở 100 và không tăng thêm. Trả lời sai và giảm dần **không** trừ EXP. Bắt một từ không cộng EXP: bắt là một cú bấm, không phải trả lời một câu.
- Lưu ở `user_stat` (`backend/docs/activity.md`). Phiên kana cộng một lần khi client báo kết thúc phiên qua `POST /api/kana/session`, theo số `answered`/`correct` client gửi; server không tự đếm cho đường này. Lượt từ vựng cộng từng câu trong cùng transaction với việc chấm câu đó: luyện tập và phiên Xếp chữ cộng ngay câu đúng, lượt thuần hóa cộng một lần khi kết thúc lượt theo số câu đúng vì điểm thông thạo của lượt thuần hóa cũng ghi ở lúc đó. Câu đúng từ vựng chưa cộng `answers_correct` hay `answers_total`; chuỗi `answers` vì vậy hiện chỉ đếm phiên kana cho tới khi câu hỏi mở ở cuối file này được chốt.
- Cấp = mỗi `100` EXP một cấp; `100` là tham số chọn tay, chỉnh sau khi chơi thử.
- Hiển thị ở lượt visual (`DESIGN.md`): số cấp + thanh EXP.

Đây không phải hệ điểm song song: EXP không điều khiển chọn câu, không hiện trên lưới nội dung, không thay điểm thông thạo. Nó chỉ đếm công đã bỏ ra.

## Luồng chính

1. Vào `/collection` từ sidebar.
2. Đọc khối tiến độ: mỗi kỹ năng một thanh, thấy ngay còn cách đích bao xa.
3. Đọc khối danh hiệu: mỗi mốc đã đạt hiện thành một dấu kèm ngày. Bấm vào một dấu mở popup có tên, mô tả và ngày đạt; đóng bằng `✕`, `Esc` hoặc bấm ra ngoài.
4. Đọc khối cấp độ: số cấp và thanh EXP.
5. Bấm một dòng có module (hiện là hiragana/katakana) → sang `/kana` với script đó. Dòng chưa có module không bấm được.

## Acceptance criteria

| ID | Điều kiện | Cách kiểm |
| --- | --- | --- |
| `AC-1` | Mốc đã đạt không mất khi điểm của chữ giảm sau đó. | `ActivityIntegrationTest#milestonesSurviveLosingTheScore`; `ActivityService.evaluateMilestones` chỉ chèn mốc còn thiếu, không xoá `user_milestone`; `UserMilestone` không có thao tác xoá. |
| `AC-2` | Thời điểm đạt mốc lưu một lần và không đổi về sau; ngày hiển thị suy từ thời điểm đó theo `Asia/Ho_Chi_Minh`. | `ActivityIntegrationTest#milestoneAchievedAtDoesNotChange` kiểm `achieved_at` của `start-first-round` giữ nguyên sau hai phiên; `ActivityService.evaluateMilestones` lọc theo `already` nên không ghi lại; `CollectionPage.tsx:69-70` dùng `toLocaleDateString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' })`; `CollectionPage.test.tsx` test "chỉ hiện danh hiệu đã đạt..." kiểm mốc `achievedAt` lệch ngày UTC hiện `1/9/2026` và `Đạt 1/9/2026`; chạy `TZ=UTC npx vitest run src/features/collection/CollectionPage.test.tsx` đã pass. |
| `AC-3` | Tên danh hiệu đọc từ bảng danh mục; thêm một mốc mới chỉ cần thêm dòng dữ liệu, không cần sửa client. | `ActivityService.collection:143-147` đọc `catalogue.findAllByOrderByChainAscSortOrderAsc()`; `CollectionPage.tsx:492-506` chỉ render `collection.data.milestones`; `ActivityIntegrationTest#collectionListsTheWholeCatalogueAndOnlyMarksWhatWasReached` kiểm 21 mốc; thêm chuỗi mới vẫn cần ánh xạ `chain` trong `ActivityService.metrics` (backend, không sửa client). |
| `AC-4` | Mỗi kỹ năng có module hiện đúng `x/104` theo số chữ đạt Thuần thục tại thời điểm đọc. | `ActivityService.masteredByScript` (`ActivityService.java:153-168`) đếm `item_progress` có điểm `>= 80`; `CollectionPage.tsx:393-405` tính tổng từ `recordsForScript`, `:435-436` đọc số đã đạt, `:457-490` render dòng/vòng; `CollectionPage.test.tsx` test "tiến độ mỗi bộ đọc số chữ..." và "màn hẹp..."; `ActivityIntegrationTest#masteringTenCharactersEarnsTheMilestone`. |
| `AC-5` | Kỹ năng chưa có module hiện dòng trống, không hiện số 0 giả. | `CollectionPage.tsx:481-487` render `Từ vựng` và `Ngữ pháp` với ô giữa rỗng và `—`; `CollectionPage.test.tsx` test "tiến độ mỗi bộ..." kiểm mỗi dòng có `—` và không có chữ số nào. |
| `AC-6` | Hiragana và katakana có chuỗi riêng; không tồn tại mốc nào tính trên tổng hai bộ. | `ActivityService.metrics` (`ActivityService.java:200-207`) ánh xạ riêng `kana-hiragana` và `kana-katakana`; seed migration `V3__activity.sql`; `ActivityIntegrationTest#masteringTenCharactersEarnsTheMilestone` chỉ cộng hiragana và không đạt mốc katakana; `ActivityIntegrationTest#masteredCountIsPerScriptNotCombined` đặt 5 hiragana và 5 katakana, cả hai mốc `-1` đạt và cả hai mốc `-10` chưa đạt. |
| `AC-7` | Mỗi mốc đã đạt hiện thành một danh hiệu kèm thời điểm đạt; mốc chưa đạt không hiện (không khung trống, không mờ, không chỗ giữ). | `CollectionPage.tsx:408` lọc `achievedAt !== null`; `BadgeButton` (`CollectionPage.tsx:289-342`) hiển thị `mark`, `name` và thời điểm (hiện khi trỏ theo `frontend/DESIGN.md` §4); `CollectionPage.test.tsx` test "chỉ hiện danh hiệu đã đạt..." kiểm `Trăm câu đúng` không hiện và danh hiệu chứa `1/9/2026`; `ActivityIntegrationTest#collectionListsTheWholeCatalogueAndOnlyMarksWhatWasReached` kiểm mốc chưa đạt có `achievedAt = null`. |
| `AC-8` | Bấm một danh hiệu mở popup có dấu, tên, mô tả và ngày đạt; `Esc` và bấm ra ngoài đều đóng; đóng xong focus quay về đúng danh hiệu vừa bấm. | `CollectionPage.tsx:344-384` (`BadgeDialog`) và `:410-426` (phím `Esc`, bấm nền và `closeDialog` trả focus); `CollectionPage.test.tsx` test "chỉ hiện danh hiệu đã đạt, bấm mở popup có mô tả, Esc đóng và trả focus" kiểm dấu `一`, tên, mô tả, ngày `Đạt 1/9/2026`, `Esc` đóng và trả focus, bấm ra ngoài đóng và trả focus. |
| `AC-9` | EXP chỉ tăng: trả lời sai và giảm dần theo ngày không làm EXP giảm. | `ActivityService.recordRound:79` và `addExp:96-99` chỉ cộng; `ActivityIntegrationTest#wrongAnswersDoNotReduceExp`; `ActivityIntegrationTest#quittingEarlyStillAccumulatesAnswersAndExpButNotARound` kiểm EXP 22.0; `LibraryIntegrationTest#vocabAnswersEarnExpButCatchingDoesNot`; không có đường trừ EXP trong code. |
| `AC-10` | Cấp suy từ EXP, không lưu riêng; cùng một EXP luôn ra cùng một cấp. | `CollectionPage.tsx:105-145` (`LevelPanel`) tính `Math.floor(exp / 100)` và `exp % 100`; `ActivityService.collection` chỉ trả `exp`; `CollectionPage.test.tsx` test "cấp độ suy từ EXP, tổng EXP hiện ở dòng riêng". |
| `AC-11` | Trang chỉ đọc: không có thao tác nào ghi dữ liệu từ màn này. | `frontend/src/features/kana/activityApi.ts:42-54` chỉ có `useQuery` cho `activity/stats` và `collection`; `CollectionPage.tsx` không import `useRecordSession` và không gọi mutation hay API ghi. |
| `AC-12` | Dữ liệu thành tích của người dùng khác không lộ sang nhau. | `ActivityController` truyền `CurrentUser.id(jwt)` vào `ActivityService.collection`; `ActivityService` truy vấn `user_milestone` và `item_progress` theo `userId`; `ActivityIntegrationTest#activityAndCollectionArePerUser` kiểm người thứ hai thấy `exp = 0` và mốc `start-first-round` chưa đạt trong khi người thứ nhất đã đạt. |

## Câu hỏi mở

- Đường cong cấp (`100` EXP mỗi cấp, tuyến tính) và các mốc chuỗi là số chọn tay; chơi thử thấy lệch thì chỉnh — chúng là tham số, không phải hằng số thiêng.
- Danh hiệu gắn vào hồ sơ: cần mặt hồ sơ trước; chưa có.
- Các con số trong chuỗi (`1 · 10 · 25 · 50 · 100 · 104`) là chọn tay; chơi thử thấy dày quá thì bỏ bớt bậc.
- Danh mục mốc là dữ liệu seed: thêm/đổi mốc phải đi kèm cập nhật bảng trong spec này, nếu không hai bên lệch nhau.
- **Tạm gác tới khi làm quiz/challenges**: hai chuỗi đếm để toàn cục hay tách theo loại nội dung (và theo bộ chữ). Lúc đó mới biết quiz và challenges cần đếm gì. Chốt xong có thể phải chỉnh chuỗi mốc `Câu trả lời đúng`.
