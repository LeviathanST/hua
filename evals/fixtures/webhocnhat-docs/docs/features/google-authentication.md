---
serve-purpose: Google signup, login và liên kết tài khoản — luồng người dùng, ràng buộc và các điểm chạm UI.
status: approved
decided-by: chủ dự án
decided-on: 2026-10-15
related-docs:
  - backend/docs/authentication.md
  - frontend/docs/authentication.md
  - docs/features/guest-navigation.md
  - docs/infra.md
  - docs/features/account.md
---

# Feature — Google authentication

## Mục tiêu

Người dùng tạo tài khoản hoặc đăng nhập bằng Google bên cạnh email/mật khẩu, và chủ động liên kết Google vào tài khoản Ganbarou đang có để thêm một đường đăng nhập — giữ nguyên user ID, tiến độ, EXP và bộ sưu tập. Email trùng không bao giờ tự nối hai tài khoản: liên kết chỉ xảy ra khi người đang đăng nhập tự bấm.

## Phạm vi

Trong phạm vi:

- Google OAuth 2.0 / OpenID Connect: signup lần đầu, đăng nhập bằng identity đã liên kết, liên kết chủ động từ tài khoản đang đăng nhập.
- Nút Google (ô vuông chỉ icon, logo G **màu gốc**) trên `/login` và `/register` — hành động riêng, độc lập form mật khẩu và Turnstile; không nhãn chữ, nhãn nằm ở `title`/`aria-label`.
- Màn tài khoản tối giản `/settings/account`: email, trạng thái liên kết, nút liên kết.
- Migration tối thiểu cho identity; dùng lại JWT cookie và cơ chế phiên hiện có.

Ngoài phạm vi:

