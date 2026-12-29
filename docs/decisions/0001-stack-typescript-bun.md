# ADR-0001: Dùng TypeScript trên Bun cho MS-1, giữ core thuần và adapter mỏng

- Trạng thái: accepted
- Ngày: 2026-12-28
- Người quyết: leviathanst

## Quyết định

Dùng TypeScript chạy trên Bun 1.4.5 làm ngôn ngữ và runtime cho platform ở MS-1. Core viết bằng TypeScript thuần, mọi API riêng của Bun nằm sau một interface thay được; adapter harness là lớp mỏng, không chứa logic nghiệp vụ.

## Bối cảnh

- MS-1 cần nhanh: đọc YAML manifest và pack, validate, ghi file cấu hình cho DSH, chạy DSH headless hoặc qua JSON-RPC, đọc event JSON, chạy check shell, ghi report. Chưa cần UI, chưa cần hiệu năng thực thi.
- DSH và SDK của nó chạy trên Node. Harness được gọi qua `npx`, client SDK hoặc JSON-RPC trên stdio đi qua Node/TypeScript.
- Tầm nhìn dài hạn có web UI, eval hồi quy, retrieval, có thể có nhiều người dùng. Phần cần hiệu năng thật nếu có sẽ xuất hiện từ MS-5 trở đi và nằm sau interface rõ ràng.
- Máy đã có Bun 1.4.5 và Node 26.13.1. `Bun.YAML.parse` và `bun test` có sẵn, không phải thêm dependency.
- Đề xuất stack nằm trong `docs/` chờ chốt; người quyết là leviathanst.

## Lựa chọn bị loại

- **Python 3**: viết nhanh và hệ sinh thái eval, LLM mạnh. Loại vì đóng gói CLI phiền (venv, PyInstaller, uv), async và quản lý tiến trình kém gọn hơn Node, type không cưỡng chế, và tích hợp DSH vẫn phải qua subprocess. Còn phù hợp cho script eval một lần, không phải runtime của platform.
- **Rust**: đúng đắn, enum rõ cho manifest/pack, một binary, nhanh, WASM tốt. Loại vì chậm ra MVP: YAML/JSON, async subprocess, fixture, đổi spec nhiều sẽ đau; UI vẫn cần frontend riêng. Có thể quay lại cho core engine hoặc CLI cuối khi interface đã ổn.
- **Blood 0.0.25**: hệ thống kiểu mạnh, effects, refinement types, kiểm chứng, native UI, WASM, compiler tự host. Loại vì early pre-alpha (công bố 22/12/2026), tác giả ghi không hứa tương thích ngược trước 1.0, ownership checker còn lỗ, crypto/TLS chưa audit, nhiều bản phát hành kèm breaking change trong vài ngày, tài liệu và thư viện mỏng. Chỉ thử bằng spike riêng khi gần 1.0.
- **Node 26 thay Bun**: giữ làm đường lùi. Chọn Bun vì chạy TypeScript trực tiếp, có YAML parser và test runner sẵn, không phải cài thêm dependency. Core không dùng API riêng của Bun nên chuyển về Node là đổi lớp mỏng.

## Hệ quả

- Dễ hơn: code chạy ngay không cần build step; cùng ngôn ngữ với DSH, OpenCode và frontend web dự kiến; CLI và test có sẵn; YAML parsing không thêm dependency.
- Khó hơn: Bun trẻ hơn Node, debugger và profiling kém hơn, một số thư viện native khác hành vi. TypeScript bị xoá kiểu lúc chạy, nên validator phải viết thủ công hoặc thêm thư viện schema sau khi được duyệt.
- Nợ được nhận: YAML parser của Bun khoá vào Bun và sẽ phải bọc sau một interface; `bun test` là test runner mặc định cho tới khi có lý do đổi.
- Không được viết logic nghiệp vụ vào adapter DSH; đổi harness hoặc đổi runtime không được kéo theo sửa compiler hay eval.

## Khi nào xem lại

- Cần phân phối một binary duy nhất không phụ thuộc Bun hoặc Node.
- DSH đổi runtime hoặc SDK chuyển sang ngôn ngữ khác.
- Blood đạt 1.0, hoặc có một module cần hiệu năng mà TS không đạt và có thể tách sau interface.
- Có người dùng thứ hai hoặc yêu cầu chạy trên máy khác, phải đo lại chi phí cài đặt Bun và Node.

## Liên quan

- `specs/pack-store.md`, `specs/manifest-compiler.md`, `specs/dsh-adapter.md`, `specs/eval-runner.md`: các spec MS-1 sẽ implement bằng TypeScript.
- `docs/roadmap.md`: MS-1 là mốc chứng minh giá trị lõi.
