---
serve-purpose: Trải nghiệm khách — route công khai, điều hướng cho khách, và luồng quay lại sau đăng nhập — phải hoạt động thế nào.
status: approved
decided-by: chủ dự án
decided-on: 2026-10-12
related-docs:
  - frontend/docs/architecture.md
  - frontend/docs/authentication.md
  - docs/features/app-shell.md
  - docs/features/feedback.md
---

# Feature — Trải nghiệm khách

## Mục tiêu

Người chưa có tài khoản mở web là thấy nội dung học ngay, không đâm vào tường đăng nhập: bảng chữ, từ điển, luyện viết đều mở tự do. Ranh giới công khai theo một luật dễ nhớ — nội dung tĩnh thì công khai, dữ liệu cá nhân thì cần phiên. Mọi hành động cần phiên đều dẫn tới đăng nhập và quay lại đúng chỗ đang thử mở, để việc đăng ký không làm mất mạch đang xem.

## Phạm vi

Trong phạm vi:

- Dashboard (`/`) hai mặt theo phiên: khách thấy thẻ chào, người đã đăng nhập thấy nội dung hiện có.
- Danh sách route công khai vs cần phiên; hành vi guard; chuyển hướng đăng nhập có đích quay lại.
- Sidebar của khách — trạm nào hiện, trạm nào ẩn, footer thay bằng nút `Đăng nhập`.
- Góp ý của khách — mở được modal, gửi cần phiên.
- Disclaimer "đang phát triển" ở cuối Dashboard, hiện với cả hai mặt.

Ngoài phạm vi:

- Backend — toàn bộ `/api/**` giữ yêu cầu phiên; không có endpoint mới.
- Cho khách gửi góp ý khi chưa có phiên.
- Lưu tiến độ cho khách dưới mọi hình thức, kể cả `localStorage`.
- Landing / marketing riêng, onboarding và mascot, tính năng social.

## Ranh giới công khai

Một luật duy nhất: màn công khai khi và chỉ khi nó **không đọc và không ghi dữ liệu cá nhân** — nội dung tra cứu là dữ liệu công khai đọc từ `GET /api/content`. Khi một màn bắt đầu đọc hoặc ghi dữ liệu cá nhân, nó rời nhóm công khai; ví dụ đã biết: luyện viết đang công khai vì chưa chấm điểm, sẽ đóng lại khi phần chấm điểm nét được làm (`kana/writing.md`).

| Route | Màn | Truy cập |
| --- | --- | --- |
| `/login`, `/register` | Đăng nhập / Đăng ký | GuestOnly |
| `/` | Dashboard — hai mặt | Công khai |
| `/kana` | Bảng chữ | Công khai |
| `/kana/writing` | Luyện viết | Công khai |
| `/vocabulary`, `/vocabulary/:id` | Từ vựng | Công khai |
| `/kanji`, `/kanji/:literal` | Kanji | Công khai |
| `/radical/:glyph` | Bộ thủ | Công khai |
| `/collection` | Bộ sưu tập | Cần phiên |
| `/kana/typing` | Luyện gõ | Cần phiên |
| `*` | — | Chuyển về `/` |

Khách ở màn công khai chỉ phát `GET /api/auth/me` (giải phiên) và `GET /api/content` (nạp nội dung tra cứu); không request nào cần phiên. Dữ liệu thông thạo không hiện vì không có — lưới không nền bậc, chi tiết hiện `chưa luyện`.

## Dashboard hai mặt

Mục nav `Hôm nay` đổi tên thành `Dashboard`. Chờ phiên giải xong rồi mới render mặt tương ứng — không nháy từ mặt khách sang mặt người dùng.

Mặt khách — **thẻ chào**: tiêu đề `Chào bạn! Người mới à?`; dòng `Thử xem qua một số chức năng:`; hai link `Bảng chữ` → `/kana` và `Kanji` → `/kanji`; câu `hoặc đăng nhập để trải nghiệm nhiều hơn nhé` kèm nút `Đăng nhập` → `/login`. Không có nút `Đăng ký` riêng — trang login đã có lối đăng ký.

Mặt đã đăng nhập: giữ nội dung hiện có — lời chào kèm tên và lối vào bảng chữ; các khối dữ liệu cá nhân thêm sau này chỉ thuộc mặt này.

Cuối màn, cả hai mặt, có disclaimer:

> Web vẫn đang trong quá trình phát triển, sai sót và thiếu sót có thể xảy ra. Thấy gì chưa ổn, báo chúng mình ở **Góp Ý** nhé! `<3`

Chữ `Góp Ý` mở modal góp ý.

## Điều hướng cho khách

Sidebar hiện như thường, chỉ khác tập mục: khách thấy `Dashboard`, `Từ vựng`, `Kanji`, `Chữ viết` và `Góp ý`; `Bộ sưu tập` ẩn. Footer thay tên người dùng + `Đăng xuất` bằng nút `Đăng nhập`. Mục đang xem vẫn đánh dấu như thường; drawer mobile, flyout, bàn phím giữ nguyên theo `app-shell.md`.

