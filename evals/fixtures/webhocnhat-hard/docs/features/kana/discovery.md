---
serve-purpose: Màn /kana; lưới bảng chữ, tìm romaji, chi tiết một chữ; phải hoạt động thế nào.
status: implemented
decided-by: chủ dự án
decided-on: 2026-10-08
updated-on: 2026-12-17
implementation: code sửa `?char=` và liên kết giữ chữ đang chọn trong cây làm việc (chưa commit); không cờ riêng; không migration mới; chạy dev local và prod
verification: 2026-12-17; ./mvnw -B test (386 pass, 0 fail, 0 error, 2 skipped); npm run lint (exit 0), TZ=UTC npm test (401 pass, 53 file), npm run build (pass); AC-1..AC-14 met; local dev, Testcontainers Postgres 17, jsdom
related-docs:
  - docs/features/guest-navigation.md
  - docs/features/kana/overview.md
  - frontend/DESIGN.md
---

# Feature: Kana khám phá

## Mục tiêu

Bước "Khám phá" của vòng lặp lõi: người học nhìn thấy toàn bộ bảng chữ của cả hai script và tra cứu tự do từng chữ; âm đọc, cách gõ, thứ tự nét, phát âm; không cần hướng dẫn.

## Phạm vi

- Màn `/kana`: hai tab hiragana/katakana, lưới chữ chia nhóm, tìm nhanh theo romaji, nền ô thể hiện bậc thông thạo.
- Chi tiết một chữ: mặt chữ, âm đọc (kèm cách gõ khi khác), nét vẽ theo thứ tự, ba dạng chữ, phát audio.

Mô hình nội dung 208 chữ nằm ở `overview.md`; bố cục thị giác; panel 320px nền card, popup dưới 1100px; theo `frontend/DESIGN.md`. Luyện tập và điểm thông thạo thuộc `typing.md` và `../mastery.md`; chuyển động giữa các màn theo `transition.md`.

## Luồng chính

1. Từ HomePage, người dùng mở `/kana`. Tab mặc định: hiragana. Query `script=katakana` mở tab Katakana; `char=<id>` mở sẵn chi tiết chữ đó.
2. Lưới hiển thị trong ba khối theo thứ tự: gojūon, dakuon/handakuon, yōon. Nền ô thể hiện bậc thông thạo; chưa luyện thì không nền.
3. Gõ romaji vào ô tìm: lưới chỉ còn các chữ khớp đầu từ, không phân biệt hoa thường. Xoá hết từ khoá thì bản đồ đầy đủ trở lại; không có chữ khớp thì hiện dòng báo thay cho lưới.
4. Chọn một chữ: desktop mở panel chi tiết bên cạnh lưới; màn hình dưới 1100px mở popup. Chi tiết hiển thị mặt chữ lớn (kèm nút loa ở góc phải), âm đọc, cách gõ khi khác âm đọc, nét vẽ đánh số, khối ba dạng chữ (dưới nét vẽ). Bấm một dòng dạng chữ đổi dạng hiển thị của chữ lớn sang dạng đó; dạng đang chọn giữ nguyên khi xem chữ khác.
5. Bấm nút loa: phát âm của chữ đang chọn một lần; trong lúc phát nút đổi trạng thái, hết tiếng trở lại. File lỗi hoặc không phát được: hiện thông báo ngay trong chi tiết, không chặn thao tác khác.
6. Đóng chi tiết: chọn chữ khác, bấm X hoặc nền (popup), hoặc phím Esc.
7. Đổi tab script: lưới của script kia hiện ra, từ khoá tìm giữ nguyên, chi tiết đang mở đóng lại.

Toàn bộ luồng thao tác được bằng bàn phím: Tab di chuyển tới từng ô chữ, Enter hoặc Space mở chi tiết, Esc đóng popup; trong ô tìm, Enter mở kết quả đầu tiên và Esc xoá từ khoá.

## Acceptance criteria

