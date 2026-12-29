---
serve-purpose: Trò Xếp chữ, ghép cách đọc từ các mảnh kana, chấm và đếm lượt ở phiên server, hết hạn thì đóng bàn.
status: implemented
decided-by: chủ dự án
decided-on: 2026-12-09
updated-on: 2026-12-17
implementation: code sửa AC-12 trên nhánh docs/story chờ merge; không cờ riêng; migration V22__practice_session.sql; chạy dev local và prod
verification: 2026-12-17; ./mvnw -B test (381 pass, 0 fail, 0 error, 2 skipped); npm run lint (exit 0), npm test (389 pass, 53 file), npm run build (pass); AC-1..AC-15 met; local dev, Testcontainers Postgres 17, jsdom
related-docs:
  - docs/features/challenges/overview.md
  - docs/features/challenges/practice.md
  - docs/features/inventory.md
  - docs/features/mastery.md
  - backend/docs/practice.md
---

# Luyện tập: Xếp chữ

## Mục tiêu

Luyện nhớ âm bằng cách xếp các mảnh kana thành cách đọc, thay vì gõ bàn phím. Mỗi mục cho tối đa ba lần kiểm; điểm cộng giảm dần theo lần, mỗi lần sai vẫn trừ điểm. Server giữ đáp án và đếm lượt trong một phiên có hạn, nên client không tự khai số lần hay đáp án đúng.

## Phạm vi

Trong phạm vi: bàn Xếp chữ, phiên server của bàn này (tạo phiên, trả lời, đếm lượt, TTL), cách chấm theo lần kiểm, màn hình đếm ngược và modal hết hạn.

Ngoài phạm vi: Lật thẻ, Cá mập, phiên server cho các bàn khác, hệ số điểm của ba mức khó, quản lý nhóm tự chọn, tổng điểm của cả lượt, xoá endpoint `POST /api/library/practice` cũ.

## Cách chơi

- Mở bàn Xếp chữ: client gửi tối đa sáu item ID của deck; server tạo phiên sống 2 giờ và trả `puzzles`, mỗi puzzle gồm `itemId`, `meaning`, `slots`, `tiles`. Response không có `reading`.
- Header hiện `lần n/3` và `từ x/y`; cạnh nút `Đóng` có badge nhỏ dạng `h:mm:ss` đếm từng giây, nhãn đọc màn hình `Phiên còn h:mm:ss`. Khi còn từ 5 phút trở xuống, badge đổi sang viền và chữ đỏ.
- Bấm mảnh để đặt vào ô kế tiếp; hết ô thì các mảnh còn lại khóa; bấm vào ô đã có chữ để bỏ mảnh ở ô đó, các ô sau dồn sang trái; `Xoá` bỏ mảnh cuối; con trỏ nhấp nháy ở ô kế tiếp; `Kiểm` chỉ bật khi đủ ô.
- `Kiểm`: client gửi `{itemId, reading}` với chuỗi kana đã xếp. Server so với `reading` của `content_item` và trả `{itemId, correct, attempt, score, done, answer?}`. Client không gửi `correct` hay `attempt`.
- Sai lần 1 hoặc lần 2: hàng ô tô đỏ và rung; dưới hàng ô hiện `Sai. Còn 2 lần thử. Sửa rồi bấm Kiểm lại.` rồi `Sai. Còn 1 lần thử. Sửa rồi bấm Kiểm lại.`; nút `Kiểm` đổi thành `Kiểm lại`; bộ đếm lấy `attempt` từ response; vẫn sửa được; đáp án đúng chưa hiện.
- Sai lần 3: hàng ô khóa; dưới hàng ô hiện `Sai. Hết 3 lần thử.` và `answer` từ response; bấm `Tiếp` để sang mục kế.
- Đúng ở lần nào: hàng ô tô xanh và bắn tia; bấm `Tiếp` để sang mục kế.
- Hết hạn: khi timer ở client chạm 0, hoặc answer trả 410 (hết hạn) hay 404 (phiên đã xoá hoặc của người khác), client hiện modal `Phiên đã hết hạn`; nút `Bắt đầu lượt mới` đóng bàn và về `/library/practice`.
- Đóng bàn hoặc bấm `Bắt đầu lượt mới`: client gọi `DELETE /api/library/practice/sessions/{id}`. Phiên đã hết hạn, đã xoá hoặc không thuộc người gọi thì bỏ qua; TTL 2 giờ vẫn là lưới cho phiên bị bỏ quên.

