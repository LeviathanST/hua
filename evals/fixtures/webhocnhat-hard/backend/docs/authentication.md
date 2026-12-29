---
serve-purpose: Cơ chế xác thực backend — JWT trong cookie, CSRF, internal token, mật khẩu, chống lạm dụng đăng nhập và ràng buộc.
---

# Authentication

Backend xác thực bằng JWT ký HS256, gửi cho client trong cookie HttpOnly. Server không giữ session; mỗi request được xác thực độc lập.

## Endpoints

Operations của module, tag `auth`. Shape, status và ví dụ lỗi xem OpenAPI (`api-conventions.md`, mục Contract). “Public” ở đây nghĩa là không cần JWT Ganbarou; production vẫn áp dụng internal-token gate tại proxy/backend.

### Public endpoints

- `POST /api/auth/register` — tạo tài khoản; thành công là đăng nhập luôn.
- `POST /api/auth/login` — đăng nhập.
- `GET /api/auth/google/authorize` — bắt đầu Google Authorization Code flow.
- `GET /api/auth/google/callback` — nhận kết quả Google OAuth; callback vẫn phải vượt qua kiểm tra cookie giao dịch và state.

`register` và `login` nhận thêm trường `turnstileToken` — token sinh bởi widget Turnstile ở client (xem mục Chống lạm dụng đăng nhập). Các POST này vẫn chịu CSRF protection. Google authentication mặc định bị tắt (`app.google.enabled=false` trong `application.yml`); các endpoint Google chỉ khả dụng khi được bật.

### Authenticated endpoints

- `POST /api/auth/logout` — xoá cookie đăng nhập; yêu cầu JWT và CSRF.
- `GET /api/auth/me` — trả về người đang đăng nhập, gồm `role` (`USER` hoặc `ADMIN`) để client quyết định hiện khu quản trị; yêu cầu JWT.
- `POST /api/auth/google/link` — bắt đầu liên kết Google với tài khoản hiện tại; yêu cầu JWT và CSRF.
- `GET /api/auth/identities` — trả về trạng thái identity của tài khoản hiện tại; yêu cầu JWT.

JWT không bao giờ xuất hiện trong body. Cơ chế và ràng buộc nằm ở các phần dưới.

## Token và cookie

JWT mang `sub` là id user, `email`, `iat`, `exp`; hạn 7 ngày. Token **không** mang role: quyền quản trị đọc từ bảng `users` ở mỗi request quản trị, để thu quyền có hiệu lực ngay thay vì chờ token hết hạn (`backend/docs/admin.md`). Khoá ký lấy từ biến `JWT_SECRET`. Giá trị mặc định chỉ dành cho dev được cấu hình trong `application-dev.yml`; production phải cung cấp `JWT_SECRET` qua environment.

Token nằm trong cookie `access_token`: HttpOnly, SameSite=Lax, `Path=/`, hết hạn theo TTL của token. Cờ `Secure` bật khi `app.jwt.cookie-secure=true` (production); dev để tắt. Logout set cookie `Max-Age=0`.

Client không đọc và không lưu token ở đâu khác. Vì token nằm trong cookie, mọi request thay đổi dữ liệu phải chống CSRF.

Xác thực chỉ qua cookie `access_token` — header `Authorization` không được chấp nhận. Server đọc token bằng `CookieJwtAuthenticationFilter` tự viết thay vì `oauth2ResourceServer` của Spring, vì cơ chế sau coi mọi request mà bearer resolver đọc được token là miễn CSRF — resolver đọc cookie thì toàn bộ POST của SPA bị miễn.

## CSRF

Dùng double-submit: server set cookie `XSRF-TOKEN` cho JavaScript đọc, client gửi lại giá trị đó trong header `X-XSRF-TOKEN`. Request không phải GET, HEAD, OPTIONS mà thiếu hoặc sai header sẽ bị trả 403. Cookie CSRF được ghi lại ở mỗi request để client luôn có token hiện hành.

## Mật khẩu và tài khoản

Mật khẩu hash bằng BCrypt, dài 8–72 ký tự. Email chuẩn hoá về chữ thường trước khi lưu và tìm kiếm, và là duy nhất. `displayName` dài 1–100 ký tự.

Hash NULL biểu diễn tài khoản không có credential password; password login đi vào cùng nhánh sai mật khẩu và đếm `remainingAttempts` như email không tồn tại. `user_identity` giữ issuer/subject opaque đã xác minh, unique theo identity và theo user/issuer, FK cascade; không backfill theo email.

## Phân quyền

Mọi request vào `/api/**` trả lời ba câu hỏi, theo thứ tự. Câu trước sai thì dừng, không xét câu sau.

