---
serve-purpose: Luyện viết kana; trang viết tay, browse chữ và ba dạng chữ; phải hoạt động thế nào.
status: implemented
decided-by: chủ dự án
decided-on: 2026-10-08
updated-on: 2026-12-17
implementation: code sửa liên kết giữ chữ đang chọn trong cây làm việc (chưa commit); không cờ riêng; không migration mới; chạy dev local và prod
verification: 2026-12-17; ./mvnw -B test (386 pass, 0 fail, 0 error, 2 skipped); npm run lint (exit 0), TZ=UTC npm test (401 pass, 53 file), npm run build (pass); AC-1..AC-11 met; local dev, Testcontainers Postgres 17, jsdom
related-docs:
  - docs/features/guest-navigation.md
  - docs/features/kana/overview.md
  - docs/features/kana/discovery.md
  - docs/features/kana/transition.md
  - frontend/DESIGN.md
---

# Feature: Kana luyện viết

## Mục tiêu

Mắt xích "Luyện tập" phần tay: người học tô lại từng chữ theo mẫu mờ, đổi được giữa ba dạng chữ, và lướt sang chữ khác ngay trong trang. Luyện viết đợt này **không chấm chất lượng nét**; không có gì để chấm dở dang, và điểm thông thạo vẫn do luyện gõ quyết.

## Phạm vi

Trong phạm vi:

- Trang `/kana/writing`; dùng chung **khung màn kana** với `/kana` (một hàng đầu gồm tabs script + tooling của màn), rồi tới workbench hai tầng: header ngang (thông tin chữ) + hai cột browse và canvas; hết chỗ cho hai cột thì canvas xuống dưới browse.
- Header ngang: mặt chữ theo dạng đang chọn, âm đọc, cách gõ khi khác, nút loa (toggle trạng thái), chip bậc thông thạo, ảnh nét có số (KanjiVG), ba nút dạng chữ `Gothic / Mincho / Viết tay`.
- Browse chọn đơn: ba khối `Cơ bản / Âm đục / Âm ghép`, dùng **chung lưới và ô chữ với `/kana`**; kể cả nền bậc và dấu bậc thông thạo; qua một component ô dùng chung, không khai lại kích thước; tab script dùng chung component với `/kana`.
- Canvas: vẽ tay bằng chuột/cảm ứng/stylus, điểm chuẩn hoá theo ô; toggle `Chữ mẫu` (shadow font theo dạng chọn) và `Ô ly` (đường chia 4 + chéo); `Xoá nét cuối`, `Xoá hết`. Thanh công cụ này nằm ở hàng tooling chung của khung màn kana (cùng hàng với tooling `/kana`); dưới `1100px` thì xuống dưới canvas.
- Deep link `?char=<id>`; nút `Luyện viết chữ này` trong panel chi tiết mở đúng chữ; nút `Luyện viết` trên `/kana` mở chữ đang chọn nếu có, không có thì mở mặc định.
- Mobile: header → canvas → thanh công cụ; browse là popup mở bằng nút `Chọn chữ`.
- Nút `← Bảng chữ` nằm cùng hàng với tabs; chuyển màn giữa trang này và `/kana` có chuyển động; chữ đang xem morph giữa panel và header, hàng tool cross-fade (chi tiết và acceptance criteria ở `transition.md`).

Ngoài phạm vi (đợt sau):

- **Chấm chất lượng nét**; làm riêng, đủ chín mới làm. Ràng buộc khi làm: kết quả phải đổ về **cùng hệ điểm thông thạo**, không mở hệ điểm song song; khi đó route đóng với khách (ranh giới công khai ở `../guest-navigation.md`).
- Animation hướng dẫn thứ tự nét; sẽ là mode `Xem nét` riêng, dùng path KanjiVG (nguồn đã ship), không làm ở đợt này.
- Lưu nét đã vẽ, đếm số lần luyện, cỡ bút nhiều mức.

