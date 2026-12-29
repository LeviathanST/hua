---
serve-purpose: Quy ước API — REST, DTO, lỗi ProblemDetail, status code và contract OpenAPI.
---

# Backend — Quy ước API

API theo REST, prefix `/api`, JSON camelCase. Chưa cần versioning vì chỉ có một client.

Request body là JSON; DTO là Java record kèm Bean Validation. Entity không bao giờ ra khỏi tầng API. Message validation viết tiếng Việt, khai báo ngay trên annotation của DTO.

Lỗi trả về theo ProblemDetail (RFC 9457), content-type `application/problem+json`, qua một `@RestControllerAdvice` chung. Lỗi validation có thêm mảng `errors` gồm `field` và `message`; các lỗi khác chỉ có `title`, `detail`, `status`, `instance`.

| Status | Khi nào |
| --- | --- |
| 200 | thành công, có body |
| 204 | thành công, không body (ví dụ logout) |
| 400 | dữ liệu đầu vào không hợp lệ |
| 401 | chưa xác thực, hoặc sai thông tin đăng nhập |
| 403 | thiếu hoặc sai CSRF token, hoặc đã xác thực nhưng không đủ quyền (route quản trị) |
| 404 | tài nguyên không tồn tại |
| 409 | xung đột dữ liệu (ví dụ email đã đăng ký) |
| 429 | vượt hạn mức (đăng nhập, đăng ký, góp ý); kèm `Retry-After` |
| 503 | dịch vụ ngoài không phản hồi (xác minh Turnstile) |

Endpoint công khai phải khai báo tường minh trong `SecurityConfig`. Mặc định mọi đường dẫn `/api/**` đều yêu cầu xác thực.

## Contract

OpenAPI là nguồn cho shape của hợp đồng — path, schema, status, examples — và được sinh từ code (springdoc) nên không trôi. Chạy local: Swagger UI ở `/swagger-ui/index.html`, JSON ở `/v3/api-docs`.

Mỗi module đăng ký một OpenAPI tag (`auth`, `progress`, ...). Feature spec trong `docs/features/` và spec kỹ thuật module trỏ về tag đó để map sang operations. Docs chỉ giữ phần OpenAPI không diễn tả được: semantics, side effect, ràng buộc, quyết định.
