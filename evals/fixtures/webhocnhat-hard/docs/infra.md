---
serve-purpose: Mô hình hạ tầng, hai môi trường dev và prod, cách deploy và các hạn chế đã biết.
related-docs:
  - backend/docs/configuration.md
  - frontend/docs/configuration.md
  - docs/roadmap.md
---

# Infra

## Mô hình

Dự án có hai môi trường dùng chung code, khác nhau ở cấu hình:

- **dev** — chạy local-first bằng Docker Compose (Postgres trong container), chạy native để hot reload.
- **prod** — self-host bằng Docker Compose trên một máy tự quản.

Tài liệu này mô tả mô hình, không ràng buộc nhà cung cấp: máy đó là VPS, máy chủ riêng hay máy đặt tại nhà đều dùng cùng một cách. Cái quyết định đúng/sai là các ràng buộc và invariants bên dưới, không phải tên nhà cung cấp.

Backend tách Spring profile `dev`/`prod`; compose tách `docker-compose.dev.yml` và `docker-compose.prod.yml`. Cả hai môi trường giữ nguyên một mô hình: same-origin một domain.

## Forge

Mã nguồn, issue và PR nằm trên Forgejo tự host tại `https://thach-server.tail9c0271.ts.net/leviathanst/ganbarou`. Bản trên GitHub chỉ còn là archive read-only: không nhận push, không mở issue mới, không chạy CI.

Registry container của Forgejo giữ image deploy: `thach-server.tail9c0271.ts.net/leviathanst/ganbarou-backend` và `-frontend`.

## Kiến trúc deploy

Prod gồm ba thành phần trên cùng một máy:

- **frontend** — nginx phục vụ SPA tĩnh và proxy `/api` sang backend. Đây là origin duy nhất trình duyệt thấy.
- **backend** — Spring Boot, chỉ nằm trong mạng Docker của compose, không publish cổng ra host.
- **database** — Postgres, cùng mạng Docker với backend.

Same-origin là ràng buộc cốt lõi. Auth dùng JWT trong cookie, nên cùng origin giữ cookie first-party, `SameSite=Lax` hoạt động đúng và không cần CORS. Tách domain — frontend và backend ở hai origin khác nhau — sẽ kéo theo `SameSite=None; Secure`, CORS credentials và nhiều chỗ cấu hình sai hơn.

Frontend gọi API bằng đường dẫn tương đối `/api/...`: `shared/api/client.ts` đọc `VITE_API_BASE_URL` (để trống ở prod) rồi ghép vào path. Request API vì thế luôn đi tới origin đang phục vụ trang. nginx nhận `/api/` và chuyển tiếp qua mạng Docker nội bộ tới backend (`http://backend:8080`), không qua internet. Proxy này là ràng buộc, không phải lựa chọn: nó vừa giữ same-origin, vừa là đường duy nhất tới backend vốn không công khai.

Backend chặn request đi thẳng: nginx gửi kèm header `X-Internal-Token`, backend trả 403 cho request thiếu token; chỉ `/healthz` được miễn (`backend/docs/authentication.md`).

TLS kết thúc ở tầng trước app — reverse proxy hoặc tunnel phía trước nginx. App chỉ thấy HTTP nội bộ. Cookie `Secure` của prod đặt bằng hằng trong profile `prod` (`application-prod.yml`), không suy từ `X-Forwarded-Proto`, nên vẫn đúng khi origin là HTTP sau TLS.

## Yêu cầu môi trường host

Máy chạy prod phải thoả các ràng buộc sau; không phụ thuộc nhà cung cấp cụ thể:

- Có Docker Engine và plugin `docker compose`.
- Origin công khai tiếp cận được từ internet, với TLS kết thúc ở tầng trước app. Máy không có IP public phải đưa app ra ngoài qua tunnel hoặc cơ chế tương đương; không giả định mở được cổng trên router nhà mạng.
- Có volume bền vững cho dữ liệu Postgres, sống qua restart và recreate container.
- Đủ CPU, RAM và đĩa cho JVM, Postgres và nginx, và chạy được tiến trình dài hạn 24/7.
- Chạy được một Forgejo Actions self-hosted runner (kết nối ra ngoài, không cần mở cổng).

## Cấu hình và bí mật

Prod lấy mọi giá trị nhạy cảm từ biến môi trường, không có giá trị mặc định trong repo. Thiếu `JWT_SECRET`, `TURNSTILE_SECRET` hoặc biến DB thì backend không khởi động — không có đường lùi về giá trị dev.

