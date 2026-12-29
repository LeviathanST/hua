# Eval log

Ghi lại các lần chạy eval và điều học được. Ngày 2026-12-29.

## Đã chạy

| Đợt | Suite | Kết quả chính |
| --- | --- | --- |
| Pilot | `pilot-ba`, `pilot-be`, `pilot-fe` | Cả hai arm đều pass toàn bộ check. Specialist gọi skill ở BA 10/10, BE 7/10, FE 2/10 |
| Bộ 10 task mỗi role | `eval-ba`, `eval-be`, `eval-fe` | BA general 10/10, specialist 10/10; BE general 10/10, specialist 10/10; FE general 9/10 (1 run bị content filter ở upstream), specialist 10/10 |
| Hard 5 task mỗi role | `hard-ba`, `hard-be`, `hard-fe` | Không có khác biệt accuracy rõ; các fail còn lại là format check hoặc `RATE_LIMIT` 429 |
| Workflow web | `wf-notes` | General pass 6/6 check, 280844 token, 506s. Specialist BA và BE xong, FE bị 429 nên chuỗi dừng. Lần 1 specialist chạy hết 3 step, artifact và `bun run test` đều đạt, chỉ check `tests` lỗi do lệnh `bun test` sai |

## Hành vi quan sát được

- Specialist gọi `skill` không ổn định: BA 10/10 ở bộ 10 task, BE 7/10, FE 2/10; trong workflow `wf-notes` lần 3, specialist BA không gọi `skill`, BE và FE có gọi.
- Khi gọi skill, specialist thêm 1 bước và thường thinking dài hơn, nhưng không làm thay đổi kết quả đúng/sai.
- Task hiện tại gần như ai cũng đúng: các task lookup một tài liệu, kể cả bản hard (missing info, synthesis, decision, source, distractor) đều pass ở cả hai nhánh. Cả hai đều trả `ANSWER: UNKNOWN` cho câu không có căn cứ, không hallucination.
- Trong workflow `wf-notes`, cả hai dùng `web_fetch` trực tiếp, không gọi `web_search` dù prompt yêu cầu cả hai. General viết artifact tiếng Anh, file UI lớn hơn; specialist viết tiếng Việt, artifact gọn hơn và gọi `skill` ở cả 3 step (lần 1).
- `tool-web` của DSH chạy được với model free: `webfetch example.com` trả `Example Domain`, `websearch "OpenCode Go"` trả kết quả.

## Lỗi và điều chỉnh trong quá trình

- Check format quá khắt khe: model viết thêm giải thích sau giá trị, dùng dấu trừ Unicode, ghi full path migration, có backtick trong tên cột. Đã nới các check này bằng regex chấp nhận biến thể hợp lệ.
- Workflow check `tests` dùng `bun test`, không khớp file `tests/notes.check.ts`; đổi sang `bun run test` để dùng script trong `package.json`.
- Adapter `parseEvents` lấy usage của `step_end` cuối cùng thay vì cộng dồn qua các step. Đã sửa thành cộng dồn `inputTokens + cacheReadTokens` và `outputTokens` qua mọi step.
- DSH global được nâng lên `0.4.0-rc.1`; adapter pin cũ `0.3.0-rc.4` làm compile test fail. Đã cập nhật pin và test lên `0.4.0-rc.1`; `bun test` 50 pass, 0 fail.
- Model free `iceman-contributor-free` thường trả `429 inference service is overloaded` ở chuỗi workflow dài; mỗi lần chạy workflow mất 7 đến 10 phút mỗi nhánh.

## Kết luận tạm thời

Ở thời điểm hiện tại, khác biệt giữa hai nhánh chủ yếu là hành vi (gọi skill, độ dài thinking, token, ngôn ngữ artifact), không phải độ chính xác. Nguyên nhân hợp lý:

- Pack mới chỉ có skill và prompt cơ bản; chưa có cơ chế buộc agent dùng kiến thức pack khi workspace đã có cùng tài liệu.
- Task còn dễ và đóng; các task khó nhất vẫn có đáp án rõ trong tài liệu.
- Model free không ổn định cho workflow dài, làm nhiễu kết quả.

## Hướng tiếp theo

Tạm dừng mở rộng bộ eval. Giữ `eval-ba`, `eval-be`, `eval-fe`, `hard-*` làm bộ hồi quy cố định; không viết thêm task mới lúc này. Chuyển sang phát triển:

1. Làm rõ cách pack được dùng: cải thiện description skill, thêm quy tắc nạp, hoặc cho workflow dùng artifact bắt buộc dẫn từ pack.
2. Sửa độ ổn định của runner: retry khi `RATE_LIMIT` 429, hoặc dùng model trả phí cho workflow dài.
3. Cải thiện workflow: thêm artifact schema và kiểm chất lượng artifact, không chỉ kiểm tồn tại.
4. Chỉ quay lại eval khi có thêm năng lực thật cần đo: retrieval, handoff nhiều agent, hoặc task code có test thật.

## Report đã tạo

- `out/evals/eval-ba/eval-1798533962725-fdca93.json`
- `out/evals/eval-be/eval-1798534714928-1x53sm.json`
- `out/evals/eval-fe/eval-1798534688958-tyi2ub.json`
- `out/evals/hard-ba/eval-1798537692004-t6dbgl.json`
- `out/evals/hard-be/eval-1798537692783-9g8ni0.json`
- `out/evals/hard-fe/eval-1798537683082-treuar.json`
- `out/evals/wf-notes/eval-1798547103548-oxxiat.json`
