---
serve-purpose: Cách backend tổ chức package, module và luật phụ thuộc giữa các tầng.
---

# Backend — Kiến trúc

Backend là một ứng dụng Spring Boot 4.1 chạy trên Java 21, build bằng Maven. Nó dùng Spring Web MVC cho HTTP, Spring Data JPA cho truy cập dữ liệu, Spring Security cho xác thực, Bean Validation cho kiểm tra đầu vào, và Flyway cho schema. Database là Postgres 17; khi phát triển chạy bằng Docker Compose ở repo root.

Cố ý không dùng: Lombok, MapStruct, service interface, Redis, message queue. Không có nhu cầu thì không thêm tầng.

## Package

Code chia theo feature, không theo layer. Mỗi feature tự chứa controller, service, repository, entity và DTO của nó.

```
com.ganbarou/
├── GanbarouApplication.java
├── common/     # xử lý lỗi, cấu hình chung
├── auth/       # SecurityConfig, JWT, register/login/logout/me
└── user/       # User, UserRepository, UserService
```

Các module tiếp theo sẽ nằm cạnh `auth/` và `user/`: `kana/`, `vocab/`, `kanji/`, `vault/`, `content/`.

## Khi feature lớn dần

Package phẳng theo feature đủ dùng khi mỗi feature còn dưới khoảng 10–15 file. Vượt ngưỡng đó, hoặc khi một feature có từ hai mối quan tâm tách biệt, thì tách tiếp — nhưng tách theo sub-domain, không theo layer.

Ví dụ: khi auth có thêm OAuth và refresh token, tách thành `auth/oauth/` và `auth/token/`. Không tạo `auth/controller/`, `auth/service/`, `auth/config/` — làm vậy là quay lại layer-first bên trong feature và mất tính liền mạch.

Ngoại lệ duy nhất đáng tách sớm là `dto/`, vì mỗi endpoint thường sinh một request và một response; khi các module nội dung (`kana`, `vocab`, `kanji`) xuất hiện, số DTO tăng nhanh.

Config thuộc về feature nào thì nằm trong feature đó — `SecurityConfig` ở `auth/` là đúng. Chỉ đưa vào `common/` khi thật sự cross-cutting.

## Phụ thuộc giữa các tầng

Controller gọi service, service gọi repository. Controller không gọi repository trực tiếp. Module chỉ truy cập bảng do mình sở hữu; muốn dùng dữ liệu của module khác thì đi qua service của module đó. `common` không phụ thuộc module feature nào.
