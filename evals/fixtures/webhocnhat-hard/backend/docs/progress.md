---
serve-purpose: Module progress — bảng điểm thông thạo, service và endpoint — đặc tả kỹ thuật.
related-docs:
  - docs/features/mastery.md
  - docs/features/kana/typing.md
---

# Backend — Progress (điểm thông thạo)

Module `progress/` sở hữu bảng điểm dùng chung cho mọi loại nội dung; nghiệp vụ (công thức, bậc) ở `docs/features/mastery.md`. Tài liệu này giữ phần kỹ thuật.

## Bảng `item_progress`

| Cột | Kiểu | Ghi chú |
| --- | --- | --- |
| `id` | bigint identity | khoá chính |
| `user_id` | bigint | FK `users`; xoá user thì xoá tiến độ |
| `item_type` | varchar | `kana` và `vocab`; module `library/` ghi `vocab` (xem `inventory.md`) |
| `item_id` | varchar | id nội dung frontend (`hiragana-a`, ...); chuỗi opaque, backend không kiểm tra tồn tại |
| `score` | numeric(4,1) | 0–100, một chữ số thập phân |
| `updated_at` | timestamptz | lần luyện cuối |

Ràng buộc: duy nhất (`user_id`, `item_type`, `item_id`); `score` kẹp 0–100 ở tầng service. Bảng tạo ở `V2__item_progress.sql` với `score numeric(4,1)`; mọi mức cộng/trừ/giảm là bội của `0.5` nên một chữ số là đủ (xem `docs/features/mastery.md`).

## Service

- `applyResult(userId, itemType, itemId, correct, attempt)`: áp giảm dần từ `updated_at` tới hiện tại, cộng/trừ theo công thức, kẹp 0–100, upsert bản ghi, trả điểm mới. `attempt` nhận 1..3 và quyết định mức cộng của lần đúng; luật ở `docs/features/mastery.md` §Công thức. Bản bốn tham số giữ nguyên cho Kana và lượt thuần hóa, tức `attempt = 1`.
- `gainForAttempt(attempt)` — mức cộng điểm thông thạo của lần kiểm đó, theo `docs/features/mastery.md` §Công thức; module `library/` dùng đúng mức này để cộng EXP.
- `scoresFor(userId, itemType)` — điểm đã áp giảm dần, chỉ mục đã luyện.

## Endpoint

Module nội dung mở route và gọi service; module `kana/` là instance đầu tiên, controller không đụng bảng. Tag OpenAPI `kana`:

- `GET /api/kana/progress` → 200 `{ items: { [kanaId]: number } }`; 401 khi chưa đăng nhập.
- `POST /api/kana/practice` → body `{ itemId: string, correct: boolean }` → 200 `{ itemId, score }`; CSRF như mọi POST; tạo bản ghi ở lần đầu.

Shape đầy đủ theo OpenAPI sinh từ code (`/v3/api-docs`), không chép lại ở đây.

## Ràng buộc

- Điểm chỉ sống ở bảng này; loại nội dung mới thêm route riêng dưới `/api/<category>/` nhưng dùng chung bảng và service.
- Điểm là số thực một chữ số thập phân trong mọi payload; client tự làm tròn khi hiển thị.
- Backend không validate `item_id` theo danh sách — nội dung nằm ở frontend.
