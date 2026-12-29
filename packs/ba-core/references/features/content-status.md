---
serve-purpose: Trạng thái nội dung; mức rà của từng mục; chỉ hiện trong khu quản trị, người học không thấy gì.
status: implemented
decided-by: chủ dự án
decided-on: 2026-11-25
updated-on: 2026-12-17
implementation: code đã merge trên main; không cờ riêng; migration V10__content_review.sql; chạy dev local và prod
verification: 2026-12-17; ./mvnw -B test (381 pass, 0 fail, 0 error, 2 skipped); npm run lint (exit 0), npm test (389 pass, 53 file), npm run build (pass); AC-1..AC-7 met; local dev, Testcontainers Postgres 17, jsdom
related-docs:
  - docs/content.md
  - docs/features/admin.md
  - docs/features/feedback.md
  - frontend/docs/content-pipeline.md
---

# Feature: Trạng thái nội dung

## Mục tiêu

Biết một mục nội dung đã được ai đọc chưa, để sửa có thứ tự thay vì sửa theo cảm giác.

Phía người học **không hiện gì**. Không nhãn, không dòng "đang sửa", không tỉ lệ.

## Phạm vi

Trong phạm vi:

- Mức rà của từng mục, ba giá trị, đặt tay.
- Trang **Mức rà** (`/admin/content/review`): liệt kê **cả kho** kèm mức rà, lọc theo mức, mở một mục để đọc.
- Một mục bị đổi sau lần rà được đánh dấu **đã đổi sau khi rà**; không tự đổi mức rà.
- Tỉ lệ phủ: bao nhiêu mục đã có người đọc.

Ngoài phạm vi:

- Nhận báo cáo lỗi và đổi trạng thái báo cáo; `docs/features/feedback.md`. Báo cáo **không** tự đổi mức rà.
- Sửa nội dung trong màn quản trị: có form sửa một mục, nhưng nó tạo một lượt nhập một mục và đi qua cổng; xem `content-store.md`.
- State machine tự động: sửa nội dung **không** đưa mục về `unverified`; chỉ bật cờ đã đổi.
- Đánh dấu hàng loạt.

## Hai trục, không gộp

| | Nội dung | Báo cáo |
| --- | --- | --- |
| Câu hỏi | "mục này đã được người đọc chưa" | "báo cáo này đang ở bước nào" |
| Đơn vị | một mục từ / chữ | một lần người dùng gửi |
| Lưu ở | bảng `content_review` | bảng `feedback` |

## Mức rà

| Giá trị | Nghĩa | Ai đặt |
| --- | --- | --- |
| `unverified` | mặc định; máy đã kiểm cấu trúc, người chưa đọc | vắng dòng trong `content_review` |
| `verified` | người đã đọc cả mục và chấp nhận | người duyệt |
| `known-issue` | đã xác nhận có lỗi, chưa sửa xong | người duyệt |

`verified` chỉ có nghĩa nếu có người thật đọc; **không** suy ra từ kết quả checker. Đo trên kho hiện tại: hai lượt rà tự động còn 13% mục có vấn đề, nên "máy không báo lỗi" không phải "đã xác nhận".

Tỉ lệ phủ tính cả `verified` và `known-issue`; cả hai đều là "đã có người đọc". Trang Mức rà hiện `đã đọc / tổng kho` và số mục **đã đổi sau khi rà**.

Không thêm mức rà theo từng câu: 3.801 câu × trạng thái là dữ liệu không ai duyệt nổi.

## Chỗ lưu: cơ sở dữ liệu

### `content_review`

| Cột | Kiểu | Ghi chú |
| --- | --- | --- |
| `item_id` | varchar | khoá chính; `item_id` của nội dung |
| `review` | varchar(16) | `unverified` \| `verified` \| `known-issue` |
| `hash_content` | varchar(64) | hash phần người đọc thấy, server chép từ `content_item` lúc đặt trạng thái |
| `hash_examples` | varchar(64) | hash phần câu ví dụ, tách khỏi `hash_content` |
| `updated_at` | timestamptz | |
| `updated_by` | bigint FK `users` | |

Vắng dòng = `unverified`; không phải khai hết kho.

### `content_review_change`

`item_id`, `from_review`, `to_review`, `reason`, `changed_at`, `changed_by`. Chỉ thêm, không sửa. Mỗi lần gọi `PUT` ghi một dòng; kể cả khi mức rà không đổi; giao diện không cho bấm lại cùng mức nên ca đó chỉ xảy ra khi gọi API trực tiếp.

## Hash và cờ đã đổi

Khi đặt `verified`/`known-issue`, server chép `hash_content`/`hash_examples` từ `content_item` vào dòng rà. Client không gửi hash; hash do client khai thì "đã đọc bản nào" mất nghĩa.

Khi đọc dữ liệu, server so hai hash đã lưu với hai hash hiện tại của `content_item`:

- Lệch → trả `changed: true`; giao diện hiện nhãn **đã đổi sau khi rà** và mời đọc lại.
- Không lệch → `changed: false`.

Sửa nội dung **không** xoá dòng rà và không đổi `review`. Người duyệt đọc lại rồi đặt lại `verified` (ghi hash mới), hoặc đặt `unverified` (xoá hash). Nhờ vậy không có script nền nào phải chạy để "reset" trạng thái, và lịch sử đổi mức rà chỉ chứa thao tác của người.

## Luồng

