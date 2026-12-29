---
serve-purpose: Biến môi trường, Spring profile dev/prod và cách chạy backend.
related-docs:
  - docs/infra.md
---

# Backend — Cấu hình

Mọi cấu hình đọc từ biến môi trường. Giá trị mặc định chỉ tồn tại ở profile `dev`; profile `prod` không có mặc định cho giá trị nhạy cảm.

## Biến môi trường

Bảng dưới là danh sách đầy đủ. Cột **Kiểu** là kiểu Spring bind, không phải kiểu chuỗi trong file env: `int` nhận chữ số, `Duration` nhận `30s`/`2m`/`PT30S`, `bool` nhận `true`/`false`, `List<String>` nhận các phần tử cách nhau bởi dấu phẩy.

### Kết nối, xác thực, quyền

| Biến | Kiểu | dev | prod | Ý nghĩa |
| --- | --- | --- | --- | --- |
| `SPRING_PROFILES_ACTIVE` | string | `dev` (`spring.profiles.default`) | `prod` | profile quyết định file cấu hình được đọc |
| `DB_HOST` | string | `localhost` | bắt buộc | host Postgres |
| `DB_PORT` | int | `5432` | bắt buộc | cổng Postgres |
| `DB_NAME` | string | `ganbarou` | bắt buộc | tên database |
| `DB_USER` | string | `ganbarou` | bắt buộc | tài khoản DB |
| `DB_PASSWORD` | string | `ganbarou` | bắt buộc | mật khẩu DB |
| `DB_PARAMS` | string | trống | trống khi DB nội bộ, `?sslmode=require` khi nối Postgres từ xa qua TLS | tham số nối thêm vào URL JDBC |
| `JWT_SECRET` | string | chuỗi dev-only | bắt buộc | khoá ký JWT trong cookie `access_token` |
| `INTERNAL_TOKEN` | string | không đặt → filter tắt | bắt buộc | giá trị header `X-Internal-Token` nginx gửi; thiếu header thì trả 403 |
| `TURNSTILE_SECRET` | string | test secret của Cloudflare | bắt buộc | khoá verify Turnstile |
| `APP_ADMIN_EMAILS` | `List<String>` | trống | danh sách email chủ dự án | email được cấp `role = ADMIN` lúc khởi động; chỉ nâng, không hạ |
| `APP_CLIENT_IP_TRUST_CLOUDFLARE_HEADER` | bool | `false` | `true` | lấy IP thật từ `CF-Connecting-IP` sau tunnel Cloudflare |
| `APP_GOOGLE_ENABLED` | bool | `false` | `false` hoặc `true` | bật Google OAuth |
| `GOOGLE_CLIENT_ID` | string | trống khi Google tắt | bắt buộc khi bật | OAuth Web client ID, audience của ID token |
| `GOOGLE_CLIENT_SECRET` | string | trống khi Google tắt | bắt buộc khi bật | secret chỉ backend dùng để đổi code |
| `GOOGLE_REDIRECT_URI` | string | trống khi Google tắt | bắt buộc khi bật | callback cố định theo môi trường |
| `OAUTH_COOKIE_SECRET` | string (base64) | trống khi Google tắt | bắt buộc khi bật | base64 của 32–256 byte ngẫu nhiên độc lập để ký giao dịch; phải khác `JWT_SECRET` |

Profile `dev` không có property `app.internal-token`, nên `InternalTokenFilter` cho mọi request đi qua và header `X-Internal-Token` mà frontend dev gửi bị bỏ qua. Prod thiếu `INTERNAL_TOKEN` thì placeholder không resolve và context không khởi động.

`docker-compose.prod.yml` không khai `APP_ADMIN_EMAILS` trong `environment:` của service `backend`, nên đặt biến này trong `.env` prod không tới được container. Muốn cấp quyền admin bằng env trên prod phải thêm một dòng vào service `backend` của file compose.

### Cổng nội dung — Spring đọc (`app.content.gate.*`)

| Biến | Kiểu | dev | prod | Ý nghĩa |
| --- | --- | --- | --- | --- |
| `CONTENT_GATE_COMMAND` | string | `node` | `node` | chương trình chạy `check-server.mjs` |
| `CONTENT_GATE_SCRIPT` | path | `../frontend/scripts/content/check-server.mjs` | image đặt `/opt/content-scripts/content/check-server.mjs` | file server của cổng |
| `CONTENT_GATE_SCRIPTS_DIR` | path | `../frontend/scripts/content` | image đặt `/opt/content-scripts/content` | gốc `scripts/content`, truyền xuống tiến trình con |
| `CONTENT_GATE_TIMEOUT` | Duration | `60s` | `60s` | trần một lượt kiểm; quá thì `destroyForcibly()` và trả lỗi |
| `CONTENT_GATE_IDLE` | Duration | `10m` | `10m` | rảnh quá lâu thì tiến trình tự thoát, trả lại ~800 MB |
| `CONTENT_GATE_QUEUE_WAIT` | Duration | `30s` | `30s` | thời gian tối đa một request chờ cổng trước khi nhận 429 |
| `CONTENT_GATE_MAX_WAITING` | int | `8` | `8` | số request đang chạy cộng đang chờ; vượt thì 429 ngay. `1` là tắt hàng đợi; `0` rơi về `8` |

### Cổng nội dung — tiến trình Node đọc

Tiến trình con thừa hưởng env của backend, nên bốn biến đường dẫn dưới đây đặt một lần là tới cả hai bên; dòng cuối là timer của chính tiến trình Node.

