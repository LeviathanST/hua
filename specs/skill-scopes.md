---
serve-purpose: Định nghĩa ba scope của skill (general, agent, project), nơi lưu, validate, và hợp đồng nội dung cho ba general skill.
status: approved
decided-by: leviathanst
decided-on: 2026-12-31
related-docs:
  - docs/index.md
  - docs/architecture.md
  - specs/pack-store.md
  - specs/manifest-compiler.md
  - specs/dsh-adapter.md
  - specs/knowledge-drafts.md
---

# Feature: Skill scopes và general skills

## Mục tiêu

Agent specialist cần ba lớp tri thức hành động: skill nền tảng dùng chung cho mọi agent, skill của riêng agent dùng xuyên workspace, và skill riêng của một workspace. Spec này định nghĩa nơi mỗi lớp sống, ai thấy lớp nào, quy tắc validate, quy tắc chọn scope, và nội dung agent cần có trong ba general skill: `ask-proactive`, `self-acknowledge`, `experience-obtain`.

## Phạm vi

- Trong: ba scope general, agent, project; vị trí lưu; thứ tự ưu tiên khi trùng tên; validate general skill; quy tắc chọn scope khi tạo skill; hợp đồng nội dung ba general skill.
- Ngoài: format frontmatter của pack (`specs/pack-store.md`), schema manifest (`specs/manifest-compiler.md`), cú pháp DSH (`specs/dsh-adapter.md`), cơ chế draft và duyệt (`specs/knowledge-drafts.md`), MCP, retrieval, versioning, UI, cơ chế agent tự chạy nền không cần người duyệt.

## Mô hình dữ liệu

### Ba scope

| Scope | Vị trí | Ai thấy | Ai ghi |
| --- | --- | --- | --- |
| general | `skills/general/<skill-id>/SKILL.md` | Mọi agent có tool `skill` | Người sở hữu platform; agent chỉ đề xuất |
| agent | `packs/<pack-id>/` chọn qua manifest `packs` | Chỉ agent có pack đó trong manifest | Người viết pack; agent chỉ đề xuất |
| project | `<workspace>/.agents/skills/<skill-id>/SKILL.md` | Mọi agent chạy trong workspace đó | Người hoặc agent làm trong workspace, sau khi người duyệt |

Mỗi skill là một thư mục bundle với `SKILL.md` có frontmatter `name` và `description`; tên thư mục bằng `name`. General skill và pack dùng cùng quy tắc frontmatter: `name` kebab-case trùng tên thư mục, 1 tới 64 ký tự; `description` không rỗng, tối đa 1024 ký tự. Project skill do harness đọc khi chạy; frontmatter sai thì harness bỏ qua skill đó.

Thứ tự ưu tiên khi trùng tên giữa các scope là project, rồi agent, rồi general.

### Quy tắc chọn scope khi tạo skill

- Kiến thức chỉ đúng trong một workspace (kiến trúc, quy ước, domain, SRS của dự án) nằm ở scope project.
- Kiến thức đúng cho một agent ở nhiều workspace (quy trình nghề, pitfall của role, bài học xuyên dự án) nằm ở scope agent.
- Kiến thức đúng cho mọi agent nằm ở scope general; agent không tự ghi vào `skills/general/`, chỉ đề xuất để người duyệt.
- Khi chưa chắc, dùng scope hẹp hơn theo thứ tự project, agent, general và nêu lý do cho người duyệt.

### Hợp đồng nội dung ba general skill

Ba skill nằm ở `skills/general/`. Mỗi file nêu rõ khi nào dùng, quy tắc làm việc, và đầu ra mong đợi.

**`ask-proactive`**

- Kích hoạt khi yêu cầu còn mơ hồ và câu trả lời của người dùng làm thay đổi kết quả.
- Mỗi lượt hỏi tối đa 3 câu. Hỏi xong chờ người trả lời rồi đánh giá lại; câu trả lời trước có thể đã trả lời câu sau nên không gom nhiều câu vào một lượt.
- Mỗi câu gắn với một quyết định ảnh hưởng kết quả, kèm lựa chọn hoặc mặc định đề xuất.
- Không hỏi điều suy được từ context hoặc file, và không hỏi với việc cơ học. Người bỏ qua câu hỏi thì dùng mặc định và ghi giả định.
- Dừng khi đủ rõ để làm; nêu lại hiểu biết ngắn và giả định rồi làm.

**`self-acknowledge`**

