---
serve-purpose: Bộ kiểm nội dung — gồm những gì, chạy ở đâu, ai gọi, và đọc file nào khi cần sửa.
---

# Content checker

Bộ kiểm nội dung là **một cài đặt luật duy nhất**, dùng bởi ba nơi:

| Nơi gọi | Cách gọi | Ghi chú |
| --- | --- | --- |
| Pipeline (`merge-examples-v2.mjs`) | import `runChecks` trực tiếp | gate publish, chạy trong cùng tiến trình |
| Người sửa nội dung | `node check.mjs` | CLI, có `--checks=`, `--items=-`, `--format=json` |
| Backend (`ContentGate`) | `node check-server.mjs` qua stdin/stdout (NDJSON, tiến trình sống) | cổng lúc nhập file qua khu quản trị |

Không có bản sao thứ hai: port sang Java hay viết lại luật ở backend đều bị cấm, vì hai cài đặt luật tiếng Nhật sẽ trôi — và cái trôi là cái không ai đọc.

## Mã nguồn

```
scripts/content/
  check.mjs              CLI cho người và cho pipeline
  check-server.mjs       cổng cho backend: NDJSON, tiến trình sống
  lib/check.mjs          runner: runChecks, createContext, statusOf
  lib/checks/*.mjs       từng checker, hàm thuần
  lib/checks/index.mjs   registry — danh sách chạy trên bản ship
  lib/hash.mjs           hai hash của một mục
  lib/collisions.mjs     nhóm cùng kí tự
  lib/furigana.mjs       luật khớp từ trong câu (lõi, không phải checker)
```

## Đọc gì

- Hợp đồng tiến trình, mã thoát, timeout, biến môi trường — `contract.md`
- Danh sách checker, `needs`, ba trạng thái — `checkers.md`
- Hai hash và projection — `hashes.md`
- Cùng kí tự, chuẩn hoá, số đo trên kho — `collisions.md`
- Test các tầng, gồm test backend — `tests.md`

Toàn cảnh pipeline (nguồn dữ liệu, luật chọn câu, runbook) ở `../content-pipeline.md`.
