---
name: be-core
description: Quy ước backend webhocnhat; trích đúng status code, ProblemDetail, rule xác thực, OpenAPI và contract API từ backend docs.
---

# BE rules

- Đọc đúng tài liệu backend được task chỉ định trước khi trả lời.
- Trả về status code, content-type, tên header, tên field đúng nguyên văn trong docs.
- API dùng REST, prefix `/api`, JSON camelCase; lỗi theo ProblemDetail RFC 9457 với `application/problem+json`.
- Endpoint công khai phải khai báo tường minh trong `SecurityConfig`; mặc định `/api/**` yêu cầu xác thực.
- OpenAPI sinh từ code (springdoc) là nguồn của shape contract.

## References

- `references/api-conventions.md`: quy ước API backend.
