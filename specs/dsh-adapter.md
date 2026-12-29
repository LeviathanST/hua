---
serve-purpose: Định nghĩa hợp đồng adapter cho DSH và cách adapter biến manifest thành cấu hình chạy cô lập.
status: approved
decided-by: leviathanst
decided-on: 2026-12-23
related-docs:
  - docs/index.md
  - docs/architecture.md
  - docs/integrations/dsh.md
  - docs/integrations/harness-requirements.md
  - specs/manifest-compiler.md
  - specs/pack-store.md
---

# Feature: DSH adapter

## Mục tiêu

Adapter là chỗ duy nhất biết DSH. Nó nhận manifest đã validate cùng các pack, sinh cấu hình DSH cho đúng một agent, kiểm cấu hình bằng dump, chạy một task trong context mới, và trả kết quả đọc được bằng máy. Adapter tồn tại để platform đổi harness mà không viết lại compiler hay eval, và để mọi thứ không thuộc agent bị chặn trước khi model thấy.

## Phạm vi

- Trong: hợp đồng adapter, mapping manifest sang DSH, mapping tool canonical, quy tắc cô lập plugin và skill, validate bằng dump-config, chạy headless, lỗi version DSH, event log.
- Ngoài: schema manifest (`specs/manifest-compiler.md`), format pack (`specs/pack-store.md`), task và report eval (`specs/eval-runner.md`), `context: session`, surface web hoặc UI, nâng cấp DSH.

## Hợp đồng adapter

Adapter nhận đầu vào là agent spec đã resolve:

```text
AgentSpec:
  manifest: { id, description, prompt, packs, tools, model, context }
  packs: [{ id, path }]            // path tuyệt đối tới thư mục pack
```

Operations, trả JSON:

```text
render(spec)          -> { ok, files: [{ path, content }], errors }
validate(spec)        -> { ok, errors }
run(task, spec, opts) -> { ok, runId, exitCode, finalText, eventsFile, usage, error? }
```

- `render` thuần: không ghi đĩa, không gọi mạng. `files` là đường dẫn tương đối từ thư mục output của agent.
- `validate` ghi file vào DSH_HOME tạm, chạy `dsh --dump-config`, kiểm cấu hình ghép được; xoá DSH_HOME tạm sau khi xong.
- `run` dùng cấu hình đã validate, chạy một task, ghi event và artifact.
- `usage` là `{ inputTokens, outputTokens }` nếu event có, hoặc `null`.
- Lỗi compile giữ shape `{ path, field, message }`. Lỗi runtime là `{ code, message }` và `exitCode` khác 0.
- Không fallback im lặng. Thiếu credential, model sai, DSH lỗi đều trả lỗi có mã.

## Mapping manifest sang DSH

| Trường manifest | DSH nhận gì |
| --- | --- |
| `id` | Tên preset sinh ra và tên thư mục output |
| `description` | Mô tả preset |
| `prompt` | Persona hoặc prompt section của preset; thay prompt mặc định của DSH |
| `packs` | Một skill provider per-agent, chỉ trỏ tới các gốc pack được cấp, tắt default roots |
| `tools` | Chỉ mount plugin tương ứng; xem bảng tool |
| `model` | Model truyền vào lúc chạy; `inherit` dùng model mặc định của adapter |
| `context` | `isolated`: một session headless mới cho mỗi run. `session`: chưa hỗ trợ ở MS-1 |

### Mapping tool canonical

| Tool canonical | Plugin DSH |
| --- | --- |
| `read` | `tool-fs` |
| `edit` | `tool-fs` |
| `glob` | `tool-fs-search` |
| `grep` | `tool-fs-search` |
| `shell` | `tool-bash`, hoặc `tool-pwsh` trên Windows |
| `skill` | `tool-skill` |
| `subagent` | `tool-subagent` |
| `webfetch` | `tool-web` |
| `websearch` | `tool-web` |

Quy tắc: plugin không có tên trong bảng thì không mount. `tool-fs` và `tool-fs-search` có thể mở nhiều tool trong một plugin. Adapter phải kiểm tool list sau khi ghép; nếu tool không nằm trong allowlist vẫn xuất hiện và không chặn được bằng permission DSH, `validate` trả lỗi `TOOL_GROUP_LEAK` và không cho chạy.

## Quy tắc cô lập

Mỗi lần render, adapter phải làm đủ các việc sau; thiếu một việc là lỗi validate:

