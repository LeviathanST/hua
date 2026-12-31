---
serve-purpose: Định nghĩa hợp đồng adapter cho DSH và cách adapter biến manifest thành cấu hình chạy cô lập.
status: approved
decided-by: leviathanst
decided-on: 2026-12-31
updated-on: 2026-12-31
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
  manifest: { id, description, prompt, packs, tools, model, context, mcps }
  packs: [{ id, path }]            // path tuyệt đối tới thư mục pack
  knowledge: string | null         // nội dung KNOWLEDGE.md trong data root, null nếu không có
  generalSkillsDir: string         // path tuyệt đối tới skills/general
  platformRoot: string             // path tuyệt đối tới repo hua
  dataRoot: string                 // path tuyệt đối tới HUA_DATA_HOME
```

Operations, trả JSON:

```text
render(spec)          -> { ok, files: [{ path, content }], errors }
validate(spec)        -> { ok, errors }
run(task, spec, opts) -> { ok, runId, exitCode, finalText, eventsFile, usage, error? }
```

- `render` thuần: không ghi đĩa, không gọi mạng. `files` là đường dẫn tương đối từ thư mục output của agent.
- `validate` ghi file patch tạm, chạy `dsh --dump-config` với DSH_HOME dùng chung, kiểm cấu hình ghép được; xoá patch tạm sau khi xong.
- `run` dùng cấu hình đã validate, chạy một task, ghi event và artifact.
- `usage` là `{ inputTokens, outputTokens }` nếu event có, hoặc `null`.
- Lỗi compile giữ shape `{ path, field, message }`. Lỗi runtime là `{ code, message }` và `exitCode` khác 0.
- Không fallback im lặng. Thiếu credential, model sai, DSH lỗi đều trả lỗi có mã.

## Mapping manifest sang DSH

| Trường manifest | DSH nhận gì |
| --- | --- |
| `id` | Tên preset sinh ra và tên thư mục output |
| `description` | Mô tả preset |
| `prompt` | Persona hoặc prompt section của preset; thay prompt mặc định của DSH; đặt sau KNOWLEDGE nếu có |
| `knowledge` | Base knowledge agent-scoped; đặt trước `prompt` trong `personaPrefix` |
| `packs` | Một skill provider per-agent, chỉ trỏ tới các gốc pack được cấp, gốc general của platform và gốc project của workspace; tắt default roots |
| `tools` | Chỉ mount plugin tương ứng; xem bảng tool |
| `model` | Model truyền vào lúc chạy; `inherit` dùng model mặc định của adapter |
| `context` | `isolated`: một session headless mới cho mỗi run. `session`: chưa hỗ trợ ở MS-1 |
| `mcps` | Mỗi entry thành một `dsh-mcp-client` row trong patch của riêng agent, `serverName` là `name`; chỉ tool trong `tools` của entry (mặc định `*` là mọi tool) được hiện và gọi được; agent không khai báo không có MCP server nào |

Skill catalog của agent khi có tool `skill` gồm đúng ba nguồn: skill trong `generalSkillsDir`, skill của các pack trong `packs`, và skill project trong `<workspace>/.agents/skills`. Adapter không quét user root (`<DSH_HOME>/skills`, `~/.agents/skills`), bundled skill hay skill provider của host. Skill project tìm theo project root của cwd (thư mục gần nhất có `.git`, không có thì cwd). Trùng tên thì thứ tự ưu tiên là project, rồi pack, rồi general.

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

Quy tắc: plugin không có tên trong bảng thì không mount. `tool-fs` và `tool-fs-search` có thể mở nhiều tool trong một plugin. Adapter phải kiểm tool list sau khi ghép; nếu tool không nằm trong allowlist vẫn xuất hiện và không chặn được bằng permission DSH, `validate` trả lỗi `TOOL_GROUP_LEAK` và không cho chạy. Tool từ MCP server không nằm trong bảng canonical; chúng vào tool list qua row `dsh-mcp-client`.

## Quy tắc cô lập

Mỗi lần render, adapter phải làm đủ các việc sau; thiếu một việc là lỗi validate:

- Dùng một DSH_HOME dùng chung cho mọi agent và mọi run: mặc định `~/.dsh`, override bằng `HUA_DSH_HOME`. Không tạo DSH_HOME riêng cho từng agent. Cấu hình riêng của agent truyền qua patch overlay (`--patch`). Credential lấy từ biến môi trường của tiến trình hoặc credential store của DSH_HOME.
- Tắt `agent-instructions` để AGENTS.md của workspace và global không vào agent. Kết quả T7 cho thấy tắt ở mức profile là đủ.
- Tắt mọi skill provider ở host: `skill-office`, `upstream-skills`, `official-plugins`, `personalized-pages`. Kết quả T2 cho thấy các provider này vào mọi preset nếu để nguyên.
- Skill provider của agent chỉ quét general skills, pack được cấp và project skill của workspace; tắt user root và bundled skill của host.
- Tắt mọi tool plugin không được cấp, kể cả tool mặc định của host như goal, job, todo, workflow, ask-user.
- Chỉ mount MCP server có trong `mcps` của manifest; agent không khai báo không có MCP server nào. Tool của một MCP server ngoài `tools` của entry đó không có trong tool list và bị chặn khi gọi.
- Mount MCP server `hua` của platform cho mọi agent có tool `skill`; cấu hình server truyền hua root và agent id của agent đó. Chi tiết tool và target ở `specs/knowledge-drafts.md`.
- Đặt `sandbox-policy` của DSH ở `mode: workspace-write`, `additionalWritableRoots: []`; workspace root là cwd của run. Adapter không để `DSH_PERMISSION_MODE` hay `--add-dir` mở rộng quyền ghi, để tool file và `shell` không ghi được ra ngoài workspace, kể cả `KNOWLEDGE.md` trong data root của platform.
- Sinh guard plugin Cordis và mount qua `--patch` bằng đường dẫn tuyệt đối; plugin từ chối `write`, `edit`, `apply_patch` khi `file_path` resolve vào `<workspace>/.agents/skills/`. Plugin không chặn đọc và không chặn `shell`. Lý do từ chối nêu dùng `draft_write`.
- Không đặt prompt hoặc identity mặc định của DSH ngoài `prompt` của manifest.
- Không sửa `cordis.patch.yml` hoặc profile hiện có trong DSH_HOME dùng chung; chỉ truyền patch overlay cho từng lần chạy. Session do DSH sinh trong DSH_HOME dùng chung là chấp nhận được.

## Luồng chính

`UC-1` Render: compiler gọi `render(spec)`, ghi các file vào `out/dsh/<agent-id>/`. Compiler không biết nội dung từng file.

`UC-2` Validate: adapter ghi patch tạm, chạy `dsh --dump-config` với DSH_HOME dùng chung, kiểm các quy tắc cô lập. Lỗi trả `{ ok: false, errors }`; compiler không ghi output.

`UC-3` Run: adapter kiểm `dsh --version` khớp version ghim, chạy profile headless với patch overlay của agent và DSH_HOME dùng chung, luồng task, đọc event JSON, ghi `runs/<run-id>/events.jsonl`, trả kết quả. Mỗi run một session mới.

`UC-4` Version lệch: adapter từ chối ở cả validate và run với mã `DSH_VERSION_MISMATCH`.

## Acceptance criteria

| ID | Điều kiện | Cách kiểm |
| --- | --- | --- |
| `AC-1` | `render` manifest hợp lệ trả `ok: true` với file cấu hình, và `dsh --dump-config` với DSH_HOME dùng chung ghép được cấu hình đó | Test `dsh-adapter/render-valid-agent` |
| `AC-2` | `dsh --version` khác version ghim thì `validate` và `run` trả lỗi `DSH_VERSION_MISMATCH` | Test `dsh-adapter/version-mismatch` |
| `AC-3` | Prompt trong manifest xuất hiện trong system prompt của agent; không có persona mặc định của DSH thay thế nó | Kiểm event `system/message` của một run fixture |
| `AC-4` | Workspace có `AGENTS.md` chứa marker thì marker không xuất hiện trong system prompt hay instruction của agent | Test fixture giống T7: đặt marker, render, chạy, grep event |
| `AC-5` | Skill catalog của agent chỉ gồm general skills, skill của các pack được cấp, và project skill của workspace; không có `office`, `official-plugins`, `personalized-pages`, skill ở user root hay bundled skill | Chạy agent hỏi liệt kê skill với hai pack A, B: A thấy A, B thấy B, cả hai thấy general; workspace có project skill thì thấy; user root trong `HUA_DSH_HOME/skills` có skill thì không thấy |
| `AC-6` | Tool list model thấy chỉ gồm tool ánh xạ từ `tools` và tool MCP nằm trong `tools` của entry `mcps`; agent không có `mcps` và `tools: []` cho 0 tool; plugin nào mở tool thừa thì validate trả `TOOL_GROUP_LEAK` | Kiểm event `request/header` và test allowlist `read` so với tool thật |
| `AC-7` | Hai run liên tiếp của cùng agent không mang history của nhau: mỗi run một session id mới, event của run sau không chứa message của run trước | Test `dsh-adapter/clean-context` |
| `AC-8` | `run` trả `ok`, `runId`, `exitCode`, `finalText`, `eventsFile` tồn tại và `usage` có thể `null`; event thô được ghi đủ vào `eventsFile` | Test `dsh-adapter/run-result-shape` |
| `AC-9` | Thiếu credential hoặc model sai trả `ok: false` với `code` và `exitCode` khác 0, không fallback sang model khác | Chạy với biến credential bị bỏ |
| `AC-10` | Mọi agent và mọi run dùng cùng một DSH_HOME (mặc định `~/.dsh`, override `HUA_DSH_HOME`); adapter không tạo DSH_HOME riêng cho agent; `render` không ghi DSH_HOME; `validate`/`run` không sửa `cordis.patch.yml` hay profile hiện có | Test với `HUA_DSH_HOME` tạm: hai agent chạy dùng cùng home; so file `cordis.patch.yml` của profile trước và sau không đổi |
| `AC-11` | `context: session` trả lỗi `CONTEXT_UNSUPPORTED` ở validate và compile | Test `dsh-adapter/context-session-unsupported` |
| `AC-12` | Lỗi compile và lỗi runtime trả đúng shape: compile có `path`, `field`, `message`; runtime có `code`, `message` | Test `dsh-adapter/error-shapes` |
| `AC-13` | `personaPrefix` chứa nội dung KNOWLEDGE trước `prompt` khi agent có KNOWLEDGE; agent không có KNOWLEDGE chỉ chứa `prompt` | Fixture `knowledge`: `hua agent compile knowledge --harness dsh`, đọc `out/dsh/knowledge/cordis.patch.yml` |
| `AC-14` | Mỗi entry `mcps` thành một row `dsh-mcp-client` với `serverName` bằng `name`, chỉ trong patch của agent đó; agent không có `mcps` không có row `mcp-client` | Fixture `with-mcps`: compile, kiểm patch; fixture `general`: kiểm patch không có row |
| `AC-15` | Entry `mcps` có `tools: [a]` chỉ cấp tool `a` của server đó; tool khác của server không có trong tool list và bị chặn khi gọi; entry không khai báo `tools` hoặc `tools: "*"` cấp mọi tool server cung cấp | Chạy với MCP server fixture có hai tool và agent khai báo `tools: [a]`; lặp lại khi bỏ `tools` |
| `AC-16` | Agent chạy với sandbox `workspace-write`, `additionalWritableRoots` rỗng; `edit`, `write` và `shell` ghi ra ngoài workspace root bị từ chối, kể cả `KNOWLEDGE.md` trong data root nằm ngoài workspace; `DSH_PERMISSION_MODE=danger-full-access` không nới được policy | Fixture `HUA_DATA_HOME` tạm và workspace tạm, thử `edit` lên `agents/x/KNOWLEDGE.md` trong data root; `hua agent compile` rồi đọc patch xem config `sandbox-policy` |
| `AC-17` | `write`, `edit`, `apply_patch` lên `<workspace>/.agents/skills/**` bị guard plugin từ chối; đọc thư mục đó và ghi file khác trong workspace vẫn được; guard plugin có trong output compile và patch | Fixture workspace có `.agents/skills/foo/SKILL.md`, chạy với DSH, thử edit target và edit file khác trong workspace |

## Giới hạn đã biết

- Manifest trộn `mcps[].tools: "*"` (hoặc bỏ trống) với mảng `tools` bị từ chối ở validate (`specs/manifest-compiler.md` AC-15). DSH `tool-registry-native.allow` chỉ nhận tên tool cụ thể, không có wildcard, và tên tool của server `*` chỉ biết sau khi MCP server trả `tools/list`. Muốn cho trộn thì cần lớp lọc tool động phía DSH sau MCP discovery; chưa làm.

## Câu hỏi mở

- `headless` có nhận patch overlay không? Đã xác nhận có; adapter dùng DSH_HOME chung và patch overlay.
- `tool-fs` và `tool-fs-search` có tách được từng tool không, hay phải dùng permission của DSH?
- DSH `dsh-mcp-client` không có cấu hình lọc tool theo server trong config-catalog; cần plugin chặn hoặc guard kiểu `tools.restrict`/`tools/pre-execute` để cưỡng chế `mcps[].tools`, chưa xác nhận cơ chế. Nếu không cưỡng chế được, validate phải trả lỗi thay vì chỉ dặn dò.
- Data root là local data tách khỏi workspace path; nếu người dùng cố tình đặt workspace là thư mục cha của data root thì `workspace-write` vẫn cho ghi data. Coi đó là cấu hình sai, không phải đường mặc định.
- DSH `skill-filesystem` với `includeDefaultRoots: true` quét thêm `<workspace>/.dsh/skills` ngoài `<workspace>/.agents/skills`.
- DSH sandbox `workspace-write` luôn cho ghi dưới `/tmp` và `tmpdir()` ngoài workspace root; data root đặt trong `/tmp` không được bảo vệ. Data root mặc định ở home thì bị chặn.
- Có thay hẳn identity mặc định của DSH bằng prompt của manifest không, hay giữ một dòng identity?
- Token usage nằm ở event `assistant/message` hay ở field khác của `--json`?
- Nguồn cấu hình provider và model mặc định cho `model: inherit`: biến môi trường, file cấu hình platform, hay DSH_HOME sinh sẵn?
