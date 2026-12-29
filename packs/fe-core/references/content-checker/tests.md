---
serve-purpose: Test của bộ kiểm nằm ở đâu, mỗi lớp chứng minh điều gì, và cách chạy.
---

# Test

## Ở frontend — luật và dữ liệu

`npm run test:content` cần `.content/vocab.json` (snapshot local, ignored); không có thì `check.mjs` báo lỗi. CI chỉ chạy `npm test`; các suite cần kho đầy đủ (`content.test.ts`, `dictionaryData.test.ts`) tự bỏ qua khi thiếu snapshot, còn test component dùng fixture nhỏ.

`npm run test:content` chạy hai việc:

1. `node check.mjs` — kiểm toàn bộ bản ship bằng 12 checker. Hiện còn **11 lỗi `doc-sai`** (9 câu ở lượt `fix-wrong-word-examples.json` chờ duyệt, 2 ruby `女子高生`/`円居`) — nợ đã biết, xem PR #27.
2. `node --test scripts/content/lib/*.test.mjs` — **82 test**:

| File | Số test | Chứng minh |
| --- | --- | --- |
| `furigana.test.mjs` | 55 | luật khớp từ trong câu: chia, affix, cách đọc lệch |
| `hash.test.mjs` | 5 | trường dẫn xuất không đổi hash; đổi nghĩa chỉ đổi `content`; đổi câu chỉ đổi `examples`; thứ tự khai không đổi hash |
| `collisions.test.mjs` | 6 | cùng mặt chữ và cách đọc; khác cách đọc; katakana ↔ hiragana; nhóm toàn mục cũ không hiện; cùng id là cập nhật; `wordKey` |
| `derive.test.mjs` | 4 | sinh dữ liệu dẫn xuất cho câu thiếu, giữ câu đã đủ; không bịa hit khi câu không chứa từ; nới khi hit phủ trọn token; từ chối hit cắt lửng token |
| `metrics.test.mjs` | 4 | số đo của lượt cổng: thời gian, kích thước payload, bộ nhớ |
| `reading.test.mjs` | 3 | hồi quy 2026-11-30: danh từ so khớp hẳn, không nới theo ký tự đầu; động từ vẫn nhận dạng chia |
| `example-derived.test.mjs` | 5 | câu thiếu `furigana`, thiếu hit gốc, chỉ có hit chia, `furigana` rỗng; checker thấy bản đã vá của `derive` |

## Ở backend — hợp đồng và luật của lượt nhập

`./mvnw -q -Dtest=ContentGateTest,ContentStoreIntegrationTest,ContentImportIntegrationTest test`

### `ContentGateTest` — 10 test, không cần Spring

Kiểm hợp đồng ở `contract.md` bằng script Node tạm:

| Test | Chứng minh |
| --- | --- |
| `acceptsACompleteReport` | báo cáo đủ → `ok`, đọc được hash |
| `keepsTheProcessAliveAcrossRuns` | lượt sau dùng lại tiến trình, không dựng lại |
| `restartsTheProcessWhenItDied` | tiến trình chết → lượt sau dựng lại |
| `failsFastWhenTheProcessExitsBeforeReplying` | thoát trước khi trả lời → thất bại, giữ stderr |
| `failsWhenTheReportIsIncomplete` | JSON cụt/thiếu `checked` → thất bại |
| `killsAProcessThatNeverAnswers` | treo → bị dừng ở timeout |
| `aFailedRequestDoesNotKillTheProcess` | lỗi một yêu cầu không giết tiến trình |
| `runsOneGateAtATime` | lượt thứ hai bị chặn khi lượt đầu đang chạy |
| `theSecondRunSkipsTheAnalyzerStartup` | lượt ấm không trả giá khởi tạo analyzer |
| `theIdleTimerNeverFiresMidRequest` | timer rảnh không giết tiến trình giữa lượt |

### `ContentStoreIntegrationTest` — 3 test, Testcontainers

| Test | Chứng minh |
| --- | --- |
| `storesJsonAndReadsItBack` | `jsonb` ↔ `JsonNode` đọc lại đúng, kể cả mảng lồng |
| `corpusCoversStoredItemsAndItemsWaitingForApproval` | corpus gồm cả `content_item` và `content_item_staging` |
| `deletingARunRemovesItsStagingRows` | xoá lượt nhập thì staging đi theo (`on delete cascade`) |

### `ContentImportIntegrationTest` — 16 test (bảng dưới liệt kê 10 tên tiêu biểu)

Cổng được **mock** ở đây, có chủ đích: luật checker đã có `ContentGateTest` và 82 test Node. Ở đây kiểm luật của lượt nhập.

| Test | Chứng minh |
| --- | --- |
| `endpointsRequireAuth` | chưa đăng nhập → 401 |
| `validateWritesNothing` | `validate` không tạo dòng nào, kể cả lịch sử |
| `importStagesUntilSomeoneApproves` | tải lên → `pending`, kho trống; duyệt → kho có mục, staging rỗng, `applied` |
| `aFailedItemDoesNotBlockTheCleanOnes` | 1 hỏng + 1 sạch: sạch vào kho, hỏng ở lại, `remaining=1` |
| `aBlockedItemIsNeverApplied` | `blocked` không bao giờ được áp |
| `anItemEditedWhileWaitingIsSkippedNotOverwritten` | hash lệch → `conflict`, bản sửa tay không bị ghi đè |
| `rejectingLeavesTheStoreUntouched` | bỏ → staging xoá, kho không đổi, `rejected` |
| `aBrokenGateIsBadGatewayAndKeepsNoItems` | cổng chết → 502, một dòng `failed`, không mục nào vào staging |
| `duplicateIdsInOneFileAreRejected` | trùng `item_id` trong file → 400 |
| `droppingTheLastStagedItemClosesTheRun` | bỏ mục cuối → lượt thành `applied` |

### `AdminIntegrationTest` — 13 test

Có hai test thuộc đường nội dung: 401 cho `GET`/`PUT` khi chưa đăng nhập, và mức rà dùng hash của `content_item` (mục chưa có trong kho → 400; đổi sang `known-issue` sinh dòng vết).

## Tổng

| Lớp | Số test | Chạy khi |
| --- | --- | --- |
| Node (`lib/*.test.mjs`) | 82 | `npm run test:content`, hook pre-commit |
| `ContentGateTest` | 10 | `./mvnw test` |
| `ContentStoreIntegrationTest` | 3 | `./mvnw test` (cần Docker) |
| `ContentImportIntegrationTest` | 16 | `./mvnw test` (cần Docker) |
| Toàn bộ backend | 301 | `./mvnw test` |
