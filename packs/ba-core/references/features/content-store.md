---
serve-purpose: Nội dung từ vựng sống ở đâu, ai sửa được, cổng kiểm chạy ở đâu, và prod đọc nội dung từ đâu.
status: implemented
decided-by: chủ dự án
decided-on: 2026-11-25
updated-on: 2026-12-17
implementation: code đã merge trên main; không cờ riêng; migration V11__content_store.sql tới V20__content_hide_and_delete.sql; chạy dev local và prod
verification: 2026-12-17; ./mvnw -B test (381 pass, 0 fail, 0 error, 2 skipped); npm run lint (exit 0), npm test (389 pass, 53 file), npm run build (pass); AC-1..AC-35 met; local dev, Testcontainers Postgres 17, jsdom
related-docs:
  - docs/content.md
  - docs/features/admin.md
  - docs/features/content-status.md
  - frontend/docs/content-pipeline.md
  - backend/docs/admin.md
---

# Feature: Kho nội dung

## Mục tiêu

Sửa một chữ trong nội dung từ vựng hiện phải commit, push, build, deploy. File `vocab.json` nặng 3,1 MB; mở bằng editor để sửa một dòng là thao tác sai.

Chức năng này đổi cách lưu: nội dung thành **dữ liệu của server**, frontend chỉ là giao diện. Người soạn nội dung nhập một file JSON qua khu quản trị; server tạo `content_import_run` ở `pending`, đưa từng mục vào `content_item_staging`, giữ bản nộp đã chuẩn hoá trong `content_import_run.source` (gzip), và chỉ ghi `content_item` khi có người **duyệt**.

Cho ai: chủ dự án, người soạn và duyệt nội dung. **Người học không thấy gì đổi**; không nhãn, không trạng thái, không tốc độ khác.

## Phạm vi

Trong phạm vi:

- Bảng `content_item` giữ nội dung từ vựng; prod đọc qua API.
- Nhập bằng file qua khu quản trị: chạy cổng, xem báo cáo, duyệt hoặc bỏ. Mục trong kho sửa bằng form một mục; form cũng tạo một lượt nhập một mục và đi qua cổng, không có đường ghi tắt.
- Cổng kiểm chạy trong backend, cùng code với pipeline.
- Audit trước/sau mỗi lần ghi; thay cho `git log`. Trang sửa mục hiện lịch sử đó: lần nào, ai, do lượt nhập nào, trường nào đổi từ gì sang gì.
- Hash nội dung do server tính; mức rà so với hash đó.

Ngoài phạm vi:

- **Kanji, bộ thủ, kanji-words vẫn là file.** Chúng sinh hàng loạt, gần như không ai sửa tay; đưa vào DB là nhân đôi bề mặt mà không thêm giá trị.
- **Offline.** Không nằm trong phạm vi; app cần mạng để tải nội dung.
- **Sửa hàng loạt.** Chỉ sửa từng mục bằng form; không có bảng sửa nhiều mục một lúc.
- **Mức rà nội dung.** Đã có spec riêng (`content-status.md`); tài liệu này chỉ đổi nguồn hash.

## Quyết định nền

1. **DB là nguồn sự thật.** Repo chỉ còn giữ fixture cho test, không phải bản gốc.
2. **Prod đọc API, không đọc bundle.** Đây là mô hình CMS; cái giá là app cần mạng để tải nội dung.
3. **Cổng ở backend, không ở build.** Bỏ bước build nghĩa là bỏ luôn chỗ duy nhất chạy 12 checker; nếu cổng không vào endpoint ghi thì nó không chạy ở đâu cả.
4. **Cụm là đơn vị nhập, không phải thuộc tính của mục.** Không có `cluster_id` trong DB. File nhập là một lô; một mục có thể đến từ bất kỳ lô nào.
5. **Hash do server tính.** Client gửi hash thì hash vô nghĩa: nó khai được bất cứ thứ gì.
6. **Cổng tự động, duyệt bằng người, theo từng mục.** Checker xanh là điều kiện cần, không phải điều kiện đủ. Mục đã qua cổng nằm ở trạng thái chờ; mục đỏ không chặn mục xanh.

## Mô hình dữ liệu

### `content_item`

| Cột | Kiểu | Ghi chú |
| --- | --- | --- |
| `item_id` | varchar(64) | khoá chính; `item_id` của nội dung |
| `data` | jsonb | nguyên một `VocabItem` |
| `hash_content` | varchar(64) | hash phần người duyệt đọc, tính lúc ghi |
| `hash_examples` | varchar(64) | hash phần câu ví dụ, tính lúc ghi |
| `updated_at` | timestamptz | |
| `updated_by` | bigint | FK `users`, `on delete set null` |
| `hidden_at` | timestamptz | null = đang hiện; có giá trị = đã ẩn |
| `hidden_by` | bigint | FK `users`, `on delete set null` |

Giữ nguyên khối trong một cột `jsonb`, không tách cột theo trường: hình dạng nội dung do `VocabItem` ở frontend định nghĩa, thêm trường không được là một migration. Ràng buộc hình dạng thuộc về cổng, không thuộc về DB.

Hai cột hash nằm ở đây; không sinh file hash lúc build; để trang quản trị so trực tiếp: `content_review.hash_content` (hash lúc người đọc xác nhận) khác `content_item.hash_content` (hash hiện tại) nghĩa là nội dung đã đổi sau khi rà.

### `content_import_run`

Một dòng cho mỗi lần **tải file lên**, đi qua bốn trạng thái:

| Trạng thái | Nghĩa | Chuyển tiếp |
| --- | --- | --- |
| `failed` | cổng không chạy xong (treo, thoát lỗi, báo cáo cụt); không mục nào được giữ | kết thúc |
| `pending` | cổng xanh; còn mục trong `content_item_staging` chờ duyệt | → `applied` hoặc `rejected` |
| `applied` | staging đã rỗng; mọi mục được phép áp đều đã áp | kết thúc |
| `rejected` | phần còn lại bị bỏ; staging đã xoá | kết thúc |

