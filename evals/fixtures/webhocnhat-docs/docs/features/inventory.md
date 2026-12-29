---
serve-purpose: Kho cá nhân, bắt một từ vào kho, thuần hóa nó qua nhiều ngày, và chỗ chứa điểm thông thạo cho quiz sau này.
status: implemented
decided-by: chủ dự án
decided-on: 2026-12-01
updated-on: 2026-12-17
implementation: code đã merge trên main; không cờ riêng; migration V19__inventory_item.sql; chạy dev local và prod
verification: 2026-12-17; ./mvnw -B test (381 pass, 0 fail, 0 error, 2 skipped); npm run lint (exit 0), npm test (389 pass, 53 file), npm run build (pass); AC-1..AC-14 met; local dev, Testcontainers Postgres 17, jsdom
related-docs:
  - docs/introduction.md
  - docs/features/mastery.md
  - docs/features/challenges/multiple-choice.md
  - docs/features/dictionary/vocab.md
  - backend/docs/progress.md
---

# Feature: Kho cá nhân

## Mục tiêu

`introduction.md` định nghĩa kho cá nhân là nơi chứa số liệu học tập của người học. Spec này làm phần đầu tiên: **bắt một từ, thuần hóa nó, giữ nó trong kho**.

Kho không phải một danh sách phẳng: một từ vào kho thì còn **hoang dã**, phải quay lại 2–4 ngày mới thuần hóa xong. Đó là lý do mở web ngày mai.

Kho cá nhân **không phải** Bộ sưu tập (`collection.md`, màn thành tích) và không phải Kho nội dung (`content-store.md`, CMS).

## Trạng thái và cách hiển thị

Ba trạng thái lưu, **hai nhãn hiển thị**:

| Trạng thái lưu | Điều kiện | Hiển thị | Nút |
| --- | --- | --- | --- |
| chưa có dòng | không | mục từ bình thường | **Bắt**

Bắt là thêm một mục vào kho, không phải một thử thách. Người học chưa biết từ đó, nên không có gì để kiểm.

1. Trang chi tiết từ, chưa đăng nhập: không có nút, trang vẫn xem được.
2. Đã đăng nhập, từ chưa có trong kho: nút **Bắt**. Bấm một lần là mục vào kho ngay, không qua màn nào khác.
3. Hiện thông báo `Đã thêm <mặt chữ> vào kho`; nút đổi thành **Luyện tập**, nhãn "Hoang dã 0/N".
4. Không ghi điểm thông thạo ở lượt bắt. Điểm bắt đầu từ lượt luyện đầu tiên.
5. Bấm lại trên mục đã có thì không đổi gì, không nhân đôi.

Thử thách bắt đầu từ lượt thuần hóa, nơi người học đã biết mục là gì và có cái để nhớ lại.

**Lượt thuần hóa**

1. Bấm **Luyện tập** → ba câu hỏi về mục đó (`challenges/multiple-choice.md`), hoặc thông báo đang nghỉ nếu chưa qua ngày.
2. Đúng **≥ 2/3**: `sessions_done + 1`, ghi điểm cho các câu đúng **một lần, khi lượt kết thúc** (ghi từng câu thì trả lời một câu rồi thoát, lặp lại, là farm điểm), đặt nghỉ tới ngày kế. Đủ `required` ngày thì chuyển `tamed`.
3. Đúng **≤ 1/3**: không ghi điểm, không đặt nghỉ, không tăng ngày; làm lại được ngay.
4. Thoát giữa lượt: như bước 3, không ghi gì.

**Nghỉ**

- `rest_until` = đầu ngày kế theo múi giờ server, đặt sau lượt thuần hóa **đạt**.
- Trong thời gian nghỉ, `POST` lượt mới trả **409**, kèm thời điểm mở lại. Nút Luyện tập hiện "Nghỉ tới mai" và không bấm được.
- Không nghỉ với mục đã `tamed`: luyện thêm được bất cứ lúc nào, cộng điểm bình thường, không đổi trạng thái.

## Hành vi với các trường hợp khác

| Tình huống | Luật |
| --- | --- |
| Bắt rồi bỏ, không luyện | Nằm ở nhóm Hoang dã, không hết hạn |
| Đang thuần hóa rồi bỏ vài tháng | Giữ nguyên ngày đã tích, làm tiếp từ đó |
| Điểm về 0 do giảm dần trong lúc thuần hóa | Số ngày giữ nguyên; ngày là đếm, không phải điểm |
| Đã thuần hóa, điểm về 0 | Vẫn thuần hóa, vẫn ở kho |
| Bắt lại mục đã có | 200, không đổi gì, không reset ngày |
| Hai tab cùng gửi một lượt | Lượt thứ hai nhận 409 hoặc bị unique chặn; không cộng hai lần |
| Xoá tài khoản | Xoá theo, FK `user_id` |
| Bỏ mục khỏi kho | **Không có** trong spec này |

