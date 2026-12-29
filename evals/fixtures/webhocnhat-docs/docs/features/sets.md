---
serve-purpose: Chủ đề, nơi gom nội dung đã có thành một danh sách học được và chia sẻ cho người khác học cùng; đợt đầu chỉ gồm từ vựng.
status: implemented
decided-by: chủ dự án
decided-on: 2026-12-14
updated-on: 2026-12-17
implementation: code đã merge trên main; không cờ riêng; migration V23__study_set.sql, V24__study_set_official.sql, V25__study_set_import.sql; chạy dev local và prod
verification: 2026-12-17; ./mvnw -B test (381 pass, 0 fail, 0 error, 2 skipped); npm run lint (exit 0), npm test (389 pass, 53 file), npm run build (pass); AC-1..AC-28 met; local dev, Testcontainers Postgres 17, jsdom
related-docs:
  - docs/features/challenges/overview.md
  - docs/features/challenges/practice.md
  - docs/features/inventory.md
  - docs/features/mastery.md
  - backend/docs/api-conventions.md
---

# Feature: Chủ đề

## Mục tiêu

Chủ đề là một danh sách nội dung có tên, gom lại để học và để chia sẻ cho người khác học cùng. Hướng của chức năng là chỗ mọi người gom nhặt nội dung thành một đơn vị kiểu course rồi chia sẻ lẫn nhau, mỗi người học với tiến độ của riêng mình.

Đợt này chạy lát đầu tiên của hướng đó:

- Nội dung chỉ có từ vựng (`vocab`) đã nằm trong `content_item` và đang hiện; ngữ pháp, kanji và bài đọc vào sau.
- Giao diện Chủ đề không còn lối chọn từ để gom mục: Chủ đề cá nhân tạo mới bắt đầu rỗng, trang chi tiết không có nút `Chọn từ` và danh sách mục chỉ đọc trên giao diện.
- Chia sẻ Chủ đề thường của người dùng chỉ bằng link; Chủ đề chính thức không có link chia sẻ. Catalog `Có sẵn` chỉ duyệt Chủ đề chính thức do hệ thống phát hành; chưa có chỗ duyệt Chủ đề công khai của người dùng, để tránh một khu rối khi nội dung còn ít.
- Chủ đề chính thức do hệ thống phát hành (`official = true`, không có chủ sở hữu là người dùng): mọi người đã đăng nhập đọc được, không ai sửa trực tiếp trong trang Chủ đề, kể cả admin; nội dung chỉ đổi bằng tệp nhập JSON ở mục Nhập Chủ đề chính thức. Catalog `Có sẵn` liệt kê các Chủ đề chính thức đã nhập.

`Chủ đề` ở đây là thực thể riêng, có người tạo và người tham gia, không phải nhóm tự chọn của trang luyện tập (`practice_group`), không phải Bộ sưu tập (`collection.md`), và không phải cách gom sẵn theo tiêu chí hệ thống. Nhóm tự chọn chỉ chọn được mục đã vào kho cá nhân; Chủ đề trỏ tới mục trong toàn bộ kho nội dung, rồi mới thêm các mục đó vào kho hàng loạt.

Không có trường topic trên `content_item` trong đợt này: hệ thống không gắn nhãn chủ đề lên mục nội dung. Hướng tới, khi có nhiều người cùng gom và chia sẻ, việc gom sẵn theo chủ đề là quyết định riêng ở Câu hỏi mở.

## Phạm vi

Trong:

- Trang Chủ đề (`/library/sets`), vào bằng nút `Chủ đề` ở header trang Kho, gồm ba tab `Của tôi` (Chủ đề người dùng tạo), `Đã lưu` (Chủ đề người dùng tham gia bằng link) và `Có sẵn` (Chủ đề chính thức); mỗi thẻ hiện hai khối nhỏ `Đã học` và `Mục` cho toàn bộ Chủ đề, theo đúng định nghĩa ở bước 6 của luồng chính. Không có badge độ khó trên thẻ; mức độ, khi cần, nằm trong title, ví dụ `[N5] Giới thiệu bản thân`.
- Tạo, sửa tiêu đề và mô tả, xoá Chủ đề của người đăng nhập.
- Tạo Chủ đề cá nhân với tiêu đề và mô tả; trang chi tiết không có nút `Chọn từ` và danh sách mục chỉ đọc trên giao diện.
- Chia sẻ Chủ đề thường bằng link: người tạo tạo và thu hồi link, người mở link xem trước và tham gia Chủ đề. Chủ đề chính thức không có link chia sẻ.
- Xem Chủ đề của người khác ở chế độ chỉ đọc; người tham gia không sửa được Chủ đề đó. Chủ đề chính thức ai đã đăng nhập cũng đọc được; không ai sửa, xoá hay chia sẻ trực tiếp trong trang, admin cập nhật bằng tệp nhập JSON.
- Thêm tất cả mục của Chủ đề chưa có trong kho cá nhân vào kho trong một lần, với Chủ đề của mình và Chủ đề đã tham gia.
- Mỗi mục trong Chủ đề đánh dấu đã có trong kho của người xem hay chưa.
- Chọn Chủ đề làm nguồn nhóm ở trang thiết lập luyện tập, với Chủ đề của mình và Chủ đề đã tham gia.

