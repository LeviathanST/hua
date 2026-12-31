# DSH assessment

Đánh giá DSH so với 12 yêu cầu R1 tới R12 trong [harness-requirements.md](harness-requirements.md). File này chỉ ghi cơ chế DSH và mức đạt, không ghi cú pháp cấu hình. Mọi bằng chứng đọc từ docs và source ngày 2026-12-23; T1, T3, T7 đã chạy; T2 bị chặn; các test khác chưa.

DSH: https://github.com/deepseek-ai/deepseek-harness, MIT, developer preview, tác giả ghi rõ sẽ có breaking change.

Thang mức:

- `Đạt`: DSH có primitive chính thức, cơ chế rõ trong docs hoặc source.
- `Cần test`: có cơ chế nhưng chưa xác nhận chạy đúng như mong muốn.
- `Thiếu`: DSH không có, platform tự làm.
- `Rủi ro`: đạt nhưng có yếu tố dễ vỡ.

## 1. Đánh giá theo requirement

| Yêu cầu | Cơ chế DSH | Bằng chứng | Mức | Test |
| --- | --- | --- | --- | --- |
| R1 composition theo agent | Preset: mỗi agent là một danh sách plugin con khai báo tool, prompt section, skill. Một process chạy nhiều composition | packages/preset/agent-preset-registry/README.md, packages/preset/agent-preset/README.md | Đạt | T2, T3, T4 |
| R2 cấu hình sinh được từ máy | Profile là stack patch layer. Preset mới là bundle patch chèn thêm row, không sửa preset có sẵn | docs/architecture.md, preset registry README | Cần test | T8 |
| R3 validate trước khi chạy | `--dump-config` in cây plugin đã ghép và thoát | docs/cli-help.md | Đạt | T1 pass |
| R4 cưỡng chế knowledge theo agent | Registry skill cộng provider filesystem cộng tool skill; catalog theo scope nơi tool skill được đăng ký | packages/skill/tool-skill/README.md, packages/skill/skill-filesystem/README.md | Đạt một phần: skill gắn theo preset tách được, skill provider ở host vẫn vào mọi preset | T2 |
| R5 cưỡng chế tool theo agent | Tool là plugin. Preset không mount tool thì agent không có tool đó | preset README, docs/config-catalog.md | Cần test theo preset; T3 pass ở mức composition host | T3 |
| R6 context sạch | Subagent provider spawn, fork, ACP, SDK; mỗi instance chọn preset con và depth limit | packages/subagent/tool-subagent/README.md | Đạt, chưa test boundary | T5 |
| R7 chạy không tương tác và log | Profile headless chạy một task, có event stream JSON, session id, exit code | packages/bundle/headless/README.md | Đạt | T6 |
| R8 cách ly instruction mặc định | Loader instruction workspace bật mặc định trong base, profile tắt được. Chưa rõ tắt theo preset | packages/context/agent-instructions/README.md | Đạt ở mức profile; chưa test theo preset | T7 pass |
| R9 điểm mở rộng | Mọi thứ là plugin; hook lifecycle có `agent/pre-step`, `system-prompt/assemble`, `agent/*` | docs/architecture.md, docs/agent-lifecycle.md | Đạt | chưa cần |
| R10 model linh hoạt | Model adapter là plugin; preset chọn model; nhiều provider | docs/config-catalog.md, README | Đạt | T3 |
| R11 ghim version và schema | Cài theo version; schema sinh từ source. Bản preview đổi nhanh | README, docs/config-catalog.md | Rủi ro | T1 ghi 0.3.0-rc.4; adapter đã cập nhật pin 0.4.0-rc.2 |
| R12 security mặc định | Base bundle có sandbox và approval policy | docs/architecture.md | Đạt, mặc định chưa chỉnh | chưa cần |

## 2. Hai điểm quyết định

- R4 là giả định nặng nhất. Nếu catalog skill là của cả process chứ không theo preset, hai agent sẽ thấy chung knowledge, và cả thiết kế mất phần isolate. Test T2 phải chạy trước.
- R8 là rủi ro thầm. Nếu loader instruction của workspace không tắt được theo preset, AGENTS.md trong repo sẽ vào agent chuyên môn. Test T7.

Nếu R4, R5, R8 đều đạt, DSH đủ điều kiện làm runtime đầu tiên. Nếu một trong ba fail, ghi thành rủi ro có kiểm soát hoặc hạ DSH xuống hàng ứng viên và viết adapter cho harness khác.

## 3. Rủi ro khi chọn DSH

1. Breaking change. README ghi thẳng. Ghim đúng version, kiểm upgrade guide trước khi bump, giữ cú pháp DSH trong một adapter duy nhất.
2. Scope plugin. Source cảnh báo service lookup ngoài group realm có thể rò sang host realm. Cần test tool list và skill list thực tế.
3. Prompt mặc định của host. Các section mặc định và instruction có thể chèn thêm. Phải đọc prompt đã ghép bằng test T4.
4. Preview đổi nhanh. Đo chi phí sửa adapter mỗi lần bump; nếu quá đắt thì đổi harness.

## 4. Mock tests

