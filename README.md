# hua

Research về việc tách knowledge cho từng agent để tăng độ chuyên môn khi cần. Phase theo quy trình chỉ là ví dụ, không phải đối tượng nghiên cứu.

Trạng thái: tổng hợp lần đầu, 2026-12-23. Chưa có phép đo tự làm.

## Câu hỏi trung tâm

Tách knowledge (tài liệu, skill, tool, prompt) cho từng agent có làm agent chính xác hơn và bớt hallucination hơn một general agent dùng chung không, và bằng chứng định lượng nằm ở đâu.

## TL;DR

- Nhãn persona ("bạn là chuyên gia X") không cải thiện accuracy đo được, và có thể giảm nhẹ. Nghiên cứu trên 162 role, 2.410 câu MMLU.
- Tài liệu lĩnh vực giúp khi được ground vào câu trả lời (RAG), không phải khi nhồi cả mạng kiến thức vào prompt.
- Phần thắng đo được của việc tách agent đến từ 3 thứ: prompt hẹp, tool hẹp, context tươi, cộng thêm cổng kiểm rõ ràng.
- Lợi thế của tách agent co lại khi model nền mạnh lên. Phải đo trên model mình thật sự dùng.
- Chưa có nghiên cứu đo end-to-end việc isolate knowledge theo agent trên một quy trình làm việc thật. Đây là khoảng trống.

## File

| File | Trả lời câu hỏi gì |
| --- | --- |
| `docs/index.md` | Bản đồ đọc docs và pointer tới từng file |
| `docs/roadmap.md` | Thứ tự milestone, MVP, cổng thoát |
| `specs/index.md` | Danh sách feature spec của các milestone |
| `docs/architecture.md` | Thành phần hệ thống, luồng chạy, quyết định, rủi ro |
| `docs/integrations/index.md` | Harness được đánh giá và yêu cầu tích hợp |
| `docs/findings.md` | Nghiên cứu nói gì, số liệu, giới hạn |
| `docs/design-notes.md` | Knowledge pack, ranh giới tách agent, harness cần gì |
| `docs/experiment.md` | Cách tự đo general agent so với agent có pack riêng |
| `docs/products.md` | Sản phẩm thật isolate ở lớp nào |
| `docs/sources.md` | Danh sách nguồn kèm URL, năm, số chốt |
