---
serve-purpose: Hệ điểm thông thạo, công thức, bậc và quy ước dùng chung cho mọi loại nội dung.
status: implemented
decided-by: chủ dự án
decided-on: 2026-10-08
updated-on: 2026-12-17
implementation: code đã merge trên main; không cờ riêng; migration V2__item_progress.sql; chạy dev local và prod
verification: 2026-12-17; ./mvnw -B test (386 pass, 0 fail, 0 error, 2 skipped); npm run lint (exit 0), TZ=UTC npm test (401 pass, 53 file), npm run build (pass); AC-1..AC-6 met; local dev, Testcontainers Postgres 17, jsdom
related-docs:
  - docs/features/kana/overview.md
  - backend/docs/progress.md
---

# Feature: Hệ điểm thông thạo

## Mục tiêu

Điểm thông thạo là xương sống gamification của nền tảng: mỗi mục nội dung (chữ cái, từ vựng, kanji…) có một điểm 0–100 theo người dùng. Điểm điều khiển hiển thị tiến độ và cách chọn câu để luyện; về sau là ôn tập theo lịch, độ khó nội dung sinh ra và thành tích. Không có hệ điểm song song.

Điểm lưu phía server, gắn người dùng; bảng, service và route cụ thể ở `backend/docs/progress.md`.

## Công thức

- Trả lời đúng: **+2.0**, trần 100.
- Trả lời sai: **−1.0**, sàn 0.
- Trả lời trong **lượt thuần hóa** của kho cá nhân (`inventory.md`) không trừ điểm khi sai: đúng `+2`, sai `0`. Đây là ngoại lệ có chủ đích; câu luyện ở nơi khác vẫn theo luật dưới đây.
- Trong **Xếp chữ** (`challenges/word-build.md`), một mục được kiểm tối đa ba lần. Lần đúng đầu cộng `gain`; lần đúng thứ hai cộng `gain/2`; lần đúng thứ ba cộng `gain/4`; hai mức sau làm tròn xuống bội `0.5`, sàn `0.5`. Lần sai nào cũng trừ `loss`.
- Giảm dần: **−0.5 điểm mỗi ngày** (1 điểm mỗi 2 ngày) kể từ lần luyện cuối, sàn 0; áp cả khi đọc lẫn khi ghi.
- Ba con số trên là **giá trị mặc định**, không phải hằng số: chủ dự án chỉnh được ở khu quản trị (`docs/features/admin.md`). Đổi giá trị thì áp cho lần chấm kế tiếp, không hồi tố điểm đã lưu.
- Điểm lưu **một chữ số thập phân** — mọi mức cộng, trừ và giảm đều là bội của `0.5`. Bậc và trọng số chọn câu tính trên giá trị thật, không làm tròn.
- Bản ghi chỉ sinh khi mục được luyện lần đầu; chưa có bản ghi nghĩa là điểm 0.
- Con số là khởi đầu — chơi thử thấy lệch thì chỉnh.

## Bậc

`0 < điểm ≤ 19` Mới · `19 < điểm ≤ 39` Quen · `39 < điểm ≤ 59` Nhớ · `59 < điểm ≤ 79` Vững · `79 < điểm ≤ 100` Thuần thục; đúng 0 hoặc chưa có bản ghi là "chưa có dữ liệu". Điểm là số thực, biên dùng `≤ max` của bậc.

Bậc là hằng số hiển thị phía client; backend chỉ lưu điểm.

## Hiển thị

- Trên lưới nội dung, bậc hiển thị bằng nền ô + chấm bậc:
  - Chưa luyện hoặc điểm 0: ô trần, chữ mờ.
  - Mới, Quen: nền mực nhạt đậm dần, chưa dùng màu.
  - Nhớ, Vững, Thuần thục: nền màu tier (xám · lục · lam · tím · vàng) + viền cùng màu; riêng Thuần thục có halo.
  - Chấm bậc: 5 chấm dưới chân chữ, sáng dần theo bậc; từ Nhớ trở lên lấy màu tier.