| Câu hỏi | Trả lời ở đâu | Sai thì |
| --- | --- | --- |
| Đã đăng nhập chưa? | `SecurityConfig`: mọi `/api/**` yêu cầu xác thực, trừ danh sách public khai tường minh | 401 |
| Được làm loại việc này không? | `AdminGuard.require` trong controller quản trị | 403 |
| Bản ghi này có phải của bạn không? | Truy vấn trong service, luôn kèm `user_id` lấy từ JWT | 404 |

### Role

`users.role` có đúng hai giá trị, `USER` và `ADMIN`. Không có vai trò thứ ba, không có bảng quyền.

JWT **không** mang role. `AdminGuard` đọc role từ database theo `sub` của token ở mỗi request quản trị. Cái giá là một truy vấn theo khoá chính, chỉ trên route quản trị; cái lợi là thu quyền có hiệu lực ngay thay vì chờ token hết hạn sau bảy ngày.

Cố ý không dùng `hasRole` của Spring Security: `CookieJwtAuthenticationFilter` tạo authentication không kèm authority, nên muốn dùng `hasRole` thì phải nhồi role vào filter — biến mọi request thành một truy vấn DB, kể cả trang công khai. Guard đặt ở controller giữ truy vấn đúng chỗ nó cần.

Hai đường đổi quyền: bootstrap `APP_ADMIN_EMAILS` lúc khởi động (chỉ nâng, không hạ) và `PATCH /api/admin/users/{id}/role` (nâng và hạ, chặn hạ quản trị viên cuối cùng). Chi tiết ở `backend/docs/admin.md`.

### Quyền sở hữu bản ghi

Ownership không phải role. Nó là vị từ trên dữ liệu, nên cách kiểm là **giới hạn truy vấn**, không phải kiểm bằng `if` sau khi đã đọc bản ghi:

```
// đúng
repository.findByIdAndUserId(id, currentUserId)
// sai — quên một lần là thủng
row = repository.findById(id); if (row.userId != currentUserId) throw ...
```

Ràng buộc:

- `userId` luôn lấy từ JWT (`CurrentUser.id`); không endpoint nào nhận `userId` từ client.
- Kiểm ở tầng service, ngay cạnh truy vấn. Controller không biết luật sở hữu.
- Chạm bản ghi của người khác trả **404**, không phải 403. 403 xác nhận bản ghi tồn tại và chỉ rò rỉ thêm thông tin.
- Client không lọc dữ liệu để bảo vệ; nó chỉ hiển thị thứ server đã trả.

### Phân quyền 403 có hai nguồn

403 dùng chung cho hai việc khác nhau: thiếu quyền (guard) và sai/thiếu CSRF token (filter). Client không cần phân biệt — cả hai nghĩa là "request này không được phép"; server phân biệt bằng `title` của ProblemDetail.

### Khi nào mới nâng mô hình

Mô hình hai mức đủ cho tới khi gặp một trong ba điều:

1. Quyền không suy ra được từ `owner_id`: chia sẻ tài nguyên cho người khác, nhóm, lớp.
2. Có hơn hai mức quyền hệ thống: ví dụ người soạn nội dung được sửa từ vựng nhưng không được đổi cấu hình điểm.
3. Quy tắc phụ thuộc trạng thái: "bộ đề đã publish thì không sửa được".

Lúc đó thêm bảng thành viên theo tài nguyên (`deck_member(deck_id, user_id, permission)` chẳng hạn) và kiểm bằng cùng nguyên tắc: truy vấn có điều kiện, không `if` rải rác. Chưa gặp thì không dựng bảng rỗng.

## Nền tảng Google OAuth

Spec chức năng ở `docs/features/google-authentication.md`. Code thuộc `auth/oauth/`, dùng Spring OAuth2 Client để đổi authorization code và Nimbus RS256 decoder riêng với JWK Google cố định. Không bật `oauth2Login`, default authorization-request repository, authorized-client persistence hoặc HTTP session. Không nhận ID token từ frontend, không dùng JWT key Ganbarou để kiểm token Google.

Giao dịch chỉ nằm trong cookie host-only `oauth_tx`, HttpOnly, Path `/api/auth/google`, SameSite=Lax, Secure theo môi trường, TTL 900 giây; HMAC-SHA256 bằng key riêng. LOGIN có state/nonce/verifier độc lập 256 bit, callback/client cố định và SPA next đã validate. LINK thêm user ID và SHA-256 fingerprint JWT khởi tạo; không chứa JWT. PKCE gửi challenge S256 ở authorization và verifier khi đổi code. Payload có version, cấu trúc giới hạn, issued-at/expiry; cookie dưới 4 KiB, HMAC so constant-time trước deserialize.

