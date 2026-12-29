---
serve-purpose: Module feedback — bảng góp ý, endpoint gửi và ràng buộc kỹ thuật.
related-docs:
  - docs/features/feedback.md
  - docs/content.md
  - backend/docs/api-conventions.md
---

# Backend — Feedback

Module `feedback/` nhận góp ý và báo lỗi nội dung từ người dùng đã đăng nhập. Nghiệp vụ và luồng giao diện ở `docs/features/feedback.md`; tài liệu này giữ phần kỹ thuật.

## Bảng `feedback`

| Cột | Kiểu | Ghi chú |
| --- | --- | --- |
| `id` | bigint identity | khoá chính |
| `user_id` | bigint | FK `users`; xoá user thì xoá góp ý |
| `type` | varchar(16) | loại báo cáo — `content`, `bug`, `suggestion` hoặc `other` |
| `content` | varchar(2000) | nội dung, 10–2000 ký tự |
| `context_type` | varchar(16) | `vocab` hoặc `kanji`; null khi gửi từ nav |
| `context_id` | varchar | `item_id` của mục bị báo (`docs/content.md`); null khi gửi từ nav |
| `created_at` | timestamptz | thời điểm gửi, ghi ở server |

Ràng buộc: `context_type` và `context_id` cùng null hoặc cùng có giá trị. Bảng tạo ở migration mới; không sửa migration đã chạy.

## Endpoint

Tag OpenAPI `feedback`:

- `POST /api/feedback` — body `{ type, content, contextType?, contextId? }` → 200 `{ id, createdAt }`. CSRF như mọi POST; 401 khi chưa đăng nhập; 400 khi `type` thiếu hoặc không thuộc bốn giá trị, nội dung sai độ dài, hoặc ngữ cảnh không đủ cặp; 429 kèm `Retry-After` khi vượt hạn mức.

Shape đầy đủ theo OpenAPI sinh từ code (`/v3/api-docs`), không chép lại ở đây.

## Ràng buộc

- `context_id` là chuỗi opaque — backend không kiểm tra mục có tồn tại (nội dung nằm ở frontend, giống `item_progress`).
- Hạn mức 10 góp ý/giờ/user, đếm in-memory như hạn mức đăng nhập.
- Không có endpoint đọc trong v1 — đọc bằng SQL.
- Góp ý chỉ ghi một chiều: không sửa, không xoá qua API.
