---
serve-purpose: Khu quản trị; chỉnh tham số hệ thống và xem số liệu vận hành mà không phải sửa code rồi deploy.
status: implemented
decided-by: chủ dự án
decided-on: 2026-11-16
updated-on: 2026-12-17
implementation: code đã merge trên main; không cờ riêng; migration V7__admin.sql, V8__feedback_status.sql, V9__feedback_status_change.sql; chạy dev local và prod
verification: 2026-12-17; ./mvnw -B test (381 pass, 0 fail, 0 error, 2 skipped); npm run lint (exit 0), npm test (389 pass, 53 file), npm run build (pass); AC-1..AC-23 met; local dev, Testcontainers Postgres 17, jsdom
related-docs:
  - docs/features/mastery.md
  - backend/docs/admin.md
  - backend/docs/progress.md
---

# Feature: Admin

## Mục tiêu

Chỉnh tham số của hệ bằng giao diện thay vì sửa hằng số trong code rồi deploy, và xem nhanh tình hình hệ thống mà không phải mở database. Đợt đầu phục vụ chính chủ dự án: cân lại điểm thông thạo sau khi chơi thử.

Khu quản trị là chức năng nền tảng, không thuộc riêng một module nào: mọi module dùng chung hệ điểm đều hưởng.

## Phạm vi

Trong phạm vi (đợt đầu):

- Khu quản trị dùng đúng khung và sidebar của app; cùng thành phần với các màn học, chỉ thay bộ mục: các trang quản trị đứng chỗ các trạm học. Không có hàng tab riêng.
- Vào từ mục `Quản trị` trên sidebar (chỉ hiện với tài khoản quản trị) hoặc từ khối Quản trị ở màn Tài khoản.
- Các trang con: `/admin` (Dashboard), `/admin/config` (Điều khiển), `/admin/feedback` (Góp ý), `/admin/content` (kho đang chạy), `/admin/content/review` (Mức rà), `/admin/content/import` (danh sách lượt nhập), `/admin/content/import/:id` (chi tiết một lượt), `/admin/content/items/:itemId` (sửa một mục).
- **Dashboard** (`/admin`): biểu đồ người dùng, hoạt động và phân bố streak. Chỉ đọc.
- **Điều khiển** (`/admin/config`): chỉnh tham số điểm thông thạo, lưu qua API, áp dụng cho lần chấm kế tiếp.
- **Góp ý** (`/admin/feedback`): thống kê theo trạng thái, danh sách góp ý gần nhất, và đổi trạng thái ngay trên danh sách.
- **Nội dung** (`/admin/content`): tìm và sửa từng mục đang chạy; tab **Thêm nội dung mới** để nhập file, chạy cổng và duyệt. Chi tiết ở `content-store.md`.

Ngoài phạm vi (để sau):

- Quản lý người dùng, phân quyền nhiều mức.
- Trạng thái báo cáo lỗi theo từng câu; spec riêng ở `feedback.md`; `content-status.md` chỉ nói mức rà theo mục.
- Khôi phục giá trị cũ từ lịch sử thay đổi (lịch sử theo từng mục đã có ở trang sửa).
- Cấu hình cho hệ thống ôn tập (SRS), giới hạn phiên, nội dung sinh tự động.
- Chi tiết `item_progress` theo từng mục.

## Quyền quản trị

Quyền là cột `role` trên bảng `users`, hai giá trị `USER` và `ADMIN`. Không có khái niệm vai trò thứ ba trong đợt này.

- Cấp quyền bằng biến môi trường `APP_ADMIN_EMAILS` (danh sách email, cách nhau bởi dấu phẩy). Lúc khởi động, backend đặt `role = ADMIN` cho các tài khoản khớp email; so sau khi chuẩn hoá chữ thường, giống luật email của đăng nhập. Không tự hạ quyền ai.
- Cấp và thu quyền qua `PATCH /api/admin/users/{id}/role`, chỉ tài khoản quản trị gọi được. Không cần sửa env hay chạy SQL.
- Không hạ được quản trị viên cuối cùng; hệ sẽ không còn ai vào khu quản trị. Muốn đổi người giữ quyền thì cấp quyền cho người mới trước.
- JWT không mang role. Mỗi request `/api/admin/**` đọc role từ database, nên thu quyền có hiệu lực ngay, không chờ token hết hạn.

