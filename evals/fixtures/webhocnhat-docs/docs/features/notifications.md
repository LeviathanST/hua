---
serve-purpose: Thông báo nền tảng → người dùng — widget chuông, danh sách hai tab và trạng thái đã đọc — phải hoạt động thế nào.
status: approved
decided-by: chủ dự án
decided-on: 2026-10-13
updated-on: 2026-10-13
related-docs:
  - docs/features/guest-navigation.md
  - frontend/DESIGN.md
  - backend/docs/notifications.md
---

# Feature — Thông báo nền tảng

## Mục tiêu

Nền tảng có một kênh để nói với người dùng: nội dung mới, tính năng mới, thông báo bảo trì. Người dùng mở web là biết có gì mới mà không phải đi mò; tin đã xem thì thôi không nhắc nữa. Kênh cũng có **thư chào mừng** — mỗi tài khoản nhận đúng một lần trong đời, từ một hàng thường trực dùng chung cho mọi người.

Đây là kênh một chiều nền tảng → người dùng. Nó không phải chỗ nhắc trạng thái học của người dùng (ôn đến hạn, nhiệm vụ, mốc chuỗi) — những thứ đó suy ra từ dữ liệu sẵn có ngay tại chỗ hiển thị của chúng, không đi qua kênh này.

## Phạm vi

Trong phạm vi:

- Hai bảng `notification` và `user_notification`; hai endpoint đọc và đánh dấu đã đọc.
- Widget chuông nổi trong shell cho phiên đã đăng nhập: luôn hiện; số tin chưa đọc hiện kèm khi có, hết tin thì thôi số.
- Danh sách mở từ chuông: hai tab Chưa đọc / Đã đọc để coi lại tin cũ, phân trang độc lập; mỗi tin gồm tiêu đề và nội dung markdown — không hiện thời gian; link (nếu có) nằm ở chi tiết; bấm tin mở chi tiết trong cùng khung, có nút quay lại.
- Trạng thái đã đọc theo từng người dùng.
- V1 đăng và xoá tin phát chung bằng SQL thủ công — xoá tin thì trạng thái đã đọc của mọi người theo cascade.
- **Tin thường trực (evergreen)** — welcome: một hàng duy nhất cho mọi người, seed bằng migration; giao cho tài khoản nào chưa đọc, đọc một bản là khép.

Ngoài phạm vi:

- Giao diện soạn tin — thuộc `admin.md` khi làm.
- Phân khúc theo nhóm; template nội dung sửa lúc chạy; các loại tin hệ thống khác ngoài welcome.
- Email, web push, mọi kênh ngoài app.
- Tin sinh từ trạng thái học của người dùng (ôn đến hạn, nhiệm vụ, mốc, chuỗi).
- Ghim tin; lọc và tìm trong danh sách.

## Mô hình dữ liệu

`notification` — tin do nền tảng soạn: `title`, `body` (markdown), `link` (đường dẫn nội bộ, có thể rỗng), `evergreen` (tin thường trực — welcome), `created_at`.

`user_notification` — trạng thái đã đọc của một người dùng với một tin: `(user_id, notification_id, read_at)`. Hàng chỉ sinh khi người dùng xem tin; chưa xem thì không có hàng. Xoá người dùng hoặc xoá tin thì hàng theo.

Ba luật:

- **Nhận tin** — tin phát chung đến mọi tài khoản tạo *trước* thời điểm đăng (`notification.created_at > users.created_at`); tin thường trực đến tài khoản chưa đọc nó, không phụ thuộc thời gian đăng ký. Không trường hợp nào phải tạo hay dọn hàng.
- **Thường trực, một lần trong đời** — người chưa đọc bản thường trực nào thì gặp đúng một bản: bản *mới nhất*. Đã đọc một bản (bất kỳ) là khép: không bản thường trực nào được giao nữa, kể cả bản chèn sau. Hiển thị không tính là đọc — chỉ bấm tin mới đánh dấu.
- **Chưa đọc** — thuộc luật nhận tin và chưa có hàng trong `user_notification`. "Chưa đọc" là kết quả truy vấn, không phải cờ được lưu.

Đăng một tin không sinh hàng cho ai (không fan-out); hàng quan hệ chỉ sinh từ hành vi xem của từng người.

Nội dung `body` là markdown subset: đoạn văn, nhấn mạnh, danh sách, link. Thẻ HTML thô không được thực thi.

`link` chỉ nhận path nội bộ bắt đầu bằng `/` và không bắt đầu bằng `//` — cùng luật `next` của `guest-navigation.md`. Link sai luật bị bỏ; tin vẫn hiển thị bình thường.