Duyệt một phần giữ lượt ở `pending`: mục `ok` được áp và rời staging, mục `failed` và `blocked` ở lại cho lần sửa sau. Lượt chỉ sang `applied` khi staging rỗng.

Đây là bản ghi duy nhất của một lượt nhập, để trả lời "lần trước nó có trục trặc không" sau khi tab đã đóng.

| Cột | Kiểu | Ghi chú |
| --- | --- | --- |
| `id` | bigint identity | |
| `filename` | varchar(255) | |
| `sha256` | varchar(64) | sha256 của mảng items đã serialize (canonical JSON), không phải byte file gốc |
| `item_count` | int | số mục trong file |
| `checked_count` | int | số mục cổng báo đã kiểm |
| `error_count` | int | |
| `warning_count` | int | |
| `created_count` | int | số mục mới **đã áp**, 0 khi `failed`; dự kiến nằm ở `willCreate` |
| `updated_count` | int | số mục **đã ghi đè**, 0 khi `failed`; dự kiến nằm ở `willUpdate` |
| `status` | varchar(16) | `failed` \| `pending` \| `applied` \| `rejected` |
| `failure` | varchar(2000) | mã lỗi + đoạn cuối stderr; `null` khi không phải `failed` |
| `duration_ms` | int | |
| `errors`, `collisions` | jsonb | báo cáo cổng, xem §Giám sát |
| `metrics` | jsonb | số đo lượt chạy (V15): thời gian, từng checker, RSS, heap |
| `applied_at`, `applied_by` | timestamptz, bigint FK `users` | người duyệt gần nhất (V18); `imported_by` là người nộp file |
| `source` | bytea | mảng items đã serialize, nén gzip; `null` khi lượt đã kết thúc |
| `imported_at` | timestamptz | |
| `imported_by` | bigint FK `users` | |

### `source`: bản nộp nằm trên server

`content_import_run.source` là cột `bytea` trong Postgres, **trên server**, chứa mảng `items` đã parse và serialize lại thành JSON chuẩn hoá, nén gzip. Đây **không phải byte của file người dùng chọn**: trình duyệt đọc file, gửi `items`; file gốc vẫn nằm trên máy người nộp.

Cột chỉ có giá trị khi lượt còn sống:

| Trạng thái | `source` |
| --- | --- |
| `pending` | giữ; người duyệt (có thể ở máy khác) tải lại bản đã nộp để đối chiếu |
| `failed` | giữ; lượt `failed` không có staging, đây là bằng chứng duy nhất về cái đã nộp |
| `applied`, `rejected` | **xoá** |

Lý do xoá: khi lượt đã kết thúc, bản ghi thật là `content_item_change`; before/after từng mục. Bản nộp không thêm gì cho câu hỏi "cái gì đã đổi", và giữ mãi thì mỗi lần nhập là 0,6 MB nằm trong `pg_dump`.

`GET /api/admin/content/imports/{id}/source` trả **bản nộp đó** (gzip JSON), kiểu `application/gzip`; không phải file gốc.

Lượt thất bại vẫn để lại một dòng. Đó là chỗ **duy nhất** được ghi khi cổng đỏ; quy tắc "cổng đỏ thì không ghi gì" nói về **nội dung**: không dòng nào trong `content_item` hay `content_item_change`. Bản ghi lượt chạy là dữ liệu vận hành, cùng loại với `feedback`.

### `content_item_staging`

Nội dung đã qua cổng nhưng chưa được duyệt. Xoá sạch khi lượt chạy sang `applied` hoặc `rejected`.

| Cột | Kiểu | Ghi chú |
| --- | --- | --- |
| `run_id` | bigint FK `content_import_run` | `on delete cascade` |
| `item_id` | varchar(64) | khoá chính cùng `run_id` |
| `data` | jsonb | nguyên một `VocabItem` |
| `hash_content` | varchar(64) | tính lúc chạy cổng |
| `hash_examples` | varchar(64) | tính lúc chạy cổng |
| `gate_status` | varchar(16) | `ok` \| `failed` \| `blocked` \| `duplicate` (V12) |
| `acknowledged_at`, `acknowledged_by` | timestamptz, bigint FK `users` | người xác nhận `duplicate` (V16) |
| `before_hash` | varchar(64) | `hash_content` của mục đang có trong DB lúc tải lên; `null` nếu mục mới |

`before_hash` là khoá lạc quan: lúc duyệt, nếu `content_item.hash_content` hiện tại khác giá trị này thì có người đã sửa mục đó trong lúc chờ. Mục đó **bị bỏ qua và ở lại staging**, các mục khác vẫn áp; không ghi đè trong im lặng, và cũng không chặn cả lô vì một mục.

### `content_item_change`

Một dòng cho mỗi mục bị đổi trong một lần nhập thành công. Chỉ thêm, không sửa, không xoá.

| Cột | Kiểu |
| --- | --- |
| `id` | bigint identity |
| `item_id` | varchar(64) |
| `import_id` | bigint FK `content_import_run` |
| `before` | jsonb; `null` khi mục mới |
| `after` | jsonb |
| `changed_at` | timestamptz |
| `changed_by` | bigint FK `users` |

Mỗi mục `ok` được áp ghi một dòng, **kể cả khi nội dung trùng bản cũ**; dòng mang `before`/`after` để so. Duyệt một phần cũng ghi dòng cho từng mục được áp.

### `content_review`

Đã có (`backend/docs/admin.md` §Trạng thái nội dung). **Schema không đổi.** Đổi một điểm: hash do server điền từ `content_item`, không nhận từ client. Request đặt mức rà chỉ còn `{ review, reason? }`.

## Luồng

1. Soạn file JSON: `{ "items": [ … VocabItem … ] }`.
2. Gửi lên → `POST /api/admin/content/imports`. Cổng chạy ngay trên server, khoảng 2 giây; trang không có bước "kiểm trước" riêng; một hành động, một kết quả.
   - Cổng không chạy xong → 502, ghi một dòng `failed`, không giữ mục nào.
   - Cổng chạy xong → 201, ghi một dòng `pending`, đưa **mọi** mục vào `content_item_staging` kèm trạng thái riêng `ok` / `failed` / `blocked`. Mục sai cổng không chặn mục sạch; nó chỉ không được áp.