Ngoài:

- Lớp học, giáo viên, quản lý thành viên theo nhóm người dùng. Chia sẻ đợt này chỉ có link theo từng Chủ đề.
- AI sinh nội dung và bước người tạo duyệt nháp. Spec riêng.
- Soạn nội dung mới ngay trong Chủ đề. Mục thêm vào Chủ đề phải đã có trong `content_item` và đang hiện.
- Loại nội dung ngoài từ vựng: ngữ pháp, kanji, bộ thủ, bài đọc.
- Gắn nhãn topic lên `content_item` và gom sẵn theo topic; đợt này người dùng tự tìm từ và tự đặt tên cho Chủ đề.
- Tự động thêm mục vào kho khi bắt đầu học; phải bấm thêm vào kho trước.
- Thông báo cho người tham gia khi người tạo sửa Chủ đề.

## Thuật ngữ

- **Chủ đề**: một danh sách mục từ vựng có thứ tự, do một người dùng tạo và tự đặt tên, hoặc do hệ thống phát hành khi `official = true`.
- **Chủ đề chính thức**: Chủ đề có `official = true` và `owner_id` null. Không có tài khoản hệ thống đứng tên; không ai sửa trực tiếp qua API Chủ đề, nội dung đổi bằng nhập JSON của admin.
- **Người tạo Chủ đề**: người tạo Chủ đề thường; là người duy nhất sửa, xoá và quản lý link chia sẻ. Chủ đề chính thức không có người tạo.
- **Người tham gia**: người dùng đã lưu Chủ đề và được ghi một dòng tham gia Chủ đề; chỉ xem và học, không sửa Chủ đề.
- **Lưu Chủ đề**: một thao tác gồm hai việc trong cùng một transaction: ghi người gọi vào `study_set_member` (idempotent) và thêm mọi mục còn thiếu của Chủ đề vào kho của người gọi. Dùng cho cả Chủ đề chính thức lẫn Chủ đề mở bằng link chia sẻ. Chủ Chủ đề không cần lưu.
- **Link chia sẻ**: đường dẫn tới Chủ đề kèm token ngẫu nhiên do server sinh khi người tạo yêu cầu chia sẻ. Ai có link đều xem trước được Chủ đề; tham gia bằng link thì Chủ đề hiện trong danh sách của người đó.
- **Mục trong Chủ đề**: một tham chiếu tới một mục từ vựng trong `content_item`, kèm vị trí trong danh sách.
- **Thêm vào kho**: tạo dòng `inventory_item` cho các mục của Chủ đề chưa có trong kho của người gọi, theo đúng luật bắt hiện hành của `inventory.md`.

## Mô hình dữ liệu

Bảng `study_set`:

| Cột | Kiểu | Ràng buộc |
| --- | --- | --- |
| `id` | bigint identity | khoá chính |
| `owner_id` | bigint | FK `users`; null chỉ khi `official = true`. Xoá user thì xoá Chủ đề của user |
| `official` | boolean | mặc định false; true nghĩa là Chủ đề do hệ thống phát hành |
| `title` | varchar(80) | sau khi trim dài 1 tới 80 ký tự |
| `description` | varchar(500) | mặc định chuỗi rỗng; dài tối đa 500 ký tự |
| `share_token` | varchar(32) | duy nhất khi không null; null nghĩa là chưa chia sẻ hoặc đã thu hồi |
| `created_at`, `updated_at` | timestamptz | |

Bảng `study_set_item`:

| Cột | Kiểu | Ràng buộc |
| --- | --- | --- |
| `set_id` | bigint | FK `study_set` cascade |
| `item_type` | varchar(16) | đợt này luôn là `vocab`; cột giữ chỗ cho loại nội dung sau |
| `item_id` | varchar(64) | FK `content_item` |
| `position` | int | vị trí trong Chủ đề, từ 0 |

