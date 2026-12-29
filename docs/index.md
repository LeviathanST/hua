# docs

Tài liệu của dự án hua: nghiên cứu, thiết kế, đánh giá harness. Đây là bản đồ đọc docs, không phải luật.

## Introduction

Platform cho phép định nghĩa agent bằng manifest: knowledge pack, skill, tool được phép, prompt ngắn, điều kiện kiểm. Platform biên dịch manifest ra cấu hình harness qua adapter, chạy agent trong context sạch, kiểm kết quả bằng tiêu chí kiểm được, và ghi số đo để so với general agent.

## Context

- Mọi model hiện tại là general-purpose. Muốn specialist thì thu hẹp cái model thấy: tri thức, tool, prompt, context. Nhãn persona không cải thiện accuracy đo được. Bằng chứng ở `findings.md`.
- Sản phẩm thật hội tụ ở knowledge scoped, tool scoped, context sạch. Khảo sát ở `products.md`.
- Chuẩn `agentskills.io` cho knowledge pack dạng thư mục `SKILL.md`, progressive disclosure.
- Runtime không nằm trong lõi platform. Platform nói với harness qua adapter. Yêu cầu R1 tới R12 ở `integrations/harness-requirements.md`.
- DSH là ứng viên runtime đầu tiên, đang được đánh giá ở `integrations/dsh.md`.
- Fine-tune không nằm trong phạm vi. Tri thức đổi nhanh thì retrieval hoặc skill load.

## Aim

- Chứng minh tách knowledge và tool theo agent chạy được thật trên một harness, và đo được bằng số.
- Giữ platform harness-agnostic: đổi harness thì viết adapter mới, không viết lại platform.
- Định nghĩa agent hoàn toàn bằng file: pack nào, tool nào, prompt nào, kiểm gì.
- Có eval hai nhánh trên cùng task: general agent và agent có knowledge pack riêng.

## Bảng pointer

Đường dẫn tính từ thư mục `docs/`.

| File | Trả lời câu hỏi gì |
| --- | --- |
| [architecture.md](architecture.md) | Hệ gồm thành phần nào, dữ liệu gì, luồng chạy nào, quyết định và rủi ro |
| [roadmap.md](roadmap.md) | Thứ tự milestone, MVP, cổng thoát |
| [eval-log.md](eval-log.md) | Kết quả các đợt eval, hành vi quan sát được, lỗi và hướng tiếp theo |
| [integrations/index.md](integrations/index.md) | Harness nào được đánh giá, yêu cầu tích hợp nằm ở đâu |
| [integrations/harness-requirements.md](integrations/harness-requirements.md) | Một harness phải cung cấp gì để tích hợp, R1 tới R12 |
| [integrations/dsh.md](integrations/dsh.md) | DSH đạt R1 tới R12 tới đâu, mock test và kết quả |
| [decisions/index.md](decisions/index.md) | Các quyết định kỹ thuật đã chốt, lý do và điều kiện xem lại |
| [findings.md](findings.md) | Nghiên cứu nói gì: persona, grounding, tách module, số liệu, mặt trái |
| [design-notes.md](design-notes.md) | Knowledge pack gồm gì, tách agent khi nào, harness cần gì |
| [experiment.md](experiment.md) | Cách tự đo một general agent so với agent có knowledge pack |
| [products.md](products.md) | Sản phẩm thật isolate ở lớp nào, pattern chung |
| [sources.md](sources.md) | Danh sách nguồn kèm URL, năm, số chốt |

Ngoài thư mục docs:

- `../specs/index.md`: danh sách feature spec của các milestone.
- `../README.md`: giới thiệu ngắn và cây thư mục.