`validate` vẫn tồn tại nhưng dùng cho **sửa một mục** (nút Kiểm trong trang sửa) và cho CLI; luồng nhập cả file không đi qua nó, vì cổng chạy hai lần là hai lần trả 2 giây mà không thêm thông tin.
3b. Mục nào sai thì sửa ngay trong lượt: `PUT /imports/{id}/items/{itemId}` chạy cổng trên đúng mục đó rồi thay bản cũ; xác nhận trùng (nếu có) mất hiệu lực vì nội dung đã đổi. Giao diện dùng lại editor của mục trong kho.
4. Trang quản trị có mục **Chờ duyệt**: mỗi lượt hiện số mục mới, số mục đổi, số cảnh báo, và mở được từng mục để đọc. Mục nào có chữ trùng với mục khác thì dòng của nó hiện số nhóm trùng; mở chi tiết mục thấy mục **Cùng kí tự** liệt kê các mục còn lại và nút `So sánh`.
5. Duyệt → `POST /api/admin/content/imports/{id}/approve`. Áp các mục có trạng thái `ok` (hoặc đúng danh sách `itemIds` nếu có). Một transaction: so `before_hash`, upsert `content_item`, ghi `content_item_change`, xoá các mục đã áp khỏi staging. Mục `failed`/`blocked` ở lại staging; mục lệch `before_hash` vào `skipped` với lý do `conflict`.
6. Bỏ → `POST /api/admin/content/imports/{id}/reject`. Xoá staging, đánh dấu `rejected`. `content_item` không đổi. Bỏ lẻ một mục: `DELETE /api/admin/content/imports/{id}/items/{itemId}`.
7. `AppShell` gọi `GET /api/content` một lần khi dựng khung, giữ nội dung trong bộ nhớ; khách cũng nạp được vì endpoint công khai.
8. Người học dùng như cũ.

Trạng thái lỗi:

| Tình huống | Kết quả |
| --- | --- |
| File không phải JSON, hoặc thiếu `items` | 400, báo lỗi hình dạng |
| Trùng `item_id` trong cùng file | 400 |
| Một mục sai cổng | mục đó vào staging với trạng thái `failed`; các mục khác vẫn duyệt được |
| Cổng không chạy xong | 502, một dòng `failed`, không mục nào được giữ |
| Không đăng nhập | 401 |
| Không phải ADMIN | 403 |
| File lớn hơn 16 MB | 413 |
| Lượt chạy không tồn tại | 404 |
| Duyệt một lượt không ở trạng thái `pending` | 409 |
| Mục đã bị sửa từ lúc tải lên | mục đó bị bỏ qua, trả trong `skipped`; các mục khác vẫn áp |

## Ẩn và xoá một mục

Hai thao tác này chỉ nằm ở tab **Cài đặt** của khu quản trị. Danh sách nội dung không có nút ẩn hay nút xoá trên từng mục.

### Ẩn

Mỗi mục một công tắc. Gạt sang ẩn ghi `hidden_at = now()` và `hidden_by = người thao tác`; gạt lại xoá cả hai cột.

- `GET /api/content` bỏ mục đã ẩn, nên tra cứu, trang chi tiết và câu hỏi của người học không còn mục đó.
- Danh sách nội dung trong khu quản trị vẫn hiện mục đã ẩn kèm nhãn `đã ẩn`; mở ra vẫn sửa được.
- Kho cá nhân giữ mục đã ẩn: người học thấy mặt chữ, cách đọc, nghĩa, nhãn `tạm ẩn`, không luyện được, điểm giữ nguyên. Bỏ ẩn thì luyện lại được ngay.
- Ẩn không xoá gì: `item_progress`, `inventory_item`, `content_review` và `content_item_change` giữ nguyên.

Tab Cài đặt có ô tìm theo `item_id`, mặt chữ hoặc nghĩa, trả về cả mục đang hiện lẫn mục đã ẩn để gạt công tắc tại chỗ.

### Xoá vĩnh viễn

Nằm cuối tab Cài đặt, mục **Khu vực nguy hiểm**: ô `item_id`, ô lý do, nút đỏ. Hộp xác nhận bắt gõ lại đúng `item_id`.

Một transaction xoá mọi dòng của `item_id` đó ở:

- `content_item`;
- `content_item_staging`, ở mọi lượt chưa kết thúc;
- `content_review`;
- `content_item_change`;
- `inventory_item` và `item_progress`, của mọi người dùng.

rồi ghi một dòng vào `content_item_deletion`. Không có đường khôi phục.

### `content_item_deletion`

| Cột | Kiểu | Ghi chú |
| --- | --- | --- |
| `id` | bigint identity | khoá chính |
| `item_id` | varchar(64) | mục đã xoá; không FK, vì dòng được giữ sau khi mục biến mất |
| `deleted_by` | bigint | FK `users`, `on delete set null` |
| `deleted_at` | timestamptz | |
| `reason` | text | không rỗng |

Lý do bắt buộc. Sáu tháng sau, bảng này là chỗ duy nhất giải thích vì sao một từ biến mất khỏi kho của nhiều người. Hai mươi lần xoá gần nhất hiện ngay dưới nút xoá.

Xoá một mục đang nằm trong lượt chờ duyệt cũng xoá dòng staging tương ứng; lượt vẫn duyệt được các mục còn lại.

## Cổng kiểm

Chạy đúng 12 checker trong `frontend/scripts/content/lib/checks/index.mjs`, cùng code với pipeline. Không port sang Java: hai cài đặt luật tiếng Nhật sẽ trôi, và cái trôi sẽ là cái không ai đọc.

Cách gọi: một process cho cả file.

```
backend ──stdin: { items } ──► node check-server.mjs ──stdout: { errors, warnings, hashes, derived } ──► backend
```