Ràng buộc: state/cookie/query sai bị từ chối trước đổi code. Callback bỏ cookie đúng Path/cờ; logout bỏ cả `access_token` và `oauth_tx`. Flow sau thay cookie trước trong browser; cookie sao chép vẫn có thể replay trong TTL, không có atomic consume toàn hệ thống. Google code chỉ đổi được một lần, không retry exchange tự động.

ID token phải có chữ ký RS256/JWK tin cậy, issuer đúng hai dạng Google đã duyệt (sau xác minh chuẩn hóa thành `accounts.google.com`), aud/azp đúng client, exp/iat hợp lệ, nonce khớp, sub opaque hợp lệ và verified email. Skew token tối đa 60 giây không kéo dài hạn cookie. Email normalize dùng cùng luật local, không gộp Gmail aliases.

Hai GET authorize/callback chỉ public khi `app.google.enabled=true`; ngoài hai path/method đó, `/api/**` vẫn yêu cầu xác thực. Google tắt mặc định; không mở cho người dùng trước khi frontend và kiểm thử tích hợp sẵn sàng. Không thêm Turnstile/rate limiter vào giao thức Google; các bảo vệ password giữ nguyên.

Sau xác minh OIDC, LOGIN tra identity theo issuer/subject, đọc đúng user qua `UserService` và không cập nhật hồ sơ theo Google email/name. Identity chưa tồn tại chỉ tạo user hash NULL khi email chưa bị chiếm; email trùng trả `account_exists`, không auto-link. User và identity phải commit trong cùng transaction trước khi `JwtService` và cookie issuer dùng chung phát phiên. Profile mới ánh xạ name/email và giới hạn 100 ký tự không cắt surrogate pair theo spec chức năng.

`POST /api/auth/google/link` yêu cầu JWT và CSRF hiện có; lấy owner từ phiên, không lấy từ body và không nhập lại password. Callback LINK kiểm user ID/fingerprint, đọc lại user còn tồn tại và cùng verified email, rồi chỉ thêm identity. Identity của user khác hoặc Google sub khác đang có bị từ chối; cùng identity/owner là idempotent. LINK không phát hay đổi JWT. `GET /api/auth/identities` chỉ trả `googleLinked`, không trả subject hay entity.

Ràng buộc concurrency: unique constraints quyết định cuối cùng. Insert có điều kiện `ON CONFLICT DO NOTHING` tránh lỗi SQL chứa dữ liệu trong race dự kiến; mất race phải rollback trước khi đọc lại trong transaction mới. Không để user mới thiếu identity. LINK khóa hàng user trong transaction nghiệp vụ để ổn định owner/email và tuần tự hóa link cùng user; đây không phải kho giao dịch OAuth. Callback luôn bỏ cookie và chuyển thẳng về trang đích kèm mã result allowlist sạch; lỗi persistence không phát phiên.

## Chống lạm dụng đăng nhập

`register` và `login` phải kèm `turnstileToken`, được backend verify với Cloudflare Siteverify trước khi kiểm tra thông tin đăng nhập. Token chỉ dùng được một lần, hạn 300 giây. Token thiếu, sai, hết hạn hoặc dùng lại trả 400. Không gọi được Siteverify (lỗi mạng, timeout) trả 503 — fail-closed, chưa xác minh thì không xử lý. Khoá lấy từ `TURNSTILE_SECRET`; dev dùng cặp test key của Cloudflare nên vẫn đi đủ luồng.

Thứ tự xử lý mỗi request login/register: hạn mức → xác minh Turnstile → xử lý. Request bị chặn ở bước trước không chạy các bước sau.

Hạn mức đếm trong bộ nhớ theo cửa sổ thời gian; mục hết hạn tự dọn:

- Cặp (email, IP): sai mật khẩu 3 lần trong 5 phút thì chặn cặp đó 5 phút. Mỗi lần sai trả 401 kèm `remainingAttempts`; đang bị chặn trả 429 kèm `Retry-After`.
- Theo IP: 20 lần sai mật khẩu trong 15 phút (mọi email) trả 429 trong 15 phút; quá 5 request register trong 1 giờ trả 429.
- Không có khoá toàn cục theo tài khoản — biết email người khác cũng không chặn được họ đăng nhập.

Đếm theo email đã nhận, kể cả email không tồn tại, để phản hồi không lộ tài khoản nào có thật. Đăng nhập thành công xoá bộ đếm sai mật khẩu của cặp.

