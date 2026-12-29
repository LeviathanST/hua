---
serve-purpose: Định nghĩa task eval, suite hai nhánh, cách chạy, chấm check và report để so sánh agent theo số đo.
status: approved
decided-by: leviathanst
decided-on: 2026-12-23
related-docs:
  - docs/index.md
  - docs/experiment.md
  - docs/architecture.md
  - specs/manifest-compiler.md
  - specs/dsh-adapter.md
---

# Feature: Eval runner

## Mục tiêu

Eval runner chạy một tập task thật cho hai nhánh agent trên cùng model, chấm kết quả bằng check máy kiểm được, ghi đủ số đo và xuất report để trả lời câu hỏi tách knowledge có giúp không. Nó tồn tại để mọi câu "agent này tốt hơn" có bằng chứng lặp lại được, và để agent không tự chấm mình.

## Phạm vi

- Trong: schema task, schema suite, chạy task × arm × lần lặp, workspace riêng cho mỗi run, chạy check, log run, report, xử lý lỗi adapter.
- Ngoài: rubric chấm tay, LLM judge, so sánh nhiều suite, UI report, phân tích lỗi MAST.

## Mô hình dữ liệu

### Task

File `evals/tasks/<task-id>.yaml`.

| Trường | Bắt buộc | Kiểu | Ý nghĩa |
| --- | --- | --- | --- |
| `id` | có | string | Trùng tên file `<task-id>` |
| `role` | không | `BA`, `BE`, `FE` | Vai của task, dùng để lọc và báo cáo. Rỗng là không phân vai |
| `prompt` | có | string, không rỗng | Nội dung gửi cho agent; không kèm tên arm hay task id |
| `fixture` | có | string | Đường dẫn tương đối từ gốc repo tới thư mục mẫu được copy vào workspace của run |
| `checks` | có | mảng check, ít nhất 1 | Các tiêu chí chấm |

### Check

| Trường | Bắt buộc | Kiểu | Ý nghĩa |
| --- | --- | --- | --- |
| `id` | có | string | Định danh check trong task, duy nhất trong một task |
| `command` | có | string | Lệnh shell chạy trong thư mục làm việc của run. Exit 0 là đạt, khác 0 là không đạt |

MS-1 chỉ có check loại `command`. Rubric chấm tay và LLM judge nằm ngoài phạm vi.

### Suite

File `evals/suites/<suite-id>.yaml`.

| Trường | Bắt buộc | Kiểu | Mặc định | Ý nghĩa |
| --- | --- | --- | --- | --- |
| `id` | có | string | | Trùng tên file `<suite-id>` |
| `tasks` | có | mảng task id | | Các task chạy trong suite |
| `arms` | có | mảng arm, ít nhất 1 | | Mỗi arm là `{ id, agent }`: `id` là tên nhánh trong report, `agent` là agent id |
| `repeats` | không | số nguyên dương | 1 | Mỗi cặp task × arm chạy lặp bao nhiêu lần |

Mọi arm trong suite phải resolve ra cùng một model hiệu lực. Lệch model thì suite bị từ chối trước khi chạy.

### RunRecord

File `runs/<run-id>/run.json`.

| Trường | Ý nghĩa |
| --- | --- |
| `runId` | Định danh lần chạy, duy nhất |
| `taskId` | Task đã chạy |
| `arm` | Tên nhánh trong suite |
| `agentId` | Agent id đã chạy |
| `model` | Model hiệu lực |
| `packVersions` | `[{ id, content_hash }]` của các pack agent được cấp |
| `harnessVersion` | Version harness từ adapter |
| `exitCode` | Exit code của agent run |
| `durationMs` | Thời gian runner đo |
| `usage` | `{ inputTokens, outputTokens }` hoặc `null` |
| `checks` | Mảng `{ id, passed, exitCode, output }` |
| `error` | `null` hoặc `{ code, message }` |

### Report

File `out/evals/<suite-id>/<run-group-id>.json`.

- Bảng mỗi task × arm: pass, số check đạt, token, thời gian.
- Tổng theo arm: tỉ lệ pass, token trên task pass, phương sai giữa các lần lặp khi `repeats > 1`.