Runtime cần trong image backend:

| Thứ | Kích thước | Vì sao |
| --- | --- | --- |
| Node 22+ | ~50 MB | chạy checker |
| `frontend/scripts/node_modules` (7 package: kuroshiro, kuromoji, …) | 51 MB | `match` cần analyzer tách từ |
| `frontend/scripts/content/.cache/JMdict_e.gz` | 11 MB | `match` cần cách viết kanji của JMdict |
| `kanji.json`, `kanji-words.json` | nhỏ | `kanji-coverage` cần |

Tổng: image backend tăng khoảng **110 MB**. Đây là cái giá của một cổng thật, và nó chỉ phục vụ đường quản trị; nêu ở đây để không ai ngạc nhiên lúc deploy.

Ràng buộc thi hành:

- **Đường dẫn dữ liệu tham chiếu truyền qua biến môi trường.** `createContext` đọc `CONTENT_KANJI_DIR` (mặc định `../../src/features/dictionary/data`), nên image truyền đường dẫn tường minh.
- **Dữ liệu dẫn xuất của câu được dựng lại khi thiếu.** `furigana` và `hits` tính từ đúng câu tiếng Nhật, nên câu sửa bằng form sẽ mất chúng; cổng sinh lại ngay lúc nhập và trả về trong `derived`, backend ghi bản đã bổ sung.
- **Một tiến trình sống cho cả phiên**, không spawn mỗi lượt. Analyzer + JMdict mất 1,95 giây để dựng; phần kiểm 956 mục chỉ 0,39 giây. Đo ba lượt liên tiếp: 1.951 ms → 407 ms → 386 ms. Tiến trình rảnh quá 10 phút thì tự thoát để trả lại ~800 MB.
- **Hàng đợi một lượt.** Đo trên kho 956 mục: các checker không cần dữ liệu tốn ~31 ms và 112 MB; `match` một mình tốn 1,8 giây và **799 MB**. Request thứ hai xếp hàng FIFO, chờ tối đa 30 giây; chỉ nhận 429 khi hàng đợi đầy (8) hoặc chờ quá trần. Mỗi lượt vẫn chạy một mình; hai lượt song song là 1,6 GB.
- **Cổng không chạy xong (502) thì không ghi gì**, kể cả các mục sạch trong cùng file. Cổng chạy xong thì mục `failed`/`blocked` ở lại staging, mục `ok` vẫn được áp dù cùng file có mục lỗi; đây không phải luật “cụm ship trọn” của pipeline.
- Cảnh báo không chặn ghi.
- Bản checker trong image là bản bake lúc build. Sửa luật mà không rebuild backend thì cổng chạy luật cũ; chấp nhận, vì image và repo build từ cùng một commit.

## Cùng kí tự: cảnh báo, không chặn

Đo trên kho hiện tại trước khi chọn luật:

| Khoá so | Số nhóm trùng | Ví dụ |
| --- | --- | --- |
| `surface` + `reading` (đã chuẩn hoá) | **1** | `v-キログラム-キロ` và `v-キロメートル-キロ`; cùng キロ, cùng cách đọc, hai nghĩa khác nhau |
| `surface` | **28** | 開く（あく・ひらく）, 明日（あした・あす）, 行く（いく・ゆく） |

Hai con số đó quyết định luật: **không được chặn**. Một unique index trên `(surface, reading)` sẽ đỏ ngay trên dữ liệu thật; キロ là ca hợp lệ, viết tắt của hai từ khác nhau. Và 28 cặp cùng mặt chữ nhưng khác cách đọc là chuyện bình thường của tiếng Nhật, không phải lỗi dữ liệu.

Nên đây không phải lỗi dữ liệu, nhưng cũng không được tự động cho qua: mục trùng cả mặt chữ lẫn cách đọc nhận trạng thái `duplicate` và **bị chặn áp** cho tới khi người duyệt xác nhận đó là hai từ khác nhau (`POST /imports/{id}/items/{itemId}/acknowledge`). Ba ca trùng, ba cách xử lý:

| Ca | Xử lý |
| --- | --- |
| Cùng `item_id` trong một file | lỗi, 400 |
| Cùng `item_id`, khác lô | `before_hash` lúc duyệt, mục vào `skipped` |
| Cùng kí tự, khác `item_id` | trạng thái `duplicate`, chặn áp cho tới khi người duyệt xác nhận |

### Panel hiện gì

Thông tin trùng **gắn vào từng mục**, không thành một danh sách riêng:

- Mục nằm trong một nhóm cùng kí tự hiện số nhóm trùng trong dòng danh sách; số này nằm trong nút mở chi tiết mục.
- Trang chi tiết mục có mục **Cùng kí tự** liệt kê các mục còn lại trong nhóm: `item_id`, `surface`, `reading`, nguồn của mục kia (trong kho, trong lô này, hay đang chờ ở lô khác); nút `So sánh` mở bảng đối chiếu `Cách đọc`, `Nghĩa`, `Loại từ`, `JLPT`, `Số câu`, `Ghi chú`.
- Mục không thuộc nhóm nào **không có số trùng** và không có mục **Cùng kí tự**. Không có khung rỗng, không có dòng "0 mục".

Người duyệt đọc panel rồi tự quyết: hai mục nên gộp thành một với `reading_variants`, hay đúng là hai từ khác nhau. Hệ thống không quyết thay; dữ liệu chứng minh cả hai đều có thật.

Phạm vi so: `content_item` hiện có, các mục trong lô, và các mục đang `pending` ở lô khác. Vế cuối trả lời đúng câu hỏi ban đầu; một chữ được thêm ở bản chạy khác.

### Cách làm

Cổng nhận thêm corpus qua stdin: kho hiện có cộng các mục đang chờ ở lô khác. 956 mục × 3 trường (`id`, `surface`, `reading`) ≈ 40 KB.

```
stdin: { items, corpus: [{ id, surface, reading }] }
```