## Điều khiển

Nhóm tham số điểm thông thạo. Bảng này định danh tham số chỉnh được, khoảng hợp lệ và ý nghĩa; **giá trị hiện hành không chép ở đây**; nguồn là tab Điều khiển và `docs/features/mastery.md` giữ công thức.

| Tham số | Ý nghĩa | Mặc định | Ràng buộc |
| --- | --- | --- | --- |
| `gain` | điểm cộng khi trả lời đúng | 2.0 | `0 < gain ≤ 100` |
| `loss` | điểm trừ khi trả lời sai | 1.0 | `0 < loss ≤ 100` |
| `decayPerDay` | điểm giảm mỗi ngày kể từ lần luyện cuối | 0.5 | `0 ≤ decayPerDay ≤ 100` |

Ràng buộc chung:

- Điểm lưu **một chữ số thập phân** (`numeric(4,1)`). Giá trị nhiều hơn một chữ số thập phân bị từ chối, không làm tròn; mức `0.25` từng bị làm tròn thành `0.3` và âm thầm sai.
- Không chỉnh `min`, `max` hay ngưỡng bậc qua giao diện đợt này. `min`/`max` giữ 0/100; bậc vẫn là hằng số phía client theo `mastery.md`, đổi ở server sẽ làm giao diện hiển thị lệch với cách chấm.
- Giá trị mới áp cho lần chấm kế tiếp, không hồi tố điểm đã lưu. EXP cộng theo `gain` hiện hành, cùng một nguồn.
- Ghi một phần: tham số không gửi lên giữ nguyên giá trị cũ.

## Dashboard

Số liệu đọc từ dữ liệu đã có, không thêm bảng. Ranh giới ngày tính theo `Asia/Ho_Chi_Minh`, cùng luật với `ActivityRules`. "Ngày có học" nghĩa là ngày có ít nhất một lượt luyện hoàn chỉnh; đúng định nghĩa trong `docs/features/activity.md`.

| Biểu đồ | Trục | Nguồn | Định nghĩa |
| --- | --- | --- | --- |
| Lượt luyện 7 ngày | 7 ngày | `user_activity` | tổng `count` mỗi ngày; ngày trống trả 0 |
| Người học mỗi ngày | 7 ngày | `user_activity` | số `user_id` khác nhau có dòng mỗi ngày |
| Tài khoản mới | 7 ngày | `users` | `created_at` rơi vào ngày đó |
| Chuỗi ngày có học | 4 nhóm | `user_activity` | số người theo độ dài chuỗi hiện tại: `0`, `1–2`, `3–6`, `≥7` |

Streak của một người là chuỗi ngày có học dài nhất còn sống; kết thúc hôm nay hoặc hôm qua. Người chưa từng học nằm ở nhóm `0`. Bốn nhóm cộng lại bằng tổng tài khoản, và nhóm `≥7` bằng con số "người có streak ≥ 7".

- `user_activity` hiện chỉ có loại `kana-practice`, nên "lượt luyện" là lượt luyện kana. Khi có loại nội dung mới, biểu đồ tự cộng thêm; không sửa dashboard.
- Không có dữ liệu thì biểu đồ trống và danh sách rỗng, không phải màn lỗi.

## Góp ý

Trang riêng, không nằm trên dashboard, và không dùng biểu đồ; số đếm theo trạng thái mới là thứ cần thấy.

Ba trạng thái:

| Trạng thái | Nghĩa |
| --- | --- |
| `new` | chờ xử lý; chưa ai xem |
| `acknowledged` | đã ghi nhận, đang xử lý |
| `resolved` | đã xử lý xong |

| Thành phần | Nguồn | Định nghĩa |
| --- | --- | --- |
| Bốn con số: tổng, mỗi trạng thái một số | `feedback.status` | đếm theo cột `status`; tổng là tổng của ba nhóm |
| Danh sách | `feedback` | sắp theo `created_at` giảm dần; mỗi dòng là một khối riêng, có nhãn loại (mỗi loại một màu, xem `DESIGN.md` §1), nội dung, ngữ cảnh, email người gửi, thời điểm, trạng thái |
| Bộ lọc | - | một dropdown: `Gần nhất` (tất cả) và từng loại `Lỗi` / `Nội dung` / `Góp ý` / `Khác`; lọc ngay trên client |
| Tổng theo lọc | `feedback` | số góp ý khớp bộ lọc hiện tại, hiện cạnh dropdown |
| Phân trang | - | 20 góp ý một trang, nút `Trước` / `Sau`; đổi bộ lọc thì về trang 1 |