## Mô hình dữ liệu

Không có dữ liệu mới. Mẫu chữ vẽ bằng **font theo dạng đang chọn** (ba font đã load); thứ tự nét dùng **ảnh SVG KanjiVG có số** đã ship. Khi có phiên, trang đọc `GET /api/kana/progress` để hiện bậc; luyện viết không ghi dữ liệu tiến độ và không tạo bản ghi điểm.

## Luồng chính

1. Vào `/kana/writing` từ nút `Luyện viết` trên `/kana`, từ nút `Luyện viết chữ này` trong panel chi tiết (kèm `?char=`), hoặc deep link. Không có `?char=` thì mở chữ đầu của nhóm Cơ bản hiragana; tab mặc định: hiragana.
2. Header hiển thị chữ đang luyện theo dạng đang chọn (mặc định Gothic, giữ nguyên khi đổi chữ). Chọn dạng khác: mặt chữ lớn và mẫu trên canvas đổi theo, **nét đã vẽ giữ nguyên**.
3. Bấm loa: phát âm chữ đang luyện, nút đổi trạng thái trong lúc phát, hết tiếng trở lại; lỗi phát hiện thông báo nhỏ, không chặn.
4. Browse: chọn một chữ → cập nhật `?char=` kiểu replace, canvas **xoá nét và vẽ mẫu chữ mới**. Mobile: browse là popup, chọn xong tự đóng.
5. Canvas: vẽ nét tự do; `Chữ mẫu` tắt để tự viết; `Ô ly` tắt để canvas trơn; `Xoá nét cuối` xoá một nét, `Xoá hết` xoá toàn bộ; `Ctrl/Cmd+Z` xoá nét cuối (bỏ qua khi đang gõ trong ô nhập).
6. Luyện viết không ghi điểm thông thạo; không đếm đúng/sai; không lưu nét.

Toàn bộ thao tác chọn chữ và đổi dạng làm được bằng bàn phím; canvas dùng chuột/cảm ứng.

## Hợp đồng API / interface

Không có endpoint mới. Audio và ảnh nét dùng tài nguyên sẵn có; tiến độ học không bị đụng.

## Acceptance criteria