Biến prod bắt buộc: `SPRING_PROFILES_ACTIVE=prod`, `JWT_SECRET`, `INTERNAL_TOKEN`, `TURNSTILE_SECRET`, `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASSWORD`. Khi Postgres chạy trong mạng Docker của compose, `DB_PARAMS` để trống; chỉ khi nối tới Postgres từ xa qua TLS mới cần `?sslmode=require`.

Biến của từng service nằm trong docs của module đọc nó: backend ở `backend/docs/configuration.md` §Biến môi trường, frontend ở `frontend/docs/configuration.md` §Biến môi trường (gồm cả biến build-time và biến nginx đọc lúc start).

Biến chỉ thuộc tầng deploy — compose và CI đọc, không service nào đọc:

| Biến | Kiểu | Mặc định | Bắt buộc ở | Dùng cho |
| --- | --- | --- | --- | --- |
| `POSTGRES_DB` | string | dev `ganbarou` | prod | tên database khởi tạo service `db`; backend đọc lại qua `DB_NAME` |
| `POSTGRES_USER` | string | dev `ganbarou` | prod | tài khoản service `db`; backend đọc lại qua `DB_USER` |
| `POSTGRES_PASSWORD` | string | dev `ganbarou` | prod | mật khẩu service `db`; backend đọc lại qua `DB_PASSWORD` |
| `DB_HOST_PORT` | int | `5433` | không | cổng host map ra Postgres dev |
| `BACKEND_HOST_PORT` | int | `8081` | không | cổng host map ra backend dev |
| `FRONTEND_HOST_PORT` | int | `5174` | không | cổng host map ra frontend dev |
| `REGISTRY_HOST` | string | — | prod, CI | host registry Forgejo giữ image |
| `IMAGE_TAG` | string (commit SHA) | — | prod | tag image `backend` và `frontend` |
| `DEPLOY_PATH` | path | — | job `deploy` | bản clone thường trực trên máy prod |
| `REGISTRY_TOKEN` | secret | — | CI | login registry trước khi push/pull |
| `DEPLOY_TOKEN` | secret | — | CI | fetch bản clone qua HTTPS |

Đổi biến phải restart container; riêng `VITE_*` phải build lại image vì giá trị đóng vào bundle lúc `vite build`.

File `.env.*` bị ignore; chỉ mẫu `*.example` được commit.

## Compose

`docker-compose.dev.yml` là hạ tầng dev: mặc định chỉ Postgres, các profile `backend`, `frontend`, `app` bật thêm container khi cần kiểm tra full stack. Secret có giá trị mặc định để chạy ngay.

`docker-compose.prod.yml` là đường deploy prod: secret bắt buộc từ env, không fallback; không publish cổng DB lẫn backend ra host; `restart: unless-stopped`. TLS do tầng trước lo; file này không cấu hình TLS.

Prod không build trên host: `backend` và `frontend` là image pull từ registry Forgejo, tag theo commit. Biến bắt buộc thêm: `REGISTRY_HOST` và `IMAGE_TAG`; `docker login` registry đứng trước `compose pull`. Dev vẫn build từ source trong `docker-compose.dev.yml`; hai file không chia sẻ image.

## Deploy

CD chạy bằng Forgejo Actions trên một runner tự host cài ngay trên máy prod, label `ganbarou`. Runner kết nối ra ngoài tới Forgejo, nên máy không cần IP công khai và không phải mở cổng.

Deploy nằm chung workflow với CI (`.forgejo/workflows/ci.yml`) vì Forgejo Actions không có trigger `workflow_run`. Bốn job nối nhau bằng `needs`:

- `backend`, `frontend` — kiểm tra như mục CI.
- `publish` — dựng image từ `backend/Dockerfile` và `frontend/Dockerfile`, push lên registry Forgejo với tag commit SHA và tag `latest`. Chỉ chạy trên push vào `main`.

Image backend đặt sẵn bốn biến đường dẫn cho cổng (`backend/Dockerfile:51`): `CONTENT_GATE_SCRIPT`, `CONTENT_GATE_SCRIPTS_DIR` cho Spring, `CONTENT_JMDICT_GZ`, `CONTENT_KANJI_DIR` cho tiến trình Node. Không có chúng thì Spring rơi về đường dẫn dev `../frontend/...`, tiến trình con chết ngay và mọi lần kiểm trả **502 Broken pipe** — đúng lỗi gặp khi dựng image lần đầu. Thời gian và hàng đợi của cổng đổi bằng biến `CONTENT_GATE_*`; danh sách ở `backend/docs/configuration.md` §Biến môi trường.

