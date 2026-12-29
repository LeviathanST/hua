---
serve-purpose: Hoạt động học theo ngày và luật streak (ghi cái gì, ngày nào tính là có học, múi giờ nào, hiển thị ra sao).
status: implemented
decided-by: chủ dự án
decided-on: 2026-10-09
updated-on: 2026-12-17
implementation: code sửa AC-5 và AC-11 trong cây làm việc (chưa commit); không cờ riêng; migration V3__activity.sql; chạy dev local và prod
verification: 2026-12-17; ./mvnw -B test (386 pass, 0 fail, 0 error, 2 skipped); npm run lint (exit 0), TZ=UTC npm test (401 pass, 53 file), npm run build (pass); AC-1..AC-12 met; local dev, Testcontainers Postgres 17, jsdom
related-docs:
  - docs/features/mastery.md
  - docs/features/collection.md
  - docs/features/kana/typing.md
  - backend/docs/activity.md
---

# Feature — Hoạt động học & streak

## Mục tiêu

Mọi thứ thuộc "nhịp học theo thời gian" — streak, heatmap, và sau này là hàng đợi ôn theo lịch — cần đúng một nguồn: hoạt động nào xảy ra vào ngày nào. Hiện hệ thống không có nguồn đó; `item_progress.updated_at` chỉ là lần luyện cuối của từng chữ và bị ghi đè khi đọc.

Hai câu hỏi khác nhau, đừng gộp:

1. **Hôm nay học được mấy lượt?** → khối lượng, dùng cho độ đậm heatmap.
2. **Hôm nay có học không?** → đúng/sai, dùng cho streak.

Trả lời gộp hai câu bằng một con số là chỗ lọt kẽ.

Hoạt động ghi **hoàn toàn ở server**. Client không gọi hàm ghi hoạt động; nhưng chức năng nào có mốc "xong" thì chức năng đó phải báo cho server biết (xem luật bên dưới).

## Phạm vi

Trong phạm vi:

- Ghi hoạt động theo ngày, qua một hàm server dùng chung để mọi module gọi lại.
- **Luật ghi nhận của từng chức năng**: mỗi chức năng khai 1 đơn vị hoạt động là gì và ngày đạt ngưỡng nào mới tính là có học.
- Đếm luỹ kế và mốc đạt được, cùng schema, cùng transaction với lần ghi hoạt động.
- Một endpoint đọc trả toàn bộ số liệu trong một lần gọi.
- Luật streak và múi giờ cố định.

Ngoài phạm vi:

- Endpoint để client tự báo hoạt động — không có; chỉ chức năng báo *mốc xong của chính nó*.
- Đồ thị khối lượng theo ngày — heatmap đã phủ 24 tuần gần nhất.
- Cấp độ/EXP — chưa có nguồn, xem `collection.md`.
- Hoạt động không có mốc xong rõ ràng (ví dụ luyện viết) — chờ khi tính năng đó lưu gì lên server.

## Luật ghi nhận

Đơn vị hoạt động **không phải từng câu trả lời**, mà là một **lượt học trọn vẹn**. Với luyện gõ: **một phiên gõ đi hết dãy**.

- Phiên hoàn thành và có **từ 5 chữ trở lên** → ghi **1 đơn vị**. Dưới 5 chữ thì không ghi.
- Thoát giữa chừng, hoặc bấm `Kết thúc` khi dãy chưa hết → **không ghi lượt học nào**. Công đã làm vẫn vào luỹ kế (`answers_total`, `answers_correct`, `exp`) và điểm thông thạo từng câu, nhưng không tính là một lượt học.
- Ghi theo lượt, không theo từng câu: một phiên 46 chữ là 1 đơn vị, không phải 46.

Vì sao: đơn vị phải là thứ người học *chủ động hoàn thành*. Đếm từng câu thì gõ một câu rồi thoát cũng giữ được chuỗi — đó là lỗ spam.

Mỗi chức năng phải tự khai luật này trong spec của nó: đơn vị là gì, ngưỡng số lượng tối thiểu, và mốc "xong" nằm ở đâu trong luồng. Chức năng chưa khai luật thì chưa được gọi hàm ghi.

## Mô hình dữ liệu

Chi tiết bảng và service ở `backend/docs/activity.md`.