## Luồng chính

1. Người dùng đã đăng nhập mở một màn trong shell — kiểm tra lúc shell tải, rồi **định kỳ ~2 phút** khi tab đang xem và còn tương tác trong ~10 phút gần nhất; tab ẩn hoặc ngồi không quá lâu thì dừng, quay lại tương tác là chạy tiếp: chuông nổi hiện ở góc phải dưới; có tin chưa đọc thì kèm số, không có thì chuông trơn.
2. Đăng ký xong, mở web lần đầu: tài khoản gặp thư chào mừng — không hàng nào sinh lúc đăng ký; thư là hàng thường trực dùng chung, ai chưa đọc thì gặp (bản mới nhất), chuông hiện `1`. Nội dung: tiêu đề `Chào mừng bạn đến Ganbarou`, thân `Hành trình bắt đầu từ đây:` kèm hai gạch đầu dòng (`Mỗi ngày một hàng chữ`, `Không cần vội, chỉ cần đều`), link `/kana`.
3. Bấm chuông: danh sách mở ở tab Chưa đọc, mới nhất trước; tab Đã đọc là nơi coi lại tin đã xem. Mỗi tin gồm tiêu đề và nội dung markdown — không hiện thời gian đăng. Tab Chưa đọc trống thì mở thẳng tab Đã đọc. Hai tab phân trang độc lập — 20 tin một trang, còn tin thì cuối danh sách có `Xem thêm`.
4. Bấm một tin: khung đổi sang chi tiết tin — tiêu đề, nội dung đầy đủ, nút mở link nếu có — kèm nút quay lại danh sách; chi tiết giữ nguyên chiều cao khung, nội dung dài thì cuộn. Tin được đánh dấu đã đọc và rời tab Chưa đọc, sang tab Đã đọc ngay (cập nhật cục bộ); số trên chuông giảm theo. Tin không bấm thì giữ nguyên chưa đọc.
5. Nút mở link trong chi tiết: điều hướng nội bộ tới đích; link sai luật thì chi tiết không có nút mở, nội dung vẫn đọc được.
6. Hết tin chưa đọc thì chuông mất số nhưng vẫn đứng nguyên — bấm vẫn mở được danh sách; tab không còn tin hiện "Không có gì mới :/".
7. Đọc lỗi hoặc đánh dấu lỡ nhịp: widget ẩn tương ứng với GET lỗi; tin chưa đánh dấu hiện lại lần sau — đánh dấu idempotent nên tự khỏi.
8. Khách: không có widget, không phát request — phần này chỉ thuộc phiên đã đăng nhập, khớp `guest-navigation.md`.

## Hình hài widget

Chuông nổi trong shell (mọi màn đã đăng nhập) — luôn hiện, màu vàng; **số tin chưa đọc** (99+ khi vượt 99) hiện kèm khi có tin, hết tin thì thôi số. Nhịp **lắc — nghỉ — lắc** chỉ chạy khi còn tin chưa đọc: dáng nghỉ là ô mực viền với chuông vàng, dáng reo là nền vàng với chuông mực; hết tin thì chuông đứng yên ở dáng nghỉ. Bấm chuông mở popover gắn liền chuông (mũi nhọn chỉ xuống chuông): hai tab Chưa đọc / Đã đọc, khung **cỡ cố định `784×840`** trên màn đủ rộng — màn hẹp co bề ngang (chừa `24px` mỗi bên), màn thấp co chiều cao; danh sách và chi tiết dùng chung một chiều cao — nội dung dài thì cuộn; popover mở bằng animation mọc từ mép chuông, tin hiện lần lượt. Bố cục, token màu, nhịp và hình hài chốt ở lượt visual (impeccable) và ghi vào `frontend/DESIGN.md`; `prefers-reduced-motion: reduce` tắt lắc và animation mở — chuông giữ dáng nghỉ, widget vẫn hiện.

## Hợp đồng API / interface

- `GET /api/notifications` — phân trang theo tab: `?tab=unread|read` (mặc định `unread`), `?page` (mặc định 1), `?size` (mặc định 20, tối đa 50); trả `{ items, page, size, total, hasNext }`, mới nhất trước — `total` là tổng số tin của tab, số trên chuông đọc từ đây. `400` khi tham số sai; `401` khi chưa đăng nhập.
- `POST /api/notifications/read` — nhận `{ ids }`, trả `204`. Idempotent: gọi lại không lỗi, không sinh hàng trùng; id không tồn tại hoặc không thuộc phiên hiện tại bị bỏ qua im lặng.

Shape DTO và truy vấn chi tiết ở `backend/docs/notifications.md`. Tag OpenAPI `notifications`.