| ID | Điều kiện | Cách kiểm |
| --- | --- | --- |
| `AC-1` | Chưa đăng nhập vẫn mở `/kana` bình thường; không gọi API tiến độ; lưới và chi tiết không có dữ liệu thông thạo. | chưa có test khách không gọi API; nguồn `frontend/src/app/router.test.tsx:41-46` (mock `progressApi`) và `frontend/src/features/kana/progressApi.ts:22-29` (`enabled: !!session.data`). |
| `AC-2` | Mỗi tab hiển thị đủ 104 chữ, chia đúng nhóm: gojūon 46, dakuon/handakuon 25, yōon 33. | `frontend/src/features/kana/kanaData.test.ts` test "chia nhóm đúng: gojūon 46 chữ/11 hàng, dakuon 25 chữ/5 hàng, yōon 33 chữ/11 hàng"; `KanaPage.test.tsx` test "hiển thị đủ 104 chữ hiragana; chuyển tab hiện 104 katakana". |
| `AC-3` | Gõ romaji vào ô tìm chỉ hiện các chữ có âm đọc hoặc cách gõ bắt đầu bằng từ khoá, không phân biệt hoa thường; xoá hết từ khoá hiện lại đủ 104 chữ. | `frontend/src/features/kana/kanaData.test.ts` test "lọc romaji theo đầu từ, không phân biệt hoa thường, khớp cả âm đọc lẫn cách gõ"; `KanaPage.test.tsx` test "tìm romaji chỉ hiện chữ khớp đầu từ..." và "xoá hết từ khoá thì bản đồ đầy đủ trở lại; Esc trong ô tìm cũng xoá". |
| `AC-4` | Từ khoá không khớp chữ nào thì hiện dòng báo, không hiện ô chữ nào. | `frontend/src/features/kana/KanaPage.test.tsx` test "từ khoá không khớp hiện dòng báo thay cho lưới"; nguồn `KanaPage.tsx:139-141`. |
| `AC-5` | Trong ô tìm, Enter mở chi tiết chữ khớp đầu tiên. | `frontend/src/features/kana/KanaPage.test.tsx` test "Enter trong ô tìm mở chi tiết chữ khớp đầu tiên"; nguồn `KanaPage.tsx:63-66`. |
| `AC-6` | Chọn một chữ hiển thị đúng chi tiết của chữ đó, gồm mặt chữ, âm đọc, nét vẽ theo đúng thứ tự nét, nút audio. | `frontend/src/features/kana/KanaPage.test.tsx` test "chọn một chữ mở chi tiết: romaji, nét vẽ, ba dạng chữ, nút nghe"; `kanaData.test.ts` kiểm file SVG/audio và thứ tự nét yōon; nguồn `KanaDetail.tsx:36-46,70-74`. |
| `AC-7` | Ba chữ có cách gõ khác âm đọc; を, ぢ, づ; hiển thị thêm dòng cách gõ. | `frontend/src/features/kana/kanaData.test.ts` test "âm đọc khác cách gõ ở đúng を, ぢ, づ"; `KanaPage.test.tsx` test "hiển thị âm đọc và cách gõ khi khác nhau (を đọc là o)"; chưa có test UI cho ぢ và づ. |
| `AC-8` | Yōon hiển thị đủ nét của cả hai glyph. | `frontend/src/features/kana/kanaData.test.ts` test "yōon ghép đủ nét hai glyph và đánh số liên tục" (mẫu `hiragana-kya`); nguồn `KanaDetail.tsx:70-74`; chưa có test quét toàn bộ yōon. |
| `AC-9` | Chi tiết hiển thị chữ ở đủ ba dạng; gothic, minh triều, viết tay; mỗi dạng kèm nhãn; mỗi dòng là nút, bấm vào đổi dạng của chữ lớn, dòng đang chọn được đánh dấu. | `frontend/src/features/kana/KanaPage.test.tsx` test "bấm một dòng dạng chữ đổi dạng của chữ lớn và giữ khi xem chữ khác"; nguồn `KanaDetail.tsx:79-99`. |
| `AC-10` | Chi tiết là panel trên màn từ 1100px trở lên và popup dưới 1100px. | `frontend/src/features/kana/KanaPage.test.tsx` test "màn nhỏ: chi tiết là popup, Esc đóng popup"; nguồn `useNarrowViewport.ts:4`, `KanaPage.tsx:147-178`; chưa có test tại đúng biên 1100px. |
| `AC-11` | Audio phát đúng chữ đang chọn; nút loa đổi trạng thái trong lúc phát và trở lại khi hết; khi phát lỗi, thông báo hiện trong chi tiết và các thao tác khác không bị chặn. | `frontend/src/features/kana/KanaPage.test.tsx` test "nút loa bật trạng thái đang phát và trả lại khi hết audio" và "audio phát lỗi hiện thông báo inline, không chặn thao tác"; nguồn `useKanaAudio.ts:18-34`; chưa có test khẳng định `Audio.src` đúng chữ đang chọn. |
| `AC-12` | Đổi tab script đóng chi tiết đang mở. | `frontend/src/features/kana/KanaPage.test.tsx` test "đổi tab script đóng chi tiết đang mở"; nguồn `KanaPage.tsx:58-61`. |
| `AC-13` | Ô lưới không hiển thị nền thông thạo khi chưa có dữ liệu. | `frontend/src/features/kana/KanaPage.test.tsx` test "lưới và chi tiết hiển thị bậc thông thạo theo điểm"; `kanaMastery.test.ts` test "chưa luyện thì không nền, không viền, không chấm". |
| `AC-14` | Thao tác bàn phím: mở được chi tiết bằng Enter/Space, đóng popup bằng Esc, Esc trong ô tìm xoá từ khoá. | `frontend/src/features/kana/KanaPage.test.tsx` test "Esc trong ô tìm xoá từ khoá" và "màn nhỏ: chi tiết là popup, Esc đóng popup"; chưa có test Enter/Space trên ô lưới, ô lưới là `<button>` gốc (`KanaGridCell.tsx:37-44`). |

