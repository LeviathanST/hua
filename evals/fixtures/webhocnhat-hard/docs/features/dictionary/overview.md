---
serve-purpose: Bản đồ họ tra cứu — ba đơn vị nội dung, hai trạm và trạng thái từng phần.
status: approved
decided-by: chủ dự án
decided-on: 2026-10-10
updated-on: 2026-10-15
related-docs:
  - docs/content.md
  - docs/features/dictionary/vocab.md
  - docs/features/dictionary/kanji.md
  - docs/features/dictionary/radical.md
  - docs/features/mastery.md
---

# Feature — Tra cứu: tổng quan

## Mục tiêu

Cho người học tra nội dung để thu thập vào Kho. Không phải từ điển toàn năng, lý do ở mục Thú nhận của `introduction.md`.

Tra cứu có **ba đơn vị** nội dung: một **từ**, một **chữ** kanji, một **bộ** thủ. Ba đơn vị khác nhau nên có ba màn chi tiết khác nhau, nhưng dùng chung một cách bày.

## Phạm vi

| Phần | Spec |
| --- | --- |
| Tra từ vựng | `vocab.md` |
| Tra chữ kanji | `kanji.md` |
| Tra bộ thủ | `radical.md` |
| Dữ liệu, `item_id` và hình hài trường | `../../content.md` |
| Điểm thông thạo (dùng chung mọi loại nội dung) | `../mastery.md` |
| Kho: thu thập và xem nội dung đã thu thập | spec riêng, chưa viết |
| Quiz và luyện tập | spec riêng, phase sau |

Ngoài phạm vi họ này: thu thập vào Kho, quiz, luyện tập, nội dung do người dùng tạo.

Trạng thái từng phần nằm ở frontmatter của chính file đó. Bảng trên chỉ là bản đồ.

## Hai trạm

Sidebar có hai mục tra cứu, tách theo đơn vị:

- **Từ vựng** — đơn vị là từ. Tra bằng mặt chữ, cách đọc, romaji hoặc nghĩa.
- **Kanji** — đơn vị là chữ và bộ. Hai tab: `Chữ` và `Bộ`.

Tách hai trạm để mỗi nơi nói rõ một việc. Chi tiết điều hướng và sidebar ở spec app-shell.

## Một cách bày chung cho chi tiết

Mọi trang chi tiết — từ, chữ, bộ — dùng cùng một bố cục:

- **Cột trái** dính theo khi cuộn: phần định danh của mục (mặt chữ lớn và vài dữ kiện ngắn).
- **Cột phải**: nội dung chính.
- **Dải ngang ở foot**: các mục liên quan để đi tiếp.

Cách bày cụ thể của từng màn ở spec riêng. Hình hài thị giác ở `DESIGN.md`.

## Lưới: phân trang và điều khiển

Ba lưới — Từ vựng, Chữ, Bộ — dùng chung một cách bày.

**Phân trang.** Từ vựng 48 mục một trang; Chữ và Bộ 60 mục một trang. Số cố định, không có bộ chọn số mục. Trang và từ khoá nằm trên URL (`?page`, `?q`) nên F5, back/forward và link chia sẻ giữ đúng chỗ đang xem. Đổi từ khoá hoặc đổi tab thì về trang 1. Nút lùi và tiến khoá lại khi đứng ở trang đầu hoặc trang cuối.

**Điều khiển.** Desktop: hàng tool mang cụm trang — khoảng đang xem và `‹ x/y ›`. Cuộn qua khỏi hàng tool thì hai thứ nổi lên, neo theo **vùng nội dung** (trừ sidebar — sidebar mở hay thu gọn thì chúng dịch theo, cùng công thức với chip tài khoản): **nút tìm** ở góc trái dưới, bấm mở ô nhập nổi phía trên nút; và **thanh phân trang** căn giữa, gồm `↑` về đầu, khoảng đang xem, `‹ x/y ›`.

Mobile **không nổi gì**. Đầu trang là **một hàng dính duy nhất** gồm `☰`, ô nhập luôn hiện (kiểu chỉ gạch chân) và chip tài khoản neo mép phải; cuộn thì hàng này dính mép trên. Cuối lưới có **cụm phân trang cỡ ngón tay** — khoảng đang xem một dòng, dưới là `‹ x/y ›` — để đi tiếp mà không phải cuộn ngược lên. Ô nhập nằm ở đầu trang vì bàn phím ảo che nửa dưới màn hình. Ô nhập theo cùng luật với ô tìm ở hàng tool: có từ khoá mới hiện `×`, và `×` chỉ xoá từ khoá. Hình hài và thông số ở `DESIGN.md` §4.

**Nạp trang và chuyển động.** Đổi trang thì về thẳng đầu trang, rồi lưới hiện dần: khung xương trước, card vào theo lô 10 — giống cách feed xã hội nạp. Mỗi card vào bằng mờ dần + nhích `6px`. Khung xương cao đúng bằng card thật để lưới không nhảy hàng. Đây là hiệu ứng hiện dần trên dữ liệu đã nạp sẵn ở frontend — không có mạng, và không phải treo render; chuyện treo render thật chỉ đáng làm khi số mục một trang tăng. Thời lượng là số chọn tay — chốt ở `DESIGN.md` §3 (mục "Lưới tra cứu — nạp trang").

`prefers-reduced-motion: reduce` thì bỏ khung xương và so le — nội dung hiện thẳng.

## Nối ba đơn vị

Ba đơn vị nối nhau bằng link, đi vòng được:

- Mục từ → chữ kanji có trong từ → mục chữ.
- Mục từ → một từ dễ nhầm → mục từ khác.
- Mục chữ → bộ thủ → mục bộ.
- Mục chữ → từ ví dụ của một âm đọc → mục từ.
- Mục chữ → từ chứa chữ này → mục từ.
- Mục bộ → chữ dùng bộ này → mục chữ.

Một link chỉ hoạt động khi mục đích có trong kho. Không có thì để chữ thường.

## Dữ liệu và chỗ lưu

Từ vựng nằm trong `content_item` (Postgres) và đọc qua `GET /api/content`; kanji, bộ thủ và `kanji-words.json` vẫn là file JSON đi kèm frontend. Backend chỉ biết `item_id` cho các mục không thuộc `content_item`. Chi tiết ở `content.md`.

## Độ đầy đủ

Nội dung có thể thiếu mục. Mục đã có thì trang chi tiết hiện đủ mọi trường, trường rỗng hiện "chưa cập nhật" — nói đúng rằng nội dung sẽ được bổ sung, không phải là không tồn tại. Thiếu ở đây là thiếu mục, không phải thiếu thông tin trong mục.

## Câu hỏi mở

- Route cụ thể của từng màn.
