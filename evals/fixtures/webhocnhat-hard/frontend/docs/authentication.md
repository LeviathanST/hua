---
serve-purpose: Phiên đăng nhập phía client — query, guard, CSRF, Turnstile, Google và map lỗi.
related-docs:
  - docs/features/guest-navigation.md
  - docs/features/google-authentication.md
  - docs/features/account.md
---

# Frontend — Authentication

Phiên đăng nhập là một query TanStack Query với key `['session']`, gọi `GET /api/auth/me`, `retry: false`.

Đăng nhập và đăng ký là mutation gọi `POST /api/auth/login|register`. Thành công thì ghi thẳng user trả về vào cache `['session']` thay vì invalidate, để không nháy màn khi vào `/`, rồi điều hướng về đích quay lại `?next` — không có thì về `/`. Form đăng ký có field `Nhập lại mật khẩu`; lệch thì **hiện lỗi ngay khi gõ** (không chờ submit) và chặn gửi — không request nào được gửi (backend không nhận field này).

Hai guard quyết định truy cập. `RequireAuth` cho màn cần phiên — đang tải thì chờ, 401 (khách) thì chuyển `/login` kèm đích quay lại `?next=<path>`, lỗi khác thì báo "tạm thời không kết nối được". `GuestOnly` cho `/login` và `/register` — đã có phiên thì chuyển về `/`. `RequireAdmin` cho `/admin`: chưa có phiên thì như `RequireAuth`, có phiên mà `role` không phải `ADMIN` thì chuyển về `/`. Guard này chỉ là UX — chặn thật nằm ở backend (403); sửa DOM hay gọi thẳng API không vào được dữ liệu. Đích `next` chỉ nhận path nội bộ (bắt đầu bằng `/`, không bắt đầu bằng `//`); ngoài ra bỏ qua.

## Phân quyền phía client

Client không phải ranh giới bảo mật. Nó biết đúng hai thứ: đã đăng nhập chưa, và tài khoản có `role` gì. Mọi quyết định truy cập dữ liệu nằm ở server.

**Client làm**
- Chặn route bằng guard: `RequireAuth` cho màn cần phiên, `RequireAdmin` cho `/admin` (chưa đăng nhập thì về `/login` kèm `next`, đăng nhập rồi mà `role` không phải `ADMIN` thì về `/`).
- Ẩn mục điều hướng không dành cho mình: `nav.ts` khai `requiresAuth` / `requiresAdmin`, `Sidebar` lọc theo `session.data`.
- Hiện lỗi khi API trả 403: "Tài khoản này không có quyền quản trị." Không thử lại, không đổi giao diện để lách.

**Client không làm**
- Không lưu token hay `role` ở đâu ngoài query `['session']`; token nằm trong cookie HttpOnly.
- Không giữ danh sách quyền, không tự suy ra quyền từ dữ liệu đã tải.
- Không lọc dữ liệu vì lý do bảo mật. Danh sách trên màn hình là thứ server trả; ẩn một dòng đi không làm nó khó truy cập hơn.
- Không coi guard là đủ: sửa DOM, gọi thẳng `/api/admin/...` bằng `fetch` đều nhận 403 từ server.

**Hệ quả khi thêm màn mới**: thêm route là thêm guard tương ứng, và luôn giả định server mới là nơi chặn. Nếu một màn cần thêm một mức quyền mới, việc đầu tiên là sửa server; client chỉ phản ánh lại.

## Token và CSRF

Token do backend set trong cookie HttpOnly; client không đọc và không lưu token ở `localStorage` hay `sessionStorage`. Mọi request dùng `credentials: 'include'`.

Với các request thay đổi dữ liệu, client đọc cookie `XSRF-TOKEN` và gửi lại trong header `X-XSRF-TOKEN`. Việc này nằm trong `shared/api/client.ts`, nên mọi request API đều đi qua đó thay vì gọi `fetch` trực tiếp.

## Turnstile

Form đăng nhập và đăng ký nhúng widget Turnstile; token gửi kèm request ở trường `turnstileToken`. Token dùng một lần, nên sau mỗi lần submit — kể cả thất bại — widget phải được làm mới để có token cho lần thử kế tiếp. Widget không load được (script bị chặn, lỗi mạng) thì hiện thông báo và chặn submit; không gửi form thiếu token. Dev dùng test sitekey của Cloudflare.

## Google

Nút Google trên `/login` và `/register` (ô vuông chỉ icon, logo màu gốc) điều hướng **top-level** sang `GET /api/auth/google/authorize` kèm `next` nội bộ — không dùng fetch theo 302. Kết quả callback rơi về `/login?google=<mã>`: hiện **toast** theo mã (pattern Toast của hệ, góc phải trên) rồi xoá query bằng replace, giữ `next`.

Màn `/settings/account` đọc trạng thái liên kết từ `GET /api/auth/identities`. Chưa liên kết: ô `✕` đỏ, rê vào hàng hiện nút `Liên kết Google` (dưới `900px` nút hiện luôn); bấm gọi `POST /api/auth/google/link` rồi điều hướng top-level theo `authorizationUrl` trả về; 409 thì toast "đã liên kết" và đọc lại trạng thái. Đã liên kết: `✓` xanh, không có unlink.

## Lỗi

Lỗi trả về là ProblemDetail và được map theo status: 400 và 409 thành lỗi theo field, 401 thành lỗi form kèm số lần thử còn lại (`remainingAttempts`), 429 hiện thông báo hạn mức kèm thời gian chờ (`Retry-After`), 503 thành thông báo tạm thời. Còn lại thành thông báo chung. Message lấy từ backend.

## Acceptance criteria

- Đăng ký xong vào thẳng `/`; F5 giữ phiên.
- Chưa đăng nhập mở màn công khai thì xem bình thường; mở màn cần phiên thì chuyển `/login` kèm `?next`.
- Đăng nhập hoặc đăng ký xong quay lại đúng `next`; `next` không phải path nội bộ bị bỏ qua và về `/`.
- Đã đăng nhập vào `/login` hoặc `/register` thì chuyển `/`.
- Sai thông tin thì lỗi hiện trong form, không rời trang.
- Form đăng ký chặn gửi khi `Nhập lại mật khẩu` không khớp — lỗi hiện ngay khi gõ và tự ẩn khi khớp lại; không có request nào được gửi.
- Form đăng nhập và đăng ký có widget Turnstile; không gửi được khi chưa có token.
- Sau một lần gửi thất bại, widget tự làm mới để lần thử sau có token mới.
- Lần sai thứ 3 hiện thông báo tạm chặn kèm thời gian chờ; các lần sai trước hiện "còn N lần thử".
- Widget không load được thì có thông báo và nút gửi bị chặn.
- Bấm nút Google ở `/login` hoặc `/register` đi thẳng sang Google, giữ `next` nội bộ.
- Quay về `/login` với mã lỗi Google: toast đúng copy, query `google` bị xoá bằng replace, `next` còn nguyên.
- `/settings/account` hiện đúng trạng thái liên kết; nút liên kết chỉ có khi chưa liên kết; bấm là sang Google.
- Quay về `/settings/account?google=success`: `✓` + toast xác nhận; mã lỗi thì toast tương ứng, trạng thái không đổi.

## Known limitations

Chưa có quên mật khẩu, unlink Google.
