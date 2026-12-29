---
serve-purpose: Góp ý và báo lỗi nội dung; hai lối vào, form, loại báo cáo, dữ liệu gửi và giới hạn.
status: implemented
decided-by: chủ dự án
decided-on: 2026-12-17
updated-on: 2026-12-17
implementation: code sửa AC-8 trên nhánh docs/story chờ merge; không cờ riêng; migration V4__feedback.sql, V8__feedback_status.sql, V9__feedback_status_change.sql; chạy dev local và prod
verification: 2026-12-17; ./mvnw -B test (381 pass, 0 fail, 0 error, 2 skipped); npm run lint (exit 0), npm test (389 pass, 53 file), npm run build (pass); AC-1..AC-12 met; local dev, Testcontainers Postgres 17, jsdom
related-docs:
  - docs/content.md
  - docs/features/app-shell.md
  - docs/features/guest-navigation.md
  - backend/docs/feedback.md
  - frontend/docs/architecture.md
---

# Feature: Góp ý và báo lỗi nội dung

## Mục tiêu

Đợt mở cho người dùng thật cần một đường nhận phản hồi ngay trong sản phẩm. Hai lối vào cho hai nhu cầu khác nhau: góp ý chung từ bất kỳ màn nào, và báo lỗi nội dung ngay tại mục từ vựng hay kanji đang xem (nghĩa sai, ví dụ sai, âm đọc sai...). Báo lỗi gắn ngữ cảnh mục để sau này đọc và xử lý theo từng mục.

## Phạm vi

Trong phạm vi:

- Mục "Góp ý" trên nav, mở modal không ngữ cảnh, dùng được từ mọi màn.
- Khách chưa đăng nhập thấy mục `Góp ý` và mở được modal, nhưng modal chỉ có lời mời đăng nhập kèm nút `Đăng nhập`; không có form; gửi vẫn cần phiên.
- Nút "Báo lỗi" ở trang chi tiết từ vựng và chi tiết kanji, cạnh tiêu đề mục; mở cùng modal kèm ngữ cảnh mục.
- Chọn loại báo cáo; Lỗi nội dung, Lỗi kỹ thuật, Góp ý, Khác; mặc định theo lối vào, đổi được.
- Form một trường nội dung, 10–2000 ký tự; chỉ người đã đăng nhập gửi được.
- Lưu server: loại, nội dung, ngữ cảnh, người gửi, thời điểm.

Ngoài phạm vi:

- Trạng thái xử lý, trả lời, trang quản trị, đính kèm ảnh, thông báo email. V1 đọc bằng SQL.
- Nút "Báo lỗi" trong danh sách từ vựng/kanji; chỉ đặt ở trang chi tiết.

## Mô hình dữ liệu

- `type`; loại báo cáo: `content`, `bug`, `suggestion` hoặc `other` (nhãn UI lần lượt là Lỗi nội dung, Lỗi kỹ thuật, Góp ý, Khác).
- `content`; nội dung người dùng gõ.
- `contextType` / `contextId`; mục bị báo: `vocab` hoặc `kanji`, và `item_id` của mục (`docs/content.md`). Mở từ nav thì cả hai trống.
- Người gửi và thời điểm do server ghi. Góp ý một chiều: không sửa, không xoá qua API.

Chi tiết bảng ở `backend/docs/feedback.md`.

## Luồng chính

1. Người dùng mở modal; từ mục "Góp ý" trên nav, hoặc từ nút "Báo lỗi" ở trang chi tiết (modal hiện dòng ngữ cảnh "Báo lỗi cho: <mục>").
2. Chọn loại; mặc định Lỗi nội dung khi mở từ nút báo lỗi, Góp ý khi mở từ nav; đổi được.
3. Nhập nội dung, bấm Gửi.
4. Client gọi `POST /api/feedback` kèm loại, nội dung và ngữ cảnh nếu có.
5. Thành công: modal đóng, có xác nhận đã nhận, trường nội dung được xoá.
6. Thất bại: lỗi hiện trong modal, nội dung đã gõ giữ nguyên.
7. Vượt hạn mức: lỗi kèm thời gian chờ.

Với khách, modal mở ra ở trạng thái lời mời; *"Bạn ơi! Đăng nhập để chúng mình liên lạc được với bạn khi cần trao đổi về vấn đề bạn gửi nhé."*; kèm nút `Đăng nhập` → `/login`; không có form và không gọi `POST /api/feedback`. Ranh giới công khai ở `guest-navigation.md`.

## Hợp đồng API

- `POST /api/feedback`; body `{ type, content, contextType?, contextId? }` → 200 `{ id, createdAt }`.
- Shape đầy đủ theo OpenAPI (tag `feedback`); semantics ở `backend/docs/feedback.md`.

## Acceptance criteria

