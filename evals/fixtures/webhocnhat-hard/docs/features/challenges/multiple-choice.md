---
serve-purpose: Thử thách trắc nghiệm, dựng câu từ dữ liệu có sẵn, sinh lựa chọn, chấm điểm.
status: implemented
decided-by: chủ dự án
decided-on: 2026-12-01
updated-on: 2026-12-17
implementation: code đã merge trên main; không cờ riêng; không migration mới; chạy dev local và prod
verification: 2026-12-17; ./mvnw -B test (381 pass, 0 fail, 0 error, 2 skipped); npm run lint (exit 0), npm test (389 pass, 53 file), npm run build (pass); AC-1..AC-8 met; local dev, Testcontainers Postgres 17, jsdom
related-docs:
  - docs/features/challenges/overview.md
  - docs/features/inventory.md
  - docs/features/mastery.md
  - docs/features/dictionary/vocab.md
---

# Feature: Thử thách trắc nghiệm

## Mục tiêu

Một loại thử thách: hiện một câu hỏi, người học chọn một trong sáu lựa chọn, hệ thống chấm đúng sai. Câu hỏi dựng hoàn toàn từ dữ liệu đã có trong `content_item`, không cần AI, không cần dữ liệu mới.

Đây là loại đầu tiên của họ thử thách (`overview.md`) và là dạng dùng cho lượt thuần hóa. Các loại khác (điền từ, gõ, nghe, viết) là file riêng, không mở rộng file này.

## Phạm vi

**Trong**

- Ba hướng hỏi trên cùng một mục từ vựng: chữ → nghĩa, nghĩa → chữ, chữ → cách đọc.
- Sáu lựa chọn mỗi câu, một đáp án đúng.
- Luật chấm: đúng cộng `gain` của cấu hình (mặc định `+2`), sai `0` trong lượt thuần hóa.

**Ngoài**

- Nghe, gõ romaji, hình ảnh: chưa có dữ liệu âm thanh và chưa cần.
- Chế độ quiz tự chọn (ôn theo lịch, chọn chủ đề).
- Chống gian lận phía server: câu hỏi dựng ở client, xem mục "Câu hỏi mở".

## Dữ liệu dùng để dựng câu

Mỗi mục từ vựng trong `content_item` có: `id`, `surface`, `reading`, `meaning_vi`, `pos`, `jlpt`. Đo trên prod: 956/956 mục có đủ sáu trường.

| Hướng | Câu hỏi hiện | Đáp án đúng | Nhiễu lấy từ |
| --- | --- | --- | --- |
| A | `surface` (+ `reading` nếu khác `surface`) | `meaning_vi` | `meaning_vi` của mục khác |
| B | `meaning_vi` | `surface` | `surface` của mục khác |
| C | `surface` | `reading` | `reading` của mục khác |

**Chọn nhiễu**: cùng `pos` và cùng `jlpt` với mục đang hỏi, khác `id`, khác chuỗi đáp án. Không đủ 5 mục như vậy thì nới theo thứ tự: giữ `pos`, bỏ ràng buộc `jlpt`; rồi bỏ `pos`, giữ `jlpt`; cuối cùng lấy bất kỳ mục từ vựng nào. Luôn đủ 6 lựa chọn khi kho có ít nhất 6 mục.

Nhiễu cùng `pos` là cố ý: loại được đáp án bằng ngữ pháp thì câu hỏi không còn kiểm tra nghĩa.

## Một lượt gồm những câu nào

- **Lượt thuần hóa**: ba câu về **cùng một mục**, mỗi câu một hướng khác nhau (A, B, C), thứ tự xáo.
- Mục có `surface == reading` (từ thuần kana) không phân biệt được hướng C: lượt dùng A, B, A với bộ nhiễu khác nhau ở câu thứ ba.

Không lặp cùng một cặp (hướng, bộ lựa chọn) trong một lượt. Lựa chọn xáo vị trí mỗi lượt, không phụ thuộc thứ tự trong `content_item`.

## Lượt luyện mức Dễ

- Một câu cho mỗi mục trong deck của lượt, hướng A: hiện mặt chữ, chọn `meaning_vi`. Sáu lựa chọn lấy từ kho từ vựng đã nạp, cùng `pos` và `jlpt` trước, nới dần như bảng trên.
- Chấm mỗi câu ngay khi chọn: đúng cộng `gain`, sai trừ `loss` (chưa nhân hệ số mức, xem `practice.md`); gửi bằng `POST /api/library/practice` với `{ itemId, correct }`, vì câu dựng ở client (xem Câu hỏi mở). Chọn xong thì lựa chọn đã bấm tô đỏ nếu sai, đáp án đúng tô xanh.
- Hết câu hiện `Đúng x/y câu.` rồi `Đóng`.
- Mục trong deck không có trong kho từ vựng đã nạp thì bỏ khỏi lượt; deck không còn câu nào thì báo chưa tải được nội dung.

## Chấm