- Trong chi tiết một mục: nhãn `Thông thạo` in đậm ở trên, năm chấm bậc canh phải cùng hàng; bên dưới là `điểm` cỡ lớn màu tier (chỉ từ Nhớ trở lên) và `bậc` chữ nhỏ; cuối khối là nút `Luyện tập` rộng hết cột. Chưa luyện thì hiện `Hoang dã x/y`; điểm 0 hiện `0` với `chưa có dữ liệu` và không chấm nào sáng. Số điểm hiện trên UI là **số nguyên, làm tròn** từ điểm thật (`45.5` → `46`).
- Mục vừa lên bậc chạy hiệu ứng một lần ở lần đầu nhìn thấy trên lưới sau đó (nảy chấm + loang vòng màu tier).
- Màu tier, gradient và halo chỉ sống trên ô thông thạo — không ngoại suy ra phần khác của app.

## Acceptance criteria

| ID | Điều kiện | Cách kiểm |
| --- | --- | --- |
| `AC-1` | Bản ghi điểm sinh ở lần luyện đầu của một mục; chưa có bản ghi nghĩa là điểm 0. | `ProgressService.applyResult` (`backend/src/main/java/com/ganbarou/progress/ProgressService.java:29-40`) tạo `ItemProgress` khi chưa có; `KanaProgressIntegrationTest#practiceCreatesRecordAndProgressReturnsIt` và `#progressIsPerUser`; `ProgressService.scoresFor` chỉ trả mục đã luyện. |
| `AC-2` | Điểm giảm 0.5 mỗi ngày kể từ lần luyện cuối (sàn 0), áp cả khi đọc lẫn khi ghi. | `ScoreRules.decayed`; `ScoreRulesTest#decayTakesHalfPerDaySinceLastPractice` và `#zeroDecayLeavesTheScoreAlone`; `KanaProgressIntegrationTest#decayAppliesOnReadAndWrite`; `LibraryIntegrationTest#aTamedItemStaysTamedWhenItsScoreDecaysToZero` kiểm sàn 0. |
| `AC-3` | Điểm đúng +2.0, sai −1.0 theo mặc định; Xếp chữ theo ngoại lệ ở §Công thức; điểm kẹp trong 0–100 và giữ một chữ số thập phân. | `ScoreRules.afterAnswer`, `gainForAttempt`, `clamped`; `ScoreRulesTest#correctAnswerGainsTwoAndCapsAtHundred`, `#wrongAnswerLosesOneAndFloorsAtZero`, `#laterAttemptsGainLessAndRoundDownToHalfSteps`, `#scoreKeepsOneDecimal`, `#configuredParamsReplaceTheDefaults`; `PracticeSessionIntegrationTest#answerScoresByAttempt`; `LibraryIntegrationTest#practicePaysGainAndChargesLoss` và `#practiceScalesGainByAttempt`; `AdminIntegrationTest#changedGainAppliesToTheNextAnswerAndToExp`. |
| `AC-4` | Số điểm hiển thị là số nguyên làm tròn từ điểm thật; bậc tính trên điểm thật. | `frontend/src/features/kana/KanaPage.test.tsx` test "điểm thập phân: chip làm tròn khi hiện, bậc tính trên điểm thật"; `KanaDetail.tsx:49-57`; `LibraryPage.tsx` và `LibraryAction.tsx` dùng `Math.round(score)` để hiện, `bandFor(score)` để tính bậc; `kanaMastery.test.ts` kiểm biên bậc. |
| `AC-5` | Tiến độ thuộc đúng một người dùng; người khác không đọc được. | `KanaProgressIntegrationTest#progressIsPerUser`; `LibraryIntegrationTest#theLibraryIsPerUser`; `KanaProgressController` và `LibraryController` lấy `CurrentUser.id(jwt)`. |
| `AC-6` | Lưới nội dung tô nền ô theo bậc; chi tiết một mục hiện điểm và bậc. | `KanaGridCell.tsx:31-96` dùng `cellFill`, `cellBorder`, `cellGlow`, `pipPlan`; `KanaPage.test.tsx` test "lưới và chi tiết hiển thị bậc thông thạo theo điểm"; `LibraryPage.tsx:103-174` tô nền thẻ và hiện điểm; `LibraryAction.tsx:56-93` hiện khối `Thông thạo`; `LibraryPage.test.tsx` và `LibraryAction.test.tsx`; `levelUpTracker.test.ts` kiểm phát hiện lên bậc; `KanaPage.tsx` và `KanaGridCell.tsx` chạy hiệu ứng `animate-ring-out`. |