Chuẩn hoá NFKC, katakana → hiragana, bỏ khoảng trắng; mức đủ để キロ khớp キロ và アメ khớp あめ. Làm ở Node, cùng chỗ với checker, không port sang Java: hai cài đặt chuẩn hoá là hai bộ kết quả khác nhau, và cái trôi sẽ là cái không ai đọc.

Giới hạn đã biết: chỉ so `surface` và `reading` chính, chưa so chéo `surface_variants` / `reading_variants`. Không có luật nào tự quyết "hai mục cùng kí tự khác cách đọc thì gộp hay tách"; người duyệt quyết, panel chỉ đặt hai mục cạnh nhau.

## Giám sát lượt chạy cổng

Đo trên kho hiện tại: **956 mục, cả 12 checker, 1,8 giây**; đã tính khởi tạo analyzer và đọc `JMdict_e.gz`. Cộng khởi động process và JVM, đầu-cuối khoảng 2 giây.

Số đo của lượt chạy được giữ trên `content_import_run.metrics` (cổng trả về). Không có trang theo dõi trực tiếp: số đo của lượt nằm trong chi tiết lượt.

Nên **không WebSocket, không SSE, không job nền**: request HTTP chính là trạng thái. Panel hiện "đang kiểm 956 mục…" trong lúc chờ, rồi hiện báo cáo. Một kênh realtime cho việc 2 giây là thêm bốn thứ phải hỏng (kết nối, reconnect, vòng đời, trạng thái khi tab đóng) để tiết kiệm không gì.

Thứ bảo đảm không chết giữa chừng là **hợp đồng kết quả**, không phải tiến trình:

| Luật | Bắt được ca |
| --- | --- |
| `checked_count` phải bằng `item_count` | chết sau khi kiểm 400/956 |
| stdout phải parse được thành JSON | process chết, output cụt |
| process phải còn sống và trả lời đúng `id` | chết giữa lượt, trả lời lệch |
| timeout cứng 60 s, quá hạn `destroyForcibly()` và trả 502 | treo, deadlock |

**Không có báo cáo nghĩa là thất bại.** stdout rỗng, không parse được, hay process chết đều là `failed`; không bao giờ được diễn giải thành "0 lỗi". Đây là mặc định nguy hiểm nhất của một cổng: nó chết trong im lặng và trông giống hệt "sạch".

Backend phải đọc stdout và stderr **đồng thời**. Đọc tuần tự sẽ deadlock khi pipe đầy; lỗi kinh điển của `ProcessBuilder`, và nó biểu hiện đúng như "treo giữa chừng".

Panel hiện, cho mỗi lượt:

- đang chờ: số mục đang kiểm;
- xong: số lỗi, số cảnh báo, thời gian chạy, lỗi theo từng mục;
- thất bại: mã lỗi + đoạn cuối stderr, kèm câu "không mục nào được ghi";
- lịch sử: các dòng `content_import_run` gần nhất, để cái đã trục trặc còn nhìn thấy sau khi tab đóng.

Khi nào đổi cách: ngoại suy từ 1,8 s / 956 mục, corpus cỡ N3 (~19 MB) rơi vào khoảng 10 giây. Vượt ngưỡng đó thì chuyển sang `202 + job_id` cộng **SSE**; một chiều, đi qua proxy, tự reconnect. WebSocket vẫn không cần, vì không có gì để client gửi lên.

## Hợp đồng API

`GET /api/content`; công khai (khách vẫn mở được Từ vựng); mọi `/api/**` khác vẫn yêu cầu phiên.

```json
{ "version": "2026-11-25T13:07:09Z", "items": [ … ] }
```

`version` là `updated_at` lớn nhất trong `content_item`; đổi khi và chỉ khi có mục đổi. Dùng làm `ETag` để client nhận 304 thay vì tải lại 3,1 MB.

`POST /api/admin/content/validate` → `{ items }` → 200 `{ durationMs, errors, warnings, hashes, collisions, derived }`. Lượt kiểm thử này **không ghi gì**, kể cả dòng lịch sử: người dùng đang nhìn màn hình, còn ghi lại thì mỗi lần sửa file thành một dòng rác.

`POST /api/admin/content/imports` → `{ items, filename? }` → 201 `{ runId, status: "pending", created, updated, failed, blocked, warnings, collisions }`; 502 khi cổng không chạy xong; body chỉ có một câu cố định, lý do (timeout/stderr) vào log server. Không áp vào `content_item`.

`GET /api/admin/content/imports?status=pending` → danh sách lượt chờ duyệt, mới nhất trước.

`GET /api/admin/content/imports/{id}` → một lượt: trạng thái, số đếm, cảnh báo, `collisions`, và các mục trong staging (đọc được từng mục trước khi duyệt). Lượt đã xong đọc mục từ `content_item_change`, trạng thái mục là `applied`.

`GET /api/admin/content/items/{itemId}` → một mục trong kho, đủ `data` để mở form sửa. `GET /api/admin/content/items/{itemId}/history` → vết thay đổi của mục, mới nhất trước.

`POST /api/admin/content/imports/{id}/approve` → body tuỳ chọn `{ itemIds? }` → 200 `{ created, updated, skipped: [{ itemId, reason }], remaining }`. Áp theo từng mục trong một transaction: mục `ok` được ghi, mục `failed`/`blocked` ở lại, mục xung đột vào `skipped`. 409 nếu lượt không ở `pending`.

`DELETE /api/admin/content/imports/{id}/items/{itemId}` → 204. Bỏ một mục khỏi staging mà không đụng các mục còn lại.

`POST /api/admin/content/imports/{id}/reject` → 204. Xoá staging, `content_item` không đổi.

`PUT /api/admin/content/{itemId}` → `{ review, reason? }` → 200 (đã có, đổi phần nhận hash).

`PATCH /api/admin/content/items/{itemId}/hidden` → `{ hidden, reason? }` → 200 `{ itemId, hiddenAt }`; `hiddenAt` là `null` khi vừa bỏ ẩn. 404 khi mục không có.