## Acceptance criteria

- Người dùng đã đăng nhập: widget chuông hiện trên mọi màn trong shell — kèm số khi có tin chưa đọc.
- Không còn tin chưa đọc: chuông vẫn hiện, không kèm số; bấm chuông mở được danh sách (tab Chưa đọc trống thì mở thẳng tab Đã đọc).
- Danh sách mở từ chuông: tab Chưa đọc đang chọn, chứa đúng tin chưa đọc mới nhất trước; tab Đã đọc chứa tin đã xem mới nhất trước; mỗi tab 20 tin một trang, `Xem thêm` tải trang kế khi còn; nội dung markdown render đúng subset; thẻ HTML thô không được thực thi.
- Bấm tin trong tab Chưa đọc: mở chi tiết trong cùng khung; tin được đánh dấu đã đọc và chuyển sang tab Đã đọc ngay (cập nhật cục bộ); số trên chuông giảm theo; tin không bấm giữ nguyên chưa đọc.
- Tab không còn tin hiện "Không có gì mới :/" — không khung rỗng, không danh sách trống trơn.
- Tin mới đăng trong lúc tab đang mở: chuông tự cập nhật trong vòng ~2 phút, không cần F5; tab ẩn hoặc ~10 phút không tương tác thì việc kiểm tra định kỳ dừng — quay lại tương tác là chạy tiếp.
- Popover cỡ cố định `784×840` trên màn đủ rộng (màn hẹp/thấp thì co theo màn); chi tiết giữ nguyên chiều cao khung — nội dung dài cuộn bên trong.
- Chi tiết tin: nút quay lại về đúng danh sách và tab đang xem. Nút mở link điều hướng nội bộ khi link hợp lệ; link sai luật thì chi tiết không có nút mở, nội dung vẫn đọc được.
- Tài khoản tạo sau thời điểm đăng một tin phát chung không bao giờ thấy tin đó.
- Tài khoản chưa đọc thư chào mừng — mới hay cũ — đều gặp nó trong danh sách chưa đọc; không hàng nào sinh theo người.
- Có nhiều bản thường trực cùng lúc: người chưa đọc chỉ thấy bản mới nhất; bản cũ không hiện ở đâu.
- Đã đọc một bản thường trực: không bản nào được giao nữa, kể cả bản chèn sau; bản đã đọc nằm ở tab Đã đọc.
- Sửa nội dung thư chào mừng (UPDATE một hàng): người chưa đọc thấy chữ mới; người đã đọc không bị nhắc lại.
- Khách không thấy widget và không phát request tới `/api/notifications`.
- `GET` lỗi: widget ẩn; các màn trong shell hoạt động bình thường.
- Người dùng chưa xem tin nào thì `user_notification` không có hàng nào của người đó.
- Xoá một tin bằng SQL: tin rời cả hai tab của mọi người và trạng thái đã đọc của tin đó bị xoá theo (cascade của khoá ngoại).
- Đánh dấu đã đọc gọi lại nhiều lần không lỗi, không sinh hàng trùng; `read_at` giữ lần xem đầu tiên.
- Chuông hiện số khi có tin chưa đọc (99+ khi vượt 99), không số khi hết; nhịp đổi dáng chỉ chạy khi còn tin chưa đọc — hết tin chuông đứng yên ở dáng nghỉ (nghỉ = viền mực chuông vàng, reo = nền vàng chuông mực); `prefers-reduced-motion: reduce` tắt nhịp, chuông giữ dáng nghỉ, widget vẫn hiện.
- Màu chuông, số tin và nhịp đổi dáng đúng đặc tả thị giác chốt ở lượt visual (cập nhật vào `frontend/DESIGN.md`).

## Câu hỏi mở

- Widget (chuông vàng hai dáng, số tin, nhịp đổi dáng) là ngoại lệ mới của luật màu và luật chuyển động trong `frontend/DESIGN.md` (vàng đang chỉ thuộc hệ tier; thứ cố định đang không được chuyển động) — lượt visual khai tên ngoại lệ, chốt token và nhịp trước khi code.
- Danh sách mở dạng panel nổi hay màn riêng; hành vi trên mobile — lượt visual.
- Vị trí widget so với toast (cùng góc phải dưới) — lượt visual.
- Cỡ trang (đang 20 tin) — chỉnh khi thực tế dày lên.
- Lối vào danh sách khi không còn tin chưa đọc — chuông đứng nguyên làm lối vào; menu tài khoản ở sidebar (kèm các công cụ khác) vẫn để đợt sau, không còn là điều kiện của feature này.
- Giao diện soạn tin — thuộc `admin.md`.
