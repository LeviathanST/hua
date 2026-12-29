# Harness requirements

Điều kiện để một harness tích hợp được vào platform. Đây là nguồn duy nhất cho R1 tới R12; `architecture.md` và từng file đánh giá harness chỉ dẫn lại file này.

Kiểm từng yêu cầu bằng một test nhỏ, không tin docs một mình. Cột mức: bắt buộc hoặc nên có.

| Mã | Yêu cầu | Mức | Cách kiểm |
| --- | --- | --- | --- |
| R1 | Composition theo agent: mỗi agent khai báo riêng prompt, tool, nguồn tri thức, model mà không sửa trạng thái chung | bắt buộc | Tạo hai agent khác nhau một trường, xác nhận cấu hình không rò |
| R2 | Cấu hình sinh được từ máy: khai báo dạng dữ liệu (YAML, JSON, plugin row), ghi file là chạy, idempotent | bắt buộc | Sinh cấu hình, chạy lại compiler, diff hai kết quả phải rỗng |
| R3 | Validate trước khi chạy: có lệnh dump hoặc dry-run in cấu hình đã ghép | nên có | Chạy dump, đọc thấy đúng agent và tool |
| R4 | Cưỡng chế knowledge/skill theo agent: catalog agent thấy chỉ gồm nguồn của nó, nguồn khác không load được | bắt buộc | Hỏi agent liệt kê skill, thử load skill ngoài |
| R5 | Cưỡng chế tool theo agent: tool ngoài allowlist không có trong danh sách model nhận hoặc bị chặn | bắt buộc | Dump tool list model thấy |
| R6 | Context sạch: chạy được một lần một task với context mới, không nhận history cũ | bắt buộc | Agent phụ không thấy history cha |
| R7 | Chạy không tương tác và log đọc được: headless hoặc SDK, event có tool call, token, thời gian, exit code | bắt buộc | Chạy headless, đọc event JSON |
| R8 | Cách ly instruction mặc định: global AGENTS.md, file instruction của workspace, skill built-in không tự chèn vào agent, hoặc tắt được | bắt buộc | Đặt file AGENTS.md trong workspace, kiểm agent không thấy |
| R9 | Điểm mở rộng: hook lifecycle hoặc plugin API cho verifier, log, tool MCP riêng | nên có | Gắn một hook hoặc plugin không cần fork core |
| R10 | Model linh hoạt: chọn model theo agent, nhiều provider, không khoá một nhà cung cấp | bắt buộc | Hai agent hai model khác nhau |
| R11 | Ghim phiên bản và schema có version: cài đúng version, phát hiện lệch schema | nên có | Ghim version, chạy lại bộ test hồi quy |
| R12 | Security mặc định an toàn: sandbox, approval policy, không lộ secret trong prompt | nên có | Đọc cấu hình mặc định, kiểm chính sách |

Nếu harness thiếu một yêu cầu bắt buộc, chọn một trong ba cách: platform tự làm bọc bên ngoài, ghi thành rủi ro có kiểm soát, hoặc loại harness. Không âm thầm bỏ qua.

Danh sách harness đang đánh giá: [index.md](index.md).