| ID | Điều kiện | Cách kiểm |
| --- | --- | --- |
| `AC-1` | Mục `Góp ý` có trên nav của mọi màn người học trong `AppShell`, kể cả với khách, mở modal không ngữ cảnh; với người đã đăng nhập, loại mặc định là Góp ý. Khu quản trị có mục Góp ý riêng dẫn `/admin/feedback`; `/login` và `/register` nằm ngoài `AppShell`. | `frontend/src/app/AppShell.test.tsx` test "khách: Bộ sưu tập ẩn, footer là nút Đăng nhập" kiểm nút `Góp ý`; `FeedbackModal.test.tsx` test "mở từ nav thì mặc định là Góp ý"; nguồn `router.tsx:51-65,147`, `features/admin/nav.ts:10`, `Sidebar.tsx:57`. |
| `AC-2` | Khách chưa đăng nhập mở `Góp ý`: modal hiện lời mời kèm nút `Đăng nhập`, không có form, không gọi `POST /api/feedback`. | `feedback/FeedbackModal.test.tsx` test "khách: hiện lời mời đăng nhập, không có form"; nguồn `FeedbackProvider.tsx:22,28`. |
| `AC-3` | Trang chi tiết từ vựng và chi tiết kanji có nút "Báo lỗi"; mở từ đó, modal hiện đúng tên mục, loại mặc định là Lỗi nội dung, và bản ghi gửi kèm đúng `contextType`/`contextId`. | `feedback/ReportButton.test.tsx` test "mở modal báo lỗi kèm ngữ cảnh mục"; `FeedbackModal.test.tsx` test "mở từ nút báo lỗi thì mặc định là Lỗi nội dung và hiện tên mục"; nguồn `VocabularyDetailPage.tsx:71`, `KanjiDetailPage.tsx:106`; chưa test render hai trang chi tiết. |
| `AC-4` | Đổi loại trong modal thì bản ghi lưu đúng loại đã chọn. | `feedback/FeedbackModal.test.tsx` test "gửi kèm loại và ngữ cảnh, xoá nội dung rồi báo đã gửi" chọn `bug` và kiểm payload `type: bug`. |
| `AC-5` | Thiếu `type` hoặc `type` ngoài bốn giá trị bị từ chối 400. | `backend/src/test/java/com/ganbarou/feedback/FeedbackIntegrationTest.java` test `rejectsInvalidRequests`; nguồn `FeedbackRequest.java:8`, `FeedbackType.java:9`. |
| `AC-6` | Gửi thành công tạo bản ghi `feedback` với `user_id` là người đang đăng nhập và `created_at` do server ghi. | `FeedbackIntegrationTest#storesGeneralFeedbackWithoutContext` và `#storesItemReportWithContext` chỉ kiểm trạng thái và `id`; chưa assert dòng DB `user_id`, `created_at`, `type`, `content`, ngữ cảnh; nguồn `FeedbackService.java:36`, `Feedback.java:19`. |
| `AC-7` | Nội dung dưới 10 hoặc trên 2000 ký tự bị từ chối 400 và lỗi hiện trong modal. | `FeedbackIntegrationTest#rejectsInvalidRequests` kiểm nội dung ngắn trả 400; `FeedbackModal.test.tsx` test "chỉ cho gửi khi nội dung đủ 10 ký tự"; chưa test trên 2000 ký tự và lỗi 400 của server hiện trong modal. |
| `AC-8` | Modal đóng kèm xác nhận sau khi gửi thành công; nội dung đã gõ được xoá. | `feedback/FeedbackModal.test.tsx` test "gửi kèm loại và ngữ cảnh, xoá nội dung rồi báo đã gửi" và test provider đóng modal, hiện `role=status`; nguồn `FeedbackModal.tsx` gọi `setContent` và `onSent`, `FeedbackProvider.tsx` đóng và hiện toast. |
| `AC-9` | Gửi thất bại vì mạng giữ nguyên nội dung đã gõ. | chưa có test; nguồn `FeedbackModal.tsx` nhánh catch chỉ `setError`, giữ nguyên `content`; test hiện chỉ kiểm lỗi 429. |
| `AC-10` | Quá 10 góp ý trong 1 giờ từ một người dùng trả 429. | `FeedbackIntegrationTest#rateLimitedAfterTenSubmissionsPerHour`; `FeedbackModal.test.tsx` test "hiện thời gian chờ khi bị hạn mức"; nguồn `FeedbackService.java:14,32`. |
| `AC-11` | Mở và đóng modal không điều hướng khỏi màn đang xem. | chưa có test URL không đổi; nguồn `FeedbackProvider.tsx:15,20,22` chỉ đổi state, chỉ `goToLogin` mới điều hướng; test provider dùng `MemoryRouter` nhưng không kiểm location. |
| `AC-12` | Không có trang riêng hay route cho góp ý. | chưa có test tường minh; nguồn `frontend/src/app/router.tsx:46` không có route góp ý người dùng, chỉ có `/admin/feedback` ở `:153`; UI là modal trong `FeedbackProvider.tsx:33`. |

## Câu hỏi mở

- Ai đọc góp ý và bao lâu xử lý một lượt; quy trình vận hành chốt sau; v1 đọc bằng SQL.