Khoá chính của `study_set_item` là cặp (`set_id`, `item_id`) trong đợt chỉ có `vocab`. Ràng buộc duy nhất (`set_id`, `position`).

Bảng `study_set_member`:

| Cột | Kiểu | Ràng buộc |
| --- | --- | --- |
| `set_id` | bigint | FK `study_set` cascade |
| `user_id` | bigint | FK `users` cascade |
| `joined_at` | timestamptz | |

Khoá chính của `study_set_member` là cặp (`set_id`, `user_id`).

- Người tạo Chủ đề không có dòng trong `study_set_member`; quyền của người tạo suy từ `owner_id`.
- Ràng buộc `official OR owner_id IS NOT NULL`: Chủ đề thường luôn có chủ; Chủ đề chính thức không có chủ là người dùng. API tạo Chủ đề luôn ghi `official = false`.
- Vị trí chỉ quyết định thứ tự hiển thị và thứ tự lưu; deck của lượt luyện vẫn xếp theo thứ tự ưu tiên của `mastery.md` như mọi nguồn khác.
- Chủ đề trống tồn tại được lúc tạo nháp. Học một Chủ đề không bắt đầu được khi số mục đã vào kho và đang hiện dưới ba mục, theo luật deck hiện hành của `practice.md`.
- Xoá Chủ đề xoá các dòng mục và dòng tham gia theo cascade. Xoá không đụng tới `inventory_item` hay `item_progress`.

## Luồng chính

1. Người dùng mở trang Chủ đề từ trang Kho, bấm tạo mới, nhập tiêu đề và mô tả tùy chọn. Lưu xong Chủ đề hiện trong tab `Của tôi`, chưa có mục nào.
2. Trang chi tiết Chủ đề không có nút `Chọn từ`; không có lối thêm hay sửa danh sách mục trên giao diện. Danh sách mục (nếu có) hiện theo thứ tự lưu và người xem chỉ đọc.
3. Người tạo Chủ đề thường vẫn sửa được tiêu đề, mô tả và danh sách mục qua API `PATCH /api/study-sets/{id}` và `PUT /api/study-sets/{id}/items`; giao diện không có lối gọi hai thao tác này.
4. Người tạo bấm chia sẻ: server sinh token 32 ký tự thập lục phân và trả link `/library/sets/shared/{token}`; link không chứa id của Chủ đề. Người tạo gửi link cho người khác bằng kênh ngoài hệ thống.
5. Người mở link khi đã đăng nhập xem được Chủ đề và các mục kèm dấu tích theo kho của mình, bấm `Lưu` thì server ghi một dòng tham gia, thêm các mục còn thiếu vào kho và Chủ đề hiện trong tab `Đã lưu`. Mở lại link đã lưu không sinh dòng trùng và không thêm lại mục nào. Chưa đăng nhập thì luồng đăng nhập xong quay lại link. Thu hồi link làm link cũ hết hiệu lực với người chưa tham gia; người đã tham gia giữ quyền xem và học.
6. Người xem (người tạo, người tham gia, hoặc bất kỳ ai đã đăng nhập với Chủ đề chính thức) thấy từng mục dưới dạng thẻ từ vựng dùng chung với lưới trang Từ vựng, xếp thành lưới trong từng nhóm loại nội dung; thẻ hiện nhãn JLPT, loại từ, mặt chữ, cách đọc, nghĩa tiếng Việt và dấu tích khi mục đó đã có trong kho cá nhân của chính người xem; bấm một thẻ mở trang chi tiết của mục đó theo loại nội dung. Danh sách gom theo loại nội dung; ngay trên mỗi danh sách có hai khối `Đã học` (mục đã vào kho của người xem và đạt bậc Quen trở lên theo `mastery.md`) và `Mục` (toàn bộ mục của loại đó trong Chủ đề).
7. Nút chính ở chi tiết Chủ đề theo hai trạng thái sở hữu, không theo trạng thái kho: người xem chưa sở hữu (Chủ đề chính thức hoặc mở bằng link) thấy `Lưu`; bấm `Lưu` thì server ghi thành viên và thêm mọi mục còn thiếu vào kho trong cùng một transaction, đúng luật bắt đơn hiện hành (trạng thái hoang dã, số ngày thuần hóa theo JLPT, không ghi điểm thông thạo). Người đã sở hữu (chủ hoặc đã lưu) thấy `Học`. Sau khi đã sở hữu, nếu Chủ đề còn mục chưa vào kho (chủ thêm mục mới) thì hiện thêm `Thêm vào kho`; mục đã có trong kho bị bỏ qua, không tạo trùng.
8. Người dùng học Chủ đề qua trang thiết lập luyện tập, chọn nguồn là Chủ đề đó. Deck chỉ gồm mục của Chủ đề đã vào kho cá nhân và đang hiện, xếp theo thứ tự ưu tiên của `mastery.md`. Ít hơn ba mục như vậy thì `Bắt đầu` tắt và hiện lý do, như các nguồn khác.

