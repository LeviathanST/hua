---
serve-purpose: Chiến lược test, hạ tầng Testcontainers và các luật bắt buộc.
---

# Backend — Kiểm thử

Test chính là integration test: API chạy thật qua MockMvc trên một Postgres thật trong Testcontainers (image `postgres:17-alpine`). Database không bị mock; Flyway chạy trên container test như chạy thật. Logic thuần tách được khỏi framework — ví dụ thuật toán SRS sau này — thì viết unit test riêng.

Mỗi hành vi mới hoặc thay đổi phải có test ánh xạ tới acceptance criteria của spec chức năng tương ứng. Endpoint mới cần tối thiểu một test happy path và các nhánh lỗi chính (400, 401, 403, 409...). Không dùng `@Disabled` để né test đỏ — sửa, hoặc xoá kèm lý do trong PR.

`TestcontainersConfiguration` (test scope) cấp DataSource; test dùng `@SpringBootTest` và `@Import(TestcontainersConfiguration.class)`.

Lệnh: `./mvnw test` (cần Docker đang chạy), `./mvnw verify` trước khi commit. Hiện có `AuthFlowIntegrationTest`, `KanaProgressIntegrationTest`, `ActivityIntegrationTest`, `AdminIntegrationTest` (Testcontainers) và `GanbarouApplicationTests`. Luật thuần có test riêng: `ScoreRulesTest`, `ActivityRulesTest`, `ConfigValidatorTest`.

## Known limitations

Chưa có CI, coverage gate, hay e2e riêng cho backend.