| Biến | Kiểu | dev | prod | Ý nghĩa |
| --- | --- | --- | --- | --- |
| `CONTENT_SCRIPTS_DIR` | path | thư mục chứa `check-server.mjs` | image đặt `/opt/content-scripts/content` | gốc `scripts/content` phía Node |
| `CONTENT_JMDICT_GZ` | path | `<scripts>/.cache/JMdict_e.gz` | image đặt `/opt/content-data/JMdict_e.gz` | từ điển cho checker `match` |
| `CONTENT_KANJI_DIR` | path | `../../src/features/dictionary/data` | image đặt `/opt/content-data` | `kanji.json`, `kanji-words.json` cho `kanji-coverage` |
| `CONTENT_FURIGANA_DICT` | path | `<scripts>/.cache/JmdictFurigana.json` | cùng đường dẫn nếu mount file | ruby cho câu sửa tay; file 34 MB không nằm trong image |
| `CONTENT_GATE_IDLE_MS` | int (mili giây) | `600000` | `600000` | timer tự thoát của chính tiến trình Node; Spring không truyền biến này, muốn đổi phải thêm tay vào `environment:` của container |

Đổi biến phải restart backend; không có reload. Thứ tự ưu tiên: biến môi trường > `application-prod.yml` > `application-dev.yml` > `application.yml`. Tên Spring suy từ property: `app.content.gate.queue-wait` ↔ `APP_CONTENT_GATE_QUEUE_WAIT` (`.` và `-` thành `_`, chữ hoa).

Ở prod, `DB_PARAMS` được nối vào cuối URL JDBC. Postgres chạy trong mạng Docker của compose thì để trống; chỉ khi nối tới Postgres từ xa qua TLS mới cần `?sslmode=require`.

Dev dùng cặp test key của Cloudflare (`1x0000000000000000000000000000000AA` — luôn pass) nên chạy local không cần tài khoản Cloudflare; prod dùng secret thật, đặt trong biến môi trường của máy chủ.

`backend/.env.example` là mẫu cho dev; copy thành `backend/.env` khi cần override. Spring tự đọc file này (`spring.config.import: optional:file:.env[.properties]`). Không commit `.env`.

## Profile

Backend tách hai profile:

- `dev` — mặc định khi chạy local: DB localhost, cookie `Secure` tắt, springdoc (Swagger) bật.
- `prod` — DB, `JWT_SECRET` và `INTERNAL_TOKEN` từ env, cookie `Secure` bật, springdoc tắt. Thiếu biến bắt buộc thì không khởi động.

Kích hoạt bằng `SPRING_PROFILES_ACTIVE`. Giá trị chung ở `application.yml`; phần riêng theo môi trường ở `application-dev.yml` và `application-prod.yml`.

## Chạy local

Chạy `docker compose -f docker-compose.dev.yml up -d db` từ repo root, rồi `./mvnw spring-boot:run` trong `backend/`. Backend lắng nghe cổng 8080.

## Google OAuth

Theo `docs/features/google-authentication.md`, Google được tắt mặc định bằng property `app.google.enabled=false`. Dev local bật có chủ đích qua env của compose (`APP_GOOGLE_ENABLED=true` + 4 credentials trong `.env` gốc, xem `.env.example`); test override bằng test properties. Prod bật bằng `APP_GOOGLE_ENABLED=true` kèm đủ 4 giá trị bên dưới. Khi tắt, ứng dụng không yêu cầu OAuth credentials, không khởi tạo client/decoder Google và không mở hai GET authorize/callback công khai.

Khi bật, cấu hình phải có Web client ID Google hợp lệ, client secret không rỗng, callback exact match và key HMAC riêng. Callback dev là `http://localhost:5173/api/auth/google/callback`, qua Vite proxy; prod là `https://heyganba.site/api/auth/google/callback` với cookie Secure. Không dùng URL backend công khai hoặc callback localhost cổng 8080. Đăng ký chính xác URI tương ứng trên Google Cloud Console của từng môi trường; không cấu hình credentials thật trong repo hoặc test tự động.

`OAUTH_COOKIE_SECRET` được sinh bằng CSPRNG, encode base64, không lấy từ JWT secret hoặc Google client secret. Giữ cùng key giữa các instance/restart; xoay key khiến giao dịch đang chờ phải bắt đầu lại. Chương trình kiểm độ dài/encoding và không dùng chung secret; kiểm tra entropy thuộc bước sinh key. Endpoint authorization/token/JWK Google cố định từ metadata tin cậy, không nhận từ request hoặc biến môi trường khác.

Ràng buộc: bật cấu hình thiếu/sai phải fail startup với lỗi không chứa giá trị secret; tắt Google không ảnh hưởng password auth. HMAC không mã hóa payload và không tạo ledger chống replay phía server. Callback LOGIN chỉ phát JWT sau identity resolution và transaction thành công; callback LINK giữ phiên khởi tạo, không auto-link theo email.

Trước khi triển khai flow hoàn chỉnh phải kiểm browser top-level callback, cookie host-only/SameSite, canonical origin, internal-token gate và logging của nginx, Cloudflare/APM. Template nginx che query/Referer trong access log và bỏ log callback (kể cả lỗi upstream); tầng edge bên ngoài repo vẫn cần được kiểm riêng, không suy rằng đã được cấu hình.

DEBUG ứng dụng được kiểm thử với form OAuth hiển thị `[REDACTED]` và query OAuth bị che ở view dùng cho framework log; giá trị gửi Google và parameter map cho handler vẫn nguyên vẹn. Response URL của POST link cũng phải có `toString` không lộ OAuth query. Không bật HTTP wire logging, TRACE/request-details riêng hoặc ghi Cookie/Set-Cookie, token response vào telemetry. Test tự động chỉ dùng secret/token/key giả lập; các kiểm tra log local không chứng minh proxy/APM hoặc override logging bên ngoài đã an toàn.
