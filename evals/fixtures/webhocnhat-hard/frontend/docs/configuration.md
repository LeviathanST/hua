---
serve-purpose: Biến môi trường, proxy dev và các lệnh chạy frontend.
---

# Frontend — Cấu hình

## Biến môi trường

Bảng dưới là danh sách đầy đủ. Cột **Kiểu** là kiểu giá trị, không phải kiểu chuỗi trong file env.

### Build-time — Vite đóng vào bundle

| Biến | Kiểu | Mặc định | Ý nghĩa |
| --- | --- | --- | --- |
| `VITE_API_BASE_URL` | string | trống | tiền tố API; dev và prod đều để trống vì request đi tới `/api` tương đối |
| `VITE_API_PROXY_TARGET` | URL | `http://localhost:8080` | đích proxy `/api` của dev server; backend trong Docker compose map ở `http://localhost:8081` |
| `VITE_TURNSTILE_SITE_KEY` | string | dev và máy local: test key `1x00000000000000000000AA`; build prod: key thật trong `useTurnstile.ts` | ghi đè site key của widget Turnstile |

Đổi ba biến này phải build lại image: giá trị đã nằm trong bundle, restart container không có tác dụng. Ở prod `VITE_API_BASE_URL` để trống — nginx phục vụ cùng origin, nên không cần biến riêng cho production.

### Container — nginx đọc lúc start

| Biến | Kiểu | Mặc định | Ý nghĩa |
| --- | --- | --- | --- |
| `BACKEND_URL` | URL | `http://backend:8080` | đích `proxy_pass` của `/api` |
| `INTERNAL_TOKEN` | string | — | header `X-Internal-Token`; phải trùng biến cùng tên của backend |
| `RESOLVER` | IP | `127.0.0.11` | DNS nội bộ Docker để `proxy_pass` phân giải tên service |

### Script pipeline — `scripts/content`, chỉ dev

| Biến | Kiểu | Mặc định | Ý nghĩa |
| --- | --- | --- | --- |
| `CONTENT_HOME` | path | `<repo>/.content` | gốc snapshot `vocab.json` và manifest cụm; ngoài git |
| `VOCAB_PATH` | path | `<CONTENT_HOME>/vocab.json` | snapshot kho để chạy pipeline và checker ngoài backend |
| `AGY_MODEL` | string | `gemini-3.8-flash-medium` | model cho các script gọi agent |
| `AGY_GROUP_SIZE` | int | `8` | số mục mỗi nhóm trong `review-confusables-agy.mjs` |
| `AGY_CHUNK` | int | `15` | số mục mỗi lần gọi trong `review-content-agy.mjs` |
| `AGY_CONCURRENCY` | int | `3` | số lần gọi song song |
| `AGY_KEEP_PERMISSIONS` | bool | không đặt | đặt là giữ quyền của agent; không đặt thì thêm `--dangerously-skip-permissions` |
| `PICK_BATCH` | int | `6` | số mục mỗi lượt của `pick-advanced.mjs` |
| `JLPT_BATCH` | int | `8` | số mục mỗi lượt của `research-jlpt-levels.mjs` |
| `GAP_BATCH` | int | `10` | số mục mỗi lượt của `pick-gap-words.mjs` |

Biến của cổng nội dung (`CONTENT_GATE_*`, `CONTENT_JMDICT_GZ`, `CONTENT_KANJI_DIR`, `CONTENT_FURIGANA_DICT`) do backend đặt khi spawn tiến trình; xem `backend/docs/configuration.md` §Biến môi trường.

`frontend/.env.example` là mẫu; copy thành `frontend/.env` khi cần override. Không commit `.env`.

Site key của Turnstile là giá trị công khai, khai trong mã nguồn frontend; khi chạy dev dùng test sitekey (`1x00000000000000000000AA`), build production dùng site key thật.

Dev chạy `npm run dev` ở cổng 5173; Vite proxy `/api` sang đích ở trên, nên không có CORS và cookie là first-party. Build bằng `npm run build` (`tsc -b && vite build`), xem trước bằng `npm run preview` (cũng có proxy), lint bằng `npm run lint` (oxlint, đã ignore `.opencode/` và `dist/`), test bằng `npm test` (Vitest).

Prod: nginx proxy `/api` sang backend qua mạng Docker nội bộ bằng HTTP thường (`proxy_pass` tới `http://backend:8080`) — xem `frontend/nginx.conf.template`. `proxy_ssl_server_name` để dạng comment, chỉ bật khi `BACKEND_URL` là HTTPS; với upstream HTTP nội bộ nó không có tác dụng. nginx cũng gửi `X-Internal-Token` (biến `INTERNAL_TOKEN`) để backend nhận request. Deep link của SPA rơi về `index.html` bằng `try_files $uri /index.html` — cố ý không có nhánh `$uri/`, vì nhánh đó khớp thư mục tĩnh trùng tên route (ví dụ `/kana` với thư mục `kana/`) rồi trả 403.

## Known limitations

Google callback `/api/auth/google/callback` tiếp tục dùng proxy `/api` với cùng internal token. Access log nginx dùng path không có query/Referer; callback tắt cả access/error log để lỗi upstream không ghi code/state. Cần kiểm lại Cloudflare/APM trước mở flow thật; repo không kiểm soát logging của các tầng đó. Không thêm frontend OAuth credentials hoặc mở CSP để fetch Google.

Chưa có analytics hay Sentry.