1. Mục vào kho qua lượt nhập → chưa có dòng rà → `unverified`.
2. Người duyệt mở mục, đọc, đặt `verified` hoặc `known-issue` → server ghi hash hiện tại.
3. Nội dung bị sửa (nhập lại hoặc sửa tay) → dòng rà giữ nguyên; lần đọc sau thấy `changed: true`.
4. Người duyệt đọc lại → đặt lại trạng thái (hash mới) hoặc `unverified`.
5. Báo cáo lỗi của người dùng **không** tự đổi mức rà; người duyệt tự đọc rồi quyết định.

## Endpoint

- `GET /api/admin/content?review=`; tổng theo trạng thái + danh sách dòng đã có.
- `GET /api/admin/content/items?review=&query=&page=&size=`; **cả kho**, kèm `review`, `changed`, `updatedAt`.
- `GET /api/admin/content/review/{itemId}`; mức rà hiện tại của một mục.
- `PUT /api/admin/content/{itemId}`; body `{ review, reason? }` → ghi dòng rà + một dòng lịch sử; trả entry kèm `changed: false`.

Đặt `verified`/`known-issue` cho mục chưa có trong kho → 400. `PUT` với `review = unverified` xoá dòng `content_review` của `item_id`; vẫn trả 200 khi `content_item` không còn dòng đó.

## Acceptance criteria

| ID | Điều kiện | Cách kiểm |
| --- | --- | --- |
| `AC-1` | Mỗi mục có đúng một mức rà trong ba giá trị; mục không có dòng trong `content_review` là `unverified`. | `backend/src/main/resources/db/migration/V10__content_review.sql` khoá chính `item_id` và check ba giá trị; `AdminContentService.java:83-90` trả `unverified` khi vắng dòng; `ContentImportIntegrationTest#contentItemsRequireAuthAndCanBeSearched` kiểm mục không có dòng nằm trong bộ lọc `unverified`. |
| `AC-2` | `verified` chỉ được ghi qua thao tác của người duyệt; không suy ra từ checker. | `AdminContentService.java:93-123` là chỗ duy nhất ghi `content_review`; `AdminContentController.java:104-109` gọi `guard.require`; `AdminIntegrationTest#contentEndpointsRequireAuth`; `ContentImportService` không ghi `content_review`. |
| `AC-3` | Đặt `verified`/`known-issue` lưu hash hiện tại của mục; đặt `unverified` xoá hash. | `AdminContentService.java:101-118` chép hash từ `content_item` khi khác `unverified`, truyền `null` khi `unverified`; `AdminIntegrationTest#contentReviewRecordsStateAndRefusesHalfInfo` kiểm `hashContent` sau `verified`; chưa test nhánh `unverified` xoá hash. |
| `AC-4` | Sửa nội dung không đổi `review`; lần đọc sau trả `changed: true` khi hash lệch. | `AdminContentService.java:125-133` so hash; `AdminIntegrationTest#contentReviewRecordsStateAndRefusesHalfInfo` đổi `hash_content` rồi kiểm `changed: true`; `ContentImportService.approve` không sửa `content_review`. |
| `AC-5` | Trang Mức rà liệt kê cả mục `unverified`, lọc được theo mức, và tính phủ theo `verified + known-issue`. | `frontend/src/features/admin/ContentReviewPanel.tsx:35-60` tính `reviewed = verified + known-issue` và gọi `useContentItems` với bộ lọc; `ContentImportIntegrationTest#contentItemsRequireAuthAndCanBeSearched` kiểm lọc `unverified`/`verified`; `AdminArea.test.tsx` test "tab mức rà hiện tỉ lệ phủ và mục đã đổi sau khi rà" kiểm `50% kho`; chưa test đổi bộ lọc trên giao diện. |
| `AC-6` | Giao diện người học không hiện mức rà hay trạng thái báo cáo. | `ContentReviewPanel` chỉ mount trong `frontend/src/app/router.tsx:161` dưới `/admin`; các màn người học không import `ContentReviewPanel` hay `useContentReview`; chưa có test riêng. |
| `AC-7` | Mỗi lần đổi mức rà ghi một dòng `content_review_change`, không ghi đè dòng cũ. | `AdminContentService.java:114-116` tạo `ContentReviewChange` mỗi lần `update`; `AdminIntegrationTest#contentReviewRecordsStateAndRefusesHalfInfo` kiểm hai lần `PUT` sinh hai dòng; schema `V10__content_review.sql` chỉ thêm. |

## Hash trên trường nào

Chỉ hash phần **người duyệt thật sự đọc**:

```
surface, reading, surface_variants[surface, note], reading_variants[read, note],
meaning_vi, note,
examples[jp, vi, note, tier]
```

**Không** đưa vào hash: `hits`, `furigana`, `romaji`, `pos`, `verb_transitivity`, `jlpt`, `usually_kana`, `conjugation_group`.

`hits`/`furigana` do pipeline tính lại mỗi lần chạy; nếu nằm trong hash thì một lần siết luật khớp sẽ xoá oan hàng trăm xác nhận. `jlpt` còn được research bổ sung. `pos`/`romaji`/`conjugation_group` suy ra từ JMdict.

## Quyết định đã chốt

- Màn đọc và đặt trạng thái là trang riêng trong khu quản trị, không đọc qua file duyệt.
- Trạng thái lưu ở **cơ sở dữ liệu**, không ở file trong repo.
- Sửa nội dung thì **bật cờ đã đổi**, không tự hạ mức rà: người quyết định đã đọc lại hay chưa.
- Hash tách `content`/`examples` để sinh lại câu không xoá xác nhận của phần nghĩa.
