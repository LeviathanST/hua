---
serve-purpose: Tra chữ kanji; âm đọc, nghĩa, bộ thủ, nét vẽ và điều khiển nét.
status: implemented
decided-by: chủ dự án
decided-on: 2026-10-10
updated-on: 2026-12-17
implementation: code đã merge trên main; không cờ riêng; không migration mới; chạy dev local và prod
verification: 2026-12-17; npm run lint (exit 0), npm test (389 pass, 53 file), npm run build (pass); AC-1..AC-9 met; local dev, jsdom
related-docs:
  - docs/features/dictionary/overview.md
  - docs/features/dictionary/radical.md
  - docs/content.md
---

# Feature: Tra chữ kanji

## Mục tiêu

Cho người học tra một chữ kanji và xem đầy đủ âm on, âm kun, nghĩa, bộ thủ và nét vẽ. Đây là tra cứu thuần, chưa gắn điểm thông thạo. Với người Việt, âm Hán-Việt là điểm tựa đã có.

## Phạm vi

Trong phạm vi:

- Lưới chữ và trang chi tiết một chữ.
- Nét vẽ và điều khiển nét.

Ngoài phạm vi:

- Điểm thông thạo cho kanji. Thuộc Phase 3.
- Luyện viết kanji. Thuộc Phase 3.

## Tìm và danh sách

Một ô nhập nhận ký tự kanji, âm đọc (on hoặc kun), romaji, âm Hán-Việt hoặc nghĩa. Khớp không phân biệt hoa thường, bỏ dấu tiếng Việt, theo chuỗi con. Tra được bằng âm Hán-Việt là điểm tựa chính của người Việt, nên phải nhận.

Kết quả là lưới thẻ chữ. Mỗi thẻ có bậc JLPT, mặt chữ, âm Hán-Việt và nghĩa. Chữ có nhiều âm Hán-Việt thì thẻ hiện **hết**, ngăn bằng `/`; tra bằng âm phụ mà thẻ chỉ ghi âm chính thì người học không hiểu vì sao nó khớp. Bấm một thẻ để mở chi tiết. Lưới Chữ chia 60 mục một trang, kèm cụm trang, thanh nổi và chuyển động nạp trang; tab `Bộ` dùng cùng cách bày (`radical.md`); mục chung ở `overview.md` (mục "Lưới: phân trang và điều khiển").

## Chi tiết chữ

Dùng bố cục chung của họ tra cứu (`overview.md`).

Cột trái, phần định danh:

- Mặt chữ lớn.
- Âm Hán-Việt của chữ.
- `Bậc`; bậc JLPT.
- Nét vẽ; hình nét theo thứ tự, nguồn KanjiVG. Kèm điều khiển ở mục dưới.

Cột phải:

- Nghĩa tiếng Việt.
- Bộ thủ; chữ bộ, tên Hán-Việt và nghĩa. Là link sang mục bộ.
- Âm đọc; liệt kê hết âm on và âm kun của chữ. Chọn một âm thì hiện **toàn bộ** từ trong kho dùng âm đó, mỗi từ là link sang mục từ. Mặc định chọn âm đầu tiên. Âm chưa có từ nào trong kho thì hiện "chưa cập nhật".
- Đọc đặc biệt; các từ chứa chữ này mà cách đọc thuộc về **cả từ**, không tách được theo từng chữ (熟字訓: 明日 あした, 今日 きょう, 大人 おとな). Chữ ở những từ này được chọn theo nghĩa, còn cách đọc là của từ tiếng Nhật có sẵn. Kèm một dòng giải thích. Nhận diện bằng hai nguồn: thẻ `gikun` của JMdict, và những từ không khớp được với âm nào của chữ. Không có từ nào thì không hiện khối.

Một chữ có nhiều âm đọc nên mục chữ liệt kê hết các âm, không giấu. Mục từ chỉ lo cách đọc của chính nó.

Foot: `Từ chứa chữ này`; các từ trong kho có chữ đó, bấm để mở.

## Nét vẽ và điều khiển

Nét vẽ lấy từ KanjiVG. Mỗi nét là một đường, sắp theo thứ tự. Nét vẽ dần ra lần lượt, nét trước xong mới tới nét sau.

Điều khiển, gọn:

- Bấm vào hình nét để chạy hoặc dừng.
- Một nút tốc độ; bấm xoay vòng `x1` → `x0.5` → `x0.25` → `x1`.
- Một slider theo nét; kéo để nhảy tới nét bất kỳ. Kéo thì tự dừng.
- Khi không chạy, một biểu tượng phát lại hiện giữa hình, bấm để chạy lại từ đầu.

Đơn vị của slider là **nét**, không phải thời gian. Người học quan tâm nét nào, không phải giây thứ mấy.