## Thành viên

- Chủ đề hiện **cụm thành viên** cạnh tiêu đề: các hình tròn xếp chồng mép, mỗi hình một chữ cái đầu của `display_name`, chủ đứng đầu rồi theo thứ tự tham gia.
- Tối đa 4 hình; còn người nữa thì hình thứ 5 là `+N` với N là số người còn lại. Trỏ vào một hình hiện tên đầy đủ bằng `title`.
- Hình tròn dùng mực trên nền `--tint`, viền `--bg` dày `2px` để tách mép khi chồng; không dùng màu tier, không dùng ảnh.
- Chủ đề chưa có ai ngoài chủ thì cụm chỉ có một hình của chủ.
- Ai đã đăng nhập cũng thấy `memberCount`; chỉ chủ và người đã lưu thấy danh sách tên, vì Chủ đề chính thức ai đăng nhập cũng mở được, hiện tên người học cho người lạ là lộ dữ liệu học tập.

## Nhập Chủ đề chính thức (admin)

Quản trị viên nhập danh sách Chủ đề chính thức bằng một tệp JSON thay vì sửa DB, để đợt nội dung mới lặp lại được và không cần SSH.

- Mục `Chủ đề` trên sidebar quản trị mở `/admin/sets` với hai tab như khu Nội dung: `Đang có` liệt kê Chủ đề chính thức kèm ô tìm theo tiêu đề hoặc mô tả (bỏ dấu), số mục và số đã học, bấm mở trang Chủ đề; `Thêm Chủ đề` ở `/admin/sets/import` để dán JSON hoặc chọn tệp, bấm `Kiểm` xem trước rồi `Áp` để ghi.
- JSON gồm `sets`, mỗi phần tử có `title` (1 tới 80 ký tự sau trim), `description` (tối đa 500 ký tự, thiếu thì rỗng) và `items` là mảng item id của `content_item`, tối đa 500 mục, không trùng.
- Kiểm trước trả về từng Chủ đề kèm hành động dự kiến: `create` khi chưa có Chủ đề chính thức cùng title, `update` khi đã có, và danh sách lỗi theo vị trí phần tử. Có lỗi thì không ghi gì.
- Áp là một transaction: tạo Chủ đề chính thức mới với `official = true`, `owner_id` null; Chủ đề đã có cùng title thì thay `description` và toàn bộ danh sách mục. Không xoá Chủ đề nào không nằm trong JSON.
- Mục đã có trong Chủ đề nhưng không còn trong JSON thì biến mất khỏi Chủ đề đó, đúng luật thay toàn bộ danh sách mục.
- Các bản JSON dùng để dán được giữ trong repo tại `backend/scripts/data/official-sets/`, mỗi tệp một Chủ đề; các tệp này không tự chạy và không phải migration.
- Mỗi lần `Áp` ghi thêm một **lượt nhập**: admin, thời điểm, số Chủ đề tạo mới, số cập nhật, và từng Chủ đề đã ghi kèm hành động. Lượt nhập ghi trong cùng transaction với việc tạo/cập nhật Chủ đề; tệp lỗi không sinh lượt nào.
- Tab `Thêm Chủ đề` có một thẻ nhập tệp và danh sách `Các lượt nhập` mới nhất trước. Mỗi lượt dùng chung badge trạng thái với lượt nhập nội dung (`Đã áp`), kèm `#id`, số Chủ đề tạo mới và cập nhật, thời điểm; bấm một lượt mở trang chi tiết `/admin/sets/imports/{id}` liệt kê từng Chủ đề, bấm tên mở trang Chủ đề tương ứng.
- Xoá Chủ đề chính thức sau này không xoá lượt nhập đã ghi: dòng chi tiết giữ tiêu đề tại thời điểm nhập, `setId` thành rỗng.

## Hợp đồng API

