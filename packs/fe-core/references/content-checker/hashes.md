---
serve-purpose: Hai hash của một mục — hash cái gì, bỏ cái gì, và vì sao tách làm hai.
---

# Hash

Mục đích: biết **bản người duyệt đọc** có còn là bản đang có hay không. Không có hash thì mức rà `verified` không có nghĩa — nội dung đổi lúc nào cũng không ai biết.

## Hai hash, không phải một

| Hash | Gồm | Vì sao tách |
| --- | --- | --- |
| `content` | `surface`, `reading`, `surface_variants[surface, note]`, `reading_variants[read, note]`, `meaning_vi`, `note` | phần người duyệt đọc khi xét nghĩa |
| `examples` | `examples[jp, vi, note, tier]` | sinh lại câu không được xoá xác nhận của phần nghĩa |

## Cái gì nằm ngoài

`hits`, `furigana`, `romaji`, `pos`, `verb_transitivity`, `jlpt`, `usually_kana`, `conjugation_group` — **không hash**.

Lý do: đó là trường dẫn xuất. Đổi luật pipeline là chúng bị viết lại hàng loạt, và nếu nằm trong hash thì mọi xác nhận của người đọc sẽ mất oan trong một lần chạy lại.

## Cách tính

`lib/hash.mjs`: dựng object projection theo thứ tự khoá cố định, `JSON.stringify`, sha256 hex.

Thứ tự khoá là thứ tự trong object literal — đổi thứ tự khai là đổi hash của toàn kho. Test `hash.test.mjs` khoá lại điều này: đổi trường dẫn xuất không đổi hash, đổi `meaning_vi` chỉ đổi `content`, đổi câu chỉ đổi `examples`.

## Ai tính, ai giữ

| Bước | Ở đâu |
| --- | --- |
| Tính | `check-cli.mjs`, cùng lượt chạy cổng |
| Giữ bản hiện tại | `content_item.hash_content`, `content_item.hash_examples` |
| Giữ bản đã đọc | `content_review.hash_content`, `content_review.hash_examples` |

Không có file hash sinh lúc build. So sánh là hai cặp chuỗi trong DB; lệch nghĩa là nội dung đã đổi sau khi rà. Client không gửi hash và không đặt được hash.