- Kích hoạt khi tạo hoặc cập nhật agent, và khi agent bắt đầu làm trong một workspace mới.
- Lúc tạo hoặc cập nhật agent: dùng `websearch` hoặc `webfetch` tìm hiểu role, ghi các khía cạnh công việc, vấn đề dễ gặp, điểm mạnh, điểm yếu, kiến thức cần có; đề xuất hồ sơ role. Phần cốt lõi ngắn nằm ở `KNOWLEDGE.md`, phần chi tiết nằm ở skill agent-scoped.
- Khi vào workspace: đọc tài liệu workspace (README, docs, AGENTS.md, SRS, manifest ngôn ngữ và framework, tài liệu built-in nếu có) để tìm ràng buộc, kiến trúc, quy ước.
- Đề xuất skill kèm scope theo quy tắc chọn scope: kiến thức riêng workspace thành project skill, kiến thức dùng xuyên dự án của agent thành agent skill.
- Không ghi thẳng `KNOWLEDGE.md` hay file skill. Tạo draft qua MCP tool của platform (`specs/knowledge-drafts.md`), chờ người duyệt, platform apply draft vào file thật.
- Phối hợp với `experience-obtain` khi kinh nghiệm sinh ra từ việc thật.

**`experience-obtain`**

- Kích hoạt sau khi bị người sửa, gặp dead end rồi giải được, hoặc tìm ra cách làm mới lặp lại được.
- Vòng bắt buộc: capture (sự kiện, bằng chứng file, lệnh, output) → diagnose (nguyên nhân, điều kiện áp dụng) → draft `SKILL.md` → validate (chạy lại task hoặc case đã sinh ra kinh nghiệm với skill mới; phải pass hoặc người kiểm) → propose (người duyệt scope và nội dung) → save (tạo draft qua MCP tool của platform, người duyệt, platform apply vào đúng scope root; kiểm trùng và xung đột, nêu rõ nếu thay thế skill cũ).
- Không lưu lời khuyên chưa validate và không ghi thẳng file skill.
- Skill ngắn, trỏ tới references cho chi tiết, ghi bằng chứng nguồn.

## Luồng chính

`UC-1` Tạo hoặc sửa general skill: tạo `skills/general/<skill-id>/SKILL.md`, chạy `hua skill validate <skill-id>`. Skill hợp lệ trả `ok: true`.

`UC-2` Compile agent: adapter mount `skills/general` cùng pack roots và project skill root; agent không có tool `skill` thì không mount skill provider nào.

`UC-3` Agent học trong workspace: agent dùng `self-acknowledge` hoặc `experience-obtain`, đề xuất skill mới kèm scope và bằng chứng; người duyệt; ghi vào đúng root; lần chạy sau agent nạp skill qua tool `skill`.

`UC-4` Trùng tên skill: scope ưu tiên hơn thắng; skill thua không xuất hiện trong catalog.

## Hợp đồng API / interface

```text
validateGeneralSkill(root, id) -> { ok, errors }
listGeneralSkills(root) -> SkillRecord[]
```

`errors` cùng shape `{ path, field, message }`; `path` là `skills/general/<skill-id>/SKILL.md`. `SkillRecord` là `{ id, description }`.

CLI:

```text
hua skill list
hua skill validate <skill-id>
```

CLI trả exit 0 khi ok, exit 1 khi lỗi, stdout là JSON.

## Acceptance criteria

| ID | Điều kiện | Cách kiểm |
| --- | --- | --- |
| `AC-1` | General skill hợp lệ ở `skills/general/good/SKILL.md` được `validateGeneralSkill` trả `ok: true` và xuất hiện trong `listGeneralSkills` | `hua skill validate good`, `hua skill list` |
| `AC-2` | General skill thiếu `SKILL.md`, thiếu `name` hoặc `description`, hoặc `name` lệch tên thư mục bị từ chối; lỗi có `path` và `field` tương ứng | `hua skill validate bad-name`, `hua skill validate missing-fields` |
| `AC-3` | CLI trả exit 0 khi ok, exit 1 khi lỗi, stdout là JSON đúng shape | Chạy lệnh và kiểm exit code cùng parse JSON |
| `AC-4` | Agent có tool `skill` thấy general skills, pack được cấp và project skill của workspace; agent không có tool `skill` không thấy skill nào | Test adapter AC-5 của `specs/dsh-adapter.md` |
| `AC-5` | Trùng tên giữa project, pack và general thì chỉ project xuất hiện; giữa pack và general thì chỉ pack xuất hiện | Fixture có cùng skill id ở hai scope, kiểm catalog |
| `AC-6` | Ba general skill `ask-proactive`, `self-acknowledge`, `experience-obtain` tồn tại, frontmatter hợp lệ, và mỗi file chứa các quy tắc nội dung ở mục "Hợp đồng nội dung ba general skill" | `hua skill list` chứa ba id; đọc từng file kiểm từng quy tắc |

## Câu hỏi mở

- Project skill đặt ở `.agents/skills` (platform convention) hay `.dsh/skills` (DSH convention)? Spec chọn `.agents/skills`.
- `skills/general` có cần version hay lưu metadata không? Chưa làm ở đây, để MS-4.
- Manifest có cần thêm trường `skills` ngoài `packs` không? Chưa, agent-scoped skill bằng pack.