| ID | Điều kiện | Cách kiểm |
| --- | --- | --- |
| `AC-1` | `/kana/writing` mở cho cả khách (không đọc/ghi dữ liệu cá nhân); vào không có `?char=` mở chữ đầu nhóm Cơ bản hiragana. | `frontend/src/app/router.test.tsx` test "chưa đăng nhập vẫn mở /kana/writing" (`progressApi` bị mock); `KanaWritingPage.test.tsx` test "không có ?char= thì mở chữ đầu nhóm Cơ bản"; nguồn `progressApi.ts:22-29`; chưa có test khẳng định khách không gọi API tiến độ. |
| `AC-2` | Deep link `/kana/writing?char=hiragana-a` mở đúng chữ đó; F5 giữ nguyên chữ. | `frontend/src/features/kana/writing/KanaWritingPage.test.tsx` test "deep link ?char= mở đúng chữ" (dùng `?char=hiragana-ka`); nguồn `KanaWritingPage.tsx:34-37`; chưa test F5 và chưa test `hiragana-a`. |
| `AC-3` | Nút `Luyện viết chữ này` trong panel chi tiết mở trang viết với đúng chữ đang xem. | `frontend/src/features/kana/KanaPage.test.tsx` test "nút Luyện viết mang theo chữ đang chọn; chưa chọn thì mở mặc định" kiểm href của cả nút `Luyện viết` và `Luyện viết chữ này`; `router.test.tsx` test "chữ đang chọn morph xuyên /kana và /kana/writing, mỗi màn một glyph"; nguồn `KanaDetail.tsx:103-109`, `KanaPage.tsx:118-124`, `KanaWritingPage.tsx:34-37`. |
| `AC-4` | Header hiển thị đủ: mặt chữ, âm đọc, cách gõ khi khác, nút loa, chip bậc thông thạo, ảnh nét có số, ba nút dạng chữ; dạng đang chọn được đánh dấu. | `frontend/src/features/kana/writing/KanaWritingPage.test.tsx` kiểm mặt chữ, âm đọc, ba nút dạng chữ, `aria-pressed`; chưa test nút loa, ảnh nét, chip bậc và dòng `Gõ:`. |
| `AC-5` | Bấm một dạng chữ: mặt chữ lớn và mẫu trên canvas đổi theo; nét đã vẽ không bị xoá. | `frontend/src/features/kana/writing/KanaWritingPage.test.tsx` test "đổi dạng chữ đổi mặt chữ lớn"; nguồn `KanaWritingPage.tsx:65-75,174`, `KanaWritingCanvas.tsx:102-112,136-151`; chưa test mẫu canvas đổi và nét cũ còn nguyên. |
| `AC-6` | Chọn chữ khác: `?char=` cập nhật kiểu replace, canvas xoá nét cũ và hiện mẫu chữ mới. | `frontend/src/features/kana/writing/KanaWritingPage.test.tsx` test "chọn chữ trong browse đổi chữ đang luyện"; nguồn `KanaWritingPage.tsx:43-46` gọi `setSearchParams(..., { replace: true })`; chưa test URL replace, xoá nét và mẫu mới. |
| `AC-7` | Mobile: browse là popup mở bằng nút `Chọn chữ`, tự đóng sau khi chọn. | `frontend/src/features/kana/writing/KanaWritingPage.test.tsx` test "mobile: browse là popup và tự đóng sau khi chọn"; nguồn `KanaWritingPage.tsx:190-238`. |
| `AC-8` | Canvas vẽ được bằng chuột và cảm ứng; `Xoá nét cuối` xoá đúng một nét; `Xoá hết` xoá toàn bộ; hai nút khoá khi canvas trống; `Ctrl/Cmd+Z` xoá nét cuối. | `frontend/src/features/kana/writing/KanaWritingPage.test.tsx` test "xoá nét cuối, xoá hết và Ctrl+Z"; nguồn `KanaWritingCanvas.tsx:163-233`; chưa test touch, `Cmd+Z`, xoá đúng một nét khi có nhiều nét và bỏ qua khi focus ô nhập. |
| `AC-9` | `Chữ mẫu` và `Ô ly` bật/tắt được, trạng thái thể hiện rõ (aria-pressed). | `frontend/src/features/kana/writing/KanaWritingPage.test.tsx` test "toggle Chữ mẫu và Ô ly"; nguồn `KanaWritingPage.tsx:80-95`. |
| `AC-10` | Luyện viết không tạo bản ghi tiến độ nào (không gọi API practice). | chưa có test khẳng định không gọi API practice; nguồn `KanaWritingPage.tsx` không import `useKanaPractice`, chỉ đọc tiến độ ở `:31`; `KanaWritingPage.test.tsx` không spy `useKanaPractice`. |
| `AC-11` | Loa phát đúng chữ đang luyện và toggle trạng thái như chi tiết. | Nguồn `KanaWritingPage.tsx:41,159-160` dùng chung `useKanaAudio(selected)` và `SpeakerButton`; hook `useKanaAudio.ts:18-34`; test trạng thái và lỗi audio nằm ở `KanaPage.test.tsx:189-239`; chưa test audio riêng cho trang viết. |

## Câu hỏi mở

- Chấm chất lượng nét: làm riêng sau; khi làm phải đổ về cùng hệ điểm thông thạo; thiết kế lúc đó, không chốt trước.
- Animation thứ tự nét: mode `Xem nét` dùng path KanjiVG; hình chuẩn có thể lệch nhẹ với font viết tay (さ/き), chấp nhận vì khác vai trò; bàn khi làm.
- Cỡ bút: đợt này cố định; dùng thử thấy cần nhiều mức thì thêm.
