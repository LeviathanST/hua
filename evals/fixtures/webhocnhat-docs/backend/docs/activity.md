---
serve-purpose: Module activity — bảng hoạt động theo ngày, luỹ kế và mốc; hàm ghi dùng chung và endpoint đọc.
related-docs:
  - docs/features/activity.md
  - docs/features/collection.md
  - backend/docs/progress.md
---

# Backend — Activity (hoạt động, luỹ kế, mốc)

Nghiệp vụ — luật streak, múi giờ, ngưỡng hiển thị, bộ mốc — ở `docs/features/activity.md` và `docs/features/collection.md`. Tài liệu này giữ phần kỹ thuật.

Module này **không có endpoint ghi**. Client không ghi trực tiếp vào bảng `user_activity` hay `user_stat`; handler của từng chức năng quy đổi dữ liệu của nó rồi gọi `ActivityService`: phiên kana nhận số `answered`/`correct`/`completed` client báo qua `POST /api/kana/session`, còn từ vựng dùng số server tự chấm.

## Bảng

### `user_activity` — đếm theo ngày

| Cột | Kiểu | Ghi chú |
| --- | --- | --- |
| `user_id` | bigint | FK `users`; xoá user thì xoá |
| `day` | date | tính ở server theo `Asia/Ho_Chi_Minh` |
| `activity_type` | varchar(32) | `kana-practice`, … |
| `count` | int | **cộng dồn**, không ghi đè |

Khoá chính `(user_id, day, activity_type)`.

### `user_stat` — luỹ kế không gắn ngày

| Cột | Kiểu | Ghi chú |
| --- | --- | --- |
| `user_id` | bigint | FK `users` |
| `stat_key` | varchar(32) | `answers_correct`, `answers_total`, `exp` |
| `value` | numeric(10,1) | cộng dồn, một chữ số thập phân để chứa EXP nửa điểm |

Khoá chính `(user_id, stat_key)`. Cần bảng này vì mốc "trăm câu đúng" không suy ra được từ điểm thông thạo — điểm không lưu tổng số câu.

### `milestone` — danh mục mốc

Nội dung, không phải dữ liệu người dùng: mỗi mốc một dòng, seed bằng migration. Tách khỏi `user_milestone` vì tên/mô tả/ngưỡng là của chung — để trong bản ghi người dùng thì nhân bản và đổi tên phải migrate dữ liệu.

| Cột | Kiểu | Ghi chú |
| --- | --- | --- |
| `key` | varchar(48) | khoá chính, ví dụ `kana-hiragana-10`, `streak-30` |
| `name` | varchar(64) | tên danh hiệu hiển thị |
| `description` | varchar(160) | mô tả ngắn, có thể rỗng |
| `chain` | varchar(32) | chuỗi: `kana-hiragana`, `kana-katakana`, `streak`, `answers`, `start` |
| `sort_order` | int | thứ tự trong chuỗi |
| `target` | int | ngưỡng đạt, tính theo đơn vị của chuỗi |

`chain` quyết định **đo cái gì** (code giữ bảng ánh xạ chuỗi → chỉ số: chữ hiragana thuần thục, chữ katakana thuần thục, `streak.longest`, `answers_correct`, có hoạt động đầu tiên); `target` quyết định **bao nhiêu**. Nhờ vậy đổi ngưỡng hay đổi tên danh hiệu là sửa dữ liệu, không sửa code.

### `user_milestone` — mốc đã đạt

| Cột | Kiểu | Ghi chú |
| --- | --- | --- |
| `user_id` | bigint | FK `users` |
| `milestone_key` | varchar(48) | FK `milestone.key` |
| `achieved_at` | timestamptz | thời điểm đạt; ngày hiển thị suy theo `Asia/Ho_Chi_Minh` |

Khoá chính `(user_id, milestone_key)`. Ghi một lần, **không xoá** — mốc không mất khi điểm tụt. Không chứa tên/mô tả: chúng ở bảng danh mục.

Migration: `V3__activity.sql` (tạo ba bảng + seed danh mục).

## Service

- `recordRound(userId, answered, correct, completed)`: cộng `answers_total`, `answers_correct` và `exp` (`correct × gain`) trong `user_stat`; khi `completed` và `answered >= 5` thì tăng `user_activity` của hôm nay và xét mốc vừa đạt. Handler phiên kana gọi mỗi phiên một lần, kể cả phiên bỏ giữa chừng. Không expose ra HTTP.
- `addExp(userId, amount)` — cộng `amount` vào stat `exp` trong `user_stat`. Module `library/` gọi khi một câu từ vựng đúng được chấm: lượt thuần hóa gọi một lần lúc kết thúc lượt theo số câu đúng, luyện tập và phiên Xếp chữ gọi từng câu. Bắt từ không gọi.
- `stats(userId)`: đọc một transaction: heatmap 24 cột tuần (từ thứ Hai của tuần cách tuần hiện tại 23 tuần đến hôm nay, 162 đến 168 ngày), streak hiện tại và dài nhất, tổng ngày có hoạt động, tổng số hoạt động, `byType`, `timezone`.
- `collection(userId)` — đọc một transaction: số chữ Thuần thục theo từng script suy từ `item_progress`, stat `exp`, và toàn bộ danh mục mốc kèm `achievedAt` (`null` khi chưa đạt); dùng cho `GET /api/collection`.

## Endpoint

- `GET /api/activity/stats` → shape ở `docs/features/activity.md`; 401 khi chưa đăng nhập.
- `GET /api/collection` → `{ skills: [{ key, mastered }], exp, milestones: [{ key, name, description, chain, sortOrder, target, achievedAt }] }` — trả **toàn bộ danh mục**, `achievedAt` là `null` với mốc chưa đạt; giao diện quyết định bày gì. Không trả tổng số chữ mỗi bộ: nội dung nằm ở frontend, client tự biết 104; 401 khi chưa đăng nhập.

Cả hai chỉ đọc. Module này không có endpoint ghi; endpoint báo mốc xong thuộc module chức năng (`POST /api/kana/session` nằm ở module `kana/`).

## Ràng buộc

- Ngày luôn tính ở server theo `Asia/Ho_Chi_Minh`; không nhận ngày từ client.
- `recordRound` tự nó là một transaction: hoặc cộng hết stat và lượt học, hoặc không cái nào.
- Server không chống ghi trùng `POST /api/kana/session` theo phiên; client không gửi lại request khi mất mạng.
- `count` là **số lượt học**, không phải số câu trả lời. Đừng gọi `recordRound` theo từng câu.
- Ghi mốc dùng "chèn nếu chưa có"; gọi lại nhiều lần không sinh bản ghi trùng.
- Không module nào được tự ghi `user_activity` hay `user_stat` — chỉ qua `ActivityService` (`recordRound` cho phiên kana, `addExp` cho EXP từng câu từ vựng).