- So khớp theo `id` của lựa chọn, không so chuỗi hiển thị, vì hai mục có thể trùng `meaning_vi`.
- Đúng: cộng `gain` điểm thông thạo của mục (`mastery.md`) ở lượt thuần hóa; ở lượt luyện tập, điểm theo `practice.md` §Điểm (hiện chưa nhân hệ số mức).
- Sai: `0` khi thử thách đến từ lượt thuần hóa; trừ `loss` khi đến từ lượt luyện tập. Bảng nguồn ở `overview.md`.
- Ghi điểm mỗi câu khi trả lời, trừ lượt thuần hóa: ở đó điểm ghi một lần khi lượt kết thúc để không farm được, xem `inventory.md`.
- Sai thì lựa chọn đã bấm tô đỏ, gạch ngang và rung; đáp án đúng tô xanh, để người học thấy mình lệch chỗ nào trước khi thử lại.
- Lượt thuần hóa và lượt luyện mức Dễ dùng chung cách tô này; không còn nhãn chữ nói đáp án.

## Hợp đồng dữ liệu

Câu hỏi dựng ở client từ `GET /api/content` (toàn bộ từ vựng đã có trong bộ nhớ trình duyệt). Lượt thuần hóa gửi số câu đúng khi kết thúc; lượt luyện mức Dễ gửi từng câu qua `POST /api/library/practice`.

## Acceptance criteria

| ID | Điều kiện | Cách kiểm |
| --- | --- | --- |
| `AC-1` | Mỗi câu có đúng 6 lựa chọn, trong đó đúng một lựa chọn mang `id` của đáp án. | `frontend/src/features/library/questions.test.ts` test "gives six options and includes the answer once"; nguồn `questions.ts:56-76`. |
| `AC-2` | Không lựa chọn nào trùng chuỗi hiển thị với đáp án đúng. | `questions.test.ts` test "never repeats a label among the options"; nguồn `questions.ts:90-113`. |
| `AC-3` | Nhiễu ưu tiên cùng `pos` và `jlpt`; chỉ nới theo thứ tự giữ `pos` bỏ `jlpt`, rồi bỏ `pos` giữ `jlpt`, cuối cùng bất kỳ; luôn đủ 6 lựa chọn khi kho đủ 6 mục. | `questions.test.ts` test "picks distractors from the same pos and jlpt first" chỉ phủ bậc đầu; nguồn `questions.ts:90-113`; chưa test ba bậc nới và chưa test kho dưới 6 mục. |
| `AC-4` | Một lượt thuần hóa có 3 câu, không có hai câu cùng cặp (hướng, bộ lựa chọn). | `questions.test.ts` test "repeats the first direction for a kana-only word with a different option set" kiểm câu 1 và câu 3 khác bộ lựa chọn; nguồn `questions.ts:38-65` (`buildSession` so `sameOptionSet` và tránh một distractor của câu trước cùng hướng); chưa test trường hợp kho chỉ có 6 mục. |
| `AC-5` | Lượt luyện mức Dễ có một câu hướng A cho mỗi mục trong deck, không có hai câu cùng mục. | `PracticeGames.tsx:70-76` map một `buildQuestion(source, 'surface-meaning', vocab)` cho mỗi mục deck; `PracticeGames.test.tsx` test "asks the meaning of each deck item and scores the answer" chỉ kiểm câu đầu; chưa test đủ câu cho cả deck. |
| `AC-6` | Lượt thuần hóa: lượt đạt (`correct >= 2`) cộng `gain` cho mỗi câu đúng một lần khi kết thúc; lượt không đạt không đổi điểm. Lượt luyện mức Dễ: câu đúng cộng `gain`, câu sai trừ `loss`. | `LibraryService.finishSession` (`LibraryService.java:107-128`) ghi điểm khi `correct >= 2`; `LibraryIntegrationTest#aFailingSessionWritesNothing` và `#aPassingSessionCountsADayAndRests`; `PracticeGames.test.tsx` test "asks the meaning of each deck item and scores the answer" kiểm `practice` được gọi khi đúng; chưa test câu sai trừ `loss` ở mức Dễ. |
| `AC-7` | Bỏ giữa lượt thuần hóa không làm đổi điểm của mục; lượt luyện mức Dễ ghi điểm ngay từng câu nên đóng giữa lượt giữ phần đã trả lời. | `PracticeDialog.tsx:38-46` chỉ gọi `finishSession` ở câu cuối; `PracticeGames.tsx:115-125` gọi `practiceVocab` ngay khi chọn; chưa có test đóng giữa lượt. |
| `AC-8` | Lượt thuần hóa và lượt luyện mức Dễ cùng tô xanh đáp án đúng, tô đỏ và gạch ngang lựa chọn sai sau khi chọn. | `frontend/src/features/library/challengeUi.test.tsx` test "marks the right answer green and the missed pick red once revealed"; `challengeUi.tsx:110-125`; `PracticeDialog.tsx:78-92` và `PracticeGames.tsx:149-166` cùng dùng `AnswerOptions` với `revealed={answered}`; chưa có test riêng cho từng màn. |

## Câu hỏi mở

- **Chống gian lận.** Hiện client dựng câu và gửi `correct: 0..3`; server tin số đó. Chấp nhận được khi chưa có xếp hạng hay phần thưởng chia sẻ. Khi có, phải chuyển sang server sinh câu và giữ đáp án, client chỉ gửi lựa chọn đã chọn.
- **Hướng C cho từ thuần kana.** Đang dùng A, B, A; nếu thấy nhàm thì thêm hướng "nghĩa → cách đọc" khi `surface == reading`.
- **Âm thanh.** `SpeakerButton` đã có cho kana; từ vựng chưa có file âm thanh trong `content_item`.
