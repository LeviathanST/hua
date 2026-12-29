---
serve-purpose: Bản đồ tài liệu của nền tảng và quy tắc viết docs.
---

# Docs: bản đồ tài liệu

Tài liệu chia hai tầng: sự thật cấp nền tảng ở `docs/`, đặc tả kỹ thuật theo module ở `backend/docs/` và `frontend/docs/`. File này là bản đồ của tầng nền tảng; mỗi tầng module có bản đồ riêng trong `README.md` của nó.

## Nội dung ở đâu

| Nội dung | File |
| --- | --- |
| Sản phẩm là gì, cho ai, điều gì đổi, Stop if | `docs/story.md` |
| Định hướng sản phẩm, bối cảnh, mục tiêu dài hạn | `docs/introduction.md` |
| Phase, phạm vi, tiêu chí thoát, ô tiến độ | `docs/roadmap.md` |
| Luật nghiệp vụ xuyên feature, mỗi luật một ID `BR-n` | `docs/rules.md` |
| Hạ tầng: mô hình dev/prod, deploy, CI, biến môi trường chỉ dùng khi deploy, giới hạn hạ tầng | `docs/infra.md` |
| Nguồn nội dung, giấy phép, mô hình nội dung | `docs/content.md` |
| Một chức năng: mục tiêu, luồng, acceptance criteria, trạng thái | `docs/features/<feature>.md` |
| Chức năng đủ lớn cho nhiều spec: `overview.md` là điểm vào, các file cạnh là từng phần | `docs/features/<feature>/overview.md` |
| Khung spec chức năng | `docs/templates/feature.md` |
| File nào trong backend đọc cho việc gì | `backend/docs/README.md` |
| File nào trong frontend đọc cho việc gì | `frontend/docs/README.md` |

## Quy tắc

- Viết dạng quy định (phải thế nào), không phải mô tả code hiện tại. Lệch giữa tài liệu và code là bug.
- Giá trị trong frontmatter không được chứa `: ` (hai chấm + cách) vì làm gãy YAML. Dùng dấu phẩy hoặc viết lại câu.
- Frontmatter mỗi file docs: `serve-purpose` bắt buộc; `related-docs` tùy chọn, mỗi mục một dòng, path tính từ gốc repo (ví dụ `docs/features/mastery.md`), chỉ ref thật sự liên quan và phải tồn tại.
- Spec chức năng khai trạng thái **trong frontmatter**, không viết trong thân bài: `status` (`draft | approved | implemented`); `decided-by` và `decided-on` chỉ có khi spec đã chốt; `updated-on` khi nội dung đổi sau ngày chốt. Spec còn `draft` thì không khai `decided-*`.
- Spec `implemented` phải khai `implementation` và `verification` trong frontmatter; spec `approved` đã kiểm chứng một phần có thể khai để ghi khoảng trống. `implementation` ghi code đã merge hay chưa, cờ, migration và môi trường; `verification` ghi ngày, lệnh kiểm chứng, kết quả và môi trường. Giá trị hai khoá này không chứa `: `.
- Quy trình spec-first, cách viết câu và luật giữ một tài liệu một nhà: xem `../AGENTS.md`.
- `features/` chứa chức năng khái niệm của nền tảng (kana, kho từ, hệ điểm...) và spec luồng người dùng như Google signup/login, liên kết tài khoản. Cơ chế kỹ thuật auth (JWT, cookie, CSRF) và cấu hình nằm ở spec module.
- Chức năng đủ lớn để tách nhiều spec thì gom vào một thư mục riêng (`features/kana/`): `overview.md` là điểm vào, các file còn lại là từng phần. Hệ dùng chung nhiều chức năng (`mastery.md`) ở lại cấp `features/`.
- Bản đồ này xếp theo loại nội dung, không liệt kê từng file. Một họ spec nhiều file tự giữ bản đồ file của nó trong `overview.md`, như bảng index của `features/challenges/overview.md`.
