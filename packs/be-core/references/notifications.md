---
serve-purpose: Module notifications — bảng tin nền tảng, trạng thái đã đọc và hai endpoint đọc/đánh dấu.
related-docs:
  - docs/features/notifications.md
  - backend/docs/api-conventions.md
  - backend/docs/database.md
---

# Backend — Notifications

Nghiệp vụ — luật nhận tin, luật chưa đọc, markdown subset, link nội bộ — ở `docs/features/notifications.md`. Tài liệu này giữ phần kỹ thuật.

## Bảng

### `notification` — tin do nền tảng soạn

| Cột | Kiểu | Ghi chú |
| --- | --- | --- |
| `id` | bigint identity | khoá chính |
| `title` | varchar(120) | tiêu đề |
| `body` | text | markdown subset |
| `link` | varchar(300) | nullable; path nội bộ |
| `evergreen` | boolean | not null default `false`; tin thường trực — giao cho tài khoản chưa đọc, đọc một bản là khép |
| `created_at` | timestamptz | thời điểm đăng, ghi ở server |

### `user_notification` — trạng thái đã đọc

| Cột | Kiểu | Ghi chú |
| --- | --- | --- |
| `user_id` | bigint | FK `users`; xoá user thì xoá hàng |
| `notification_id` | bigint | FK `notification`; xoá tin thì xoá hàng |
| `read_at` | timestamptz | thời điểm xem lần đầu |

Khoá chính `(user_id, notification_id)`. Bảng tạo ở migration mới; không sửa migration đã chạy.

## Endpoint

Tag OpenAPI `notifications`:

- `GET /api/notifications` — → 200 `{ items: [Item], page, size, total, hasNext }`, `Item = { id, title, body, link, createdAt }`; tham số `tab=unread|read` (mặc định `unread`), `page` (mặc định 1), `size` (mặc định 20, tối đa 50); mới nhất trước; `total` là số đếm toàn bộ tin của tab, không phụ thuộc trang; 400 khi `tab` sai hoặc `page`/`size` ngoài khoảng; 401 khi chưa đăng nhập.
- `POST /api/notifications/read` — body `{ ids }` → 204; CSRF như mọi POST; 401 khi chưa đăng nhập; id không tồn tại, không thuộc phiên hiện tại hoặc đã đọc bị bỏ qua im lặng.

Shape đầy đủ theo OpenAPI sinh từ code (`/v3/api-docs`), không chép lại ở đây.

Truy vấn feed chưa đọc — luật nhận tin (phát chung theo thời gian; thường trực theo trạng thái đọc) và luật chưa đọc:

```sql
select n.* from notification n
where (
  (n.evergreen
     and n.created_at = (select max(e.created_at) from notification e where e.evergreen)
     and not exists (select 1 from user_notification r
                     join notification e2 on e2.id = r.notification_id
                     where r.user_id = :userId and e2.evergreen))
  or (not n.evergreen
      and n.created_at > (select created_at from users where id = :userId))
)
and not exists (select 1 from user_notification r2
                where r2.user_id = :userId and r2.notification_id = n.id)
order by n.created_at desc
limit :size offset :offset
```

Danh sách đã đọc — tin đã đọc mà phiên còn nhìn thấy: phát chung theo luật thời gian, thường trực thì luôn; phân trang như tab chưa đọc:

```sql
select n.* from notification n
where (n.evergreen
       or n.created_at > (select created_at from users where id = :userId))
  and exists (select 1 from user_notification r
              where r.user_id = :userId and r.notification_id = n.id)
order by n.created_at desc
limit :size offset :offset
```

Đánh dấu đã đọc: insert `user_notification (user_id, notification_id, read_at = now())` với `on conflict do nothing` — hàng sẵn có giữ nguyên `read_at`.

Welcome — một hàng `evergreen` seed ngay trong migration (dữ liệu chung, như danh mục mốc): sửa chữ là `UPDATE` hàng đó; muốn một "đợt chào mừng mới" cho người chưa đọc thì chèn thêm hàng `evergreen` — bản mới nhất thay thế, người đã đọc không nhận thêm.

## Ràng buộc

- Hàng `user_notification` chỉ sinh qua hành vi đánh dấu của chính người dùng đó; không có cơ chế sinh hàng lúc đăng tin (không fan-out).
- Luật nhận tin: tin phát chung so `notification.created_at` với `users.created_at` của phiên hiện tại; tin thường trực giao theo trạng thái đọc của phiên; không nhận `user_id` từ client.
- Tin thường trực: tối đa một bản được giao cho mỗi tài khoản trong suốt vòng đời — bản mới nhất lúc chưa đọc; đọc một bản là khép vĩnh viễn.
- Đánh dấu idempotent; `read_at` là lần xem đầu tiên, không cập nhật lại.
- Hai danh sách phân trang như nhau; `page` 1-based, `size` mặc định 20 tối đa 50, `hasNext` = còn tin sau trang hiện tại; `total` đếm cùng điều kiện của tab (không limit).
- Hai endpoint yêu cầu phiên như mọi `/api/**`.
- V1 không có đường sửa/xoá tin qua app — đăng và xoá bằng SQL thủ công; xoá hàng `notification` thì trạng thái đã đọc của mọi người theo cascade (script `scripts/dev/delete-notification.sql`). API xoá để dành cho admin panel sau.

## Known limitations

- Chưa có giao diện soạn/xoá tin — v1 đăng và xoá bằng SQL thủ công; nội dung sai markdown hay link sai luật không bị chặn ở server, client xử lý an toàn.
- Không phân khúc theo nhóm; không có kênh nhắm từng người — welcome là tin thường trực, ai chưa đọc thì gặp.
- Nội dung welcome nằm trong hàng seed của migration — sửa là `UPDATE` (thêm migration cho môi trường mới), không cần deploy code; giao diện soạn nội dung để dành admin panel.