Endpoint nằm trong module thư viện (đặt cạnh `practice_group`), quy ước DTO và lỗi theo `backend/docs/api-conventions.md`. Mọi endpoint cần phiên đăng nhập; route ghi cần CSRF. Người không phải người tạo và không phải người tham gia nhận 404 cho mọi thao tác trên Chủ đề thường, kể cả đọc, để trạng thái tồn tại của Chủ đề không lộ. Người tham gia gọi thao tác chỉ dành cho người tạo nhận 403. Chủ đề chính thức (`official = true`) ai đã đăng nhập cũng đọc được; không ai sửa, xoá, tạo hay thu hồi link chia sẻ trực tiếp qua các endpoint Chủ đề, admin gọi các thao tác đó nhận 403; Chủ đề chính thức chỉ đổi bằng `POST /api/admin/study-sets/import`.

| Method | Đường dẫn | Vào | Ra |
| --- | --- | --- | --- |
| GET | `/api/study-sets` | | Chủ đề của người gọi: mình tạo (`owner: true`) và mình đã tham gia (`owner: false`); mỗi mục gồm `id`, `title`, `description`, `owner`, `official`, `itemCount`, `inLibraryCount` là số mục đã vào kho của người gọi, `learnedCount` là số mục đã vào kho và đạt bậc Quen trở lên |
| GET | `/api/study-sets/official` | | Chủ đề chính thức (`official = true`) kèm cùng các số đếm theo người gọi như `GET /api/study-sets`; sắp theo `updated_at` giảm dần |
| POST | `/api/study-sets` | `title`, `description` | 201 chi tiết Chủ đề vừa tạo |
| GET | `/api/study-sets/{id}` | | chi tiết Chủ đề: tiêu đề, mô tả, `owner`, `official`, `saved`, `canEdit`, `memberCount`, `members`, danh sách mục theo `position` kèm `itemType`, `surface`, `reading`, `meaningVi`, `inLibrary` và `score` của người xem; `saved` là chủ hoặc đã lưu; `members` chỉ có khi người gọi là chủ hoặc đã lưu, tối đa 4 người kèm `displayName`, chủ đứng đầu rồi theo thứ tự tham gia; `canEdit` là người gọi là người tạo Chủ đề thường, Chủ đề chính thức luôn `false`; `sharePath` chỉ trả khi `canEdit` và đã có link, còn lại `null` |
| PATCH | `/api/study-sets/{id}` | `title`, `description` | chi tiết Chủ đề sau khi sửa; chỉ người tạo |
| PUT | `/api/study-sets/{id}/items` | `itemIds` | danh sách mục mới theo thứ tự đã gửi; chỉ người tạo |
| DELETE | `/api/study-sets/{id}` | | 204; chỉ người tạo |
| POST | `/api/study-sets/{id}/share` | | `{ sharePath }` dạng `/library/sets/shared/{token}`; chỉ người tạo Chủ đề thường; đã có token thì trả lại link hiện tại; Chủ đề chính thức trả 403 |
| DELETE | `/api/study-sets/{id}/share` | | 204; chỉ người tạo Chủ đề thường; thu hồi link, giữ nguyên người tham gia; Chủ đề chính thức trả 403 |
| GET | `/api/study-sets/shared/{token}` | | xem trước Chủ đề theo token trong link, kèm `inLibrary` của người xem; token sai hoặc đã thu hồi trả 404 |
| POST | `/api/study-sets/{id}/save` | `token` tùy chọn | `{ added }` là số mục vừa thêm vào kho; ghi người gọi vào thành viên (idempotent) và thêm mọi mục còn thiếu của Chủ đề vào kho; gọi lại trả `added` bằng 0. Người đã đọc được Chủ đề lưu được luôn; người mới mở link chia sẻ phải gửi kèm `token` đúng của link, thiếu hoặc sai token trả 404 |
| POST | `/api/admin/study-sets/validate` | `sets` | 200 `{ sets: [{ title, action, itemCount }], errors: [{ index, message }] }`; admin-only; không ghi gì |
| POST | `/api/admin/study-sets/import` | `sets` | 201 `{ runId, created, updated }`; admin-only; 422 kèm `errors` khi có lỗi và không ghi gì |
| GET | `/api/admin/study-sets/imports` | | `{ runs: [{ id, createdAt, setCount, createdCount, updatedCount, adminEmail }] }`, mới nhất trước; admin-only |
| GET | `/api/admin/study-sets/imports/{id}` | | `{ id, createdAt, createdCount, updatedCount, adminEmail, items: [{ setId, title, action, itemCount }] }`; 404 khi không có lượt; admin-only |
| POST | `/api/library/items/bulk` | `itemIds` | `{ added }` là số mục vừa thêm vào kho; mục đã có trong kho không tính; người tạo và người tham gia của Chủ đề đều gọi được với các mục của Chủ đề đó |

