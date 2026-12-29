---
serve-purpose: Từng checker kiểm gì, cần dữ liệu gì, và một mục có những trạng thái nào.
---

# Checker

Registry ở `lib/checks/index.mjs`. Chạy trên bản ship là **12 checker** dưới đây; thêm checker mới là thêm vào registry, không sửa danh sách ở nơi gọi.

| Checker | Kiểm gì | `needs` |
| --- | --- | --- |
| `reading` | cách đọc của mục phủ được hit trong câu; cổng nới "giữ kana đầu" chỉ mở cho động từ/tính từ | — |
| `match` | tách lại câu, câu vẫn khớp đúng từ đang xét (chặt hoặc nới) | `analyzer`, `spellings` |
| `confusables` | liên kết dễ nhầm: id thiếu/chết, kind lạ, tự nối mình, thiếu chiều ngược, lệch mặt chữ hoặc cách đọc, note rỗng | — |
| `kanji-coverage` | chữ kanji trong mục có mặt trong kho chữ | `kanji` |
| `translation-sanity` | bản dịch rỗng, trùng `jp`, cụm meta của AI, sót chữ Nhật | — |
| `variants` | mỗi `surface_variants[].note` và `reading_variants[].note` khác rỗng | — |
| `meaning-vi` | `meaning_vi` khác rỗng, không sót chữ Nhật, không trùng nghĩa với mục khác cách đọc | — |
| `pos` | `pos` khác rỗng | — |
| `quotes` | câu phổ thông không bọc ngoặc kép (trừ một câu giải thích cách đọc) | — |
| `plain-length` | câu phổ thông không vượt 20 ký tự đọc | — |
| `example-count` | mỗi tầng có ít nhất một câu | — |
| `example-derived` | mỗi câu có `furigana` và ít nhất một hit `goc` — sau `derive`, thiếu là lỗi | — |

Không nằm trong registry:

| File | Vì sao |
| --- | --- |
| `check-examples-quality.mjs` | đọc `out/` — trạng thái pipeline, không kiểm được một mảng mục đã ship |
| `check-furigana.mjs`, `check-han-viet.mjs` | công cụ tay để soi một câu hoặc quét ngược, không phải cổng |

`example-derived` tách khỏi `reading` có chủ đích: `reading` **bỏ qua** câu thiếu `furigana` hoặc hit gốc vì không có gì để so, nên trước luật này một câu như vậy được duyệt mà chưa ai kiểm cách đọc. Hai luật trả lời hai câu khác nhau — "ruby có đúng không" và "có ruby để kiểm không".

## Bốn trạng thái của một mục

`statusOf(itemId, errors, knownIds)` trong `lib/check.mjs`:

| Trạng thái | Nghĩa | Được áp vào kho? |
| --- | --- | --- |
| `ok` | không lỗi | có |
| `failed` | lỗi sửa được tại chính mục | không |
| `blocked` | lỗi có `related_item_id` trỏ tới mục còn tồn tại — cách sửa nằm ở mục khác | không |
| `duplicate` | trùng cả mặt chữ lẫn cách đọc với mục khác — chờ người xác nhận | chỉ sau khi xác nhận |

`blocked` là lý do phải duyệt từng mục: áp một mục `blocked` sẽ tạo liên kết trỏ tới mục chưa có trong kho.

## Hình dạng lỗi

```json
{ "item_id": "v-雨-あめ", "field": "examples[0].vi", "code": "vi-trung-jp", "message": "…", "related_item_id": "v-雨-アメ" }
```

`related_item_id` chỉ có khi cách sửa nằm ở mục khác — nó quyết định `blocked` và cho giao diện biết chỉ đúng mục cần sửa tiếp.
