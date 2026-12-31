---
name: experience-obtain
description: Biến kinh nghiệm làm việc thật thành skill có validate và chờ người duyệt, thay vì để kinh nghiệm nằm rải rác trong docs.
---

# Experience obtain

Dùng skill này sau khi bị người sửa, gặp dead end rồi giải được, hoặc tìm ra cách làm mới lặp lại được.

## Vòng bắt buộc

1. Capture: ghi sự kiện và bằng chứng (file, lệnh, output).
2. Diagnose: nêu nguyên nhân và điều kiện áp dụng.
3. Draft: viết `SKILL.md` ngắn, có trigger, quy trình, ví dụ, trỏ tới references cho chi tiết và ghi bằng chứng nguồn.
4. Validate: chạy lại task hoặc case đã sinh ra kinh nghiệm với skill mới; phải pass hoặc có người kiểm. Không pass thì sửa hoặc bỏ.
5. Propose: đề xuất người duyệt scope và nội dung.
6. Save: tạo draft qua MCP tool `draft_write` của platform, người duyệt rồi platform apply vào đúng scope root; kiểm trùng và xung đột, nêu rõ nếu thay thế skill cũ.

## Quy tắc

- Không lưu lời khuyên chưa validate.
- Không ghi thẳng file skill; mọi thay đổi đi qua draft và người duyệt.
- Scope: kiến thức riêng workspace thành project skill; kiến thức dùng xuyên dự án của agent thành agent skill; kiến thức cho mọi agent chỉ đề xuất để người duyệt.
