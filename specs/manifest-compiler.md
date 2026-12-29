---
serve-purpose: Định nghĩa schema manifest agent, cách validate, và cách compiler sinh cấu hình chạy được qua adapter.
status: approved
decided-by: leviathanst
decided-on: 2026-12-23
related-docs:
  - docs/index.md
  - docs/architecture.md
  - docs/integrations/harness-requirements.md
  - specs/pack-store.md
---

# Feature: Manifest và compiler

## Mục tiêu

Manifest là nguồn sự thật cho một agent: nó khai báo agent là ai, được cấp pack nào, được dùng tool nào, chạy model gì, chạy trong context nào. Compiler đọc manifest, kiểm tra tính hợp lệ, rồi nhờ adapter sinh cấu hình cho harness. Spec này tồn tại để một khai báo sai bị chặn trước khi chạy, và để mọi harness nhận cùng một manifest theo cùng một cách.

## Phạm vi

- Trong: vị trí manifest, schema trường, giá trị hợp lệ của từng trường, validate manifest, kiểm tham chiếu pack, gọi adapter, ghi output, idempotent.
- Ngoài: cú pháp cấu hình harness (`specs/dsh-adapter.md`), chạy agent và đọc log (`specs/eval-runner.md`), format và validate pack (`specs/pack-store.md`), versioning pack và agent (MS-4), UI (MS-6), kho manifest trung tâm.

## Mô hình dữ liệu

Mỗi agent một file `agents/<agent-id>.yaml`. Tên file bỏ đuôi `.yaml` là `<agent-id>`. Một file chỉ chứa một manifest.

### Trường của manifest

| Trường | Bắt buộc | Kiểu | Mặc định | Ý nghĩa |
| --- | --- | --- | --- | --- |
| `id` | có | string, kebab-case | | Định danh agent, dùng trong log, lệnh CLI và báo cáo eval. Phải trùng `<agent-id>` lấy từ tên file. |
| `description` | có | string, không rỗng | | Một câu nói agent này làm việc gì để người và công cụ chọn đúng agent. Không đưa vào prompt hệ thống, không dùng làm chỉ dẫn. |
| `prompt` | có | string, không rỗng | | Các quy tắc làm việc của agent. Adapter đưa vào system prompt hoặc instruction của agent. Chỉ chứa quy tắc và cách làm; tri thức lĩnh vực nằm ở pack. |
| `packs` | có | mảng pack id | | Các pack agent được thấy. Adapter trỏ harness tới skill root của từng pack. Giữ nguyên thứ tự khai báo. Mảng rỗng nghĩa là agent không có knowledge pack, dùng cho nhánh general agent trong eval. |
| `tools` | có | mảng tên tool canonical | | Các tool agent được phép gọi. Adapter ánh xạ tên canonical sang tool hoặc plugin của harness. Mảng rỗng nghĩa là agent không có tool nào. |
| `model` | không | string | `inherit` | Model agent sẽ dùng. `inherit` nghĩa là dùng model mặc định của nơi gọi hoặc của phiên. Compiler truyền nguyên chuỗi cho adapter; compiler không kiểm tra model có tồn tại hay không. |
| `context` | không | enum `isolated` hoặc `session` | `isolated` | Cách chạy agent, xem bảng dưới. |

Trường ngoài bảng trên bị từ chối để bắt lỗi gõ sai. `verify` không nằm trong manifest; tiêu chí kiểm thuộc task eval.

### Giá trị của `context`

| Giá trị | Nghĩa | Khi dùng |
| --- | --- | --- |
| `isolated` | Mỗi lần chạy là một context mới, không nhận lịch sử của lần trước hay của agent gọi nó. Bàn giao chỉ qua file hoặc artifact. | Agent chạy như subagent, chạy một task bằng headless, và mọi lần chạy eval. |
| `session` | Agent là agent chính của một phiên và giữ được lịch sử nhiều lượt trong phiên đó. | Khi làm cả một phiên trong vai đó và cần hội thoại nhiều lượt. |

### Tên tool canonical

| Tên | Nghĩa |
| --- | --- |
| `read` | Đọc nội dung file hoặc liệt kê thư mục |
| `glob` | Liệt kê đường dẫn theo mẫu |
| `grep` | Tìm nội dung trong file |
| `edit` | Tạo, sửa, ghi file |
| `shell` | Chạy lệnh shell |
| `skill` | Nạp skill thuộc pack được cấp |
| `subagent` | Gọi agent con trong context mới |
| `webfetch` | Lấy nội dung một URL |
| `websearch` | Tìm kiếm web |

Tên ngoài bảng này bị từ chối. Adapter chịu trách nhiệm ánh xạ từng tên canonical sang harness; cách ánh xạ ghi ở spec adapter.

