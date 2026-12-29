# Architecture

Bản nháp 1, viết theo hướng harness-agnostic. Runtime chỉ là một adapter cắm vào. Ngày 2026-12-23.

## 1. Phạm vi

Trong phạm vi: một người dùng, local, knowledge pack dạng thư mục, manifest agent, compiler sinh cấu hình cho harness, chạy task, kiểm kết quả, ghi số đo.

Ngoài phạm vi: multi-user, cloud, UI web, vector index hoặc RAG, fine-tune, billing.

## 2. Sơ đồ

```text
packs/<domain>/            agents/<agent>.yaml        evals/tasks/<task>.yaml
SKILL.md, references/      prompt, packs, tools,      prompt, checks,
                           model, context mode         fixtures
      |                          |                          |
      v                          v                          v
 [Pack store] ----------> [Compiler] ----------------> [Harness adapter]
                              |                         profile/config
                              |                          |
                              v                          v
                     [Run handle] <---------------- [Harness runtime]
                              |
                 artifacts/ + run log (JSONL)
                              |
                        [Verifier] -> pass/fail + checks
                              |
                     [Eval report] -> so sánh nhánh
```

## 3. Thành phần

### Pack store

- Một thư mục mỗi pack, theo chuẩn `agentskills.io`: `SKILL.md` có frontmatter `name`, `description`, kèm `references/`, `scripts/`, `examples/`.
- `SKILL.md` là index và quy tắc nạp. Body ngắn, chỉ đường tới file chi tiết. Không nhồi toàn bộ tài liệu.
- Pack có version (git tag hoặc commit) để run log ghi lại đã dùng bản nào.
- Demo 0 không có retrieval. Agent chọn pack bằng `description`, rồi đọc index để mở đúng file.

### Agent manifest

File YAML là nguồn sự thật cho agent. Đây là schema của platform, không phải cấu hình của harness nào.

```yaml
id: ba-analyst
description: Định nghĩa và chốt yêu cầu trước khi làm web
prompt: |
  Hỏi cho đủ trước khi viết. Không tự chọn thay người.
packs: [ba-core]
tools:
  allow: [read, grep, glob, skill]
  deny: [edit, shell, subagent, websearch]
model: inherit
context: isolated
```

- `prompt` ngắn, chỉ quy tắc làm việc. Tri thức trong pack.
- `packs` quyết định nguồn tri thức agent được thấy.
- `tools.allow`, `tools.deny` là allowlist. Harness phải cưỡng chế, không chỉ dặn trong prompt.
- `context: isolated` nghĩa mỗi lần chạy một context sạch. `context: session` khi làm cả session trong vai đó.
- Tiêu chí done kiểm được thuộc task eval, không thuộc manifest; xem `specs/eval-runner.md`.

### Compiler

Nhận manifest và pack, sinh cấu hình cho adapter của harness đang dùng. Không copy nội dung pack vào prompt. Pack ở một chỗ duy nhất, harness trỏ tới. Compiler idempotent: cùng đầu vào ra cùng đầu ra.

### Harness adapter

Mỏng, là nơi duy nhất biết cú pháp của một harness. Bốn việc: render cấu hình agent, validate hoặc dump cấu hình đã ghép, chạy một task, đọc event. Nếu đổi harness thì chỉ viết adapter mới.

```text
interface HarnessAdapter:
  render(spec)        -> list of config files
  validate(files)     -> ok | reason
  run(task, agent)    -> run handle
  events(run)         -> stream of { type, tokens, duration, tool_call, message }
```

### Runner

- Chạy một task cho một agent trong context mới hoặc session mới, không thừa hưởng lịch sử cũ.
- Ghi log JSONL: task, agent, pack version, harness version, model, token vào và ra, thời gian, số lượt, đường dẫn artifact.
- Nhánh A và nhánh B cùng task, cùng model, cùng trần tool-call.

### Verifier

- Kiểm theo `checks` của task: tiêu chí checklist hoặc lệnh test.
- Trả verdict pass/fail kèm chi tiết từng check. Không nhận verdict tự khai của agent.

### Eval report

- Đọc log JSONL, xuất bảng mỗi task một hàng: pass, số check đạt, token, thời gian.
- Tính tổng theo nhánh: tỉ lệ pass, token trên task pass, phương sai giữa các lần chạy.
- Phân loại lỗi theo MAST cho phần cần phán: sai spec, bỏ qua bàn giao, không kiểm, kiểm sai.

