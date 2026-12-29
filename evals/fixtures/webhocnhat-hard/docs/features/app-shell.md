---
serve-purpose: App shell — sidebar, khung màn hình chung và khu tài khoản notch — phải hoạt động thế nào.
status: approved
decided-by: chủ dự án
decided-on: 2026-10-08
updated-on: 2026-10-15
related-docs:
  - docs/features/guest-navigation.md
  - docs/features/kana/overview.md
  - frontend/DESIGN.md
  - backend/docs/authentication.md
  - docs/features/account.md
---

# Feature — App shell

## Mục tiêu

Khung điều hướng chung của app: một sidebar cố định giúp nhảy giữa các trạm — trang chủ (`Dashboard`), từ điển (`Từ vựng`, `Kanji`), bảng chữ (`Chữ viết`, deep link thẳng vào tab Hiragana/Katakana). Sidebar là chỗ để các trạm tương lai (ngữ pháp, thi thử…) mọc thêm mà không phải sửa khung.

## Phạm vi

Trong phạm vi:

- `AppShell` — layout route của mọi màn trong shell (công khai lẫn cần phiên): sidebar + vùng nội dung.
- Sidebar desktop: cột 216px, mục `Dashboard` → `/`, nhóm `Chữ viết` có flyout `Hiragana` / `Katakana`.
- Deep link: `/kana?script=hiragana|katakana` mở đúng tab; đổi tab trên `/kana` cập nhật query kiểu replace.
- Mobile (< 900px): sidebar thành drawer (nút mở, backdrop, Esc, khoá scroll nền); flyout nhóm chuyển thành inline dưới mục cha.
- Footer: khách — nút `Đăng nhập`; đã đăng nhập — cuối cột chỉ còn bản quyền, tên + `Đăng xuất` dời vào khu tài khoản.
- Khu tài khoản — notch: chip mực ở mép trên màn hình (dùng chung cho cả hai cỡ màn), bấm mở list danh tính + `Thông tin` + `Đăng xuất`.
- Khách: trạm cần phiên (`Bộ sưu tập`) ẩn khỏi sidebar; ranh giới công khai ở `guest-navigation.md`.

Ngoài phạm vi (đợt sau):

- Chế độ hiển thị nhãn `ja-vn / vn / ja` — đợt này nhãn tiếng Việt; config nav đã lưu sẵn cặp `{jp, vi}` để chọn mode sau này không phải viết lại.
- Các trạm chưa có màn: Ngữ pháp, Thi thử — chưa hiện mục.
- Thu gọn sidebar (edge tab), streak, banner sức khoẻ backend, badge quản trị.

## Mô hình dữ liệu

Không có dữ liệu mới. Danh sách điều hướng là hằng số hiển thị gồm các mục dạng `{ jp, vi, to?, children? }`; mode hiển thị đợt này cố định là tiếng Việt. Mục đang xem xác định theo route hiện tại (nhóm tính cả route con — đang ở `/kana/typing` vẫn đánh dấu `Chữ viết`). Khu tài khoản đọc `displayName` và `email` từ phiên đang có — không thêm dữ liệu.

## Luồng chính

1. Mở một màn trong shell (`/`, `/kana`, `/kana/typing`): sidebar hiện bên trái; mục tương ứng được đánh dấu — vạch `--rank` 2px bên trái và nhãn đậm.
2. `Dashboard` → về `/`. Mở nhóm `Chữ viết`: hover chuột hoặc bấm; chọn `Hiragana`/`Katakana` → điều hướng tới `/kana?script=hiragana|katakana`, flyout đóng.
3. Flyout đóng bằng: rời chuột, bấm ngoài, Esc, hoặc blur ra ngoài nhóm.
4. Trên `/kana`, mở URL có `?script=katakana` (từ sidebar hoặc F5) → tab Katakana đang chọn. Đổi tab trong trang → `?script` được cập nhật kiểu replace.
5. Mobile (< 900px): sidebar ẩn sau nút mở; mở drawer có backdrop, khoá scroll nền; chạm một mục thì drawer tự đóng; Esc hoặc bấm nền cũng đóng. Flyout nhóm hiện inline dưới mục cha.
6. Khu tài khoản: rê chuột lên chip mực ở mép màn — mực lan ra hiện tên; bấm — list dán liền mở ra: danh tính, `Thông tin` → `/settings/account`, `Đăng xuất` gọi API rồi về `/login`. Đóng bằng bấm lại chip, bấm ra ngoài, Esc hoặc đổi route. Với khách, không có chip — footer là nút `Đăng nhập` → `/login`.

