---
serve-purpose: Chuyển động khi đi lại giữa ba màn kana; cái gì chuyển động, nhịp bao nhiêu, trình duyệt không hỗ trợ thì ra sao.
status: implemented
decided-by: chủ dự án
decided-on: 2026-10-09
updated-on: 2026-12-17
implementation: code sửa AC-2, AC-3 và bổ sung test trong cây làm việc (chưa commit); không cờ riêng; không migration mới; chạy dev local và prod
verification: 2026-12-17; ./mvnw -B test (386 pass, 0 fail, 0 error, 2 skipped); npm run lint (exit 0), TZ=UTC npm test (401 pass, 53 file), npm run build (pass); AC-1..AC-8 met; local dev, Testcontainers Postgres 17, jsdom
related-docs:
  - docs/features/kana/overview.md
  - docs/features/kana/discovery.md
  - docs/features/kana/writing.md
  - docs/features/kana/typing.md
  - frontend/DESIGN.md
---

# Feature: Kana chuyển động giữa các màn

## Mục tiêu

Ba màn kana là ba kỹ năng trên cùng một danh sách chữ. Người học đã chọn chữ nào thì mang chữ đó theo khi đổi màn; đổi màn không phải định vị lại, nhìn là biết vẫn đang ở cùng một chữ.

## Phạm vi

Trong phạm vi:

- Điều hướng trong app giữa `/kana`, `/kana/writing` và `/kana/typing`.
- **Tầng A** (nền, chạy mọi trình duyệt): khối nội dung fade + nhích lên `6px`; hàng tool fade.
- **Tầng B** (View Transitions): morph hàng tabs, hàng tool và chữ đang chọn giữa `/kana` ↔ `/kana/writing`.
- **Tầng C**: trong `/kana/typing`, morph từ ô vừa bấm ở màn setup vào ô giữa dãy khi bắt đầu phiên.

Ngoài phạm vi:

- Animation khi gõ từng chữ trong phiên; đổi chữ không animate.
- Chuyển script hiragana ↔ katakana trong cùng một màn; đã có chỉ báo tab của Base UI.
- Gắn name lên canvas viết; canvas vẽ bằng JS, vào sẽ trắng một nhịp.
- Deep link và tải lại trang; vào thẳng không có chuyển động vào.

## Luồng chính

1. Người học ở `/kana` và đã chọn một chữ, panel chi tiết đang hiện chữ đó.
2. Bấm `Luyện viết`: mở `/kana/writing?char=<id>`; chữ morph từ panel sang header; hàng tool cross-fade từ `tìm romaji + Luyện gõ + Luyện viết` sang `Chữ mẫu / Ô ly / Xoá nét cuối / Xoá hết`; tabs đứng yên.
3. Bấm `← Bảng chữ`: về `/kana?script=<script>&char=<id>`; chữ morph ngược về panel; hàng tool morph ngược. Chữ đang xem giữ nguyên.
4. Từ `/kana` bấm `Luyện gõ`: cả màn cross-fade; màn setup không có hàng tool và không hiện hàng chữ.
5. Ở màn setup, bấm `Bắt đầu`: chữ của ô vừa bấm morph vào ô giữa của dãy.
6. Trong phiên, chữ đúng thì dãy tiến bình thường không animation; chữ sai giữ nguyên phản hồi hiện hành ở `typing.md`.

## Acceptance criteria