### Lỗi

```json
{ "path": "agents/<agent-id>.yaml", "field": "packs", "message": "..." }
```

`path` là đường dẫn manifest, `field` là tên trường gặp lỗi, `message` nêu lý do. Lỗi không gắn với trường nào thì `field` là `null`.

## Luồng chính

`UC-1` Validate: `validateAgent(id)` đọc manifest, kiểm schema, kiểm từng pack trong `packs` bằng `validatePack` của pack-store. Gom mọi lỗi trong một lần gọi. Không ghi file.

`UC-2` Compile: `compileAgent(id, harness)` gọi validate trước. Có lỗi thì trả `ok: false`, không ghi output nào. Không lỗi thì gọi adapter của harness, adapter trả danh sách file cần ghi, compiler ghi vào `out/<harness>/<agent-id>/`. Kết quả trả danh sách đường dẫn output.

`UC-3` Agent rỗng pack: manifest có `packs: []` vẫn hợp lệ và compile được. Adapter không trỏ skill root nào cho agent đó.

## Hợp đồng API / interface

Core trả JSON.

```text
validateAgent(id) -> { ok, errors }
compileAgent(id, harness) -> { ok, outputs, errors }
```

- `errors` cùng shape lỗi ở trên; rỗng khi `ok: true`.
- `outputs` là mảng đường dẫn file compiler đã ghi; rỗng khi `ok: false`.

Lớp gọi ở MS-1 là CLI mỏng:

```text
hua agent validate <id>                   // in JSON của validateAgent(id); exit 0 nếu ok, 1 nếu không
hua agent compile <id> --harness <name>   // in JSON của compileAgent(id, harness); exit 0 nếu ok, 1 nếu không
```

CLI được phép pretty-print JSON. Web ở MS-6 gọi đúng hai operation này.

## Acceptance criteria

| ID | Điều kiện | Cách kiểm |
| --- | --- | --- |
| `AC-1` | Manifest hợp lệ được `validateAgent` trả `ok: true`, và `compileAgent` trả `ok: true` với ít nhất một đường dẫn output tồn tại | `hua agent validate good`, `hua agent compile good --harness dsh` |
| `AC-2` | Thiếu mỗi trường bắt buộc trong `id`, `description`, `prompt`, `packs`, `tools` trả lỗi với `field` đúng tên trường | `hua agent validate missing-fields` |
| `AC-3` | `id` không trùng tên file, hoặc sai kebab-case bị từ chối, `field` là `id` | `hua agent validate bad-id` |
| `AC-4` | Trường lạ bị từ chối, `field` là tên trường lạ | `hua agent validate unknown-field` |
| `AC-5` | Pack trong `packs` không tồn tại hoặc invalid bị từ chối, `field` là `packs`, và không có file nào được ghi khi compile | `hua agent compile bad-pack --harness dsh` rồi kiểm `out/` không có thư mục agent đó |
| `AC-6` | Tên tool ngoài danh sách canonical bị từ chối, `field` là `tools` | `hua agent validate bad-tool` |
| `AC-7` | Manifest có `packs: []` và `tools: []` hợp lệ và compile được | `hua agent validate empty`, `hua agent compile empty --harness dsh` |
| `AC-8` | Compile hai lần với cùng đầu vào cho output giống hệt nhau byte cho byte | `hua agent compile good --harness dsh` hai lần, so hash thư mục `out/dsh/good` |
| `AC-9` | Output không chứa nội dung đánh dấu lấy từ file trong pack, tức pack không bị copy vào prompt hay cấu hình | Fixture pack có chuỗi đánh dấu, grep chuỗi đó trong `out/` phải không thấy |
| `AC-10` | Manifest sai nhiều trường trả đủ mọi lỗi trong một lần gọi, không dừng ở lỗi đầu | `hua agent validate many-errors` trả ít nhất 2 lỗi |
| `AC-11` | `context` ngoài `isolated` và `session` bị từ chối, `field` là `context`; `model` vắng mặt được chấp nhận và truyền `inherit` | `hua agent validate bad-context`, `hua agent validate no-model` |
| `AC-12` | CLI trả exit 0 khi ok, exit 1 khi lỗi, và stdout là JSON đúng shape | Chạy lệnh và kiểm exit code cùng parse JSON |

## Câu hỏi mở

- Harness đích bắt buộc truyền bằng `--harness`, hay có mặc định lấy từ cấu hình platform?
- Có cần thêm tên tool canonical nào ở MS-1 không?
- `model` có nên được compiler kiểm tra theo danh sách model đã cấu hình, hay để harness báo lỗi khi chạy?
- `packs` có nên giữ thứ tự? Đề xuất giữ, vì thứ tự nạp có thể quan trọng khi nhiều pack.