## Guard và chuyển hướng

- Phiên có ba trạng thái: đang tải, khách, người dùng. 401 từ `GET /api/auth/me` là trạng thái khách bình thường, không phải lỗi; lỗi khác 401 vẫn là lỗi kết nối.
- Khách mở route cần phiên → `/login` kèm đích quay lại `?next=<path>`; đăng nhập hoặc đăng ký xong quay lại đích; không có đích thì về `/`.
- `next` chỉ nhận path nội bộ — bắt đầu bằng `/` và không bắt đầu bằng `//`; ngoài ra bỏ qua.
- `GuestOnly` giữ nguyên: người đã có phiên mở `/login` hoặc `/register` thì về `/`.

## Góp ý của khách

`Góp ý` là ngoại lệ của luật ẩn trạm cần phiên — khách vẫn thấy và mở được modal vì đây là đường báo lỗi duy nhất. Khách chưa có phiên mở modal ra trạng thái lời mời, không form, không gọi `POST /api/feedback`:

> Bạn ơi! Đăng nhập để chúng mình liên lạc được với bạn khi cần trao đổi về vấn đề bạn gửi nhé.

kèm nút `Đăng nhập` → `/login`. Người đã đăng nhập dùng form như hiện tại (`feedback.md`).

## Luồng chính

1. Khách mở link được chia sẻ `/kanji/食` — xem bình thường; sidebar có `Dashboard`, `Từ vựng`, `Kanji`, `Chữ viết`, `Góp ý`; footer là nút `Đăng nhập`.
2. Khách mở `/` — thẻ chào; bấm `Bảng chữ` sang `/kana`; bấm `Kanji` sang `/kanji`; bấm `Đăng nhập` sang `/login`, đăng nhập xong về `/` với mặt đã đăng nhập.
3. Khách bấm `Luyện gõ` (hành động cần phiên) — về `/login?next=/kana/typing`; đăng nhập xong quay lại đúng màn luyện gõ.
4. Khách bấm `Góp ý` — modal lời mời; bấm `Đăng nhập` sang `/login`, xong về `/`.
5. Người đã đăng nhập mở `/login` — về `/` (GuestOnly như cũ).

## Hợp đồng API / interface

Không có endpoint mới; mọi `/api/**` giữ yêu cầu phiên, trừ `GET /api/content` (công khai). `GET /api/auth/me` trả 401 cho khách — client coi là trạng thái khách, không phải lỗi.

## Acceptance criteria

- Khách mở `/` thấy thẻ chào đúng nội dung — tiêu đề, hai link, câu mời kèm nút `Đăng nhập`, disclaimer; không thấy dữ liệu cá nhân nào.
- Người đã đăng nhập mở `/` thấy nội dung hiện có và disclaimer; không thấy thẻ chào.
- Mặt Dashboard chọn theo phiên và chỉ render sau khi phiên giải xong — không nháy giữa hai mặt.
- Khách ở màn công khai chỉ phát `GET /api/auth/me` (giải phiên) và `GET /api/content` (nạp nội dung tra cứu); không request nào cần phiên.
- Khách mở được `/kana`, `/kana/writing`, `/vocabulary`, `/vocabulary/:id`, `/kanji`, `/kanji/:literal`, `/radical/:glyph`; dữ liệu thông thạo không hiện.
- Khách vào `/collection` hoặc `/kana/typing` bị chuyển `/login` kèm `?next`; đăng nhập xong quay lại đúng đích.
- Đăng nhập hoặc đăng ký xong quay lại `next`; `next` không phải path nội bộ bị bỏ qua và về `/`.
- Người đã đăng nhập mở `/login` hoặc `/register` thì về `/`.
- Sidebar của khách hiện `Dashboard`, `Từ vựng`, `Kanji`, `Chữ viết`, `Góp ý`; ẩn `Bộ sưu tập`; footer là nút `Đăng nhập`.
- Khách mở `Góp ý` thấy lời mời đăng nhập kèm nút `Đăng nhập`; không có form, không gọi `POST /api/feedback`.
- Disclaimer hiện ở cuối Dashboard với cả hai mặt; chữ `Góp Ý` trong disclaimer mở modal góp ý.
- Không bản ghi tiến độ nào được tạo cho khách; không ghi `localStorage`.

## Câu hỏi mở

- Nhãn `jp` của mục `Dashboard` trong cặp `{jp, vi}` — chưa chốt; tạm giữ `今日`, quyết khi làm mode hiển thị nhãn.
- Hình hài thẻ chào và vị trí disclaimer (bố cục, cỡ chữ, khoảng cách) — lượt visual theo `frontend/DESIGN.md`.
