# Design notes

Ý tưởng thiết kế để isolate knowledge cho từng agent. Chưa cái nào được đo trên việc thật. Cái nào đã có bằng chứng thì trỏ về `findings.md`.

## 1. Knowledge của một agent gồm 4 lớp

| Lớp | Nội dung | Cách tách |
| --- | --- | --- |
| System prompt | Cách làm việc, quy tắc, tiêu chí done | Mỗi agent một file, ngắn |
| Knowledge pack | Tài liệu lĩnh vực, ví dụ mẫu, bảng thuật ngữ | Thư mục riêng, nạp có chọn lọc |
| Skills | Quy trình nhiều bước, template | Allowlist theo agent |
| Tools | Tool nội bộ, MCP server | Permission theo agent |

Isolate nghĩa là agent chỉ thấy tập con đúng của cả 4 lớp, không phải chỉ viết persona khác đi.

## 2. Điều đáng làm và điều không

Đáng làm, vì có số:

- Prompt mỗi agent ngắn, ít quy tắc. Nhiều chỉ dẫn thì tỉ lệ làm đúng rơi theo hàm mũ.
- Danh sách tool mỗi agent hẹp. Nhiều tool làm giảm accuracy chọn tool.
- Mỗi agent một context sạch. Lịch sử dài và trộn việc làm giảm độ tin cậy.
- Cổng kiểm riêng ở cuối mỗi agent, tiêu chí đo được.

Không đáng đầu tư, vì không có số:

- Nhãn persona kiểu "chuyên gia 20 năm kinh nghiệm". Không cải thiện accuracy đo được.
- Nhồi toàn bộ tài liệu domain vào prompt với hy vọng "đủ nhiều thì xác suất đúng cao hơn". Đây là context bloat, không phải grounding. Muốn có lợi thì nạp đúng tài liệu vào lúc trả lời (retrieval hoặc skill load).

## 3. Knowledge pack cho agent

Cấu trúc đề xuất:

```text
packs/<domain>/
├── index.md          # câu hỏi nào đọc file nào, 1 trang
├── rules.md          # quy tắc bắt buộc, ngắn, đánh số
├── terms.md          # thuật ngữ và cách hiểu
├── examples/         # 2 tới 5 ví dụ tốt, kèm lý do tốt
└── sources/          # tài liệu tham khảo, có thể dài
```

Nguyên tắc nạp:

- `rules.md` và `index.md` nằm trong system prompt hoặc skill luôn được load. Ngắn, ổn định.
- `sources/` đọc theo index, từng file, khi cần. Không nạp hết.
- `examples/` là few-shot. Trong thí nghiệm chấm essay, 12 ví dụ few-shot tăng QWK ~26%, lớn hơn khác biệt giữa các kiến trúc agent. Ví dụ tốt có thể có giá trị hơn một agent thứ hai.

Ranh giới tách một agent mới:

- Cần bộ tài liệu khác hẳn, không dùng chung quy tắc.
- Cần bộ tool khác hẳn.
- Việc dài và trộn nhiều loại, context cũ làm nhiễu context mới.

Không tách khi chỉ khác giọng văn hoặc khác tên gọi.

## 4. Hợp đồng bàn giao giữa các agent

Misalignment giữa agent chiếm 32.3% lỗi trong 1.642 trace MAST. Nên hợp đồng bàn giao là phần đắt nhất.

- Output của agent A là file có schema cố định (spec, quyết định, checklist), không phải tóm tắt trong chat.
- Agent B nhận đường dẫn file và đọc, không nhận lời kể lại từ agent trung gian. Anthropic dùng pattern này: subagent ghi ra file, trả pointer.
- Mỗi file bàn giao có phần "quyết định đã chốt" và "giả định chưa chốt". Giả định chưa chốt phải hỏi người, không tự chọn.
- Ai viết spec là câu hỏi thiết kế, không phải chi tiết kỹ thuật. Nếu agent BA viết spec rồi agent kiến trúc đọc thẳng, spec phải đủ chặt để không còn chỗ tự bịa.

## 5. Cổng kiểm