- Facebook, Apple; unlink Google; đổi / đặt / quên mật khẩu (issue #20, #21); đổi email; chỉnh hồ sơ; merge tài khoản; refresh token; thu hồi JWT; 2FA; role / permission mới.
- Quyền truy cập Google API ngoài xác thực; không lưu Google access / refresh token.

## Luồng đăng nhập và signup

1. Khách bấm nút Google ở `/login` hoặc `/register`; frontend điều hướng top-level tới `GET /api/auth/google/authorize` kèm `next` nội bộ nếu có. Backend set cookie giao dịch LOGIN rồi 302 sang Google. Browser đã có phiên thì không tạo giao dịch — chuyển về `/settings/account`.
2. Google trả về `GET /api/auth/google/callback`. Backend xác minh cookie / state, đổi code (kèm PKCE) và xác minh ID token, rồi:
   - Identity đã tồn tại → đăng nhập đúng user của identity đó. Không tra theo email; Google đổi email / tên sau khi liên kết không ảnh hưởng đăng nhập.
   - Chưa có identity và email chưa ai dùng → tạo user không mật khẩu + identity trong cùng một transaction; phát cookie phiên sau khi commit. Display name lấy tên Google, thiếu thì phần trước `@` của email, cuối cùng `Người dùng`.
   - Email đã thuộc tài khoản khác → không tạo gì, không phát phiên; chuyển `/login?google=account_exists` kèm hướng dẫn đăng nhập bằng mật khẩu rồi liên kết tại màn tài khoản.
3. Phiên Ganbarou xuất hiện trong lúc chờ callback → không ghi đè phiên đó: `session_changed`.

Signup đua nhau: ràng buộc unique là chốt cuối; request thua bị rollback và trả kết quả theo dữ liệu đã commit (đăng nhập user thắng, hoặc `account_exists`). Không để lại user không có identity.

## Luồng liên kết tài khoản

1. `/settings/account` (sau `RequireAuth`) hiện email, trạng thái Google đã/chưa liên kết và nút `Liên kết Google`. Lối vào là khu tài khoản notch (`docs/features/app-shell.md`).
2. Bấm nút → `POST /api/auth/google/link` kèm phiên + CSRF → 200 `{ authorizationUrl }` → điều hướng top-level sang Google. Tài khoản đã liên kết → 409.
3. Callback phải khớp đúng user và phiên đã khởi tạo; logout, phiên hết hạn hoặc đổi phiên giữa chừng làm liên kết thất bại — không biến thành đăng nhập.
4. Google email phải verified và trùng email tài khoản đang có (sau chuẩn hoá); không đổi email Ganbarou để cho khớp. Identity của user khác hoặc sub khác của chính user → từ chối; cùng identity + cùng chủ → thành công (idempotent).
5. Thành công chỉ thêm identity: giữ nguyên phiên, mật khẩu và dữ liệu học; về `/settings/account?google=success`.

Không có đường liên kết bằng bằng chứng email khác hoặc nhập email thủ công.

## Điều hướng sau callback

Callback không render màn trung gian: backend xoá cookie giao dịch rồi 302 thẳng về đích.

- LOGIN thành công → `next` hợp lệ, không có → `/`.
- LINK với cookie hợp lệ về `/settings/account` kèm `?google=<mã>`; giao dịch không đọc được tính như LOGIN.
- Thất bại → `/login?google=<mã>` (LOGIN) hoặc `/settings/account?google=<mã>` (LINK).

Mã kết quả: `success`, `cancelled`, `account_exists`, `invalid_transaction`, `identity_invalid`, `google_unavailable`, `email_mismatch`, `identity_in_use`, `already_linked`, `session_changed`. Trang nhận hiện thông báo theo mã rồi xoá query bằng replace; mã lạ hiện lỗi chung; không render nguyên văn lỗi Google; URL callback không vào analytics.

Thông báo phía `/login` khi LOGIN thất bại — hiện bằng toast (pattern Toast của hệ):

| Mã | Thông báo |
| --- | --- |
| `cancelled` | Bạn đã huỷ đăng nhập bằng Google. |
| `account_exists` | Email này đã có tài khoản. Đăng nhập bằng mật khẩu, rồi liên kết Google tại màn Tài khoản. |
| `session_changed` | Phiên đăng nhập đã thay đổi. Thử lại. |
| mã khác | Không đăng nhập được bằng Google, thử lại sau ít phút. |

`next` chỉ nhận path SPA nội bộ đang có (`/`, `/kana`, `/kana/writing`, `/kana/typing`, `/collection`, `/vocabulary`, `/vocabulary/:id`, `/kanji`, `/kanji/:literal`, `/radical/:glyph`) kèm query nội bộ, tối đa 1.024 ký tự; ngoài allowlist → `/`; vượt độ dài → 400 ở bước authorize. Trang đích luôn giải lại `GET /api/auth/me` — query không phải bằng chứng phiên.

## Cấu hình

`app.google.enabled` mặc định `false`: chưa bật thì endpoint Google không tồn tại và không yêu cầu cấu hình. Bật thì bắt buộc đủ và đúng — thiếu / sai là app không khởi động:

- `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` — chỉ ở backend, không có biến `VITE_*`.
- `OAUTH_COOKIE_SECRET` — base64 của bộ byte ngẫu nhiên riêng, không trùng `JWT_SECRET`.
- `GOOGLE_REDIRECT_URI` — cố định theo môi trường: prod `https://heyganba.site/api/auth/google/callback`, dev `http://localhost:5173/api/auth/google/callback` (qua Vite proxy).

Google Console đăng ký exact match cho từng URI. Cơ chế chi tiết — cookie giao dịch, PKCE, xác minh ID token — ở `backend/docs/authentication.md`; biến môi trường đầy đủ ở `backend/docs/configuration.md`.

## Hợp đồng API / interface

Operations thuộc tag OpenAPI `auth`; shape và status chi tiết theo OpenAPI sinh từ code.

| Operation | Yêu cầu | Kết quả |
| --- | --- | --- |
| `GET /api/auth/google/authorize?next=…` | Công khai; `next` nội bộ đã kiểm | Set cookie giao dịch + 302 Google; đã có phiên → 302 `/settings/account`; vượt độ dài → 400 ProblemDetail |
| `POST /api/auth/google/link` | JWT + CSRF | 200 `{ authorizationUrl }`; 401 thiếu phiên; 403 thiếu / sai CSRF; 409 đã liên kết |
| `GET /api/auth/google/callback` | Công khai nhưng bắt buộc cookie giao dịch hợp lệ | Xoá cookie; 302 về đích kèm mã kết quả; không trả Google token |
| `GET /api/auth/identities` | JWT | 200 `{ googleLinked: boolean }` |

## Acceptance criteria

- AC01 — Password register/login giữ nguyên payload, UserResponse, BCrypt, Turnstile, rate limit và các lỗi hiện có.
- AC02 — Password login vào tài khoản Google-only trả 401 ProblemDetail kèm `remainingAttempts` như sai mật khẩu; không lộ việc tài khoản không có mật khẩu, không phát phiên.
- AC03 — Migration giữ nguyên ID, hash và dữ liệu học; `password_hash` nullable; `user_identity` có unique (issuer, subject), unique (user_id, issuer) và FK cascade; không sửa migration cũ, không backfill theo email.
- AC04 — Identity dùng `sub` opaque sau xác minh issuer; hai dạng issuer hợp lệ cùng quy về một namespace lưu trữ; issuer, audience, azp hoặc chữ ký sai bị từ chối.
- AC05 — Google user mới tạo đúng một user (không hash) và một identity trong một transaction; display name hợp lệ; cookie phiên chỉ phát sau commit.
- AC06 — Đăng nhập identity đã liên kết giữ đúng user ID và dữ liệu học kể cả khi Google đổi email / tên.
- AC07 — Email trùng tài khoản chưa liên kết không tạo user, không liên kết, không phát phiên; thông báo `account_exists` hướng dẫn đăng nhập bằng mật khẩu rồi liên kết.
- AC08 — Liên kết chỉ khởi tạo bằng POST có phiên + CSRF từ hành động chủ động; không yêu cầu nhập lại mật khẩu; không tin user ID từ frontend.
- AC09 — Liên kết với email thiếu, chưa verified hoặc không trùng không ghi identity và không sửa email tài khoản.
- AC10 — Identity thuộc user khác hoặc user đã có sub khác không bị gán lại; cùng chủ và cùng identity là idempotent.
- AC11 — Callback LINK khi logout, đổi phiên hoặc user đã mất không đổi chủ sở hữu, không đăng nhập thay; tiến độ, EXP, bộ sưu tập nguyên vẹn.
- AC12 — Cookie giao dịch thiếu, sai, hết hạn, sai purpose hoặc state, query nhập nhằng bị từ chối trước khi đổi code; callback luôn xoá cookie.
- AC13 — Nonce, chữ ký, issuer, audience, thời hạn hoặc email chưa xác minh sai đều không tạo user, liên kết hay phiên.
- AC14 — PKCE S256 được gửi và kiểm khi đổi code; code hết hạn hoặc đã dùng không cấp phiên lần nữa.
- AC15 — Signup / liên kết đồng thời chỉ commit dữ liệu hợp lệ theo ràng buộc; rollback không để orphan; race email không tự liên kết hoặc đăng nhập.
- AC16 — Cookie phiên giữ cờ và TTL hiện có; cookie giao dịch riêng (HttpOnly, SameSite=Lax, host-only, 900 giây) bị xoá sau callback và khi logout; logout không gỡ liên kết.
- AC17 — Callback redirect thẳng: thành công về `next` (hoặc `/`), thất bại về `/login` hoặc `/settings/account` kèm `google=<mã>`; trang nhận xoá query, luôn giải phiên qua `me`; `next` ngoài allowlist bị bỏ; nút Google không phụ thuộc Turnstile.
- AC18 — Không có Google token, secret, code hay verifier trong response, storage, log hoặc analytics.
- AC19 — Redirect URI prod/dev đúng cấu hình và exact match trên Google Console; callback chỉ qua proxy + internal-token gate; Host giả không đổi được redirect.
- AC20 — Google flow không thêm Turnstile, rate limiter hay ledger giao dịch server-side; restart cùng key không mất giao dịch hợp lệ; giao dịch mới thay cookie cũ an toàn.

## Known limitations

Google-only chưa có credential thay thế — mất Google là mất đường vào tài khoản cho tới khi #20 và #21 xong; chưa có unlink. Liên kết chỉ dùng được khi hai email trùng nhau.

Cookie giao dịch được ký nhưng không mã hoá và không chống replay nếu bị đánh cắp; giao dịch mới thay giao dịch cũ trong cùng browser. Phiên vẫn là JWT 7 ngày, không refresh / deny-list — giữ nguyên cơ chế auth hiện có.
