---
serve-purpose: Định nghĩa cơ chế agent đề xuất sửa KNOWLEDGE.md và skill qua draft, người duyệt rồi platform apply vào file thật.
status: approved
decided-by: leviathanst
decided-on: 2026-12-31
related-docs:
  - docs/index.md
  - specs/manifest-compiler.md
  - specs/skill-scopes.md
  - specs/dsh-adapter.md
---

# Feature: Draft và duyệt thay đổi knowledge

## Mục tiêu

Agent như `self-acknowledge` và `experience-obtain` được phép đề xuất sửa `KNOWLEDGE.md` và skill, nhưng không được ghi thẳng file thật. Platform `hua` nhận đề xuất qua MCP tool, ghi thành file draft cạnh target, và người duyệt bằng approve hoặc reject. Chỉ approve mới thay file thật bằng nội dung draft.

## Phạm vi

- Trong: MCP server `hua` với các tool `draft_write`, `draft_list`, `draft_withdraw`; target hợp lệ; đường dẫn draft; CLI `hua draft list`, `hua draft approve`, `hua draft reject`; cách adapter mount server `hua`; cưỡng chế agent không ghi thẳng target bằng sandbox `workspace-write` cho data root và guard plugin cho `<workspace>/.agents/skills/`.
- Ngoài: UI duyệt (MS-6), auto-approve, kiểm xung đột khi target đổi sau khi tạo draft, versioning, chặn `shell` ghi vào project skill, draft cho file khác ngoài `KNOWLEDGE.md` và `SKILL.md`.

## Mô hình dữ liệu

Draft nằm cùng thư mục với target, tên là `<tên-file>.draft.md`:

- `KNOWLEDGE.md` trong data root `agents/<agent-id>/KNOWLEDGE.md` có draft `agents/<agent-id>/KNOWLEDGE.draft.md`.
- `SKILL.md` của một skill có draft `SKILL.draft.md` trong cùng thư mục skill.

Target hợp lệ:

- `agents/<agent-id>/KNOWLEDGE.md` của chính agent gọi tool, trong data root.
- `SKILL.md` trong `skills/general/<skill-id>/`, `packs/<pack-id>/`, hoặc `<workspace>/.agents/skills/<skill-id>/`.

Path đưa cho tool và CLI là đường dẫn target, tương đối từ root chứa target: data root cho `agents/`, hua root cho `skills/` và `packs/`, workspace cwd cho `.agents/`.

Không có record proposal riêng. Sự tồn tại của file `*.draft.md` là proposal.

### Cưỡng chế không ghi thẳng

Agent chạy dưới DSH sandbox `workspace-write` do adapter đặt (`specs/dsh-adapter.md`), workspace root là cwd của run. Data root là local data của platform, tách khỏi workspace path (`specs/manifest-compiler.md`).

- `KNOWLEDGE.md` và draft nằm trong data root, ngoài workspace root, nên `edit`, `write` và `shell` của agent bị sandbox từ chối khi ghi.
- Skill trong `skills/general/` và `packs/` ở repo hua nằm ngoài workspace root khi agent làm việc trên project khác, nên cũng bị chặn.
- Skill project trong `<workspace>/.agents/skills/` nằm trong workspace root nên sandbox không chặn. Adapter mount guard plugin Cordis chặn `write`, `edit`, `apply_patch` khi đường dẫn resolve vào `<workspace>/.agents/skills/`; lý do từ chối chỉ agent dùng `draft_write`. Guard plugin không chặn `shell`; coi `shell` là quyền tin cậy.
- Tiến trình app chạy ngoài sandbox của agent nên `draft_write` ghi draft và `hua draft approve` ghi target được.

## Luồng chính

`UC-1` Agent đề xuất: agent gọi `draft_write` với `path` và `content`. Platform ghi `content` vào file draft, tạo thư mục cha nếu cần, không chạm target. Draft cũ cùng target bị ghi đè.

`UC-2` Người duyệt approve: chạy `hua draft approve <draft-path>`. Platform thay target bằng nội dung draft, tạo thư mục cha nếu target chưa có, rồi xoá draft. Lần compile sau đọc `KNOWLEDGE.md` mới.

`UC-3` Người từ chối: chạy `hua draft reject <draft-path>`. Platform xoá draft, target giữ nguyên nội dung cũ.

`UC-4` Agent rút đề xuất: gọi `draft_withdraw` với `path` của target. Platform xoá draft, target giữ nguyên.

## Hợp đồng API / interface

MCP server tên `hua`. Adapter mount server này cho mọi agent có tool `skill`; agent không có tool `skill` không có server `hua`. Server nhận hua root và agent id từ cấu hình adapter truyền.