Toàn bộ điều hướng dùng được bằng bàn phím: Tab tới từng mục, Enter/Space mở nhóm, Esc đóng, link trong flyout tab tuần tự được.

## Khu tài khoản — notch

Đã đăng nhập thì tài khoản sống thành một chip mực nổi ở mép màn hình, không nằm trong cột sidebar. Nghỉ: ô vuông chữ cái đầu của tên, viền mảnh để không chìm vào nền. Rê chuột (desktop): mực lan sang phải vừa đủ chỗ tên — bề rộng theo độ dài tên, không cố định. Bấm: list dán liền đáy chip (không khe), gồm khối danh tính và hai mục `Thông tin`, `Đăng xuất`.

- Chip ở mép trên, giữa **vùng nội dung** (trừ sidebar — đi theo khi thu gọn/mở), dùng chung cho cả hai cỡ màn; list mở xuống dưới.
- Mobile (<900px): không có bước rê — chạm chạy trọn chuỗi; vùng chạm nới mỗi bên 12px.
- Không có chip ở `/login`, `/register` và với khách; khách dùng nút `Đăng nhập` ở footer sidebar/drawer như cũ.
- Đóng list: bấm lại chip, bấm/chạm ra ngoài, Esc, hoặc đổi route. Chip cũng Tab + Enter được.

Hình hài và thông số chuyển động ở `frontend/DESIGN.md` §4 (mục "Khu tài khoản — notch").

## Hợp đồng API / interface

Không có endpoint mới. `Đăng xuất` dùng `POST /api/auth/logout` đã có — chi tiết ở `backend/docs/authentication.md`.

## Acceptance criteria

- Sidebar hiện trên mọi màn trong shell — kể cả khi là khách — và không hiện ở `/login`, `/register`.
- Với khách: `Bộ sưu tập` không hiện; mục đang xem vẫn đánh dấu.
- Mục đang xem có vạch mực 2px và nhãn đậm; đang ở `/kana/typing` vẫn đánh dấu nhóm `Chữ viết`.
- Chọn `Hiragana` hoặc `Katakana` trong flyout điều hướng đúng tới `/kana?script=hiragana|katakana` và mở đúng tab.
- Mở trực tiếp `/kana?script=katakana` (deep link, F5) hiện tab Katakana.
- Đổi tab trên `/kana` cập nhật `?script=` bằng replace — nút back không quay lại tab cũ.
- Flyout mở được bằng hover chuột và bằng click/tap; đóng bằng rời chuột, bấm ngoài, Esc, blur ra ngoài.
- Màn dưới 900px: sidebar ẩn; nút mở hiện; drawer có backdrop, Esc và bấm nền đóng; nền khoá scroll khi drawer mở; chạm mục điều hướng thì drawer đóng.
- Nhãn điều hướng hiển thị tiếng Việt.
- Với khách, footer sidebar/drawer là nút `Đăng nhập` → `/login`; không hiện chip tài khoản.
- Đã đăng nhập: chip mực ở mép trên, giữa vùng nội dung (đi theo khi thu gọn/mở sidebar), ở cả hai cỡ màn; không hiện ở `/login`, `/register`.
- Rê chuột vào chip: mực lan sang phải, bề rộng theo độ dài tên; bấm: list dán liền mở ra — `Thông tin` → `/settings/account`, `Đăng xuất` gọi `POST /api/auth/logout` rồi về `/login`.
- List đóng khi bấm lại chip, bấm ra ngoài, Esc hoặc đổi route; dưới 900px chạm chip là mở thẳng, không cần hover.
- Thao tác điều hướng hoàn tất được bằng bàn phím.

## Câu hỏi mở

- Chế độ hiển thị nhãn `ja-vn / vn / ja`: lưu ở đâu (localStorage hay theo user) — bàn khi làm.
- Có cần thu gọn sidebar trên desktop không (màn hẹp khi mở panel chi tiết kana) — quan sát khi dùng thật rồi quyết.
- Breakpoint 900px cho drawer có đúng với thói quen dùng của bạn không.