Image backend build từ **gốc repo**, không phải `backend/`: nó mang theo bộ kiểm chạy bằng Node (`frontend/scripts/content`), gói phụ thuộc của bộ kiểm và dữ liệu tham chiếu. `npm ci` và tải `JMdict_e.gz` xảy ra trong image build, nên máy CI cần mạng; context bị chặn bằng `.dockerignore` ở gốc (bỏ `node_modules`, `.cache`, `out`, `dist`). Image tăng khoảng 110 MB. Từ điển furigana (`JmdictFurigana.json`, 34 MB) **không** nằm trong image — câu sửa tay vẫn có ruby, lấy từ cách đọc kuromoji; muốn chất lượng như pipeline thì mount file và đặt `CONTENT_FURIGANA_DICT`.
- `deploy` — cập nhật bản clone thường trực về `origin/main`, `docker compose pull`, `up -d`, rồi poll `http://127.0.0.1/healthz` tới 200. Quá 120 giây không lên thì job đỏ và in `ps` kèm log backend.

`deploy` thao tác trên **bản clone thường trực**, không checkout repo, nên `.env` (không tracked) và volume compose nằm đúng chỗ. Đường dẫn bản clone là biến `DEPLOY_PATH`; thiếu biến thì job dừng trước khi đụng gì.

Hai job sau chỉ chạy khi sự kiện là push vào `main`. Workflow của PR dừng ở kiểm tra, và job deploy không bao giờ chạy code của PR.

Rollback: tag image là commit SHA, nên quay lại bằng cách đặt `IMAGE_TAG` trong `.env` về SHA cũ rồi `docker compose -f docker-compose.prod.yml up -d`. Không có rollback tự động.

Secret và biến của repo: `REGISTRY_TOKEN` (secret, login registry), `DEPLOY_TOKEN` (secret, fetch bản clone qua HTTPS), `REGISTRY_HOST`, `REGISTRY_USER`, `DEPLOY_PATH` (biến thường).

## Dữ liệu và bền vững

Dữ liệu người dùng nằm trong Postgres, ở volume của compose. Đĩa cục bộ của máy chạy **không phải** là bản sao lưu: phải dump định kỳ ra ngoài máy đó. Máy hỏng, ổ hỏng hay mất điện là mất dữ liệu nếu chỉ có một bản trên máy.

## CI

Forgejo Actions chạy trên mọi PR vào `main` và mọi push lên `main` (`.forgejo/workflows/ci.yml`):

- backend — `./mvnw -B test` trong `backend/`; Testcontainers dùng docker socket mà runner mount sẵn vào job.
- frontend — `npm ci`, lint, test, build trong `frontend/` (build gồm typecheck).

Job chạy trong image CI `ganbarou-ci:latest` do label `ganbarou` ghim: Node 24, Temurin JDK 21 và Docker CLI, khớp version trong Dockerfile của từng service. Không dùng `actions/setup-*` — image đã có toolchain sẵn, bớt một nguồn lệch version.

Image được build từ `.forgejo/ci/Dockerfile` trên máy runner; runner chỉ ghim tag, không build lại mỗi lượt:

```bash
git clone <repo> && cd ganbarou
docker build -t ganbarou-ci:latest .forgejo/ci
```

Mất image thì mọi job dừng trước bước checkout với `pull access denied for ganbarou-ci` — không phải lỗi code. Build lại bằng lệnh trên là hết.

Runner chạy trên chính máy prod, 4 core chia cho container prod, Forgejo, runner và các stack khác. Container job vì thế bị giới hạn `--cpus=2`, đặt trong `container.options` của `data/config.yaml` trong runner (`/home/traidep/forgejo-runner-ganbarou/data/config.yaml` trên máy hiện tại). Không giới hạn thì một lượt backend test đẩy load average lên hơn 60 và SSH vào máy timeout. Bộ nhớ thì **không** giới hạn: JVM, Maven và tiến trình checker Node cần hơn 2 GB, siết quá sẽ làm test đỏ ngẫu nhiên. Container Testcontainers do docker socket của host tạo, nằm ngoài cgroup của job, nên không chịu giới hạn này.