IP của client chỉ lấy từ header do proxy tin cậy đặt: prod dùng `CF-Connecting-IP` (edge Cloudflare ghi đè, client không giả được), chạy local dùng `X-Real-IP` do nginx của mình ghi. Không đọc `X-Forwarded-For` — proxy phía trước có thể nối thêm giá trị client tự gửi, tin entry đầu là tự mở đường cho xoay header lách hạn mức.

## Internal token (prod)

Ngoài xác thực người dùng, prod chặn request đi thẳng tới backend — backend chỉ nhận request qua frontend nginx.

nginx thêm header `X-Internal-Token` khi proxy `/api`; backend trả 403 cho request thiếu hoặc sai token. So sánh token constant-time; token không bao giờ được log.

Tầng này chỉ bật ở prod: `app.internal-token` bắt buộc trong `application-prod.yml`, thiếu là không khởi động. Dev không có token nên tầng này tắt.

Đường dẫn miễn trừ duy nhất là `GET /healthz` — trả 200, không cần token, không đụng database; dùng cho health check và giữ ấm. Mọi đường dẫn khác đều cần token.

## Điều luôn đúng

- `sub` của token luôn trỏ tới user còn tồn tại; `/me` đọc user theo `sub`.
- API chỉ trả `UserResponse`, không trả entity.
- Không có session phía server.
- Chỉ xác thực qua cookie `access_token`; request không cookie bị 401 ở tầng authorize.
- Ở prod, request thiếu `X-Internal-Token` hợp lệ bị 403 trước tầng xác thực; chỉ `/healthz` được miễn.
- Login và register chỉ chạy sau khi xác minh Turnstile; thiếu xác minh trả 400 hoặc 503 và không tới bước kiểm tra thông tin.
- Hạn mức không bao giờ khoá cả tài khoản — chặn theo cặp (email, IP) và theo IP.
- Lỗi sai mật khẩu và `remainingAttempts` giống nhau với email tồn tại lẫn không tồn tại.

## Acceptance criteria

- Register hợp lệ trả 200, set cookie HttpOnly, email trong response đã về chữ thường.
- Register email trùng trả 409 ProblemDetail.
- Login sai mật khẩu trả 401 ProblemDetail.
- `GET /me` không cookie trả 401; có cookie hợp lệ trả 200 đúng user.
- POST thiếu CSRF header trả 403.
- Token hết hạn trả 401.
- Ở prod, request tới backend không có `X-Internal-Token` trả 403.
- Ở prod, `GET /healthz` không cần token trả 200.
- Ở prod, request qua nginx (kèm token) xử lý như ở dev.
- Register hoặc login thiếu `turnstileToken` trả 400 ProblemDetail.
- `turnstileToken` sai, hết hạn hoặc dùng lại trả 400.
- Siteverify không phản hồi trả 503; request không được xử lý.
- Sai mật khẩu trả 401 kèm `remainingAttempts`; email không tồn tại và email tồn tại trả cùng shape.
- Sai mật khẩu lần thứ 3 của cùng cặp (email, IP) trong 5 phút làm request kế tiếp của cặp đó trả 429 kèm `Retry-After`; hết cửa sổ thì thử lại được.
- Cặp (email, IP) bị chặn không ảnh hưởng email khác hay IP khác.
- Quá 20 lần sai mật khẩu trong 15 phút từ một IP, hoặc quá 5 request register trong 1 giờ từ một IP, trả 429.
- Đăng nhập đúng xoá bộ đếm sai mật khẩu của cặp.

## Known limitations

Chưa có refresh token, deny-list, frontend Google authentication, 2FA, quên mật khẩu. Quyền chỉ có hai mức `USER`/`ADMIN`: chưa có chia sẻ tài nguyên giữa người dùng, chưa có mức quyền thứ ba, chưa có audit thay đổi quyền. Unlink và đặt/đổi/reset password nằm ngoài feature Google hiện tại. Google consent/browser/proxy production chưa được xác minh bằng flow thật; Google vẫn tắt mặc định.

Chống brute-force dựa trên Turnstile là tuyến chính; hạn mức là lớp phụ. Kẻ có botnet nhiều IP vẫn thử được 3 lần mỗi cặp trước khi bị chặn — chưa có khoá tăng dần hoặc captcha theo ngưỡng toàn cục.

Đăng nhập và đăng ký phụ thuộc Cloudflare (widget ở trình duyệt, Siteverify ở server); Cloudflare không phản hồi thì hai luồng này trả 503.

Hạn mức là state in-memory theo instance — đúng khi chạy một instance; chạy nhiều instance phải chuyển sang Redis/Key Value.