`prefers-reduced-motion: reduce` thì không chạy animation, hiện đủ nét ngay.

## Luồng chính

1. Vào trạm Kanji, tab `Chữ`.
2. Bấm một chữ để mở chi tiết.
3. Xem nét vẽ. Bấm hình để chạy hoặc dừng, kéo slider để tới nét cần xem.
4. Bấm bộ thủ, một từ ví dụ, hoặc một từ ở foot để đi tiếp.

## Acceptance criteria

| ID | Điều kiện | Cách kiểm |
| --- | --- | --- |
| `AC-1` | Lưới hiện các chữ, mỗi thẻ có mặt chữ, âm Hán-Việt và nghĩa. | `frontend/src/features/dictionary/KanjiPage.test.tsx` chỉ kiểm số thẻ, khoảng và href, chưa kiểm nội dung thẻ; nguồn `KanjiPage.tsx:163,168,170`; `content.test.ts` test "chữ có doublet phổ biến thì có đủ âm". |
| `AC-2` | Chi tiết chữ hiện âm Hán-Việt, bậc, nghĩa, bộ thủ, âm on và âm kun. Khối âm đọc rỗng bị ẩn; âm Hán-Việt hoặc bộ thủ thiếu dữ liệu chỉ hiện phần có sẵn hoặc để trống; trường có khối rỗng khác hiện "chưa cập nhật". | `KanjiDetailPage.tsx:110,120-124,143-145,147-162,164-196`; `<EmptyValue />` ở `:75,123,144`; `ReadingSection` trả `null` khi nhóm rỗng ở `:30`; bộ thủ thiếu chỉ render glyph ở `:157-161`; 48/520 chữ không có âm kun; chưa có test. |
| `AC-3` | Nét vẽ hiện theo thứ tự nét. Bấm hình chạy hoặc dừng. Nút tốc độ xoay vòng. Slider nhảy tới nét bất kỳ. | chưa có test cho `StrokePlayer`; nguồn `StrokePlayer.tsx:88,114,120,129,146`. |
| `AC-4` | Bộ thủ là link sang mục bộ. Chọn một âm đọc thì hiện đúng các từ trong kho dùng âm đó, mỗi từ là link sang mục từ; âm chưa có từ hiện "chưa cập nhật". | `dictionaryData.test.ts` test "mỗi âm đọc của chữ tra ra được từ trong kho, đúng chữ và đúng âm" (cần `.content/vocab.json`); chưa có test UI link bộ, chọn âm, trạng thái rỗng; nguồn `KanjiDetailPage.tsx:28,65,75,148`. |
| `AC-5` | Từ đọc đặc biệt (熟字訓) nằm ở khối riêng, không lẫn vào âm on hay âm kun. | `frontend/src/features/dictionary/dictionaryData.test.ts` test "từ đọc đặc biệt không lẫn vào âm đọc nào" và `content.test.ts` nhóm "đọc đặc biệt (熟字訓)"; nguồn `KanjiDetailPage.tsx:176`, `dictionaryData.ts:369`. |
| `AC-6` | Lưới `Chữ` chia 60 mục một trang; `?page` giữ đúng trang qua F5 và back/forward; đổi từ khoá hoặc đổi tab thì về trang 1. | `frontend/src/features/dictionary/KanjiPage.test.tsx` test "tab Chữ: 60 thẻ...", "bấm Trang sau...", "đổi tab: bỏ từ khoá và về trang 1", "deep link ?tab=bo&page=2..."; chưa test F5 và back/forward trên `/kanji`. |
| `AC-7` | Cuộn qua hàng tool thì thanh nổi hiện; đổi trang được từ thanh nổi lẫn hàng tool; nút lùi và tiến khoá ở biên. | `frontend/src/features/dictionary/DictionaryPagerBar.test.tsx` và `DictionaryPager.test.tsx` test chung cho thành phần dùng ở `KanjiPage.tsx:138,200,204` (ẩn ở đầu trang, hiện khi cuộn, đổi trang, khoá ở biên); chưa có test riêng trên trang Kanji. |
| `AC-8` | Đổi trang về thẳng đầu trang; khung xương hiện trước rồi card vào theo lô; `prefers-reduced-motion` bỏ hiệu ứng. | `frontend/src/features/dictionary/KanjiPage.test.tsx` test bấm Trang sau kiểm cuộn về đầu trang; `DictionaryGrid.test.tsx` test nạp lô, khung xương, `prefers-reduced-motion`. |
| `AC-9` | Chi tiết chữ không hiện điểm thông thạo. | chưa có test; nguồn `KanjiDetailPage.tsx:102,143` không đọc điểm thông thạo. |

## Câu hỏi mở

- Nguồn cho âm Hán-Việt, dùng chung bước sinh nội dung ở `content.md`.