- `itemIds` tối đa 500 mục; trùng lặp, mục không tồn tại trong `content_item`, hoặc mục đang ẩn trả 422 và không ghi gì. Áp cho cả `PUT /items` và `POST /items/bulk`.
- `title` sau khi trim dài 1 tới 80 ký tự; rỗng hoặc dài hơn trả 422. `description` dài quá 500 ký tự trả 422; thiếu thì coi như chuỗi rỗng.
- Token chia sẻ do server sinh ngẫu nhiên và duy nhất; người dùng không tự đặt token. Ai có link đều xem trước được Chủ đề qua endpoint xem trước; muốn Chủ đề hiện trong danh sách của mình, có mục trong kho và học được thì bấm `Lưu` (endpoint `save`).
- Bắt một từ vào kho không ghi điểm thông thạo; mục vào kho ở trạng thái hoang dã, `score: null` cho tới khi thuần hóa xong.
- Thêm vào kho hàng loạt dùng cùng luật với bắt đơn ở `inventory.md`: cùng cách tính số ngày thuần hóa theo JLPT, không ghi điểm thông thạo, và idempotent theo từng mục (mục đã có trong kho giữ nguyên).
- Tìm từ để gom chạy ở client trên kho từ vựng đã nạp, như trang Từ vựng; đợt này không có endpoint tìm riêng cho Chủ đề.

Chi tiết kỹ thuật của module (package, migration, invariant) ghi ở `backend/docs/study-sets.md` khi bắt đầu implement, cùng lượt với code.

## Acceptance criteria

