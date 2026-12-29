---
serve-purpose: Bản đồ chức năng kana; mục tiêu, phạm vi, nội dung tĩnh và trạng thái từng phần.
status: approved
decided-by: chủ dự án
decided-on: 2026-10-08
updated-on: 2026-10-09
related-docs:
  - docs/features/kana/discovery.md
  - docs/features/kana/typing.md
  - docs/features/kana/writing.md
  - docs/features/kana/transition.md
  - docs/features/mastery.md
---

# Feature: Kana tổng quan

## Mục tiêu

Kana là điểm vào của vòng lặp lõi **Khám phá → Thu thập → Luyện tập → Thành thạo**: người học thấy toàn bộ bảng chữ, tra cứu từng chữ, luyện gõ và thấy điểm thông thạo chạy lên ngay trên bảng chữ; tra cứu tự do, không cần hướng dẫn, không theo thứ tự bài nào.

Danh sách chữ với id ổn định là nền dữ liệu chung: mọi chế độ luyện tập (gõ, nghe, viết) tham chiếu cùng một danh sách.

## Phạm vi

| Phần | Spec |
| --- | --- |
| Khám phá: bảng chữ, tìm romaji, chi tiết một chữ | `discovery.md` |
| Luyện gõ: setup, phiên gõ, nhốt câu sai | `typing.md` |
| Điểm thông thạo (dùng chung mọi loại nội dung) | `../mastery.md` |
| Luyện nghe | để dành cho quiz từ vựng/kanji (phase sau) |
| Luyện viết: canvas tô nét, ba dạng chữ, browse trong trang | `writing.md` |
| Chuyển động giữa ba màn kana | `transition.md` |
| Hàng đợi ôn tập: hàng kế tiếp + hàng đã học | `review-queue.md` |
| Hiệu ứng lên bậc, bộ sưu tập, streak | `../collection.md`, `../activity.md` |

Trạng thái từng spec nằm ở frontmatter của chính file đó (`status`, `decided-on`, `updated-on`); bảng này chỉ là bản đồ, không chép lại trạng thái.

Ngoài phạm vi kana: các trạm từ vựng/kanji (phase sau).

## Nội dung tĩnh

Nội dung kana là tài nguyên tĩnh của frontend (JSON + SVG + audio), không có bảng database và không có API riêng. Một chữ là một bản ghi:

| Trường | Ý nghĩa |
| --- | --- |
| `id` | Duy nhất và ổn định, ví dụ `hiragana-ka`, `katakana-kya`. Là khoá tham chiếu cho mọi phần luyện tập sau. |
| `script` | `hiragana` hoặc `katakana`. |
| `char` | Mặt chữ, ví dụ `か`, `きゃ`. |
| `group` | `gojuon`, `dakuon`, `handakuon`, `yoon`. |
| `row` | Hàng âm để xếp lưới. Gojūon: `a`, `ka`, `sa`, `ta`, `na`, `ha`, `ma`, `ya`, `ra`, `wa`, `n`. Dakuon/handakuon: `ga`, `za`, `da`, `ba`, `pa`. Yōon dùng hàng gốc của glyph đầu: `ka`, `ga`, `sa`, `za`, `ta`, `na`, `ha`, `ba`, `pa`, `ma`, `ra`. |
| `romaji` | Cách gõ romaji, ví dụ `ka`, `kya`, `wo`, `di`, `du`. |
| `reading` | Âm đọc Hepburn, ví dụ `ka`, `kya`. Khác `romaji` ở đúng ba chữ: を (`o`/`wo`), ぢ (`ji`/`di`), づ (`zu`/`du`). |
| `strokeSvg` | Đường dẫn SVG nét vẽ, nguồn KanjiVG. |
| `audio` | Đường dẫn file phát âm, sinh sẵn bằng TTS (edge-tts). |
| `order` | Thứ tự hiển thị trong nhóm và hàng. |

Dữ liệu 208 chữ: 104 hiragana + 104 katakana. Mỗi script gồm gojūon 46, dakuon/handakuon 25, yōon 33 (trong đó 12 yōon dakuon: ぎゃ, じゃ, びゃ, ぴゃ).

Yōon là một bản ghi với `char` hai glyph (`きゃ`): nét vẽ hiển thị đủ nét của cả hai glyph, audio là một file của tổ hợp. Hai script có file audio riêng cho từng bản ghi.

Ba dạng chữ là hằng số hiển thị, không nằm trong bản ghi nội dung: gothic (Noto Sans JP; dạng chính của chữ trên lưới và chữ lớn trong chi tiết), minh triều (Noto Serif JP), viết tay (Zen Kurenaido). Font tải qua Google Fonts; giai đoạn kana chỉ cần dải kana, font cho kanji quyết trong spec kanji.

## Câu hỏi mở

- Bộ sưu tập (phần sau) đếm 46/46 hay 104/104 mỗi script; roadmap ghi 46/46 nhưng phạm vi chữ gồm cả bốn nhóm. Phải chốt trước khi làm bộ sưu tập.
