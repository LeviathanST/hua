---
serve-purpose: Nhóm mục cùng kí tự — luật cảnh báo, chuẩn hoá, và số đo trên kho thật.
---

# Cùng kí tự

Mục đích: bắt một chữ được thêm hai lần dưới hai `item_id` khác nhau, kể cả khi hai lần thêm nằm ở hai lô cách nhau vài ngày.

## Số đo quyết định luật

Đo trên kho 956 mục trước khi chọn luật:

| Khoá so | Nhóm trùng | Ví dụ |
| --- | --- | --- |
| `surface` + `reading` (chuẩn hoá) | **1** | `v-キログラム-キロ` và `v-キロメートル-キロ` — cùng viết, cùng đọc キロ, hai nghĩa |
| `surface` | **28** | 開く（あく・ひらく）, 明日（あした・あす）, 行く（いく・ゆく） |

Nên **không chặn**. Một unique index trên `(surface, reading)` sẽ đỏ ngay trên dữ liệu thật, và 28 cặp cùng mặt chữ khác cách đọc là chuyện bình thường của tiếng Nhật.

## Luật

| Ca | Xử lý |
| --- | --- |
| Cùng `item_id` trong một file | lỗi, 400 |
| Cùng `item_id`, khác lô | `before_hash` lúc duyệt → mục vào `skipped`, lý do `conflict` |
| Cùng mặt chữ + cùng cách đọc, khác `item_id` | trạng thái `duplicate`, **chặn áp** cho tới khi người duyệt xác nhận |
| Cùng mặt chữ, khác cách đọc, khác `item_id` | **cảnh báo**, mục vẫn duyệt được |

## Chuẩn hoá

`wordKey` trong `lib/collisions.mjs`: NFKC, katakana → hiragana, bỏ khoảng trắng. Đủ để `キロ` khớp `キロ` và `アメ` khớp `あめ`.

## Phạm vi so

`content_item` hiện có, các mục trong lô đang nhập, và các mục đang `pending` ở lô khác. Corpus do backend truyền vào qua stdin (`ContentItemRepository.corpus()`), không cho Node truy vấn DB.

## Giao diện

Thông tin trùng gắn vào từng mục: mục thuộc một nhóm có nút **Cùng kí tự (n)**, mở panel liệt kê các mục còn lại — `item_id`, `surface`, `reading`, `meaning_vi`, và mục kia đang ở kho hay đang chờ ở lô khác. Mục không trùng thì không có nút.

Hai nhóm: `cung-cach-doc` (cùng mặt chữ và cách đọc) và `khac-cach-doc` (cùng mặt chữ, khác cách đọc).

## Giới hạn

Chỉ so `surface` và `reading` chính. Chưa so chéo `surface_variants` / `reading_variants` — chưa có ca thật, và so chéo biến thể là bài toán khác.