```text
draft_write({ path, content }) -> { ok, target, draft } | { ok: false, error: { code, message } }
draft_list()                   -> { ok, drafts: [{ target, draft }] }
draft_withdraw({ path })       -> { ok, removed } | { ok: false, error: { code, message } }
```

- `path` không thuộc target hợp lệ trả `DRAFT_TARGET_NOT_ALLOWED` và không ghi file.
- `content` rỗng trắng trả `DRAFT_EMPTY` và không ghi file.
- `draft_list` chỉ liệt kê draft trong các target hợp lệ.
- Tool model thấy theo tên DSH: `mcp__hua__draft_write`, `mcp__hua__draft_list`, `mcp__hua__draft_withdraw`.

CLI:

```text
hua draft list
hua draft approve <draft-path>
hua draft reject <draft-path>
```

CLI trả exit 0 khi ok, exit 1 khi lỗi, stdout là JSON. `approve` và `reject` với draft không tồn tại trả lỗi và không tạo file.

## Acceptance criteria

| ID | Điều kiện | Cách kiểm |
| --- | --- | --- |
| `AC-1` | `draft_write` cho `agents/x/KNOWLEDGE.md` tạo `agents/x/KNOWLEDGE.draft.md` trong data root; `KNOWLEDGE.md` giữ nguyên nội dung cũ hoặc không được tạo | Gọi tool hoặc operation với fixture `HUA_DATA_HOME` tạm, so hai file trước và sau |
| `AC-2` | `draft_write` cho path ngoài target hợp lệ (`agents/x.yaml`, `src/a.ts`, `agents/other/KNOWLEDGE.md`) trả `DRAFT_TARGET_NOT_ALLOWED` và không tạo file | Gọi tool với ba path, kiểm lỗi và cây file |
| `AC-3` | `draft_write` với `content` rỗng trắng trả `DRAFT_EMPTY` và không tạo draft | Gọi tool với `content: "  \n"` |
| `AC-4` | `hua draft approve <draft-path>` thay target bằng nội dung draft và xoá draft; `hua agent compile x --harness dsh` cho output chứa nội dung mới | Fixture `KNOWLEDGE.md` cũ, draft mới, chạy approve rồi compile |
| `AC-5` | `hua draft reject <draft-path>` xoá draft và target giữ nguyên | Fixture như AC-4, chạy reject, so target |
| `AC-6` | `hua draft list` liệt kê các draft đang có trong target hợp lệ | Tạo hai draft, chạy list, parse JSON |
| `AC-7` | Draft cho skill mới ở `<workspace>/.agents/skills/foo/SKILL.md`: approve tạo thư mục `foo` và file `SKILL.md` | Fixture workspace chưa có skill, draft `SKILL.draft.md`, chạy approve |
| `AC-8` | Agent có tool `skill` compile ra patch có row `dsh-mcp-client` serverName `hua`; agent không có tool `skill` không có row này | `hua agent compile` fixture hai agent, đọc patch |
| `AC-9` | Agent chạy từ workspace không chứa data root không ghi được `agents/x/KNOWLEDGE.md` trong data root bằng `edit`, `write` hay `shell`, kể cả khi workspace là repo hua; `draft_write` vẫn tạo draft và approve vẫn thay target | Fixture `HUA_DATA_HOME` tạm ngoài workspace, chạy với sandbox `workspace-write`, thử ghi target trực tiếp rồi gọi `draft_write` |
| `AC-10` | Agent không ghi được `<workspace>/.agents/skills/foo/SKILL.md` bằng `write`, `edit` hay `apply_patch`; đọc được; ghi file khác trong workspace vẫn được; `draft_write` cho path đó tạo `SKILL.draft.md` và approve thay target | Fixture workspace có project skill, chạy với guard plugin, thử ghi target rồi chạy luồng draft và approve |

## Câu hỏi mở

- Agent manifest, pack, general skill có chuyển vào data root không? Hiện chúng ở repo hua; chỉ data runtime như `KNOWLEDGE.md` và draft nằm ở data root.
- `shell` trong workspace vẫn ghi được `<workspace>/.agents/skills/`; guard plugin chỉ chặn tool file. Coi `shell` là quyền tin cậy; nếu cần kín thì chặn `shell` hoặc chuyển project skill vào data root.
- Target đổi sau khi tạo draft thì approve có kiểm hash và từ chối không? Chưa quyết, hiện approve ghi đè.
- Draft cho file khác trong skill như `references/` có mở không? Chưa, chỉ `KNOWLEDGE.md` và `SKILL.md`.
- Lệnh chạy MCP server `hua` (ví dụ `hua mcp serve`) và cách adapter truyền agent id chưa chốt.
- UI duyệt ở MS-6 gọi cùng operation với CLI; hiện CLI là bản tối thiểu.