- **`user_activity`** — đếm theo `(user_id, day, activity_type)`; `day` là `date` theo `Asia/Ho_Chi_Minh`, tính ở server; `count` **cộng dồn**, không ghi đè. `count` là **số lượt học**.
- **`user_stat`** — đếm luỹ kế không gắn ngày: `answers_correct`, `answers_total` (dựng mốc) và `exp` (cấp độ, xem `collection.md`). Ghi theo tổng của phiên, không theo từng câu.
- **`user_milestone`** — mốc đã đạt kèm **thời điểm đạt**; ghi một lần, không bao giờ xoá. Tên/mô tả/ngưỡng nằm ở bảng danh mục `milestone` (nội dung của chung), xem `collection.md`.

`activity_type` là chuỗi; mỗi loại phải khai đủ đơn vị, ngưỡng và mốc xong:

| `type` | 1 đơn vị là | Ngưỡng tối thiểu | Mốc xong báo ở đâu |
| --- | --- | --- | --- |
| `kana-practice` | một phiên gõ đi hết dãy | 5 chữ | `POST /api/kana/session` với `completed: true` |
| `vocab-review`, `quiz`, `challenge` | chức năng khai khi làm | chức năng khai | chức năng khai |

## Luồng chính

1. Trong phiên gõ, mỗi câu chấm vẫn gọi `POST /api/kana/practice` như hiện tại — việc này chỉ áp điểm thông thạo, **không** ghi hoạt động.
2. Phiên kết thúc vì bất cứ lý do gì (dãy hết, hoặc bấm `Kết thúc`) thì trang gọi `POST /api/kana/session` một lần với `{ answered, correct, completed }`; `completed` là `true` khi dãy đã hết. Khi mất mạng, trang hiện `Không có kết nối mạng` và không gửi request phiên; request lỗi mạng không được client tự gửi lại. Phiên kết thúc lúc mất mạng không được server ghi nhận và không có hàng đợi gửi bù.
3. Handler đó **luôn** cộng `user_stat` (`answers_total`, `answers_correct`) và `exp`, rồi **chỉ khi** `completed` và `answered ≥ 5` mới gọi hàm ghi hoạt động; tất cả **trong cùng transaction**.
4. Hàm ghi tăng `user_activity` của hôm nay, đọc danh mục mốc và ghi mốc vừa đạt kèm thời điểm (ghi một lần, bỏ qua nếu đã có).
5. Màn hình đọc `GET /api/activity/stats` để vẽ heatmap và dòng số liệu streak.

Server không chống ghi trùng theo phiên; trách nhiệm không gửi lại request thuộc client.

## Hợp đồng API

- `GET /api/activity/stats` → 200:

```json
{
  "timezone": "Asia/Ho_Chi_Minh",
  "streak": { "current": 6, "longest": 21 },
  "daysActive": 48,
  "todayCount": 2,
  "todayActive": true,
  "totalCount": 63,
  "byType": { "kana-practice": 63 },
  "heatmap": [{ "day": "2026-10-09", "count": 2, "active": true }]
}
```

- `count` là **số lượt học** trong ngày, không phải số câu.
- `heatmap` trả **24 cột tuần**, bắt đầu từ **thứ Hai** của tuần cách tuần hiện tại 23 tuần và dừng ở hôm nay (162 đến 168 ngày tùy hôm nay là thứ mấy; Chủ nhật đủ 168), gồm cả ngày không có hoạt động với `count: 0`. `active` là kết quả so ngưỡng, để giao diện không phải tự tính lại.
- 401 khi chưa đăng nhập. Không có endpoint ghi hoạt động.

## Luật streak

- **Ngày có học** = ngày có ít nhất một lượt học hoàn thành, tức tổng `count` đạt ngưỡng của loại hoạt động (luyện gõ: 1 lượt).
- Streak là số ngày có học liên tiếp, tính lùi từ **hôm nay hoặc hôm qua**: hôm nay chưa học vẫn giữ chuỗi; không có ngày có học nào trọn một ngày thì về 0.
- `longest` là chuỗi dài nhất từng đạt; tính từ dữ liệu ngày mỗi lần đọc, không lưu riêng — tránh hai nguồn lệch nhau.
- Ngày tính theo **`Asia/Ho_Chi_Minh`** cố định, không theo UTC và không theo múi giờ máy khách. Đổi máy hay đi công tác không làm đứt chuỗi oan.
- Payload trả kèm `timezone` để giao diện ghi chú được múi giờ đang dùng.