`DELETE /api/admin/content/items/{itemId}` → `{ reason }` → 204. 400 khi lý do trống, 404 khi mục không có.

`GET /api/admin/content/deletions` → 200 danh sách lần xoá, mới nhất trước, tối đa 20 dòng.

## Fixture cho dev và test

`vocab.json` **không còn trong git**. Bản đầy đủ nằm ở `.content/vocab.json` (ignored) làm snapshot cho checker/pipeline và test toàn kho; CI không có file đó nên các suite cần kho đầy đủ tự bỏ qua, còn test component dùng fixture nhỏ trong `frontend/src/test/`. Muốn cập nhật snapshot thì nhập file qua khu quản trị rồi chép bản hiện tại từ `GET /api/content`; chưa có lệnh snapshot riêng.

Nó không phải nguồn, không được sửa tay, và được ghi rõ như vậy ở đầu file sinh ra. Lệch với DB là bình thường; nó là ảnh chụp của một thời điểm.

## Acceptance criteria

| ID | Điều kiện | Cách kiểm |
| --- | --- | --- |
| `AC-1` | Nội dung hiển thị ở prod là bản trong `content_item` tại thời điểm request; không có đường nào đọc nội dung từ bundle. | `ContentController.java:32-48` đọc `content_item`; `ContentEndpointIntegrationTest#isPublic` và `#servesItemsWithEtagAndAnswersNotModified`; `frontend/src/features/dictionary/dictionaryData.ts:189-197` gọi `/api/content`. |
| `AC-2` | Mọi đường ghi nội dung đều đi qua cổng; không tồn tại endpoint ghi bỏ qua cổng. | `AdminContentController` chỉ ghi `content_item` qua `ContentImportService.approve` từ staging; `ContentImportService.java:82-110,321-369` gọi `gate.run`; `validateWritesNothing` và `importStagesUntilSomeoneApproves`. |
| `AC-3` | Không mục nào vào `content_item` nếu chưa có một lời duyệt tường minh. File qua cổng nằm ở `pending`, không tự áp. | `ContentImportIntegrationTest#importStagesUntilSomeoneApproves` kiểm `content_item` rỗng và staging có 2 mục trước khi duyệt; `ContentImportService.java:82-110,321-369`. |
| `AC-4` | Mục có trạng thái `failed` hoặc `blocked` không bao giờ được áp, kể cả khi cùng lô có mục `ok`. | `ContentImportIntegrationTest#aFailedItemDoesNotBlockTheCleanOnes` và `#aBlockedItemIsNeverApplied`; `ContentImportService.approve` (`ContentImportService.java:155-164`). |
| `AC-5` | Mục `duplicate` chỉ được áp sau khi có người xác nhận; xác nhận ghi lại ai và khi nào. | `aDuplicateIsBlockedUntilTheReviewerConfirmsIt`; `ContentImportService.approve:158-160`; `acknowledge` (`ContentImportService.java:277-283`); `ContentItemStaging.java:121-123` ghi `acknowledged_by` và `acknowledged_at`; test chưa assert hai cột này. |
| `AC-6` | Duyệt một phần giữ lượt ở `pending`; lượt chỉ chuyển `applied` khi `content_item_staging` rỗng. | `aFailedItemDoesNotBlockTheCleanOnes` kiểm `status = pending`, `remaining = 1`; `aDuplicateIsBlockedUntilTheReviewerConfirmsIt` kiểm `applied`; `droppingTheLastStagedItemClosesTheRun`; `ContentImportService.approve:190-195`. |
| `AC-7` | Mục xung đột `before_hash` không chặn các mục khác trong cùng lượt: nó vào `skipped` và ở lại staging. | `anItemEditedWhileWaitingIsSkippedNotOverwritten` kiểm `skipped[0].reason = conflict`, mục khác vẫn tạo; `ContentImportService.approve:167-180` bỏ qua và không xoá dòng staging. |
| `AC-8` | Bản nộp (`content_import_run.source`, gzip JSON trên server) còn khi lượt ở `pending` hoặc `failed`, và bị xoá khi lượt sang `applied` hoặc `rejected`. | `keepsTheUploadedFileOnlyWhileTheRunIsAlive` kiểm source còn khi pending, thành `null` sau `applied`, `GET .../source` trả 404; `aBrokenGateKeepsTheFileForInspection` kiểm source còn khi `failed`; `ContentImportService.java:95-100,190-195,199-207`; chưa test source sau `rejected`. |
| `AC-9` | Một chữ đã có trong kho hoặc đang chờ ở lô khác dưới `item_id` khác: cùng mặt chữ + cùng cách đọc thành `duplicate`, chặn áp tới khi xác nhận; cùng mặt chữ + khác cách đọc là cảnh báo, mục vẫn duyệt được. | `ContentImportIntegrationTest` stub collision `cung-cach-doc`; `aDuplicateIsBlockedUntilTheReviewerConfirmsIt`; `ContentImportService.statusOf` (`ContentImportService.java:455-470`) chỉ nâng `duplicate` cho `cung-cach-doc`; `frontend/src/features/admin/ContentParts.tsx:4-5` map hai loại; chưa test `khac-cach-doc` không chặn. |
| `AC-10` | Mục thuộc một nhóm cùng kí tự hiện số nhóm trùng trong dòng danh sách; mở chi tiết mục thấy mục `Cùng kí tự` liệt kê các mục còn lại; mục không thuộc nhóm nào không có số trùng và không có mục `Cùng kí tự`. | `ContentRunPage.tsx:406-429` hiện `{groupCount} trùng`; `ContentRunPage.tsx:554-556` chỉ render `Cùng kí tự` khi có nhóm; `AdminArea.test.tsx` test "bấm vào cả dòng để mở chi tiết" kiểm mở chi tiết và thấy `Cùng kí tự`; chưa test mục không nhóm. |
| `AC-11` | Mục `Cùng kí tự` nêu đủ để quyết định: `item_id`, `surface`, `reading`, nguồn của mục kia; nút `So sánh` mở bảng có `meaning_vi`, `pos`, `jlpt`, số câu, ghi chú. | `ContentRunPage.tsx:579-633`; `AdminArea.test.tsx` test "bấm vào cả dòng để mở chi tiết" kiểm panel mở, danh sách id và nút `So sánh`; chưa test đủ các trường trong bảng. |
| `AC-12` | Chỉ cảnh báo khác cách đọc mới không ngăn duyệt; `duplicate` ngăn cho tới khi người duyệt xác nhận. | `ContentImportService.statusOf` (`ContentImportService.java:455-470`); `aDuplicateIsBlockedUntilTheReviewerConfirmsIt`; chưa test `khac-cach-doc` vẫn duyệt được. |
| `AC-13` | Cổng nhận corpus qua stdin; tiến trình Node không kết nối cơ sở dữ liệu. | `ContentStoreIntegrationTest#corpusCoversStoredItemsAndItemsWaitingForApproval`; `ContentImportService.corpus` (`ContentImportService.java:372-396`); `ContentGate.java` ghi/stdout NDJSON; `frontend/scripts/content/check-server.mjs` chỉ đọc stdin, ghi stdout, không import thư viện DB. |
| `AC-14` | Một lượt đã `applied` hoặc `rejected` không duyệt lại được; gọi lại trả 409. | `ContentImportService.approve:145-147` ném `ContentImportStateException`; `ApiExceptionHandler.java:171-174` trả 409; chưa có test gọi lại sau `applied` hoặc `rejected`. |
| `AC-15` | `rejected` xoá sạch staging và không tạo dòng nào trong `content_item` hay `content_item_change`. | `rejectingLeavesTheStoreUntouched` kiểm `content_item` 0, staging 0, status `rejected`; `ContentImportService.reject:199-207`; test không đếm `content_item_change`. |
| `AC-16` | Cổng không chạy xong thì không mục nào được ghi và không mục nào vào staging; cổng chạy xong thì mọi mục vào staging, kể cả mục sai. | `aBrokenGateIsBadGatewayAndKeepsNoItems` kiểm staging 0, status `failed`; `importStagesUntilSomeoneApproves` kiểm staging 0 trước duyệt rồi 2; `ContentImportService.java:321-369` lưu mọi mục vào staging kể cả `failed`/`blocked`. |
| `AC-17` | Mỗi lần ghi để lại một dòng `content_item_change` có `before` và `after`; bảng chỉ thêm. | `importStagesUntilSomeoneApproves` kiểm `content_item_change = 2`; `ContentImportService.approve:174-184`; `ContentItemChange.java:24-39`; test không assert giá trị `before`/`after`. |
| `AC-18` | Hash do server tính tại thời điểm ghi; request từ client không chứa hash và không đặt được hash. | `ContentImportRequest.java:6` chỉ có `items` và `filename`; `ContentImportService.persist:351-366` lấy hash từ cổng; `importStagesUntilSomeoneApproves` kiểm `hash_content = c-v-test-a`; `AdminIntegrationTest#contentReviewRecordsStateAndRefusesHalfInfo`. |
| `AC-19` | Mục không có dòng `content_review` coi là `unverified`; khi `content_item.hash_content` khác `content_review.hash_content`, trang quản trị hiện "đã đổi sau khi rà". | `ContentImportIntegrationTest#contentItemsRequireAuthAndCanBeSearched` kiểm lọc `unverified`; `AdminIntegrationTest#contentReviewRecordsStateAndRefusesHalfInfo` kiểm `changed: true`; `AdminContentService.state/changed`; `ContentReviewPanel.tsx` hiện nhãn `đã đổi sau khi rà`. |
| `AC-20` | Một mục không thuộc về lô nhập nào: không có cột nào trong `content_item` nhắc tới lần nhập. | `backend/src/main/resources/db/migration/V11__content_store.sql:5-22` và `ContentItem.java` không có cột import; chỉ `content_item_change` có `import_id` ở `V11__content_store.sql:57-66`. |
| `AC-21` | Kanji, bộ thủ, kanji-words không có bảng trong DB và không nằm trong `GET /api/content`. | Migration chỉ có `content_item` cho từ vựng; `frontend/src/features/dictionary/dictionaryData.ts:1-3` import `kanji.json`, `kanji-words.json`, `radicals.json`; `ContentController.java:47` chỉ đọc `content_item`; chưa có test riêng. |
| `AC-22` | AC offline trong `docs/features/dictionary/vocab.md` được bỏ hoặc viết lại đúng sự thật đang giao. | `docs/features/dictionary/vocab.md:36,91` ghi app cần mạng để tải nội dung và không có chế độ offline. |
| `AC-23` | `vocab.json` local (`.content/`) không còn là nguồn: sửa nó rồi build không làm đổi nội dung prod. | `frontend/src/features/dictionary/dictionaryData.ts:1-3` không import `vocab.json`; `frontend/src/features/dictionary/data/` chỉ có kanji, kanji-words, radicals; `ContentController.java:47` đọc DB; `ContentEndpointIntegrationTest#servesItemsWithEtagAndAnswersNotModified`; chưa có test build. |
| `AC-24` | Lượt chạy cổng có `checked_count` khác `item_count`, hoặc stdout không parse được thành JSON, hoặc process chết trước khi trả lời, đều làm lượt nhập thành `failed`; không bao giờ được tính là sạch. | `ContentGateTest#failsWhenTheReportIsIncomplete`, `#failsFastWhenTheProcessExitsBeforeReplying`, `#killsAProcessThatNeverAnswers`; `ContentGate.java` kiểm `checked` và JSON; chưa test stdout không phải JSON riêng. |
| `AC-25` | Mỗi lần tải file lên để lại đúng một dòng `content_import_run`, ở đúng một trong bốn trạng thái `failed` / `pending` / `applied` / `rejected`. Mỗi mục `ok` được áp (kể cả duyệt một phần) ghi một dòng `content_item_change`. | `ContentImportIntegrationTest` phủ bốn trạng thái: `aBrokenGateIsBadGatewayAndKeepsNoItems`, `importStagesUntilSomeoneApproves`, `rejectingLeavesTheStoreUntouched`, `aFailedItemDoesNotBlockTheCleanOnes`; `ContentImportService.java:82-110,142-207`; test chưa đếm `content_item_change` ở lượt duyệt một phần. |
| `AC-26` | `validate` không ghi gì vào cơ sở dữ liệu, kể cả dòng lịch sử. | `validateWritesNothing` kiểm `content_import_run` và `content_item_staging` bằng 0; `ContentImportService.validate:69-77` chỉ gọi cổng và trả kết quả; test chưa kiểm `content_item_change`. |
| `AC-27` | Trang quản trị hiện danh sách lượt chờ duyệt và lịch sử lượt chạy; lượt thất bại hiện mã lỗi và đoạn cuối stderr. | `ContentImportPanel.tsx:17,160-230` (danh sách, lọc trạng thái, nút duyệt/bỏ); `ContentRunPage.tsx:233-234` hiện `run.failure`; `AdminArea.test.tsx` test "bấm vào cả dòng..." và "chỉ duyệt khi bấm nút..."; chưa test hiển thị `failure`. |
| `AC-28` | Lượt `pending` không bị xoá tự động; nó nằm trong danh sách cho tới khi có người duyệt hoặc bỏ. | `ContentImportService.java:142-207,300-318` chỉ chuyển trạng thái trong approve, reject, drop; không có tác vụ xoá `content_import_run`; chưa có test riêng. |
| `AC-29` | Mục đã ẩn không xuất hiện trong `GET /api/content`. | `ContentMaintenanceIntegrationTest#aHiddenItemLeavesThePublicContent`; `ContentController.java:47` lọc `hidden_at is null`. |
| `AC-30` | Gạt công tắc ẩn hai lần đưa mục về đúng trạng thái ban đầu, không còn `hidden_at` hay `hidden_by`. | `aHiddenItemLeavesThePublicContent` kiểm hide rồi unhide, `hiddenAt` null, mục trở lại `GET /api/content`; `ContentMaintenanceService.java:34-48`; `ContentItem.java:96-106` xoá cả hai cột; test chưa assert cột `hidden_by`. |
| `AC-31` | Ẩn không đổi `item_progress` hay `inventory_item`: điểm và số ngày thuần hóa giữ nguyên. | `ContentMaintenanceService.java:34-48` chỉ đổi `content_item.hidden_*`; `LibraryIntegrationTest#aHiddenItemStaysInTheLibraryButCannotBePractised` cho thấy mục vẫn trong kho; chưa test điểm và số ngày giữ nguyên. |
| `AC-32` | Kho cá nhân hiện mục đã ẩn với nhãn `tạm ẩn` và không có nút luyện; bỏ ẩn thì nút trở lại. | `frontend/src/features/library/LibraryPage.test.tsx` test "shows a hidden item as tạm ẩn without the practice button"; `LibraryPage.tsx:129-145`; chưa test bỏ ẩn trả lại nút. |
| `AC-33` | Xoá vĩnh viễn không còn dòng nào của `item_id` trong `content_item`, `content_item_staging`, `content_review`, `content_item_change`, `inventory_item`, `item_progress`. | `ContentMaintenanceIntegrationTest#deletingRemovesEveryTraceAndWritesTheAudit` kiểm `content_item`, `inventory_item`, `item_progress`; `ContentMaintenanceService.java:53-62` xoá cả sáu bảng; test chưa seed và assert staging, review, change. |
| `AC-34` | Mỗi lần xoá ghi đúng một dòng `content_item_deletion`; lý do trống trả 400 và không xoá gì. | `ContentMaintenanceIntegrationTest#deletingNeedsAReason`, `#deletingRemovesEveryTraceAndWritesTheAudit`, `#deletionHistoryCanBeFilteredByItem`; `ContentMaintenanceService.java:53-66`. |
| `AC-35` | Danh sách nội dung trong khu quản trị không có nút ẩn hay xoá trên từng mục. | `ContentItemsPanel.tsx:42-75` chỉ render một `<Link>` cho mỗi dòng, không có nút; chưa có test kiểm absence. |

