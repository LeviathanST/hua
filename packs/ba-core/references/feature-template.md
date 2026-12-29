---
serve-purpose: <tài liệu này trả lời câu hỏi gì>
status: draft | approved | implemented
# decided-by / decided-on: chỉ điền khi spec đã chốt (bỏ trống khi còn draft)
# decided-by: <tên người chốt>
# decided-on: <YYYY-MM-DD>
# updated-on: <YYYY-MM-DD>  # tùy chọn, chỉ khi nội dung đổi sau ngày chốt
# related-docs:  # tùy chọn, mỗi mục một dòng, path tính từ gốc repo, phải tồn tại
#   - backend/docs/<module>.md
---

# Feature: <tên chức năng>

## Mục tiêu

Chức năng này tồn tại để làm gì, cho ai.

## Phạm vi

- Trong:
- Ngoài:

## Mô hình dữ liệu (nếu có)

Các thực thể, trường, quan hệ ở mức nghiệp vụ.

## Luồng chính

Từng bước người dùng đi qua, kèm trạng thái lỗi.

## Hợp đồng API / interface (nếu có)

Endpoint, input, output, hoặc trỏ sang spec kỹ thuật của module.

## Acceptance criteria

Mỗi điều phải đúng là một dòng trong bảng, có ID ổn định. Không dùng checkbox (checklist để ở PR/issue).

| ID | Điều kiện | Cách kiểm |
| --- | --- | --- |
| `AC-1` | Đăng ký với email đã tồn tại trả 409 | `AuthTest#duplicateEmail` |

- `Điều kiện` viết ở thể khẳng định. Người không biết code vẫn xác nhận hoặc bác bỏ được câu đó.
- `Cách kiểm` là tên test, một lệnh, hoặc một bước thủ công có input cụ thể. Không điền được thì tiêu chí đó chưa tồn tại, đừng viết một dòng mơ hồ cho đủ.
- Tiêu chí hiện thực một luật nghiệp vụ trong `docs/rules.md` thì ghi kèm `(BR-n)`.
- ID không đổi số khi sửa spec. Test và commit subject trích ID, nhờ vậy `git log --grep AC-1` là bản ghi những gì đã hiện thực.

## Câu hỏi mở

Điều chưa quyết; ghi rõ để không tự chốt khi implement.