## Chấm

- Luật điểm của Xếp chữ ở `docs/features/mastery.md` §Công thức. Server tự đếm lần kiểm của từng mục: lần 1 đúng cộng `gain`, lần 2 đúng cộng `gain/2`, lần 3 đúng cộng `gain/4`, hai mức sau làm tròn xuống bội 0.5, sàn 0.5; sai lần nào cũng trừ `loss`. Client chỉ hiển thị `attempt`, `score`, `done` và `answer` từ response.
- Lần kiểm thứ tư của một mục trả 409; mục đã `done` cũng trả 409.
- Kết thúc: số mục giải được trên tổng số puzzle; danh sách mục sai cả ba lần kèm mặt chữ, đáp án đúng và chuỗi đã xếp. Mục sai lần 1 hoặc 2 rồi đúng vẫn tính là giải được, không vào danh sách sai.

## Điều kiện

- Cần ít nhất ba mục trong kho; một phiên Xếp chữ nhận 3 tới 6 mục.
- Mục gửi vào phiên phải thuộc kho người gọi, đang hiện và có `reading`.
- Phiên sống 2 giờ; cleanup chạy mỗi 10 phút.

## Acceptance criteria

| ID | Điều kiện | Cách kiểm |
| --- | --- | --- |
| AC-1 | Hàng ô có đúng số ô bằng số ký tự của `reading`; client dựng số ô từ `slots` của puzzle trong phiên. | `PracticeGames.test.tsx`, test "renders one slot per server puzzle"; `PracticeSessionIntegrationTest#startReturnsPuzzlesWithoutReading`. |
| AC-2 | Bấm mảnh khi còn ô trống đặt mảnh vào ô kế tiếp; khi đã đủ ô, mọi mảnh còn lại bị khóa. | `PracticeGames.test.tsx`, test "stops placing pieces once the row is full". |
| AC-3 | Bấm vào ô đã điền bỏ đúng mảnh ở ô đó và dồn các ô sau sang trái; `Xoá` bỏ mảnh cuối; con trỏ nhấp nháy ở ô kế tiếp, ẩn khi đủ ô hoặc sau khi chấm. | `PracticeGames.test.tsx`, test "removes the clicked piece and closes the gap" và "keeps one blinking caret in the next empty slot". |
| AC-4 | Server sinh tiles đủ chữ của `reading` và đúng ba nhiễu; response start không có `reading`. | `PracticeSessionIntegrationTest#startReturnsPuzzlesWithoutReading`. |
| AC-5 | Server chấm theo attempt của phiên: lần 1 `gain`, lần 2 `gain/2`, lần 3 `gain/4` (làm tròn xuống 0.5, sàn 0.5); sai lần nào cũng `loss`. | `PracticeSessionIntegrationTest#answerScoresByAttempt`; `ScoreRulesTest#laterAttemptsGainLessAndRoundDownToHalfSteps`. |
| AC-6 | Sai lần 1 hoặc 2: hàng ô đỏ và rung; dưới hàng ô hiện `Sai. Còn 2 lần thử. Sửa rồi bấm Kiểm lại.` rồi `Sai. Còn 1 lần thử. Sửa rồi bấm Kiểm lại.`; nút `Kiểm` đổi thành `Kiểm lại`; đáp án chưa hiện. Sai lần 3: hiện `Sai. Hết 3 lần thử.` và `answer`. | `PracticeGames.test.tsx`, test "shows the retry signal after a wrong check". |
| AC-7 | Sai trước lần 3: hàng ô mở lại sau khi rung, giữ cách xếp, bộ đếm lấy `attempt` từ response và tăng sau mỗi lần sai, `Kiểm lại` bật khi đủ ô. | `PracticeGames.test.tsx`, test "counts three attempts and locks with the answer" và "moves on after a later correct attempt". |
| AC-8 | Sai lần 3: hàng ô khóa, dưới hàng ô hiện `Sai. Hết 3 lần thử.` và `answer` từ response, chỉ nút `Tiếp` đi tiếp. | `PracticeGames.test.tsx`, test "counts three attempts and locks with the answer". |
| AC-9 | Đúng ở lần 2 hoặc 3: không kiểm thêm; nút `Tiếp` sang mục kế; mục được tính là giải được ở màn kết quả. | `PracticeGames.test.tsx`, test "moves on after a later correct attempt". |
| AC-10 | WordBuild gọi start với item ID của deck; answer gửi `{itemId, reading}`; response `{correct, attempt, score, done, answer?}` là nguồn duy nhất của đúng/sai và số lần; client không gửi `correct` hay `attempt`. | `PracticeGames.test.tsx`, test "moves on after a later correct attempt"; `PracticeSessionIntegrationTest#answerScoresByAttempt`. |
| AC-11 | Start nhận 3 tới 6 item thuộc kho người gọi, đang hiện, có `reading`, không trùng; sai trả 422. | `PracticeSessionIntegrationTest#startRejectsInvalidSets`. |
| AC-12 | Answer tự đếm; lần thứ tư hoặc mục đã `done` trả 409; `done` khi đúng hoặc sau lần sai thứ ba; `answer` chỉ có khi `done`. | `PracticeSessionIntegrationTest#answerStopsAfterThreeChecks`. |
| AC-13 | Phiên sống 2 giờ; answer vào phiên hết hạn trả 410; phiên đã cleanup hoặc của người khác trả 404; cleanup xoá cả item theo cascade. | `PracticeSessionIntegrationTest#expiredSessionIsGone` và `#foreignSessionIsNotFound` và `#cleanupRemovesExpiredSessions`. |
| AC-14 | Cạnh `Đóng` có badge `h:mm:ss` đếm từng giây với nhãn `Phiên còn h:mm:ss`; từ 5 phút trở xuống badge viền và chữ đỏ; hết hạn do timer hoặc 410/404 hiện modal `Phiên đã hết hạn`; `Bắt đầu lượt mới` về `/library/practice`. | `PracticeGames.test.tsx`, test "shows the session clock as a badge next to close" và "turns the clock badge red in the last five minutes" và "shows the countdown and opens the expiry modal" và "opens the expiry modal when the server reports a gone session" (410 và 404 chung một nhánh, test phủ 410); thủ công cho 404. |
| AC-15 | Đóng bàn gọi `DELETE /api/library/practice/sessions/{id}`; phiên và item bị xoá theo cascade; phiên đã hết hạn, đã xoá hoặc của người khác thì client bỏ qua. | `PracticeSessionIntegrationTest#deleteRemovesSession`; `PracticeGames.test.tsx`, test "deletes the session on close". |

## Known limitations

- Client vẫn có `reading` qua `GET /api/library`; server giữ đáp án chặn client gửi `correct: true` thẳng, không chặn người đọc dữ liệu kho.
- Tiles lộ bộ chữ của đáp án; client có thể thử tối đa ba lần, mở phiên mới thì reset.
- Lật thẻ, Cá mập và các bàn khác vẫn dùng `POST /api/library/practice` cũ, nơi client gửi `correct` và `attempt`; phiên server mới chỉ áp cho Xếp chữ.
- Cleanup chạy mỗi 10 phút; phiên hết hạn có thể còn dòng tới 10 phút. Answer kiểm `expires_at` và trả 410 trước khi cleanup.
- Timer ở client tính từ `ttlSeconds` lúc nhận response; đồng hồ máy lệch thì 410/404 của server là chốt.
- Hàng ô dài hơn 8 ký tự có thể tràn dialog trên màn hẹp, vì mỗi ký tự chiếm một ô 48px; không có lọc theo độ dài.

## Câu hỏi mở

- Các bàn khác có chuyển sang phiên server không, và khi nào?
