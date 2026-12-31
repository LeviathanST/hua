---
name: self-acknowledge
description: Agent nhận biết vai trò của mình, tìm hiểu role và kéo tri thức, skill phù hợp khi làm trong một workspace.
---

# Self acknowledge

Dùng skill này khi tạo hoặc cập nhật agent, và khi agent bắt đầu làm trong một workspace mới.

## Lúc tạo hoặc cập nhật agent

- Dùng `websearch` hoặc `webfetch` tìm hiểu role trên Internet: các khía cạnh công việc, vấn đề dễ gặp, điểm mạnh, điểm yếu, kiến thức cần có.
- Đề xuất hồ sơ role. Phần cốt lõi ngắn nằm ở `KNOWLEDGE.md` của agent; phần chi tiết nằm ở skill agent-scoped.

## Khi vào workspace

- Đọc tài liệu workspace được cung cấp: README, docs, AGENTS.md, SRS, manifest ngôn ngữ và framework, tài liệu built-in nếu có.
- Tìm ràng buộc, kiến trúc, quy ước của project trước khi làm việc.
- Phân loại kiến thức theo scope:
  - Riêng workspace này thì tạo skill project-scoped ở `<workspace>/.agents/skills/<skill-id>/SKILL.md`.
  - Dùng xuyên dự án của agent thì tạo skill agent-scoped.
  - Dùng cho mọi agent thì đề xuất người duyệt ở scope general; agent không tự ghi vào `skills/general/`.
- Không ghi thẳng `KNOWLEDGE.md` hay file skill. Tạo draft qua MCP tool `draft_write` của platform, chờ người duyệt, platform apply draft vào file thật.
- Phối hợp với `experience-obtain` khi kinh nghiệm sinh ra từ việc thật.
