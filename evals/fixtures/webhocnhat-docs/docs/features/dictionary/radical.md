---
serve-purpose: Tra bộ thủ; danh mục bộ, trang một bộ và các chữ dùng bộ đó.
status: implemented
decided-by: chủ dự án
decided-on: 2026-10-12
updated-on: 2026-12-17
implementation: code đã merge trên main; không cờ riêng; không migration mới; chạy dev local và prod
verification: 2026-12-17; npm run lint (exit 0), npm test (389 pass, 53 file), npm run build (pass); AC-1..AC-7 met; local dev, jsdom
related-docs:
  - docs/features/dictionary/overview.md
  - docs/features/dictionary/kanji.md
  - docs/content.md
---

# Feature: Tra bộ thủ

## Mục tiêu

Bộ thủ là thành phần cấu tạo nên chữ, mang nghĩa loại. Tra bộ giúp người học hiểu một chữ được ghép thế nào và tìm các chữ cùng bộ. Với người Việt, tên bộ là âm Hán-Việt đã quen.

Một bộ dùng chung cho nhiều chữ, nên bộ là một đơn vị riêng, không nhúng vào từng chữ.

## Phạm vi

Trong phạm vi:

- Lưới bộ và trang chi tiết một bộ.

Ngoài phạm vi:

- Đủ 214 bộ. Đợt này chỉ có bộ của các chữ đã có trong kho.
- Trang quản trị danh mục bộ.

## Lưới bộ

Một ô nhập nhận chữ bộ, tên Hán-Việt hoặc nghĩa; 142 bộ toàn chữ lạ, cuộn tay không tra được. Khớp không phân biệt hoa thường, bỏ dấu tiếng Việt, theo chuỗi con.

Lưới thẻ bộ. Mỗi thẻ có chữ bộ, tên Hán-Việt và nghĩa. Bấm một thẻ để mở chi tiết. Lưới chia 60 mục một trang, kèm cụm trang, thanh nổi và chuyển động nạp trang; cách bày chung ở `overview.md` (mục "Lưới: phân trang và điều khiển").

## Chi tiết bộ

Dùng bố cục chung của họ tra cứu (`overview.md`).

Cột trái, phần định danh: chữ bộ lớn và tên Hán-Việt.

Cột phải: nghĩa của bộ.

Foot: `Chữ dùng bộ này`; các chữ trong kho thuộc bộ này, bấm để mở mục chữ.

## Luồng chính

1. Vào trạm Kanji, tab `Bộ`.
2. Bấm một bộ để mở chi tiết.
3. Bấm một chữ ở foot để sang mục chữ.

## Acceptance criteria

| ID | Điều kiện | Cách kiểm |
| --- | --- | --- |
| `AC-1` | Lưới hiện các bộ, mỗi thẻ có chữ bộ, tên Hán-Việt và nghĩa. | `frontend/src/features/dictionary/KanjiPage.test.tsx` test tab Bộ 60 thẻ trên 142 bộ, deep link `?tab=bo&page=2`; chưa test nội dung thẻ; `content.test.ts` test "tên đã sửa đúng" cho 3 tên bộ. |
| `AC-2` | Trang bộ hiện chữ bộ, tên và nghĩa. Trường rỗng hiện "chưa cập nhật". | chưa có test; nguồn `RadicalDetailPage.tsx:22,23,39`. |
| `AC-3` | Foot liệt kê đúng các chữ thuộc bộ đó. Bấm một chữ mở đúng mục chữ. | chưa có test; nguồn `RadicalDetailPage.tsx:14,28,30`, `dictionaryData.ts:374`; `dictionaryData.test.ts` test "mọi chữ trỏ tới bộ có thật" (chữ `日`, cần `.content/vocab.json`). |
| `AC-4` | Lưới Bộ chia 60 mục một trang; `?page` giữ đúng trang qua F5 và back/forward; đổi từ khoá hoặc đổi tab thì về trang 1. | `frontend/src/features/dictionary/KanjiPage.test.tsx` test tab Bộ 60 thẻ, deep link `?tab=bo&page=2`, đổi tab về trang 1; chưa test F5, back/forward và đổi từ khoá trên tab Bộ. |
| `AC-5` | Cuộn qua hàng tool thì thanh nổi hiện; đổi trang được từ thanh nổi lẫn hàng tool; nút lùi và tiến khoá ở biên. | `frontend/src/features/dictionary/DictionaryPagerBar.test.tsx` và `DictionaryPager.test.tsx` test chung cho thành phần dùng ở `KanjiPage.tsx:138,200,204`; chưa test riêng tab Bộ. |
| `AC-6` | Đổi trang về thẳng đầu trang; khung xương hiện trước rồi card vào theo lô; `prefers-reduced-motion` bỏ hiệu ứng. | `frontend/src/features/dictionary/KanjiPage.test.tsx` test bấm Trang sau kiểm cuộn về đầu trang; `DictionaryGrid.test.tsx` test nạp lô, khung xương, `prefers-reduced-motion`; chưa test riêng tab Bộ. |
| `AC-7` | Một chữ chỉ thuộc một bộ. | chưa có test trực tiếp; nguồn `dictionaryData.ts:87` một giá trị `radical: string` và `:375` lọc theo đúng một `radical`. |

## Câu hỏi mở

- Khi đủ 214 bộ thì danh mục lấy từ đâu. Tên tiếng Việt của bộ theo nguyên tắc ở `content.md`: có nguồn thì dùng, không có thì AI sinh.