## Mô hình dữ liệu

Bảng mới `inventory_item`; điểm vẫn ở `item_progress` (xem `mastery.md` và `backend/docs/progress.md`).

| Cột | Kiểu | Ghi chú |
| --- | --- | --- |
| `user_id` | bigint | FK `users`, xoá theo |
| `item_type` | varchar | `vocab` trong spec này; `kanji`, `grammar` để sau |
| `item_id` | varchar | `content_item.item_id` |
| `caught_at` | timestamptz | lúc bắt |
| `required` | int | số ngày cần, chốt lúc bắt theo `jlpt` của mục |
| `sessions_done` | int | số lượt đạt, 0..`required` |
| `rest_until` | timestamptz null | null = luyện được ngay |
| `tamed_at` | timestamptz null | có giá trị ⇔ `tamed` |

Ràng buộc: unique `(user_id, item_type, item_id)`; `sessions_done >= 0`; `0 < required`; `tamed_at` có giá trị khi `sessions_done >= required`. `required` chốt lúc bắt, nên sửa `jlpt` của mục trong kho nội dung không làm số ngày của một mục đang dở thay đổi.

`item_progress` chỉ ghi khi có ít nhất một câu đúng được tính; mục nằm trong kho mà chưa có bản ghi là điểm 0 và hiển thị `score: null` khi còn `wild`.

## Hợp đồng API

`GET /api/library?type=vocab` → 200

```json
{ "items": [
  { "itemId": "v-雨-あめ", "surface": "雨", "reading": "あめ", "meaningVi": "mưa", "hidden": false,
    "state": "wild",  "sessionsDone": 1, "required": 3, "restUntil": "2026-12-02T17:00:00Z", "score": null },
  { "itemId": "v-行く-いく", "surface": "行く", "reading": "いく", "meaningVi": "đi", "hidden": true,
    "state": "tamed", "sessionsDone": 3, "required": 3, "restUntil": null, "score": 12.0 }
] }
```

`surface`, `reading`, `meaningVi` đọc từ `content_item` tại thời điểm gọi; `hidden` là trạng thái của mục trong kho nội dung. Nhờ ba trường này kho tự hiện được cả mục đã ẩn, không phụ thuộc bộ nhớ nội dung của trình duyệt.

- `score` là `null` khi chưa `tamed`: điểm không lộ ra trước khi thuần hóa xong.
- Chỉ trả dòng của người dùng đang đăng nhập; 401 khi chưa đăng nhập.
- 400 khi `type` thiếu hoặc không thuộc `vocab`.

`POST /api/library/items`: bắt, gọi trực tiếp từ nút Bắt; không có câu hỏi.

- Body `{ "type": "vocab", "itemId": "v-雨-あめ" }` → 200 cùng shape một phần tử của `GET`.
- 200 và không đổi gì nếu mục đã có.
- 404 khi `itemId` không có trong `content_item` loại `vocab`, hoặc mục đang bị ẩn; 400 khi `type` sai; 401/CSRF như mọi POST.

`POST /api/library/items/{itemId}/sessions`: kết thúc một lượt thuần hóa.

- Body `{ "type": "vocab", "correct": 2 }`, `correct` là số nguyên 0..3.
- 200 khi đạt (`correct >= 2`): trả state mới, `restUntil` đã đặt; nếu đủ ngày thì `state` là `tamed`.
- 200 khi không đạt (`correct <= 1`): trả state cũ, không đổi gì.
- 409 khi đang nghỉ, kèm `restUntil`, hoặc khi mục đang bị ẩn.
- Mục đã ẩn không dựng được câu hỏi, nên không luyện được cho tới khi quản trị bỏ ẩn. Điểm và số ngày giữ nguyên.
- 404 khi mục không có trong kho của người dùng; 400 khi `correct` ngoài 0..3.

## Acceptance criteria

