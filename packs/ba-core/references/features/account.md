---
serve-purpose: Màn Tài khoản — xem danh tính và quản kết nối Google — phải hoạt động thế nào.
status: approved
decided-by: chủ dự án
decided-on: 2026-10-15
related-docs:
  - docs/features/app-shell.md
  - docs/features/google-authentication.md
  - backend/docs/authentication.md
  - frontend/docs/authentication.md
  - frontend/DESIGN.md
---

# Feature — Tài khoản

## Mục tiêu

Một chỗ để xem mình là ai trong hệ (tên hiển thị, email) và quản kết nối Google, mở từ menu tài khoản (notch). Đây là mảnh đầu tiên của khu settings: thanh tab dựng sẵn để các mục sau mọc thêm vào cùng một chỗ, không phải đục lại.

## Phạm vi

Trong phạm vi:

- Route `/settings/account` sau `RequireAuth`, sống trong AppShell; vào từ menu notch `Thông tin` (`app-shell.md`).
- Thanh tab với mục `Thông tin` duy nhất, active; tab khác thêm sau.
- Khối danh tính chỉ đọc: avatar chữ cái, tên hiển thị, email.
- Khối Google: trạng thái chưa/đã liên kết và hành động liên kết; kết quả liên kết hiện bằng toast.

Ngoài phạm vi:

- Sửa tên hiển thị, email, avatar; unlink Google; quên/đổi mật khẩu (#20, #21); các tab settings khác.
- Cơ chế OAuth (cookie giao dịch, PKCE, xác minh token) — thuộc `google-authentication.md` và `backend/docs/authentication.md`.

## Khối danh tính

Avatar chữ cái đầu của tên hiển thị + tên + email, đọc từ phiên (`GET /api/auth/me`). Không có control nào — mọi thứ chỉ để xem.

## Khối Google

Một hàng gọn: nhãn `Liên kết Google` bên trái, trạng thái bên phải.

- **Chưa liên kết** — ô vuông viền chứa `✕` đỏ. Ô này là điều khiển: desktop rê vào hàng → ô tan, nút `Liên kết Google` hiện ra; dưới `900px` nút hiện luôn, không cần hover. Bấm nút → chạy luồng liên kết của `google-authentication.md` (POST lấy URL rồi điều hướng top-level sang Google).
- **Đã liên kết** — `✓` xanh để trần (chỉ là trạng thái, không phải nút); chưa có unlink nên không có hành động nào.

Trạng thái đọc từ `GET /api/auth/identities` và được đọc lại sau khi từ Google quay về.

## Kết quả liên kết

Quay về với `?google=<mã>` → hiện **toast** theo mã rồi xoá query bằng replace.

Toast theo pattern Toast của hệ — **góc phải trên**, card + vạch trái `2px`, trượt vào từ phải: thành công vạch mực đậm, lỗi vạch đỏ; tự tan sau ~3 giây; mỗi lần một toast. Bề rộng khống chế theo màn — màn hẹp chừa lề hai bên, không tràn mép trái.

| Mã | Toast |
| --- | --- |
| `success` | Đã liên kết Google. Từ giờ có thể đăng nhập bằng Google. |
| `cancelled` | Bạn đã huỷ liên kết Google. |
| `email_mismatch` | Không liên kết được — email Google không trùng email tài khoản. |
| `identity_in_use` | Không liên kết được — Google này đã thuộc tài khoản khác. |
| `already_linked` | Tài khoản đã liên kết Google rồi. |
| `session_changed` | Phiên đăng nhập đã thay đổi — thử liên kết lại. |
| `identity_invalid`, `google_unavailable`, `invalid_transaction` | Không liên kết được, thử lại sau ít phút. |

Mã lạ ngoài danh sách → toast lỗi chung.

## Luồng chính

1. Từ menu notch `Thông tin` → `/settings/account`: thấy danh tính và trạng thái Google.
2. Chưa liên kết: rê hàng (desktop) → nút hiện → bấm → sang Google; đăng nhập và đồng ý ở Google.
3. Quay về đúng màn: `success` → hàng đổi `✓` + toast thành công; mã lỗi → giữ nguyên trạng thái + toast lỗi.
4. Khách mở `/settings/account` → chuyển `/login?next=/settings/account` (guard chuẩn).

## Hợp đồng API / interface

`GET /api/auth/me` (danh tính), `GET /api/auth/identities` (`googleLinked`), `POST /api/auth/google/link` (bắt đầu liên kết). Chi tiết: `backend/docs/authentication.md`.

## Acceptance criteria

- Khách mở `/settings/account` bị chuyển `/login?next=/settings/account`.
- Thanh tab hiện mục `Thông tin` active; chưa có tab thứ hai.
- Khối danh tính hiện đúng tên hiển thị và email của phiên; không có control sửa nào.
- Chưa liên kết: `✕` đỏ trong ô viền; desktop rê hàng hiện nút `Liên kết Google`; dưới `900px` nút hiện luôn.
- Nút liên kết nhận được bằng Tab và hiện khi được focus — không chỉ hover.
- Đã liên kết: `✓` xanh, không có nút hay hành động nào.
- Bấm nút liên kết → điều hướng top-level sang Google; không dùng fetch để đi theo 302.
- Quay về `success` → trạng thái đổi `✓`, toast đúng copy, query `google` bị xoá bằng replace.
- Quay về mã lỗi → toast đúng copy; trạng thái và dữ liệu không đổi; query bị xoá.
- Toast tự tan sau ~3 giây, không chặn tương tác, không thay thế nội dung trang và không tràn mép trên màn hẹp.
- Màn không lộ subject, user ID hay Google token.