Bật required check cho `main` là cấu hình trên Forgejo (Settings → Branches), không nằm trong repo. Forgejo Actions chỉ đọc `.forgejo/workflows`, bỏ qua `permissions:`, và không có trigger `workflow_run`.

## Security headers

nginx gắn bộ header bảo mật cho response tĩnh (HTML, asset). Response `/api` là JSON và giữ các header mặc định của Spring Security — nginx không gắn thêm để tránh trùng.

- `Content-Security-Policy` — danh sách nguồn được phép:
  - `default-src 'self'`, `script-src 'self' https://challenges.cloudflare.com`
  - `style-src 'self' 'unsafe-inline' https://fonts.googleapis.com`
  - `font-src 'self' https://fonts.gstatic.com`
  - `img-src 'self' data:`, `media-src 'self'`
  - `connect-src 'self' https://challenges.cloudflare.com`
  - `frame-src https://challenges.cloudflare.com` — widget Turnstile chạy trong iframe
  - `frame-ancestors 'none'`, `base-uri 'self'`, `form-action 'self'`
- `X-Content-Type-Options: nosniff`
- `Referrer-Policy: strict-origin-when-cross-origin`
- `Permissions-Policy: camera=(), microphone=(), geolocation=()`
- `Strict-Transport-Security: max-age=31536000` — chỉ có hiệu lực trên HTTPS (prod)

`'unsafe-inline'` ở `style-src` là yêu cầu của React khi gán style động; `challenges.cloudflare.com` là ngoại lệ cho Turnstile, hai domain Google là ngoại lệ cho web font. Bỏ ngoại lệ Google khi self-host font.

## Sau deploy (smoke test)

Chạy trên URL thật sau mỗi lần deploy prod — mục đích bắt lỗi cấu hình môi trường, không thay test tự động:

1. `GET /healthz` trả 200 `ok`.
2. Trang chủ load, console không có lỗi đỏ, font hiển thị (CSP không chặn nhầm).
3. Đăng ký tài khoản mới: widget Turnstile hiện, thành công thì vào thẳng `/`.
4. Đăng nhập lại: cookie `access_token` có cờ `Secure`; F5 giữ phiên.
5. Sai mật khẩu 3 lần: lần 1–2 thấy "còn N lần thử", lần 3 thấy 429 kèm thời gian chờ.
6. Mở vài màn kana (bảng, gõ, viết); F5 trực tiếp trên `/kana` vẫn load (deep link không dính 403).
7. `curl -I` trang chủ thấy đủ bộ header bảo mật.
8. Backend không tiếp cận được từ internet: không có cổng publish, không có route công khai; request tới backend chỉ đi qua proxy `/api` của nginx.
9. Gửi một góp ý qua modal; kiểm bản ghi trong Postgres bằng SQL.

## Known limitations

- Prod chạy trên một máy: máy tắt, ngủ, mất điện hay mất mạng là web chết. Không có HA, không có đường lùi tự động.
- Dữ liệu chỉ nằm trên đĩa máy chạy trừ khi có dump định kỳ ra ngoài; đĩa cục bộ không phải bản sao lưu.
- Origin phụ thuộc đường mạng tới tầng edge (băng thông upload, tunnel); mất kết nối là gián đoạn.
- Filesystem container là ephemeral; dữ liệu bền vững phải nằm ở volume Postgres, upload file phải dùng object storage.
- Chưa có môi trường staging; deploy đi thẳng lên prod.
- XSS vẫn là rủi ro số một của mô hình cookie; CSP ở mục Security headers đã bật để giảm thiệt hại. Khi làm nội dung người dùng tạo (bộ, bài đọc), phải sanitize trước khi render và tránh `dangerouslySetInnerHTML`.
- Đăng nhập và đăng ký phụ thuộc Cloudflare Turnstile (widget ở trình duyệt, Siteverify ở server); Cloudflare trục trặc thì hai luồng trả 503.
- Web font tải từ Google Fonts — phụ thuộc bên thứ ba; self-host được, khi đó bỏ ngoại lệ trong CSP.
- Nhiều nhà cung cấp chặn cổng SMTP ra ngoài (25/465/587); gửi email phải dùng API HTTP.
- Issue, PR và comment migrate từ GitHub hiển thị tác giả `Ghost`: Forgejo không map tài khoản nguồn sang tài khoản đích, và không có API sửa lại.
- Forgejo Actions chỉ tương thích một phần với GitHub Actions: `permissions:` bị bỏ qua, một số key trong context `github` không tồn tại, image mặc định khác image `ubuntu` của GitHub.