## 4. Yêu cầu từ harness

Điều kiện để một harness tích hợp được vào platform nằm ở `integrations/harness-requirements.md`, gồm R1 tới R12 và cách kiểm từng yêu cầu. Mục này chỉ dẫn lại, không chép bảng.

Nếu harness thiếu một yêu cầu bắt buộc, chọn một trong ba cách: platform tự làm bọc bên ngoài, ghi thành rủi ro có kiểm soát, hoặc loại harness. Không âm thầm bỏ qua.

## 5. Dữ liệu và vị trí file

```text
pack/<pack-id>/             knowledge pack
agents/<agent-id>.yaml      manifest
evals/tasks/<task-id>.yaml  task, checks, fixtures
runs/<run-id>/              artifact, log
out/<harness>/              cấu hình do compiler sinh, không commit
```

Không file nào vừa là nguồn vừa là bản sinh. Sửa manifest hoặc pack, chạy lại compiler.

## 6. Luồng một lần chạy

1. Viết hoặc sửa pack, manifest.
2. Compile ra cấu hình harness.
3. Validate bằng dump hoặc dry-run, kiểm permission và tool list.
4. Chạy nhánh B và nhánh A.
5. Verifier chạy checks, ghi log.
6. Report tính bảng, ghi ngày, version harness, model, version pack.
7. Nếu lỗi lặp lại ở nhiều task, sửa pack hoặc prompt rồi quay lại bước 2. Không sửa checks để pass.

## 7. Quyết định đã chốt cho demo 0

| Mã | Quyết định | Lý do |
| --- | --- | --- |
| D1 | Pack theo chuẩn `agentskills.io` | Mang đi được giữa các harness; progressive disclosure |
| D2 | Skill allowlist: mặc định không thấy, chỉ thấy skill của pack được cấp | Deny còn ẩn skill khỏi model ở nơi hỗ trợ |
| D3 | Tool allowlist theo agent, ưu tiên không mount thay vì lọc sau | Tool nhiều làm giảm accuracy chọn tool |
| D4 | Context tươi mỗi run; bàn giao bằng file | 32.3% lỗi multi-agent là misalignment; artifact rõ hơn lời kể |
| D5 | Chưa có RAG | Vài chục tài liệu thì index cộng skill load đủ; nâng cấp khi có số |
| D6 | Eval trước, agent sau | Không có rubric thì không biết cải thiện hay không |
| D7 | Một adapter mỏng cho mỗi harness; platform không gọi thẳng cú pháp harness | Đổi runtime không phải viết lại platform |
| D8 | Prompt ngắn; tri thức trong pack | Curse of instructions; p^N |
| D9 | Runtime phải thỏa R1 tới R12 trước khi chốt | Chọn harness theo requirement, không theo cảm hứng |

## 8. Điều kiện nâng cấp

- Thêm retrieval khi: pack vượt vài chục tài liệu, hoặc agent chọn sai file từ index, hoặc câu hỏi cần tìm theo nghĩa. Bước đầu dùng grep hoặc BM25 trước khi nghĩ tới vector store.
- Thêm UI khi: mọi bước ở mục 6 chạy được bằng tay và bằng CLI.
- Thêm field manifest khi: có một agent cần thật và eval cho thấy lợi ích.

## 9. Rủi ro chung

- Instruction global rò vào agent nếu harness không có cách tắt.
- Harness không tách skill catalog theo agent thì R4 fail; phải hạ kỳ vọng hoặc tự lọc tool.
- Verifier kiểm bề mặt dễ cho pass giả. Checks phải kiểm kết quả, không kiểm hình thức.
- Verdict tự khai của agent không được tính.
- Harness đổi schema thì compiler vỡ. Ghim version, test hồi quy mỗi lần bump.

## 10. Câu hỏi mở

- Manifest nằm trong repo dự án hay một kho trung tâm? Demo 0 để trong repo.
- Handoff giữa nhiều agent: schema gì, một cửa hay nhiều file?
- Pack version ghi theo git tag, commit, hay hash nội dung?
- Report giữ raw output bao lâu để so lại khi đổi model?