| ID | Điều kiện | Cách kiểm |
| --- | --- | --- |
| `AC-1` | Bắt không ghi điểm thông thạo và không tạo bản ghi `item_progress`. | `LibraryService.catchItem` (`LibraryService.java:73-80`) và `bulkCatch` (`LibraryService.java:141-163`) không gọi `applyResult`; `LibraryIntegrationTest#catchCreatesAWildItemWithoutScore` và `#catchingTwiceKeepsTheSameItem` kiểm `progressRows` bằng 0; `StudySetIntegrationTest#bulkCatchMatchesSingleCatch` kiểm không có dòng `item_progress`. |
| `AC-2` | Bắt một mục đang ẩn trả 404. | `LibraryIntegrationTest#catchingAHiddenItemIsNotFound`. |
| `AC-3` | Bắt lần hai trên mục đã có trả 200, `sessionsDone` và `restUntil` không đổi, không nhân đôi dòng kho. | `LibraryIntegrationTest#catchingTwiceKeepsTheSameItem`; `LibraryService.java:76-79` chỉ gọi `insertIfAbsent` và đọc lại dòng. |
| `AC-4` | Lượt có `correct = 1` không đổi `sessionsDone`, không đổi điểm, không đặt `restUntil`. | `LibraryIntegrationTest#aFailingSessionWritesNothing`. |
| `AC-5` | Lượt có `correct = 2` tăng `sessionsDone` đúng 1, cộng `+4` điểm, đặt `restUntil` sang ngày kế. | `LibraryIntegrationTest#aPassingSessionCountsADayAndRests`; `LibraryService.java:103-114`. |
| `AC-6` | Gửi lượt thứ hai trong cùng ngày cho cùng mục trả 409 và không cộng ngày. | `LibraryIntegrationTest#aPassingSessionCountsADayAndRests` và `#twoConcurrentSessionsCountOneDay`; `LibraryService.java:99-101`. |
| `AC-7` | Đủ số ngày theo `jlpt` thì `state` thành `tamed` và `score` bắt đầu được trả về. | `LibraryIntegrationTest#theItemIsTamedOnTheLastRequiredDay` và `#requiredDaysFollowTheJlptLevel`; `LibraryService.java:104-108` và `:205-213`. |
| `AC-8` | `GET` chỉ trả mục của người dùng đang đăng nhập. | `LibraryIntegrationTest#theLibraryIsPerUser` và `#endpointsRequireAuth`. |
| `AC-9` | Mục `wild` luôn có `score: null` trong mọi response. | `LibraryService.view` (`LibraryService.java:205-213`) trả `null` khi chưa `tamed`; `LibraryIntegrationTest#catchCreatesAWildItemWithoutScore` kiểm response bắt và `GET`; `#aFailingSessionWritesNothing` kiểm lượt không đạt. |
| `AC-10` | Mục `tamed` có điểm 0 vẫn trả `state: "tamed"`. | `LibraryIntegrationTest#aTamedItemStaysTamedWhenItsScoreDecaysToZero`. |
| `AC-11` | `GET` trả `surface`, `reading`, `meaningVi` cho mọi mục, kể cả mục đã bị ẩn trong kho nội dung. | `LibraryIntegrationTest#theLibraryReturnsDisplayFields` và `#aHiddenItemStaysInTheLibraryButCannotBePractised`; `LibraryService.view` (`LibraryService.java:208-213`) đọc ba trường từ `content_item` bất kể `hidden`. |
| `AC-12` | Mục đã ẩn hiện trong kho với nhãn `tạm ẩn`, không có nút luyện; `POST` lượt cho mục đó trả 409. | `frontend/src/features/library/LibraryPage.test.tsx` test "shows a hidden item as tạm ẩn without the practice button"; `LibraryIntegrationTest#aHiddenItemStaysInTheLibraryButCannotBePractised`; nguồn `LibraryPage.tsx:129-145`. |
| `AC-13` | Đổi `jlpt` của mục trong kho nội dung không đổi `required` của mục đã nằm trong kho. | `LibraryIntegrationTest#requiredIsFixedWhenTheItemIsCaught`. |
| `AC-14` | Xoá tài khoản xoá mọi dòng `inventory_item` của tài khoản đó. | `backend/src/main/resources/db/migration/V19__inventory_item.sql:7` khai `user_id references users (id) on delete cascade`; chưa có test xoá tài khoản có dòng kho. |

## Câu hỏi mở

- **Kiểm tra phía server.** Client gửi `correct: 0..3`; server tin số đó. Chấp nhận được khi chưa có xếp hạng hay phần thưởng; xem `challenges/multiple-choice.md` §Câu hỏi mở.
- **Mục đã `tamed` luyện thêm.** Spec cho phép luyện tiếp và cộng điểm, nhưng không nói luyện để làm gì (chưa có ôn theo lịch). Sẽ chốt khi làm quiz đầy đủ.
- **Nhóm Hoang dã quá dài.** Chưa có cách dọn; xem lại khi có người dùng thật.
