---
serve-purpose: Phiên Xếp chữ, bảng, service, endpoint, đếm lượt và TTL.
related-docs:
  - docs/features/challenges/word-build.md
  - docs/features/challenges/practice.md
  - docs/features/mastery.md
  - backend/docs/progress.md
  - backend/docs/inventory.md
---

# Backend: Phiên Xếp chữ

Phiên lưu deck và số lần kiểm của bàn Xếp chữ; đáp án đọc từ `content_item` lúc chấm. Nghiệp vụ ở `docs/features/challenges/word-build.md`; công thức điểm ở `docs/features/mastery.md`. Code nằm trong `backend/src/main/java/com/ganbarou/library/`, cạnh phiên nhóm tự chọn.

## Bảng

Migration `V22__practice_session.sql`:

`practice_session`

| Cột | Kiểu | Ghi chú |
| --- | --- | --- |
| `id` | bigint identity | khoá chính |
| `user_id` | bigint | FK `users`; xoá user thì xoá phiên |
| `game` | varchar(32) | check `game = 'word-build'` |
| `created_at` | timestamptz | |
| `expires_at` | timestamptz | `created_at + 2 giờ`; có index cho cleanup |

`practice_session_item`

| Cột | Kiểu | Ghi chú |
| --- | --- | --- |
| `id` | bigint identity | khoá chính |
| `session_id` | bigint | FK `practice_session` cascade |
| `item_id` | varchar | FK `content_item`; mục của người gọi |
| `position` | int | thứ tự puzzle trong bàn |
| `attempts` | int | 0 tới 3 |
| `done` | boolean | đúng hoặc hết ba lần |

Ràng buộc: unique (`session_id`, `item_id`), unique (`session_id`, `position`), `attempts between 0 and 3`.

## Service

`PracticeSessionService`:

- `start(userId, game, itemIds)`: `game` phải là `word-build`; 3 tới 6 item, không trùng, mỗi item thuộc `inventory_item` của người gọi và đang hiện; đọc `reading` từ `content_item`. Tạo phiên, `expires_at = now + 2 giờ`, tạo item theo `position`, sinh puzzle. Trả session, `expiresAt`, `ttlSeconds` và danh sách puzzle.
- `answer(userId, sessionId, itemId, reading)`: đọc phiên theo id và `user_id` (khác chủ hoặc không có là 404); `expires_at <= now` là 410; khoá dòng item (`findForUpdate`) và kiểm item thuộc phiên (404), chưa `done` và `attempts < 3` (409). So `reading` với `content_item.data.reading`; `attempt = attempts + 1`; gọi `ProgressService.applyResult(userId, "vocab", itemId, correct, attempt)`; tăng `attempts`; đặt `done` khi đúng hoặc `attempt = 3`; lưu; trả kết quả, kèm `answer` khi `done`.
- `delete(userId, sessionId)`: xoá phiên theo id và `user_id`; không có hoặc khác chủ là 404; FK cascade xoá item.
- `cleanup()`: xoá `practice_session` có `expires_at < now()`; FK cascade xoá item. Chạy bằng `@Scheduled` mỗi 10 phút; cần `@EnableScheduling`.

`reading` rỗng hoặc dài quá 64 ký tự trả 422; giới hạn nằm trong service, DTO không có `@Size`. Hai answer đồng thời trên cùng mục xếp hàng ở khoá dòng `findForUpdate`: lần thứ tư đọc `attempts = 3` và trả 409. Nhánh đồng thời không có test.

## Endpoint

`PracticeSessionController` dưới `/api/library/practice/sessions`, tag OpenAPI `library`. Cả ba route cần phiên đăng nhập; mọi route ghi (hai `POST` và `DELETE`) cần CSRF.

- `POST /api/library/practice/sessions` → body `{ "game": "word-build", "itemIds": ["...", "..."] }` → 200 `{ "sessionId": 1, "expiresAt": "...", "ttlSeconds": 7200, "puzzles": [{ "itemId": "...", "meaning": "...", "slots": 2, "tiles": [{ "key": "...:0", "kana": "あ" }] }] }`.
  - 422 khi `game` khác `word-build`, item không thuộc kho, đang ẩn, không có `reading`, trùng, ít hơn 3 hoặc nhiều hơn 6; 401 khi chưa đăng nhập; 403 khi thiếu CSRF.
- `POST /api/library/practice/sessions/{id}/answers` → body `{ "itemId": "...", "reading": "あめ" }` → 200 `{ "itemId": "...", "correct": true, "attempt": 2, "score": 3.0, "done": true, "answer": "あめ" }`.
  - 404 khi phiên không có, không thuộc người gọi, hoặc item không thuộc phiên; 409 khi mục đã `done` hoặc đã đủ 3 lần; 410 khi phiên hết hạn; 422 khi `reading` rỗng hoặc quá dài; 401 khi chưa đăng nhập; 403 khi thiếu CSRF.
- `DELETE /api/library/practice/sessions/{id}` → 204; xoá item theo cascade. 404 khi phiên không có hoặc không thuộc người gọi; 401 khi chưa đăng nhập; 403 khi thiếu CSRF. Client gọi khi đóng bàn; phiên bỏ quên vẫn bị cleanup xoá.

`POST /api/library/practice` cũ vẫn giữ cho Lật thẻ và các bàn khác; route đó client gửi `correct` và `attempt`, không dùng cho Xếp chữ.

## Ràng buộc

- Client không nhận `reading` ở response start; chỉ nhận `slots` và `tiles`.
- Mỗi mục tối đa 3 lần; lần thứ tư trả 409. Điểm chấm theo `attempt` do server đếm, không nhận từ client.
- TTL 2 giờ; cleanup 10 phút; answer vào phiên hết hạn trả 410; phiên đã cleanup trả 404.
- Phiên thuộc đúng một người dùng; người khác nhận 404.
- `attempts` và điểm cập nhật trong cùng transaction, khoá dòng item.