| ID | Điều kiện | Cách kiểm |
| --- | --- | --- |
| `AC-1` | Tạo Chủ đề với tiêu đề hợp lệ trả 201; tiêu đề rỗng hoặc quá 80 ký tự, mô tả quá 500 ký tự trả 422 và không tạo dòng nào. | `StudySetIntegrationTest#createValidatesTitle` |
| `AC-2` | `PUT /items` thay toàn bộ danh sách theo thứ tự đã gửi; `itemIds` trùng, quá 500 mục, mục không tồn tại hoặc đang ẩn trả 422 và danh sách cũ không đổi. | `StudySetIntegrationTest#replaceItemsReorders` và `#replaceItemsRejectsInvalidInput` |
| `AC-3` | Chỉ người tạo Chủ đề thường sửa được tiêu đề, mô tả, danh sách mục, xoá Chủ đề, tạo và thu hồi link; người tham gia gọi các thao tác đó nhận 403, người lạ nhận 404. Với Chủ đề chính thức, không ai sửa, xoá hay chia sẻ được, admin cũng nhận 403. | `StudySetIntegrationTest#onlyOwnerMutates` và `#officialSetIsReadableButReadOnly` |
| `AC-4` | Mở link đúng token xem trước được Chủ đề không cần lưu trước; token sai hoặc link đã thu hồi trả 404. `POST /save` ghi người gọi làm thành viên và thêm mục còn thiếu vào kho; gọi lại không sinh dòng trùng và trả `added` bằng 0. | `StudySetIntegrationTest#sharedPreviewAndSaveByToken` |
| `AC-5` | Sau khi người tạo thu hồi link, link cũ trả 404 kể cả xem trước, người đã tham gia vẫn xem và học Chủ đề bình thường. | `StudySetIntegrationTest#revokeLinkKeepsMembers` |
| `AC-6` | Người không phải người tạo và không phải người tham gia đọc chi tiết Chủ đề thường nhận 404; người tạo và người tham gia đọc được. Chủ đề chính thức thì mọi người đã đăng nhập đọc được. | `StudySetIntegrationTest#foreignSetIsNotFound` và `#officialSetIsReadableButReadOnly` |
| `AC-7` | Chi tiết Chủ đề trả `inLibrary` và `score` của chính người xem cho từng mục; hai người xem cùng một Chủ đề thấy dấu hiệu khác nhau theo kho của từng người. | `StudySetIntegrationTest#detailMarksInLibraryPerViewer` |
| `AC-8` | Thêm vào kho hàng loạt tạo dòng kho cho các mục chưa có, bỏ qua mục đã có và trả đúng số mục vừa thêm; gọi lại lần hai trả `added` bằng 0. | `StudySetIntegrationTest#bulkCatchAddsOnlyMissing` |
| `AC-9` | Mục vừa thêm hàng loạt có cùng trạng thái và số ngày thuần hóa theo JLPT như bắt từng mục một, và không ghi điểm thông thạo. | `StudySetIntegrationTest#bulkCatchMatchesSingleCatch` |
| `AC-10` | Thêm vào kho hàng loạt chứa mục không tồn tại hoặc đang ẩn trả 422 và không thêm mục nào. | `StudySetIntegrationTest#bulkCatchRejectsInvalidInput` |
| `AC-11` | Xoá Chủ đề xoá các dòng mục và dòng tham gia theo cascade; `inventory_item` và `item_progress` của mọi người dùng không đổi. | `StudySetIntegrationTest#deleteCascadesWithoutTouchingProgress` |
| `AC-12` | Mọi endpoint trả 401 khi chưa đăng nhập; route ghi thiếu CSRF trả 403. | `StudySetIntegrationTest#endpointsRequireAuthAndCsrf`. |
| `AC-13` | Trang chi tiết mọi Chủ đề không có nút `Chọn từ`; Chủ đề cá nhân của người tạo vẫn có nút `Chia sẻ`. | `StudySetsPage.test.tsx`, test Chủ đề chỉ đọc và test chia sẻ |
| `AC-14` | Chi tiết Chủ đề hiện dấu tích cho đúng các mục đã có trong kho của người xem và không hiện dấu tích cho mục chưa có; bấm một mục mở trang chi tiết của mục đó. | `StudySetsPage.test.tsx`, test dấu tích theo kho và link mục |
| `AC-15` | Ở trang thiết lập luyện tập, chọn Chủ đề của mình hoặc Chủ đề đã tham gia làm nguồn thì deck chỉ gồm mục của Chủ đề đã vào kho và đang hiện; dưới ba mục như vậy thì `Bắt đầu` tắt. | `PracticeSetupPage.test.tsx` test "starts a round from a topic source" chỉ kiểm mở lượt với nguồn Chủ đề; nguồn `PracticeSetupPage.tsx:120-150` lọc `visible` (bỏ mục ẩn và thiếu trường) rồi giao với danh sách mục Chủ đề; chưa test Chủ đề còn mục chưa vào kho hoặc dưới 3 mục. |
| `AC-16` | Trang Chủ đề hiện tab `Của tôi` gồm đúng các Chủ đề người dùng tạo và tab `Đã lưu` gồm đúng các Chủ đề người dùng đã tham gia; trang Kho có nút vào trang Chủ đề. | `StudySetsPage.test.tsx`, test hai tab |
| `AC-17` | Ngay trên danh sách của mỗi loại nội dung có khối `Đã học` đếm mục đã vào kho và đạt bậc Quen trở lên, và khối `Mục` đếm toàn bộ mục của loại đó; mục đã vào kho nhưng chưa đạt Quen không tính vào `Đã học`. | `StudySetsPage.test.tsx`, test khối thống kê theo loại |
| `AC-18` | Chủ đề tạo qua API luôn có `official = false`; Chủ đề chính thức có `owner = false`, `canEdit = false` với mọi người kể cả admin, và `sharePath` luôn `null`; admin gọi PATCH, PUT items, DELETE hoặc share trên Chủ đề chính thức nhận 403. Trang chi tiết Chủ đề chính thức không hiện `Chọn từ` và `Chia sẻ`; mọi Chủ đề đều không có `Chọn từ`. | `StudySetIntegrationTest#officialSetIsReadableButReadOnly`; `StudySetsPage.test.tsx`, test Chủ đề chính thức chỉ đọc |
| `AC-19` | `GET /api/study-sets/official` chỉ trả Chủ đề chính thức, kèm `inLibraryCount` và `learnedCount` theo người gọi; tab `Có sẵn` hiện đúng các Chủ đề đó. | `StudySetIntegrationTest#officialCatalogListsOnlyOfficialSets`; `StudySetsPage.test.tsx`, test tab Có sẵn |
| `AC-20` | Chủ đề chính thức đọc được vẫn lưu được bằng `POST /save` dù không có link chia sẻ; sau khi lưu, Chủ đề có trong tab `Đã lưu`, các mục thiếu đã vào kho, chi tiết trả `saved = true`; gọi lại trả `added = 0`. | `StudySetIntegrationTest#saveOfficialSetAddsMissingItems` |
| `AC-21` | Chi tiết Chủ đề hiện `Lưu` khi người xem chưa sở hữu và `Học` khi đã sở hữu; không còn đổi nút theo trạng thái kho của mục. | `StudySetsPage.test.tsx`, test nút Lưu và Học |
| `AC-22` | Cụm thành viên hiện tối đa 4 hình tròn chữ cái đầu, chủ đứng đầu; quá 4 người thì hình cuối là `+N`; chủ và người đã lưu thấy tên, người lạ chỉ thấy `memberCount`. | `StudySetsPage.test.tsx` test "shows the owner a member cluster with initials" và test người lạ thấy `+3`; nguồn `StudySetService.java:221-238` giới hạn 4 tên, `StudySetDetailPage.tsx:331-355` tính `+N`; chưa test trường hợp quá 4 thành viên. |
| `AC-23` | `POST /api/admin/study-sets/validate` báo lỗi theo vị trí cho title rỗng hoặc quá 80 ký tự, mô tả quá 500, mục trùng, mục không tồn tại hoặc đang ẩn, hai Chủ đề trùng title trong cùng tệp; trả đúng `create`/`update` cho từng Chủ đề hợp lệ. | `AdminStudySetIntegrationTest#validateReportsErrors` |
| `AC-24` | `POST /api/admin/study-sets/import` tạo Chủ đề chính thức mới khi title chưa có, cập nhật description và thay toàn bộ mục khi title đã có; gọi lại cùng tệp không tạo thêm Chủ đề và trả `created = 0`; có một lỗi bất kỳ thì không ghi gì. | `AdminStudySetIntegrationTest#importUpsertsOfficials` |
| `AC-25` | `/admin/sets` có tab `Đang có` và `Thêm Chủ đề`; tab sau dán được JSON, `Kiểm` hiện bảng tạo mới/cập nhật và lỗi, `Áp` gọi import và báo kết quả. | `AdminSetsBrowsePanel.test.tsx`; `AdminSetsPanel.test.tsx` |
| `AC-26` | Mỗi lần `Áp` thành công ghi đúng một lượt nhập với số tạo mới, số cập nhật và từng Chủ đề kèm hành động; tệp có lỗi không sinh lượt nào. | `AdminStudySetIntegrationTest#importRecordsRun` |
| `AC-27` | `GET /api/admin/study-sets/imports` trả lượt mới nhất trước kèm email admin; `GET /api/admin/study-sets/imports/{id}` trả đúng các Chủ đề của lượt; người không phải admin nhận 403. | `AdminStudySetIntegrationTest#listsImportRuns` |
| `AC-28` | Tab `Đang có` liệt kê Chủ đề chính thức, lọc theo tiêu đề hoặc mô tả bỏ dấu; tab `Thêm Chủ đề` liệt kê lượt nhập với badge `Đã áp`, bấm một lượt mở trang chi tiết với từng Chủ đề và hành động. | `AdminSetsBrowsePanel.test.tsx`; `AdminSetsPanel.test.tsx` |

