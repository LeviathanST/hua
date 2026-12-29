---
serve-purpose: Định nghĩa một knowledge pack hợp lệ và JSON contract của pack store để các phần khác nhận pack.
status: approved
decided-by: leviathanst
decided-on: 2026-12-23
related-docs:
  - docs/index.md
  - docs/design-notes.md
  - docs/architecture.md
---

# Feature: Pack store

## Mục tiêu

Pack store là nơi giữ tri thức và quy trình của một lĩnh vực mà agent được cấp. Spec này trả lời một pack sống ở đâu, cấu trúc thế nào, khi nào là hợp lệ, và các phần khác nhận pack qua JSON contract nào. Người dùng spec là người viết pack, compiler và adapter.

## Phạm vi

- Trong: vị trí `packs/<pack-id>/`, cấu trúc thư mục, frontmatter `SKILL.md`, quy tắc đặt tên, quy tắc validate, hai operation `listPacks` và `validatePack`, content hash.
- Ngoài: manifest và cách cấp pack cho agent (`specs/manifest-compiler.md`), render cấu hình harness (`specs/dsh-adapter.md`), semver và lifecycle (MS-4), retrieval (MS-5), UI tạo pack (MS-6), tải pack từ xa, kiểm nội dung file trong pack.

## Mô hình dữ liệu

Một pack là thư mục `packs/<pack-id>/` gồm:

- `SKILL.md` bắt buộc.
- Thư mục con tùy chọn: `references/`, `examples/`, `scripts/`. Nội dung bên trong không bị kiểm.

Frontmatter `SKILL.md`:

- `name`: bắt buộc, trùng `<pack-id>`, khớp `[a-z0-9]+(-[a-z0-9]+)*`, từ 1 tới 64 ký tự.
- `description`: bắt buộc, không rỗng, tối đa 1024 ký tự.
- `license`, `compatibility`, `metadata`: được chấp nhận, không kiểm.
- Trường lạ: bỏ qua, không có hiệu lực. `allowed-tools` không có hiệu lực ở MS-1.

Pack record:

```json
{ "id": "<pack-id>", "description": "<description>", "content_hash": "<chuỗi>" }
```

`content_hash` tính trên toàn bộ file trong pack, theo đường dẫn tương đối đã sort. Cùng nội dung cho cùng giá trị, đổi bất kỳ file nào trong pack thì giá trị đổi.

Lỗi validate:

```json
{ "path": "packs/<pack-id>/SKILL.md", "field": "name", "message": "..." }
```

`field` là tên trường trong frontmatter, hoặc `null` khi lỗi không gắn với trường nào.

## Luồng chính

`UC-1` Viết pack: tạo `packs/<pack-id>/SKILL.md`, chạy `hua pack validate <pack-id>`. Hợp lệ thì trả `ok: true`, không hợp lệ thì trả danh sách lỗi.

`UC-2` Liệt kê: `hua pack list` trả các pack hợp lệ, sort theo id tăng dần.

`UC-3` Compiler đọc pack: gọi `validatePack(id)`. Pack không hợp lệ thì compiler từ chối biên dịch; hành vi cụ thể thuộc `specs/manifest-compiler.md`.

## Hợp đồng API / interface

Core trả JSON, không phụ thuộc giao diện gọi.

```text
listPacks() -> PackRecord[]              // chỉ pack hợp lệ, sort theo id
validatePack(id) -> { ok, errors }       // errors: mảng lỗi; rỗng khi ok = true
```

Khi `id` không tồn tại: `ok: false`, một lỗi với `path: "packs/<id>"`, `field: null`, `message` nêu id không tồn tại.

Lớp gọi ở MS-1 là CLI mỏng:

```text
hua pack list              // in JSON của listPacks(); exit 0
hua pack validate <id>     // in JSON của validatePack(id); exit 0 nếu ok, 1 nếu không
```

CLI được phép pretty-print JSON. Dữ liệu trả về giữ nguyên shape trên. Web ở MS-6 gọi đúng hai operation này.

## Acceptance criteria

| ID | Điều kiện | Cách kiểm |
| --- | --- | --- |
| `AC-1` | Pack hợp lệ được `validatePack` trả `ok: true`, `errors` rỗng, và xuất hiện trong `listPacks` kèm `description` và `content_hash` | `hua pack validate good`, `hua pack list` với fixture `packs/good` |
| `AC-2` | Pack thiếu `SKILL.md` bị từ chối, lỗi có `path` trỏ vào `packs/<id>` | `hua pack validate no-skill` với fixture `packs/no-skill` |
| `AC-3` | Pack thiếu `name` hoặc thiếu `description` bị từ chối, mỗi trường thiếu một lỗi với `field` tương ứng | `hua pack validate missing-fields` |
| `AC-4` | `name` không trùng `<pack-id>`, sai kebab-case, hoặc dài hơn 64 ký tự bị từ chối, `field` là `name` | `hua pack validate bad-name` |
| `AC-5` | `description` rỗng hoặc dài hơn 1024 ký tự bị từ chối, `field` là `description` | `hua pack validate bad-description` |
| `AC-6` | Pack có file trong `references/` vẫn hợp lệ; cùng nội dung cho cùng `content_hash`; đổi nội dung file đó thì `content_hash` đổi | So hai lần `hua pack list` trước và sau khi sửa `references/notes.md` |
| `AC-7` | Pack có nhiều lỗi cùng lúc trả đủ mọi lỗi trong một lần gọi, không dừng ở lỗi đầu | `hua pack validate many-errors` trả ít nhất 2 lỗi |
| `AC-8` | `validatePack` với id không tồn tại trả `ok: false` và CLI thoát mã 1 | `hua pack validate khong-ton-tai` |
| `AC-9` | Pack không hợp lệ không xuất hiện trong `listPacks` | `hua pack list` không chứa `no-skill`, `bad-name` |

## Câu hỏi mở

- `allowed-tools` có nên có hiệu lực sau này không, hay tool chỉ khai trong manifest?
- Lỗi validate có cần mã máy đọc được (`PACK_MISSING_SKILL_MD`) thay vì chỉ `path`, `field`, `message`?
- Thuật toán `content_hash`: đề xuất SHA-256 hex, chưa chốt.
- `listPacks` có nên trả cả pack không hợp lệ kèm lỗi không? MS-1 bỏ qua.