- Dùng DSH_HOME sinh riêng cho agent dưới thư mục output của platform. Không đọc, không ghi `~/.dsh` của người dùng. Credential lấy từ biến môi trường của tiến trình.
- Tắt `agent-instructions` để AGENTS.md của workspace và global không vào agent. Kết quả T7 cho thấy tắt ở mức profile là đủ.
- Tắt mọi skill provider ở host: `skill-office`, `upstream-skills`, `official-plugins`, `personalized-pages`. Kết quả T2 cho thấy các provider này vào mọi preset nếu để nguyên.
- Tắt mọi tool plugin không được cấp, kể cả tool mặc định của host như goal, job, todo, workflow, ask-user.
- Không đặt prompt hoặc identity mặc định của DSH ngoài `prompt` của manifest.
- Không ghi file nào vào `~/.dsh/profiles`.

## Luồng chính

`UC-1` Render: compiler gọi `render(spec)`, ghi các file vào `out/dsh/<agent-id>/`. Compiler không biết nội dung từng file.

`UC-2` Validate: adapter ghi cấu hình vào DSH_HOME tạm, chạy `dsh --dump-config`, kiểm các quy tắc cô lập. Lỗi trả `{ ok: false, errors }`; compiler không ghi output.

`UC-3` Run: adapter kiểm `dsh --version` khớp version ghim, chuẩn bị DSH_HOME tạm, chạy profile headless với cấu hình của agent, luồng task, đọc event JSON, ghi `runs/<run-id>/events.jsonl`, trả kết quả. Mỗi run một session mới.

`UC-4` Version lệch: adapter từ chối ở cả validate và run với mã `DSH_VERSION_MISMATCH`.

## Acceptance criteria

| ID | Điều kiện | Cách kiểm |
| --- | --- | --- |
| `AC-1` | `render` manifest hợp lệ trả `ok: true` với file cấu hình, và `dsh --dump-config` trên DSH_HOME tạm ghép được cấu hình đó | Test `dsh-adapter/render-valid-agent` |
| `AC-2` | `dsh --version` khác version ghim thì `validate` và `run` trả lỗi `DSH_VERSION_MISMATCH` | Test `dsh-adapter/version-mismatch` |
| `AC-3` | Prompt trong manifest xuất hiện trong system prompt của agent; không có persona mặc định của DSH thay thế nó | Kiểm event `system/message` của một run fixture |
| `AC-4` | Workspace có `AGENTS.md` chứa marker thì marker không xuất hiện trong system prompt hay instruction của agent | Test fixture giống T7: đặt marker, render, chạy, grep event |
| `AC-5` | Skill catalog chỉ gồm skill của các pack được cấp; không có `office`, `official-plugins`, `personalized-pages` hay skill ngoài pack | Chạy agent hỏi liệt kê skill với hai pack A, B: A chỉ thấy skill A, B chỉ thấy skill B |
| `AC-6` | Tool list model thấy chỉ gồm tool ánh xạ từ `tools`; `tools: []` cho 0 tool; plugin nào mở tool thừa thì validate trả `TOOL_GROUP_LEAK` | Kiểm event `request/header` và test allowlist `read` so với tool thật |
| `AC-7` | Hai run liên tiếp của cùng agent không mang history của nhau: mỗi run một session id mới, event của run sau không chứa message của run trước | Test `dsh-adapter/clean-context` |
| `AC-8` | `run` trả `ok`, `runId`, `exitCode`, `finalText`, `eventsFile` tồn tại và `usage` có thể `null`; event thô được ghi đủ vào `eventsFile` | Test `dsh-adapter/run-result-shape` |
| `AC-9` | Thiếu credential hoặc model sai trả `ok: false` với `code` và `exitCode` khác 0, không fallback sang model khác | Chạy với biến credential bị bỏ |
| `AC-10` | Sau `render`, `validate`, `run`, không file nào trong `~/.dsh` của người dùng bị thay đổi | So hash thư mục `~/.dsh/profiles` và `.credentials.yaml` trước và sau |
| `AC-11` | `context: session` trả lỗi `CONTEXT_UNSUPPORTED` ở validate và compile | Test `dsh-adapter/context-session-unsupported` |
| `AC-12` | Lỗi compile và lỗi runtime trả đúng shape: compile có `path`, `field`, `message`; runtime có `code`, `message` | Test `dsh-adapter/error-shapes` |

## Câu hỏi mở

- `headless` có nhận patch overlay không, hay adapter phải tạo DSH_HOME tạm kèm patch? Đề xuất làm DSH_HOME tạm trong mọi trường hợp.
- `tool-fs` và `tool-fs-search` có tách được từng tool không, hay phải dùng permission của DSH?
- Có thay hẳn identity mặc định của DSH bằng prompt của manifest không, hay giữ một dòng identity?
- Token usage nằm ở event `assistant/message` hay ở field khác của `--json`?
- Nguồn cấu hình provider và model mặc định cho `model: inherit`: biến môi trường, file cấu hình platform, hay DSH_HOME sinh sẵn?