## Workflow

Workflow là một chuỗi step có thứ tự, dùng chung một workspace. Mỗi step là một lần chạy agent mới trong context sạch; artifact của step trước nằm lại trong workspace cho step sau.

### Workflow file

File `evals/workflows/<workflow-id>.yaml`.

| Trường | Bắt buộc | Kiểu | Ý nghĩa |
| --- | --- | --- | --- |
| `id` | có | string | Trùng tên file `<workflow-id>` |
| `fixture` | có | string | Thư mục mẫu được copy một lần vào workspace của workflow |
| `steps` | có | mảng step, ít nhất 1 | Các step chạy tuần tự; mỗi step `{ id, role, prompt }`: `id` duy nhất trong workflow, `role` là `ba`, `be` hoặc `fe`, `prompt` là nội dung gửi agent của step |
| `checks` | có | mảng check, ít nhất 1 | Check chạy sau step cuối, trong workspace của workflow |

### Workflow suite

Suite workflow dùng file `evals/suites/<suite-id>.yaml` với `workflow` thay cho `tasks`:

| Trường | Bắt buộc | Kiểu | Mặc định | Ý nghĩa |
| --- | --- | --- | --- | --- |
| `id` | có | string | | Trùng tên file |
| `workflow` | có | workflow id | | Workflow chạy trong suite |
| `arms` | có | mảng arm, ít nhất 1 | | Mỗi arm là `{ id, agents }`; `agents` là mapping role sang agent id: `{ ba, be, fe }` |
| `repeats` | không | số nguyên dương | 1 | Số lần lặp của cả chuỗi workflow cho mỗi arm |

Mọi agent trong mọi arm phải resolve ra cùng một model hiệu lực. Lệch model thì suite bị từ chối trước khi chạy.

### StepRecord và WorkflowRecord

Mỗi step ghi một RunRecord riêng ở `runs/<run-id>/run.json` (cùng shape ở trên). Report workflow ghi `out/evals/<suite-id>/<run-group-id>.json`:

- `steps`: mỗi step gồm `runId`, `stepId`, `role`, `agentId`, `exitCode`, `durationMs`, `usage`, `error`.
- `checks`: kết quả check cuối của workflow.
- Tổng theo arm: pass cuối, tổng token các step, thời gian.

## Luồng chính

`UC-1` Chạy suite: `runSuite(suiteId)` validate suite và task trước khi chạy. Thiếu task, thiếu agent, trùng id check, hoặc lệch model giữa các arm thì trả lỗi và không chạy run nào.

`UC-2` Một run: runner tạo `runs/<run-id>/`, copy `fixture` vào `runs/<run-id>/workspace`, gọi adapter `run` với prompt của task, rồi gọi verifier chạy các check trong workspace đó.

`UC-3` Chấm: mỗi check là một command; pass khi exit 0. Runner ghi exit code và output từng check. Agent không có trường nào để tự khai pass.

`UC-4` Lỗi adapter: adapter trả `ok: false` thì run được ghi với `error`, `checks` rỗng; suite chạy tiếp các run còn lại.

`UC-5` Tổng hợp: ghi report, in JSON kết quả.

`UC-6` Chạy workflow: với mỗi arm, copy `fixture` vào một workspace mới. Chạy lần lượt từng step trong `steps`; step dùng agent mà arm chỉ định cho `role` của step, cùng workspace, context mới. Nếu một step lỗi thì dừng chuỗi của arm đó và ghi lỗi. Sau step cuối, chạy `checks` của workflow trong workspace đó.

`UC-7` Workflow validation: thiếu workflow, thiếu step, thiếu agent cho một role trong arm, hoặc fixture không tồn tại thì từ chối trước khi chạy run nào.

## Hợp đồng API / interface

```text
runSuite(suiteId) -> { ok, reportPath, results, errors }
```

- `results` là mảng RunRecord.
- `errors` là lỗi cấu hình suite/task; rỗng khi `ok: true`.
- CLI MS-1:

```text
hua eval run <suite-id>    // in JSON kết quả; exit 0 khi suite chạy xong, exit 1 khi cấu hình sai
```