| Mã | Kiểm gì | Cách làm chung | Trạng thái |
| --- | --- | --- | --- |
| T1 | Ghi version, cài, boot, dump cấu hình | Chạy version và dump profile headless | pass |
| T2 | Hai preset thấy hai skill catalog khác nhau | Dựng hai preset, mỗi preset một gốc skill riêng, hỏi agent liệt kê skill | pass một phần |
| T3 | Preset giới hạn tool thật | Hai preset khác nhau một tool, hỏi agent danh sách tool | pass ở mức composition host |
| T4 | Prompt riêng không bị host chèn thêm | So prompt đã ghép giữa hai preset | chưa chạy |
| T5 | Subagent nhận preset con, context sạch | Gọi subagent với preset con, kiểm con không thấy history cha | chưa chạy |
| T6 | Token, thời gian, tool call đọc được từ event | Chạy headless với event JSON, kiểm usage | chưa chạy |
| T7 | Tắt được instruction của workspace | Đặt AGENTS.md trong workspace, tắt loader, kiểm agent không thấy | pass ở mức profile |
| T8 | Compiler sinh patch chạy được | Sinh patch chứa preset row, boot bằng patch, dump lại | chưa chạy |

Kết quả ghi vào mục 5, kèm lệnh và output gốc.

## 5. Kết quả test

### T1 pass, 2026-12-23

- `npx -y @deepseek-ai/dsh --version` trả `0.3.0-rc.4`. Sau đó người dùng cài DSH global `0.4.0-rc.1`, rồi `0.4.0-rc.2`; adapter đã cập nhật pin lên `0.4.0-rc.2`. Dump thử trên `0.4.0-rc.2` với patch mới pass.
- `DSH_HOME=/tmp/opencode/dsh-spike npx -y @deepseek-ai/dsh --profile headless --dump-config`, exit 0, 413 dòng, 106 row plugin.
- Profile headless sinh ra 4 file trong `profiles/headless/`.
- Dump xác nhận profile headless có sẵn: preset registry, skill registry, skill filesystem, tool skill, permission presets. Khớp mục 1.

### Setup model cho test, 2026-12-23

- Provider `opencode-free` dùng endpoint Go của OpenCode (`https://opencode.ai/inference/go/openai/v1`), model miễn phí `subq-savant-1.4-free` (4.194.304 context, giá 0/0).
- Thử model free qua endpoint Console (`https://opencode.ai/inference/openai/v1`) với `deepseek-v4.1-flash-free` trả 429 `FreeUsageLimitError`, nên test dùng model free của Go.
- Headless cần bật plugin `credentials` để đọc ref trong `~/.dsh/.credentials.yaml`.

### T3 pass ở mức composition host, 2026-12-23

- Chưa chạy theo preset: headless bundle không compose preset roster (comment trong source `packages/bundle/headless/src/index.ts`), nên T3 chạy bằng cách tắt plugin ở composition host trong DSH_HOME tạm `/tmp/opencode/dsh-tests`.
- Trước khi tắt, agent liệt kê 23 tool, có `bash` và `web_fetch`.
- Tắt `tool-bash` và `tool-web` trong patch, chạy lại cùng prompt: còn 21 tool, không còn `bash` và `web_fetch`.
- Kết luận: tool là plugin, không mount thì model không thấy. R5 cần lặp lại theo preset khi có runner preset.

### T7 pass ở mức profile, 2026-12-23

- Tạo `AGENTS.md` trong workspace test với marker `HUA_TOKEN_7f3a`.
- Loader instruction bật mặc định: hỏi agent marker trong instruction, agent trả `HUA_TOKEN_7f3a`.
- Tắt plugin `agent-instructions` trong patch: chạy lại cùng prompt với yêu cầu không gọi tool, agent trả `UNKNOWN`.
- Kết luận: tắt được instruction của workspace ở mức profile. Cần lặp lại theo preset cho R8.

### T2 pass một phần, 2026-12-23

- Chạy qua profile `sdk-preset` bằng client JSON-RPC viết tay, DSH_HOME tạm `/tmp/opencode/dsh-t2`, model free `subq-savant-1.4-free`.
- Hai preset `test-a` và `test-b`, mỗi preset mount một skill filesystem với một gốc skill riêng, tắt default roots. Gốc A có `alpha-skill`, gốc B có `beta-skill`.
- Preset A: agent liệt kê `alpha-skill`, không có `beta-skill`.
- Preset B: agent liệt kê `beta-skill`, không có `alpha-skill`.
- Cả hai preset đều liệt kê thêm `office`, `official-plugins`, `personalized-pages`. Đây là skill provider ở host của profile `sdk-preset`, không nằm trong preset, nên vào mọi agent.
- Kết luận: skill gắn theo preset tách được. Muốn R4 đủ thì profile phải tắt các skill provider host không muốn agent thấy. Ghi thành việc của adapter/compiler.
- Ghi chú: `SKILL.md` phải có `name` đúng dạng kebab-case; lần đầu đặt `name: Alpha Skill` thì skill không xuất hiện trong catalog.

T4, T5, T6, T8: chưa chạy.