- Mỗi agent có tiêu chí done kiểm được: test chạy, checklist đối chiếu, hoặc file schema hợp lệ.
- Thêm bước kiểm objective cấp cao từng tăng 15.6% success trên ChatDev, cao hơn sửa role spec 9.4%.
- Đừng tin verifier tự khai. ChatDev sinh game cờ vua chạy qua compile nhưng sai luật vì verifier chỉ kiểm bề mặt.

## 6. Harness cần gì để hiện thực

Platform không gắn với một harness. Mọi cơ chế dưới đây là yêu cầu đặt lên harness; harness nào đáp ứng thì cắm adapter vào. Danh sách đầy đủ R1 tới R12 ở `integrations/harness-requirements.md`.

- **Tách instruction theo agent.** Harness phải cho mỗi agent một system prompt riêng, và phải tắt được instruction mặc định của máy hoặc workspace (AGENTS.md, steering, skill built-in). Nếu mặc định vẫn chèn cho mọi agent, rule của một agent sẽ rò sang agent khác.
- **Tách skill hoặc knowledge theo agent.** Agent A không được thấy, không load được skill của agent B. Cơ chế có thể là permission, allowlist, hoặc composition; miễn là cưỡng chế ở runtime, không chỉ dặn trong prompt.
- **Tách tool theo agent.** Tool ngoài phạm vi không có trong danh sách model nhận, hoặc bị chặn chắc chắn. Ưu tiên không mount thay vì lọc sau.
- **Context mới mỗi lần chạy.** Chạy được một task với context sạch, không nhận history cũ. Agent phụ chỉ nhận đúng bàn giao dạng file.
- **Cấu hình sinh được từ máy.** Nhận cấu hình dạng dữ liệu, validate được trước khi chạy, idempotent.

Knowledge pack vẫn theo chuẩn `agentskills.io`:

```text
packs/ba-core/
├── SKILL.md     # frontmatter + index nạp
├── rules.md
├── references/
└── examples/
```

Harness chỉ cần nhận thư mục root và danh sách skill của agent, không cần biết cấu trúc bên trong pack.

## 7. Pattern chung từ các sản phẩm

Xem `products.md` cho danh sách và link.

- Không sản phẩm coding agent hay platform agent nào bán specialist bằng persona. Họ bán 3 thứ: knowledge scoped, tool scoped, context sạch.
- Skill theo chuẩn `agentskills.io`: metadata nạp trước, body nạp khi cần. Đây là cách triển khai knowledge pack mang đi được giữa nhiều harness.
- Tool allowlist theo agent có ở Claude Code (`tools`, `disallowedTools`), Kiro (`tools`, `permissions`), GitHub Copilot (`tools`, `mcp-servers`), OpenCode (permission `<server>_<tool>`), CrewAI (`mcps` tới mức `server#tool`).
- Knowledge riêng theo agent có ở CrewAI (`knowledge_sources`), Dust (chọn data source và kiểu đọc), Relevance AI, Copilot Studio, OpenAI file search (`vector_store_ids`), Google ADK (`SkillToolset`), Letta (memory block attach/detach, MemFS).
- Bẫy kế thừa: nested instructions vẫn combine với cha ở Cursor, steering vẫn được kế thừa ở Kiro và OpenCode global. Muốn sạch phải tắt inheritance hoặc đặt agent thành subagent.
- Fine-tune là lớp cuối, không mặc định. Chỉ đáng khi task ổn định, có nhiều mẫu, và cần sửa style hoặc nhãn. Tri thức thay đổi thì dùng retrieval hoặc skill.

## 8. Câu hỏi mở

- Knowledge pack nên là skill đơn hay nhiều skill nhỏ theo chủ đề? Nghiêng nhiều skill nhỏ vì giảm token mỗi lần load và prompt ngắn hơn.
- Có cần retrieval thật trên `sources/` không, hay skill load tay đủ cho quy mô vài chục tài liệu?
- Ngưỡng bao nhiêu tài liệu thì bỏ "nhồi vào prompt" mà chuyển sang load động?
- Chia sẻ kiến thức chung giữa nhiều agent (thuật ngữ, quy ước chung) nên đặt ở đâu để không nhân bản thành mỗi agent một bản lệch nhau?
