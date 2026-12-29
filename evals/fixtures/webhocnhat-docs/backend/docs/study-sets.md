---
serve-purpose: Module study set (Chủ đề) — bảng, service, endpoint, link chia sẻ và thêm vào kho hàng loạt.
related-docs:
  - docs/features/sets.md
  - backend/docs/inventory.md
  - backend/docs/api-conventions.md
---

# Backend — Chủ đề (study set)

Chủ đề là danh sách từ vựng có thứ tự, có người tạo và người tham gia, chia sẻ bằng link. Nghiệp vụ ở `docs/features/sets.md`; tài liệu này giữ phần kỹ thuật.

## Bảng

Migration `V23__study_set.sql`, `V24__study_set_official.sql`:

`study_set`

| Cột | Kiểu | Ghi chú |
| --- | --- | --- |
| `id` | bigint identity | khoá chính |
| `owner_id` | bigint | FK `users`; null chỉ khi `official = true`; xoá user thì xoá Chủ đề của user |
| `official` | boolean | mặc định false; true là Chủ đề hệ thống phát hành, không có chủ là người dùng |
| `title` | varchar(80) | check độ dài sau trim 1 tới 80 |
| `description` | varchar(500) | mặc định chuỗi rỗng |
| `share_token` | varchar(32) | duy nhất khi khác null; null là chưa chia sẻ hoặc đã thu hồi |
| `created_at`, `updated_at` | timestamptz | |

`study_set_item`

| Cột | Kiểu | Ghi chú |
| --- | --- | --- |
| `set_id` | bigint | FK `study_set` cascade |
| `item_type` | varchar(16) | check `item_type = 'vocab'` |
| `item_id` | varchar(64) | FK `content_item` cascade |
| `position` | int | thứ tự hiển thị, từ 0 |

Khoá chính (`set_id`, `item_id`); unique (`set_id`, `position`). Ràng buộc trên `study_set`: `official OR owner_id IS NOT NULL`.

`study_set_member`

| Cột | Kiểu | Ghi chú |
| --- | --- | --- |
| `set_id` | bigint | FK `study_set` cascade |
| `user_id` | bigint | FK `users` cascade |
| `joined_at` | timestamptz | |

Khoá chính (`set_id`, `user_id`). Người tạo không có dòng ở đây.

## Service

`StudySetService` (`detail` đọc điểm theo người xem qua `ProgressService.scoresFor`):

- `list(userId)`: Chủ đề mình tạo và Chủ đề mình đã tham gia, sắp theo `updated_at` giảm dần; mỗi dòng kèm `itemCount`, `inLibraryCount` và `learnedCount` (đã vào kho, đạt bậc Quen trở lên) theo kho và điểm của người gọi.
- `official(userId)`: chỉ Chủ đề `official = true`, cùng phép đếm theo người gọi như `list`, sắp theo `updated_at` giảm dần.
- `create(userId, title, description)`: kiểm tiêu đề 1 tới 80 ký tự sau trim, mô tả tối đa 500; lưu và trả chi tiết.
- `detail(userId, id)`: người tạo, người tham gia, hoặc bất kỳ người đã đăng nhập với Chủ đề chính thức đọc được; người khác với Chủ đề thường nhận 404. Mục trỏ tới nội dung đã bị ẩn bị bỏ khỏi danh sách trả về.
- `update`, `replaceItems`, `delete`, `share`, `revoke`: chỉ người tạo Chủ đề thường; người tham gia nhận 403; mọi người gọi các thao tác này trên Chủ đề chính thức nhận 403, kể cả admin; người lạ với Chủ đề thường nhận 404. `replaceItems` xoá toàn bộ dòng cũ rồi ghi lại theo thứ tự gửi; mỗi lần thay đổi cập nhật `updated_at`.
- `preview(userId, token)`: tìm theo `share_token`; token sai hoặc đã thu hồi 404. Trả chi tiết như `detail` nhưng không kèm `sharePath` và không tạo dòng tham gia.
- `save(userId, id, token)`: người gọi phải đọc được Chủ đề, hoặc gửi đúng `share_token` của Chủ đề khi mới mở link (`savable`). Trong cùng transaction: `insertIfAbsent` vào `study_set_member` khi người gọi không phải chủ, rồi `bulkCatch` các mục đang hiện của Chủ đề bằng đúng đường `LibraryService.bulkCatch`; trả số mục vừa thêm. Gọi lại không sinh dòng trùng, trả `added = 0`.