## Câu hỏi mở

- Lớp học: thực thể lớp, giáo viên thêm học sinh, và học sinh có cần tham gia bằng link riêng nữa không. Spec riêng.
- AI sinh nội dung từ chất liệu người tạo đưa vào, rồi người tạo duyệt trước khi dùng: spec riêng.
- Loại nội dung ngoài từ vựng trong Chủ đề (ngữ pháp, kanji, bài đọc): mỗi loại cần khóa tham chiếu và cách hiện riêng; bài đọc còn thuộc Phase 5.
- Gắn nhãn topic lên `content_item` để gom sẵn theo chủ đề (động vật, ẩm thực): việc nội dung riêng, đợt này người dùng tự tìm từ và tự đặt tên Chủ đề.
- Token chia sẻ hết hạn theo thời gian hay chỉ khi thu hồi. Đợt đầu chỉ thu hồi thủ công.
- Giới hạn số Chủ đề và số mục mỗi người tạo được, nếu cần chống lạm dụng. Đợt đầu chưa đặt giới hạn ngoài tối đa 500 mục mỗi Chủ đề.
- Thứ tự mục trong Chủ đề có quyết định thứ tự học hay không. Đợt này deck vẫn xếp theo `mastery.md` như mọi nguồn.
- Thư mục khám phá Chủ đề công khai của người dùng ngoài link chia sẻ. Catalog đợt này chỉ duyệt Chủ đề chính thức.