## Đã hoãn, có lý do

- **Sửa nhiều mục cùng lúc trên giao diện.** Form sửa một mục một lần; sửa hàng loạt vẫn đi qua file.
- **Tải phần đổi** (`?since=`) thay vì cả 3,1 MB mỗi lần đổi version.
- **Job nền + SSE** cho lượt chạy cổng. Chỉ đáng làm khi một lượt vượt khoảng 10 giây; hiện là 1,8 giây cho 956 mục.

## Payload và quyền

- Payload giữ cả khối: 3,1 MB thô, **0,6 MB gzip**, 0,4 MB brotli, cộng `ETag` cho 304; không cắt theo bậc.
- Đo ngày 2026-12-17: `curl -s http://127.0.0.1:8080/api/content | wc -c` trả 3111984; `curl -s -H 'Accept-Encoding: gzip' http://127.0.0.1:8080/api/content | wc -c` trả 607465.
- Chỉ ADMIN được đọc và sửa; vai trò khác là thay đổi `users.role` sau này, không phải migration.
- Không tách file theo cụm; không còn bước export nên không còn shard, file chỉ là thứ để import.

## Tài liệu phải sửa khi implement

- Còn lại: `frontend/docs/` chưa có mục về tầng dữ liệu mới (`initContent`).


## Nợ nội dung đã biết

`npm run test:content` còn **11 lỗi `doc-sai`** trên bản ship: 9 câu ở `いつも`, `そうして`, `来たる` đã stage trong lượt `fix-wrong-word-examples.json` (chờ duyệt), 2 ruby `女子高生` (生[な]) và `円居` (円居[まど]) chưa sửa. CI không chạy `test:content`.

Sau khi deploy: nhập lại file `fix-wrong-word-examples.json` trên prod, rồi sửa hai ruby bằng một lượt nhập riêng. Đây là việc của người, không phải cổng.