Ràng buộc dữ liệu vào: `itemIds` tối đa 500, không rỗng, không trùng, mọi mục phải có trong `content_item` và đang hiện; sai trả 422 và không ghi gì. Token sinh bằng `SecureRandom` 16 byte, dạng 32 ký tự hex, kiểm duy nhất trước khi lưu.

## Endpoint

`StudySetController` dưới `/api/study-sets`, tag OpenAPI `library`; `POST /api/library/items/bulk` nằm ở `LibraryController`. Mọi route cần phiên đăng nhập; route ghi cần CSRF.

- `GET /api/study-sets` → `{ sets: [{ id, title, description, owner, official, itemCount, inLibraryCount, learnedCount }] }`; chỉ gồm Chủ đề mình tạo và mình đã tham gia.
- `GET /api/study-sets/official` → `{ sets: [...] }` cùng shape với list ở trên; chỉ gồm Chủ đề chính thức, số đếm theo người gọi.
- `POST /api/study-sets` → 201 chi tiết; 422 khi tiêu đề hoặc mô tả sai.
- `GET /api/study-sets/{id}` → chi tiết `{ id, title, description, owner, official, saved, canEdit, memberCount, members, sharePath, itemCount, inLibraryCount, items: [{ itemId, itemType, surface, reading, meaningVi, inLibrary, score }] }`; `members` là `[{ displayName }]` tối đa 4 người, chủ trước rồi theo `joined_at`, chỉ trả khi người gọi là chủ hoặc thành viên, ngoài ra `null`; `score` là điểm thông thạo đã áp giảm dần của người xem, `null` khi chưa luyện; `saved` là chủ hoặc đã có dòng thành viên; `canEdit` là người tạo Chủ đề thường, Chủ đề chính thức luôn `false`; `sharePath` chỉ có khi `canEdit` và đã chia sẻ.
- `PATCH /api/study-sets/{id}`, `PUT /api/study-sets/{id}/items`, `DELETE /api/study-sets/{id}`: chỉ người tạo Chủ đề thường; `PUT` trả chi tiết mới.
- `POST /api/study-sets/{id}/share` → `{ sharePath }` dạng `/library/sets/shared/{token}`; chỉ người tạo Chủ đề thường; gọi lại trả link hiện có. `DELETE .../share` → 204, thu hồi token, giữ người tham gia; chỉ người tạo Chủ đề thường.
- `GET /api/study-sets/shared/{token}` → chi tiết xem trước, 404 khi token sai hoặc đã thu hồi.
- `POST /api/study-sets/{id}/save` → body `{ token }` tùy chọn → `{ added }`; ghi thành viên idempotent và thêm mọi mục còn thiếu vào kho; 404 khi không đọc được Chủ đề và không cầm đúng token link.
- `POST /api/library/items/bulk` → body `{ itemIds }` → `{ added }`; 422 khi danh sách rỗng, quá 500, trùng, hoặc có mục không tồn tại hay đang ẩn; mục đã có trong kho bị bỏ qua.

## Ràng buộc

- Thêm vào kho hàng loạt dùng cùng luật với bắt đơn trong `inventory.md`: `insertIfAbsent`, số ngày thuần hóa theo JLPT, không ghi điểm thông thạo. Đường này không cộng EXP (`docs/features/collection.md`).
- Xoá Chủ đề xoá mục và dòng tham gia theo cascade; không đụng `inventory_item` hay `item_progress`.
- Mục đang bị ẩn sau khi đã nằm trong Chủ đề vẫn giữ dòng trong bảng nhưng bị bỏ khỏi chi tiết và khỏi số đếm trả về.
- Chủ đề chính thức chỉ đọc qua các endpoint Chủ đề; mọi thao tác sửa, xoá, chia sẻ nhận 403 với tất cả tài khoản, kể cả admin. Nội dung Chủ đề chính thức chỉ đổi bằng `StudySetImportService`.