## Ngưỡng hiển thị

Độ đậm heatmap theo **số lượt học** trong ngày, theo bậc nhỏ vì một ngày hiếm khi vượt vài lượt:

`0 · 1 · 2 · 3 · 4+`

Màu và opacity cụ thể chốt ở lượt visual (`DESIGN.md`).

## Acceptance criteria

| ID | Điều kiện | Cách kiểm |
| --- | --- | --- |
| `AC-1` | Phiên gõ đi hết dãy với từ 5 chữ trở lên làm `count` của `(người dùng, hôm nay, kana-practice)` tăng đúng 1, và `active` là true. | `ActivityIntegrationTest#aCompletedRoundCountsOnceAndMakesTodayActive`; `ActivityService.recordRound` (`ActivityService.java:76-89`) tăng đúng một dòng `user_activity`; `ActivityRules.isActive`. |
| `AC-2` | Thoát giữa chừng, hoặc bấm `Kết thúc` khi dãy chưa hết: không ghi đơn vị nào, `count` không đổi, `streak` không tăng. | `ActivityIntegrationTest#quittingEarlyStillAccumulatesAnswersAndExpButNotARound`; `frontend/src/features/kana/typing/KanaTypingPage.test.tsx` test "hết dãy thì báo phiên hoàn thành; bấm Kết thúc thì báo phiên bỏ dở"; `ActivityService.recordRound:80-82`. |
| `AC-3` | Phiên chỉ có 4 chữ nhưng đi hết dãy: không ghi đơn vị nào, nhưng `answers_total`, `answers_correct` và `exp` vẫn được cộng. | `ActivityIntegrationTest#aRoundWithTooFewCharactersDoesNotCount` kiểm `todayCount = 0`, `exp = 8.0`, `answers_total = 4.0`, `answers_correct = 4.0`; `ActivityService.recordRound:77-82` cộng ba stat trước khi kiểm `answered < 5`. |
| `AC-4` | Phiên bấm `Kết thúc` giữa chừng: không ghi đơn vị nào, nhưng câu đã trả lời vẫn được cộng vào luỹ kế và EXP. | `ActivityIntegrationTest#quittingEarlyStillAccumulatesAnswersAndExpButNotARound` kiểm `exp = 22.0`, `answers_total = 13.0`, `answers_correct = 11.0` sau hai phiên; `ActivityService.recordRound:77-79`; `frontend/src/features/kana/typing/KanaTypingPage.test.tsx` test "hết dãy thì báo phiên hoàn thành; bấm Kết thúc thì báo phiên bỏ dở" kiểm `completed: false`. |
| `AC-5` | Khi mất mạng trong phiên gõ, trang hiện `Không có kết nối mạng` và không gửi `POST /api/kana/practice` hay `POST /api/kana/session`; request lỗi mạng không được client tự gửi lại. | `KanaTypingPage.tsx:88-120` kiểm `online` trước khi gọi `practice.mutate` và `recordSession.mutate`, `:123-135` hiện `Không có kết nối mạng`; `frontend/src/shared/lib/useOnlineStatus.ts` nghe sự kiện `online`/`offline`; `KanaTypingPage.test.tsx` test "mất mạng: hiện thông báo và không gửi request điểm hay phiên", "mất mạng giữa phiên: hiện thông báo, ngừng gửi request, phiên vẫn kết thúc cục bộ", "request phiên lỗi mạng: hiện thông báo mất kết nối"; `frontend/src/features/kana/activityApi.ts:76` và `progressApi.ts:37` đặt `retry: 0`. |
| `AC-6` | EXP chỉ tăng: một phiên trả lời sai nhiều hơn đúng không làm EXP giảm. | `ActivityService.recordRound:79` cộng `gain × correct`; `ActivityService.addExp:96-99` cộng thêm; không có đường trừ EXP; `ActivityIntegrationTest#wrongAnswersDoNotReduceExp` kiểm EXP ở lại 4.0 sau phiên 10 câu, 0 đúng; `ActivityIntegrationTest#quittingEarlyStillAccumulatesAnswersAndExpButNotARound` kiểm EXP 22.0. |
| `AC-7` | Điểm thông thạo của từng câu vẫn được ghi như hiện tại, kể cả khi phiên không hoàn thành. | `KanaTypingPage.tsx` gọi `practice.mutate` sau mỗi câu; `KanaProgressController.practice:39-43` gọi `progress.applyResult`; `KanaProgressIntegrationTest#practiceCreatesRecordAndProgressReturnsIt`; `ActivityService.recordRound` không xoá `item_progress`; chưa có test tích hợp phiên bỏ dở với `item_progress`. |
| `AC-8` | Ngày được tính theo `Asia/Ho_Chi_Minh`; một phiên kết thúc sau nửa đêm giờ Việt Nam rơi vào ngày mới, dù cùng một ngày UTC. | `ActivityRules.ZONE` là `Asia/Ho_Chi_Minh`; `ActivityRules.today()`; `ActivityIntegrationTest#aCompletedRoundCountsOnceAndMakesTodayActive` kiểm `timezone`, `heatmap[0].day` là thứ Hai và `heatmap[last].day` là hôm nay theo ngày Việt Nam; chưa test biên nửa đêm. |
| `AC-9` | `streak.current` giữ nguyên khi hôm nay chưa có lượt học nào nhưng hôm qua có; về 0 khi cả hôm qua lẫn hôm nay đều không có. | `ActivityRulesTest#streakKeepsRunningWhenTodayIsStillEmpty`, `#streakCountsTodayWhenTodayHasStudy`, `#aMissedDayBreaksTheStreak`; `ActivityRules.streak`. |
| `AC-10` | `streak.longest` luôn lớn hơn hoặc bằng `streak.current` và không bao giờ giảm. | `ActivityRulesTest#longestFindsTheBestRunEver`; `ActivityRules.longest` tính từ toàn bộ ngày có học; `ActivityIntegrationTest#aCompletedRoundCountsOnceAndMakesTodayActive` kiểm cả hai bằng 1. |
| `AC-11` | `heatmap` trả đủ 24 cột tuần, bắt đầu từ thứ Hai của tuần cách tuần hiện tại 23 tuần và dừng ở hôm nay (162 đến 168 ngày tùy hôm nay là thứ mấy); phần tử đầu là thứ Hai, gồm cả ngày có `count: 0`. | `ActivityRules.heatmapStart` (`ActivityRules.java:33-37`); `ActivityService.stats:114-120` duyệt từ ngày bắt đầu đến hôm nay; `ActivityRulesTest#heatmapStartsOnMondayOfTheWeekTwentyThreeWeeksBack` kiểm 17/12/2026 ra 06/07/2026 (165 ngày, thứ Hai) và Chủ nhật đủ 168 ngày; `ActivityIntegrationTest#aCompletedRoundCountsOnceAndMakesTodayActive` kiểm `heatmap.length()`, `heatmap[0].day = heatmapStart` và `heatmap[last].day = hôm nay`; `frontend/src/features/collection/heatmap.ts#lastWeeks` cắt tuần theo cột, `Heatmap.test.ts` test "cắt đúng cột tuần khi tuần cuối dừng giữa tuần", `garden.test.ts` test "tuần cuối mới đi hết thứ Năm". |
| `AC-12` | Hoạt động của người dùng này không lộ sang người dùng khác. | `ActivityController` truyền `CurrentUser.id(jwt)` vào `ActivityService.stats` và `collection`; `ActivityService` truy vấn repository theo `userId`; `ActivityIntegrationTest#endpointsRequireAuth` và `#activityAndCollectionArePerUser` (người thứ hai thấy `todayCount = 0`, `streak.current = 0`, `daysActive = 0`, `exp = 0`, mốc `start-first-round` chưa đạt). |

## Câu hỏi mở

- Ngưỡng 5 chữ và bậc `4+` là số chọn tay; chơi thử thấy lệch thì chỉnh.
- Hoạt động không có mốc xong rõ ràng (luyện viết, khám phá) ghi thế nào — chờ khi tính năng đó lưu dữ liệu.