Quy tắc trạng thái:

- Trạng thái lưu trong bảng `feedback`, mặc định `new` khi người dùng gửi.
- Mỗi lần đổi trạng thái ghi một dòng vào `feedback_status_change`: từ trạng thái nào, sang trạng thái nào, ai đổi, khi nào. Bấm lại đúng trạng thái đang có thì không sinh dòng mới.
- Dòng góp ý hiện lần đổi gần nhất: người đổi và thời điểm.
- Chỉ quản trị viên đổi được, bằng nút trên dòng góp ý. Đổi xong, số đếm cập nhật ngay.
- Mở trang **không** tự đổi trạng thái của góp ý nào; "đã xem" và "đã ghi nhận" là hai chuyện khác nhau.
- Không có trạng thái thứ tư và không có ghi chú xử lý. Mọi lần đổi vẫn ghi vào `feedback_status_change`; dòng góp ý chỉ hiện lần đổi gần nhất, không có màn lịch sử.


## Hợp đồng API

Shape đầy đủ theo OpenAPI sinh từ code (`/v3/api-docs`), tag `admin`. Docs này giữ phần OpenAPI không diễn tả được.

- `GET /api/admin/config` → 200, ba tham số cùng `updatedAt` của lần ghi gần nhất.
- `PUT /api/admin/config` → body chứa một, hai hoặc ba tham số; 200 trả về giá trị đã áp (đầy đủ ba tham số); 400 khi giá trị không hợp lệ, kèm `errors` theo từng trường.
- `GET /api/admin/dashboard` → 200: số người dùng, số hoạt động, phân bố streak và chuỗi 7 ngày (tài khoản mới, lượt luyện, người có học).
- `GET /api/admin/feedback` → 200: tổng, số theo từng trạng thái, toàn bộ góp ý mới nhất trước. Lọc theo loại làm ở client.
- `PATCH /api/admin/feedback/{id}` → body `{ status }`, 200 trả góp ý đã đổi; 400 khi thiếu hoặc sai trạng thái; 404 khi id không tồn tại.
- `PATCH /api/admin/users/{id}/role` → body `{ role }` (`USER` hoặc `ADMIN`), 200 trả tài khoản đã đổi; 400 khi thiếu/sai quyền hoặc khi hạ quản trị viên cuối cùng; 404 khi id không tồn tại.
- Tài khoản không phải quản trị: 403. Chưa đăng nhập: 401. Cả ba endpoint đều yêu cầu CSRF như mọi request thay đổi dữ liệu.

## Acceptance criteria