| ID | Điều kiện | Cách kiểm |
| --- | --- | --- |
| `AC-1` | Điều hướng giữa ba màn kana đều có chuyển động; trình duyệt không hỗ trợ View Transitions vẫn có chuyển động (Tầng A). | `frontend/src/app/router.test.tsx` test "điều hướng giữa các màn kana dùng View Transition khi trình duyệt hỗ trợ", "không có View Transitions vẫn điều hướng và giữ Tầng A", "bấm liên tiếp vẫn tới đúng màn cuối khi transition trước chưa đóng"; `KanaTypingPage.test.tsx` test "vào phiên có morph chữ, gõ từng chữ thì không animation"; nguồn `KanaMotion.tsx:14-21`, `theme.css:353-359,402-421`. |
| `AC-2` | Chữ đang chọn morph xuyên `/kana` ↔ `/kana/writing`; đúng **một** phần tử mang name chữ ở mỗi màn. | `KanaPage.test.tsx` test "deep link ?char= mở sẵn chi tiết chữ đó với đúng một glyph morph", "nút Luyện viết mang theo chữ đang chọn; chưa chọn thì mở mặc định", "name View Transition: tabs, hàng tool và chữ lớn — mỗi name đúng một phần tử"; `KanaWritingPage.test.tsx` test "chọn chữ trong browse đổi chữ đang luyện", "tabs giữ đúng ô giữa khi hàng đầu có nút ← Bảng chữ"; `router.test.tsx` test "chữ đang chọn morph xuyên /kana và /kana/writing, mỗi màn một glyph" kiểm chữ `か` giữ nguyên và `.vt-glyph` đúng 1 ở cả hai màn; nguồn `KanaPage.tsx:24,118-124`, `KanaDetail.tsx:103-109`, `KanaWritingPage.tsx:123-129,134`. |
| `AC-3` | Tabs không nhấp nháy và không đổi vị trí trong một lần điều hướng giữa `/kana` và `/kana/writing`. | `KanaLayout.tsx:35-41` đặt tabs trong cột giữa `col-start-2` của lưới `minmax(0,1fr) auto minmax(0,1fr)`, hành động nằm cột phải riêng; `KanaWritingPage.test.tsx` test "tabs giữ đúng ô giữa khi hàng đầu có nút ← Bảng chữ"; `router.test.tsx` test "chữ đang chọn morph xuyên /kana và /kana/writing, mỗi màn một glyph" đi qua cả hai màn với tabs giữ nguyên cấu trúc. |
| `AC-4` | Hàng tool cross-fade khi đổi giữa `/kana` và `/kana/writing`; với `/kana/typing` thì cả màn cross-fade. | `router.test.tsx` test "chữ đang chọn morph xuyên /kana và /kana/writing, mỗi màn một glyph" kiểm hàng tool đổi từ `Luyện gõ` sang `Chữ mẫu`, và test "bấm liên tiếp vẫn tới đúng màn cuối khi transition trước chưa đóng" kiểm `/kana/typing` không có `.vt-tooling` và còn `.page-motion-in`; `KanaPage.test.tsx` và `KanaWritingPage.test.tsx` mỗi màn có đúng một `.vt-tooling`; nguồn `KanaLayout.tsx:43-49`, `KanaWritingPage.tsx:131`, `theme.css:357-359,612-614,647-649`. |
| `AC-5` | Ở `/kana/typing`, setup → phiên gõ: chữ morph từ ô vừa bấm vào ô giữa dãy. | `KanaTypingPage.test.tsx` test "vào phiên có morph chữ, gõ từng chữ thì không animation" kiểm `startViewTransition` gọi 1 lần, `.vt-glyph` trước và sau đều là `あ`; nguồn `KanaTypingPage.tsx:64-85`, `TypingSetup.tsx:79-85`, `TypingSessionView.tsx:12,77-80`. |
| `AC-6` | `prefers-reduced-motion: reduce` thì không morph, không dịch chuyển; nội dung vẫn đổi đủ. | Nguồn `theme.css:409-421,652-658` tắt animation và View Transition khi reduced motion; `KanaMotion.tsx:18` vẫn render nội dung route mới; jsdom không tính media query nên kiểm bằng nguồn CSS. |
| `AC-7` | Không animation nào phát khi gõ từng chữ trong phiên. | `KanaTypingPage.test.tsx` test "vào phiên có morph chữ, gõ từng chữ thì không animation" trả lời 2 câu và assert `startViewTransition` vẫn gọi 1 lần; nguồn `KanaTypingPage.tsx:107-121`. |
| `AC-8` | Chuyển động không chặn thao tác: bấm liên tiếp vẫn tới đúng màn cuối. | `router.test.tsx` test "bấm liên tiếp vẫn tới đúng màn cuối khi transition trước chưa đóng" bấm liên tiếp `/kana`, `/kana/writing`, `/kana`, `/kana/typing` khi `finished` chưa xong, `skipTransition` được gọi và đích cuối đúng; nguồn `motion.ts:16-20`. |

## Câu hỏi mở

Không còn câu hỏi mở.