Exit 0 không có nghĩa mọi run pass; run fail vẫn là suite chạy xong.

## Acceptance criteria

| ID | Điều kiện | Cách kiểm |
| --- | --- | --- |
| `AC-1` | Suite hợp lệ chạy hết mọi task × arm; report và thư mục run tồn tại | `hua eval run smoke` với suite 1 task, 2 arm |
| `AC-2` | Task id hoặc agent id không tồn tại bị từ chối trước khi chạy run đầu tiên | `hua eval run bad-refs` trả exit 1, không có thư mục run mới |
| `AC-3` | Hai arm resolve ra khác model thì suite bị từ chối, không có run nào chạy | `hua eval run model-mismatch` trả exit 1 |
| `AC-4` | Mỗi run có workspace copy mới; file run trước tạo ra không xuất hiện ở run sau | Chạy suite 1 task 2 lần, kiểm workspace của run thứ hai không có file marker do agent run đầu tạo |
| `AC-5` | Check chạy sau khi agent xong; pass chỉ khi mọi command exit 0; check fail ghi exit code và output | Fixture task có 1 check pass và 1 check fail, kiểm `checks` trong `run.json` |
| `AC-6` | `run.json` có đủ `taskId`, `arm`, `agentId`, `model`, `packVersions`, `harnessVersion`, `exitCode`, `durationMs`, `usage`, `checks`, `error` | Đọc `run.json` của một run trong AC-1 |
| `AC-7` | Adapter trả lỗi thì run được ghi `error`, suite chạy tiếp các run còn lại | Suite có agent fixture cố tình lỗi ở run đầu, run sau vẫn có kết quả |
| `AC-8` | Report tổng theo arm gồm tỉ lệ pass và token trên task pass; `repeats: 2` cho phương sai giữa hai lần | Chạy suite `repeats: 2`, kiểm field tổng trong report |
| `AC-9` | Prompt gửi agent đúng bằng `prompt` của task, không kèm tên arm hay task id | Fixture task có marker trong prompt, kiểm event user/message của một run |
| `AC-10` | CLI trả exit 0 khi suite chạy xong, exit 1 khi cấu hình sai, stdout là JSON đúng shape | Chạy `hua eval run` với suite đúng và suite sai |
| `AC-11` | Workflow hợp lệ chạy đủ các step cho mỗi arm; mỗi step có run id mới và report workflow tồn tại | Chạy suite workflow fixture với 3 step ba, be, fe và 2 arm |
| `AC-12` | Step sau đọc được artifact do step trước ghi trong cùng workspace; context step sau không chứa message của step trước | Fixture workflow: step ba ghi `artifacts/ba.txt`; step be kiểm file đó tồn tại và ghi tiếp; events của step be không chứa prompt của step ba |
| `AC-13` | BA step có tool web và ghi `artifacts/research.md` có ít nhất một URL bắt đầu bằng `http` | Chạy workflow thật với BA prompt yêu cầu research và ghi nguồn; grep URL trong `artifacts/research.md` |
| `AC-14` | Verifier cuối chạy check của workflow trong workspace; pass chỉ khi mọi check exit 0; kết quả ghi vào report | Workflow fixture có một check pass và một check fail; kiểm `checks` trong report |
| `AC-15` | Workflow thiếu step, thiếu agent cho role trong arm, hoặc fixture thiếu bị từ chối trước khi chạy run nào | Suite workflow thiếu `fe` trong `agents` trả exit 1, không có thư mục run mới |
| `AC-16` | Report workflow tổng hợp kết quả từng step theo arm: stepId, role, agentId, exitCode, token; tổng token theo arm | Đọc report của suite workflow ở AC-11 |

## Câu hỏi mở

- `repeats` mặc định 1 hay 3?
- Check `command` chạy ở đâu: thư mục workspace của run, với thời gian chờ bao nhiêu?
- Có cần thêm loại check `file` hoặc `json` ngoài `command` không?
- Report có cần cột phân loại lỗi MAST ngay ở MS-1 không?
- Model hiệu lực của arm lấy từ manifest của agent hay cho phép suite override?