| ID | Điều kiện | Cách kiểm |
| --- | --- | --- |
| `AC-1` | Tài khoản không phải quản trị gọi API quản trị nhận 403; chưa đăng nhập nhận 401. | `backend/src/test/java/com/ganbarou/admin/AdminIntegrationTest.java` test `endpointsRequireAuth`, `regularUserIsForbidden`, `feedbackStatusFlowIsAdminOnly`, `contentEndpointsRequireAuth`, `roleCanBeGrantedAndRevokedThroughTheApi`. |
| `AC-2` | Tài khoản không phải quản trị không thấy mục `Quản trị` trên sidebar và mở `/admin` bị chuyển về `/`. | chưa có test frontend; nguồn `frontend/src/app/nav.ts:41`, `Sidebar.tsx:57`, `router.tsx:143`, `guards.tsx:106`. |
| `AC-3` | Tài khoản quản trị thấy sidebar quen thuộc với Dashboard, Điều khiển, Góp ý, Nội dung; mục đang mở đánh dấu như mọi trạm khác. | chưa có test sidebar quản trị; nguồn `frontend/src/features/admin/nav.ts:7`, `router.tsx:146`, `Sidebar.tsx:123`. |
| `AC-4` | Đổi `gain`, `loss`, `decayPerDay` có hiệu lực ở câu chấm kế tiếp, không cần khởi động lại backend. | `AdminIntegrationTest#changedGainAppliesToTheNextAnswerAndToExp`; `ScoreRulesTest#configuredParamsReplaceTheDefaults`; chưa test đổi `loss` hoặc `decayPerDay` qua API rồi chấm ngay. |
| `AC-5` | EXP của câu trả lời đúng tăng theo `gain` hiện hành. | `AdminIntegrationTest#changedGainAppliesToTheNextAnswerAndToExp` kiểm `exp = 5.0`; nguồn `ProgressService.java:43`. |
| `AC-6` | Giá trị không hợp lệ bị chặn kèm lý do: ngoài khoảng cho phép, hoặc nhiều hơn một chữ số thập phân. `decayPerDay = 0` hợp lệ. | `ConfigValidatorTest#gainAndLossMustBePositive`, `#decayMayBeZeroButNotNegative`, `#everythingCapsAtHundred`, `#moreThanOneDecimalIsRejectedNotRounded`, `#nullIsReportedAsOutOfRange`; `AdminIntegrationTest#invalidValuesAreRejectedWithFieldErrors`, `#adminReadsDefaultsAndWritesNewValues`; `AdminArea.test.tsx` test "hiện lỗi theo trường khi server từ chối". |
| `AC-7` | `PUT` chỉ đổi tham số có trong body; tham số vắng mặt giữ nguyên giá trị cũ. | `AdminIntegrationTest#partialWriteLeavesOtherValuesAlone`. |
| `AC-8` | Giá trị đã lưu đọc lại đúng bằng giá trị đã ghi. | `AdminIntegrationTest#adminReadsDefaultsAndWritesNewValues`. |
| `AC-9` | Số liệu khớp truy vấn trực tiếp trên dữ liệu thật, ranh giới ngày theo giờ Việt Nam. | `AdminIntegrationTest#dashboardCountsMatchSeededRows`; nguồn `DashboardService.java:63`, `ActivityRules.java:16`; chưa test dữ liệu sát ranh giới nửa đêm. |
| `AC-10` | Dashboard và trang Góp ý chỉ dùng biểu đồ cột cho số đếm rời rạc; không đường nối, không kèm dòng số phụ kiểu "hôm nay N , cả tuần M". | `AdminArea.test.tsx` test "dashboard vẽ biểu đồ chứ không liệt kê số phụ"; `charts.test.ts` kiểm chiều cao cột; nguồn `BarChart.tsx:15`, `FeedbackPanel.tsx:99`. |
| `AC-11` | Chuỗi 7 ngày luôn đủ bảy điểm, kể cả ngày không có dữ liệu. | `AdminIntegrationTest#dashboardCountsMatchSeededRows` kiểm `series` có 7 phần tử; nguồn `DashboardService.java:114`; chưa test riêng giá trị 0 cho ngày trống. |
| `AC-12` | Bốn nhóm streak cộng lại bằng tổng tài khoản. | `AdminIntegrationTest#dashboardCountsMatchSeededRows` cộng bốn nhóm streak bằng tổng tài khoản. |
| `AC-13` | Trang Góp ý tách khỏi dashboard: mở `/admin/feedback` không tải lại số liệu hoạt động. | chưa có test việc không gọi API dashboard; nguồn `router.tsx:153`, `FeedbackPanel.tsx:55`, `hooks.ts:57`; `AdminArea.test.tsx` test "trang Góp ý hiện thống kê trạng thái và danh sách". |
| `AC-14` | Ba trạng thái cộng lại bằng tổng góp ý. | Nguồn `AdminFeedbackService.java:51`; `AdminIntegrationTest#feedbackStatusFlowIsAdminOnly`; `AdminArea.test.tsx` fixture `total: 4`, `counts: {1, 2, 1}`; chưa assert tổng ba nhóm. |
| `AC-15` | Mỗi lần đổi trạng thái có đúng một dòng vết với `from`, `to`, người đổi, thời điểm; đổi lại về trạng thái trước đó vẫn ghi dòng mới. | `AdminIntegrationTest#feedbackStatusFlowIsAdminOnly` kiểm một dòng vết `new -> acknowledged`; chưa kiểm `changed_at` và chưa test đổi `new -> acknowledged -> new`. |
| `AC-16` | Hạ quyền quản trị viên cuối cùng bị từ chối 400; cấp quyền cho người khác rồi mới hạ được. | `AdminUserServiceTest#lastAdminCannotBeDemoted`, `#adminCanBeDemotedWhenAnotherRemains`; `AdminIntegrationTest#roleCanBeGrantedAndRevokedThroughTheApi`; nguồn `ApiExceptionHandler.java:135`; chưa test API hạ admin cuối cùng. |
| `AC-17` | Cấp quyền qua API có hiệu lực ở request kế tiếp của tài khoản đó, không cần đăng nhập lại. Mở trang không đổi trạng thái nào; chỉ thao tác đổi trạng thái mới ghi dữ liệu. | `AdminIntegrationTest#roleCanBeGrantedAndRevokedThroughTheApi` và `#removingTheRoleTakesEffectImmediately`; chưa test vế mở trang không đổi trạng thái; nguồn `AdminFeedbackService.java:50`, `FeedbackPanel.tsx:55`. |
| `AC-18` | Đổi bộ lọc chỉ đổi danh sách hiển thị và con số tổng cạnh dropdown; bốn con số trạng thái luôn tính trên toàn bộ góp ý. | `AdminArea.test.tsx` test "lọc danh sách góp ý theo loại ở client" và `1 góp ý` cạnh dropdown; nguồn `FeedbackPanel.tsx:75,101,128`; chưa assert bốn số trạng thái giữ nguyên khi lọc. |
| `AC-19` | Mỗi trang tối đa 20 góp ý. Bộ lọc và phân trang chạy trên client vì API trả đủ dòng; đổi bộ lọc đưa về trang 1. | `AdminArea.test.tsx` test "phân trang 20 góp ý một trang"; nguồn `FeedbackPanel.tsx:30,77,116`, `AdminFeedbackService.java:61`; chưa test đổi lọc khi đang ở trang 2. |
| `AC-20` | Góp ý chưa xử lý là những dòng còn ở `new` hoặc `acknowledged`. | chưa có test trực tiếp vì không có endpoint hay field `unresolved`; nguồn `FeedbackStatus.java:10`, `FeedbackPanel.tsx:32`. |
| `AC-21` | Dashboard chỉ đọc: không có thao tác nào thay đổi dữ liệu. | chưa có test riêng; nguồn `AdminController.java:58` chỉ có `@GetMapping("/dashboard")`, `DashboardService.java:61` `@Transactional(readOnly = true)`, `DashboardPanel.tsx:15`. |
| `AC-22` | Hệ chưa có dữ liệu thì dashboard hiện 0 và danh sách rỗng. | chưa có test dashboard rỗng và danh sách rỗng; nguồn `charts.test.ts` test "mọi giá trị bằng 0 thì không có cột nào", `DashboardService.java:90,116`, `FeedbackPanel.tsx:131`. |
| `AC-23` | Đổi tham số không ghi lại `item_progress.score`; phần suy giảm từ `updated_at` tới lúc đọc hoặc chấm tính theo `decayPerDay` hiện hành. | chưa có test; nguồn `ConfigService.java:42`, `ProgressService.java:35,58,64`. |

## Known limitations

- Cấu hình chưa có audit log: chỉ biết giá trị hiện tại và thời điểm ghi gần nhất. Nội dung thì có `content_item_change` và lịch sử trên trang mục.
- Không khôi phục được giá trị cũ bằng giao diện.
- Không có trạng thái `in-progress` riêng; `new` + `acknowledged` là góp ý mở, `resolved` là đã xử lý xong.
- Không cấu hình được ngưỡng bậc và `min`/`max`.
- Không có màn quản lý người dùng hay cấp quyền.
- Danh sách góp ý trả hết một lượt, chưa phân trang; lọc theo loại chạy trên client. Khi số góp ý lên hàng trăm thì chuyển sang lọc và phân trang ở server.

## Câu hỏi mở

- Có ghi audit log ngay từ đợt sau không, hay chờ tới khi có người thứ hai dùng khu quản trị.
- Ngưỡng bậc và nhãn bậc có chỉnh qua UI không, khi nào chuyển bậc sang tính phía server.
- Khi số người dùng lên hàng nghìn, dashboard có cần cache hoặc tính sẵn theo ngày không.
