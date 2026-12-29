---
serve-purpose: Hàng đợi ôn tập; gợi ý học tiếp theo hàng chữ và các luật chọn chữ; phải hoạt động thế nào.
status: implemented
decided-by: chủ dự án
decided-on: 2026-10-09
updated-on: 2026-12-17
implementation: code đã merge trên main; không cờ riêng; không migration mới; chạy dev local và prod
verification: 2026-12-17; npm run lint (exit 0), npm test (389 pass, 53 file), npm run build (pass); AC-1..AC-7 met; local dev, jsdom
related-docs:
  - docs/features/mastery.md
  - docs/features/kana/typing.md
  - docs/features/collection.md
  - frontend/DESIGN.md
---

# Feature: Hàng đợi ôn tập

## Mục tiêu

Trả lời "học gì tiếp" mà người học không phải tự chọn. Với người mới mọi điểm đều 0 nên "chữ yếu" vô nghĩa; thứ có nghĩa là **hàng kế tiếp chưa học** cộng với **những gì đã học qua**. Hàng đợi dựa vào cấu trúc của chính bảng chữ, không cần lịch ôn riêng.

## Phạm vi

Trong phạm vi (đợt làm tính năng):

- Nút gợi ý trong màn setup luyện gõ: bấm là chọn sẵn tập chữ, người học vẫn chỉnh được trước khi `Bắt đầu`.
- Tính **hoàn toàn ở client**, từ `GET /api/kana/progress` và dữ liệu kana đã có. Không cần endpoint mới, không cần bảng mới.
- Chọn loại nội dung: đợt này là `kana theo hàng`; từ vựng, ngữ pháp, theo bộ khi có module.

Ngoài phạm vi:

- Màn riêng, tab riêng, và gộp nhiều loại nội dung; để phase sau (màn `Dashboard`).
- SRS theo lịch, khoảng ôn riêng cho từng chữ.

## Luật

1. **Đơn vị là hàng của lưới**, theo đúng thứ tự hiển thị: gojūon `a → k → s → t → n → h → m → y → r → w`, rồi dakuon, handakuon, yōon.
2. **Đã khám phá** = chữ có điểm **lớn hơn 0**. Không cần cờ "đã từng đúng": chữ trả lời đúng một lần được `+2`, nên điểm dương là dấu vết đủ dùng.
3. **Con trỏ riêng cho mỗi bộ**: hiragana và katakana tiến độc lập. Gợi ý theo bộ đang xem (tab script của setup); hiragana và katakana không trộn trong một lần gợi ý.
4. **Tiến theo hoàn thành, không theo ngày**: hàng kế tiếp chỉ mở khi mọi chữ của hàng đang học đã có điểm lớn hơn 0. Nghỉ học không đẩy hàng mới.
5. **Hàng đợi** = hàng kế tiếp chưa khám phá + mọi hàng đã khám phá, **trừ những chữ đạt điểm ≥ 99**.
6. **Ngưỡng 99.** Chữ ≥ 99 ra khỏi hàng đợi. Vì điểm giảm `0.5` mỗi ngày, chữ tự quay lại: `100` về sau 3 ngày, `99` về sau 1 ngày. Đây chính là cơ chế ôn; không cần lịch riêng.
7. **Thứ tự trong phiên** giữ nguyên như phiên gõ hiện tại: xáo theo trọng số `101 − điểm`. Chữ của hàng mới có điểm 0 nên tự lên đầu, không cần luật sắp xếp mới.

## Hiển thị

- **Một lối vào duy nhất**: nút `Gợi ý luyện tập` ở hàng tooling của `/kana`, dẫn sang `/kana/typing?suggest=1`. Màn setup **không** có nút riêng; người mới không đi tới đó thì không thấy.
- Nút dùng `--heat-2` (cam trong họ màu nóng của `DESIGN.md` §1); chỉ thứ hệ tự gợi ý mới mang màu này; nút thường vẫn là viền mực.
- Vào bằng `?suggest=1` thì setup chọn sẵn hàng đợi, người học vẫn bỏ bớt chữ trước khi `Bắt đầu`. Hàng đợi trả hết chữ của các hàng đã chọn, không chặn số chữ mỗi phiên.

## Acceptance criteria

| ID | Điều kiện | Cách kiểm |
| --- | --- | --- |
| `AC-1` | Người chưa có bản ghi điểm nào: hàng đợi đúng bằng hàng `a` của bộ đang xem. | `frontend/src/features/kana/reviewQueue.test.ts` test "người chưa luyện gì thì hàng đợi đúng bằng hàng đầu"; `KanaTypingPage.test.tsx` test "vào từ nút gợi ý ở /kana thì setup chọn sẵn hàng đợi"; nguồn `reviewQueue.ts:38-49`. |
| `AC-2` | Phủ hết hàng `a`: hàng đợi bằng hàng `a` cộng hàng `k`. | `frontend/src/features/kana/reviewQueue.test.ts` test "phủ hết hàng đầu thì mở hàng kế tiếp và giữ hàng cũ"; `KanaTypingPage.test.tsx` test "điểm đã phủ hết hàng đầu thì gợi ý mở sang hàng kế tiếp và giữ hàng cũ". |
| `AC-3` | Mọi chữ của hàng kế tiếp đều có mặt, kể cả khi chúng chưa từng được luyện. | `frontend/src/features/kana/reviewQueue.test.ts` kiểm đủ ids hàng `a` với điểm rỗng và đủ ids hàng `ka` khi chỉ hàng `a` có điểm; nguồn `reviewQueue.ts:44-46`. |
| `AC-4` | Chữ đạt ≥ 99 không có mặt; chữ `99` quay lại sau một ngày, chữ `100` sau ba ngày. | `frontend/src/features/kana/reviewQueue.test.ts` test "chữ đạt ngưỡng ra khỏi hàng đợi, chữ dưới ngưỡng vẫn còn"; `backend/src/test/java/com/ganbarou/progress/ScoreRulesTest.java:31-39` test `decayTakesHalfPerDaySinceLastPractice`; `KanaProgressIntegrationTest.java:77-90` test `decayAppliesOnReadAndWrite`; chưa có test end-to-end ca 99 sau một ngày và 100 sau ba ngày. |
| `AC-5` | Hiragana và katakana có con trỏ riêng, không kéo nhau. | `frontend/src/features/kana/reviewQueue.test.ts` test "katakana không bị ảnh hưởng bởi tiến độ hiragana"; nguồn `reviewQueue.ts:38-49`. |
| `AC-6` | Nghỉ học nhiều ngày không tự thêm hàng mới vào hàng đợi. | chưa có test; nguồn `reviewQueue.ts:38-49` chỉ dựa trên `scores` hiện tại; xem `review-queue.md` mục Câu hỏi mở. |
| `AC-7` | Bấm nút gợi ý không ghi dữ liệu gì lên server. | `frontend/src/features/kana/KanaPage.test.tsx` test "hàng tooling có lối vào gợi ý luyện tập, dẫn sang phiên chọn sẵn hàng đợi"; nguồn `KanaPage.tsx:102-108` là Link, `KanaTypingPage.tsx:40-44` chỉ đọc; chưa có test spy request. |

## Câu hỏi mở

- Nghỉ rất lâu làm cả hàng tụt về 0 → con trỏ lùi lại một hàng. Đã cân nhắc và chấp nhận; nếu thấy khó chịu thì phải ghi cờ "đã từng khám phá".
- Chỗ hiện: đợt này là nút trong setup; màn `Dashboard` và tab riêng khi làm phase sau.
