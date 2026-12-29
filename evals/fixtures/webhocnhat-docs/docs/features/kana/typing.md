---
serve-purpose: Luyện gõ kana; màn setup, phiên gõ và luật chấm; phải hoạt động thế nào.
status: implemented
decided-by: chủ dự án
decided-on: 2026-10-08
updated-on: 2026-12-17
implementation: code sửa bước 5 và 7 (mất mạng) trong cây làm việc (chưa commit); không cờ riêng; không migration mới; chạy dev local và prod
verification: 2026-12-17; ./mvnw -B test (386 pass, 0 fail, 0 error, 2 skipped); npm run lint (exit 0), TZ=UTC npm test (401 pass, 53 file), npm run build (pass); AC-1..AC-6 met; local dev, Testcontainers Postgres 17, jsdom
related-docs:
  - docs/features/kana/overview.md
  - docs/features/kana/transition.md
  - docs/features/mastery.md
  - backend/docs/progress.md
---

# Feature: Kana luyện gõ

## Mục tiêu

Mắt xích "Luyện tập" của vòng lặp: gõ lại từng chữ theo cách gõ romaji để nhớ mặt chữ; mỗi câu chấm xong cập nhật điểm thông thạo theo `mastery.md`.

## Phạm vi

- Màn setup chọn chữ theo nhóm → hàng → từng chữ, mặc định nhóm Cơ bản.
- Phiên gõ kiểu typekana: dãy ngang, chấm bằng Enter, câu sai nhốt lại cuối dãy.
- Ghi điểm từng câu qua API; hợp đồng ở `backend/docs/progress.md`, tag OpenAPI `kana`.

Ngoài phạm vi: âm thanh trong phiên, đếm đúng/sai, hiệu ứng lên bậc, bộ sưu tập, streak.

## Luồng chính

1. Từ `/kana`, bấm `Luyện gõ` để vào `/kana/typing`; bấm `Gợi ý luyện tập` thì vào `/kana/typing?suggest=1` với hàng đợi ôn tập chọn sẵn (`../review-queue.md`). Màn setup hiện nhóm → hàng → từng chữ; mặc định chọn nhóm Cơ bản; bấm nhãn chọn/bỏ cả cụm, bấm ô chọn lẻ. Thanh dưới sticky hiện số chữ đã chọn và nút `Bắt đầu`; chưa chọn chữ nào thì nút khoá.
2. Bắt đầu: dãy gồm **toàn bộ tập đã chọn**, mỗi chữ đúng một lần; thứ tự xáo theo trọng số `101 − điểm` (chưa có điểm tính 0); chữ điểm thấp có xu hướng lên đầu. Dãy hiện ngang một hàng, chữ đang gõ ghim giữa khung. Vào phiên có morph chữ từ ô vừa bấm ở setup vào ô giữa dãy; đổi chữ trong phiên **không** animation (`transition.md`).
3. Gõ romaji vào ô nhập; Backspace xoá lùi; Enter chấm. So khớp trường `romaji` (cách gõ), không phân biệt hoa thường; を gõ `wo`, ぢ gõ `di`, づ gõ `du`.
4. Đúng: chữ xong, điểm **+2.0**, lượt đi tiếp. Sai: chữ hoá đỏ, hiện âm đọc đúng ngay trên chữ, lượt đi tiếp, một bản sao nhốt lại cuối dãy; tối đa nhốt thêm 5 chữ mỗi phiên; điểm **−1.0**. Công thức đầy đủ ở `../mastery.md`.
5. Chấm xong mỗi câu ghi điểm ngay qua API; request lỗi hiện thông báo nhỏ, phiên không dừng, câu đó không ghi điểm. Khi mất mạng, trang hiện `Không có kết nối mạng` và không gửi request điểm; câu gõ trong lúc mất mạng không được ghi điểm.
6. Dãy hết thì phiên kết thúc, về màn setup; nút `Kết thúc` dừng sớm, điểm các câu đã chấm vẫn giữ.
7. Phiên kết thúc (dãy hết, hoặc bấm `Kết thúc`) thì trang gọi `POST /api/kana/session` một lần với `{ answered, correct, completed }`. Server luôn cộng luỹ kế câu trả lời và EXP; **chỉ khi** dãy đã hết và phiên có từ 5 chữ mới ghi **1 lượt học** vào hoạt động ngày. Bỏ giữa chừng thì công đã làm vẫn vào luỹ kế, nhưng không tính là một lượt học. Khi mất mạng, trang hiện `Không có kết nối mạng` và không gửi request phiên; request lỗi mạng không được tự gửi lại. Request phiên lỗi khác hiện `Không lưu được kết quả phiên.`. Luật ghi nhận ở `../activity.md`.
7. Phiên không có âm thanh, không nút nghe lại, không đếm đúng/sai trong lúc gõ; thao tác hoàn toàn bằng bàn phím.

## Hợp đồng

Dùng `GET /api/kana/progress` và `POST /api/kana/practice`; shape và schema ở `backend/docs/progress.md` + OpenAPI tag `kana`. Phần ở lại đây là hành vi: mỗi câu POST ngay khi chấm; request lỗi không dừng phiên và câu đó không ghi điểm; điểm trả về đã áp giảm dần.

## Acceptance criteria

| ID | Điều kiện | Cách kiểm |
| --- | --- | --- |
| `AC-1` | `/kana/typing` yêu cầu đăng nhập; mặc định nhóm Cơ bản được chọn; nút `Bắt đầu` khoá khi chưa chọn chữ nào. | `frontend/src/app/router.test.tsx` test "chưa đăng nhập vào /kana/typing bị chuyển /login kèm next"; `KanaTypingPage.test.tsx` test "mặc định chọn nhóm Cơ bản 46 chữ hiragana" và "bỏ hết chữ thì nút Bắt đầu khoá". |
| `AC-2` | Phiên bắt đầu với đúng N chữ bằng số chữ đã chọn, mỗi chữ một lần; chữ điểm thấp có xu hướng xuất hiện sớm hơn. | `frontend/src/features/kana/typing/typingSession.test.ts` test "dãy bằng đúng tập đã chọn, mỗi chữ một lần" và "chữ điểm thấp có xu hướng lên đầu (seed cố định)"; `KanaTypingPage.test.tsx` kiểm dãy 46 chữ. |
| `AC-3` | Enter khớp cách gõ không phân biệt hoa thường; đúng đi tiếp; sai hoá đỏ, hiện âm đọc đúng, nhốt thêm bản sao cuối dãy, tối đa 5 bản mỗi phiên. | `frontend/src/features/kana/typing/typingSession.test.ts` test "chấm không phân biệt hoa thường và khoảng trắng", "đúng thì đi tiếp, không nhốt lại" và "sai thì nhốt bản sao cuối dãy, tối đa 5 bản"; `KanaTypingPage.test.tsx` kiểm lời gọi practice; chưa test màu đỏ và âm đọc trên UI. |
| `AC-4` | Dãy hết hoặc bấm `Kết thúc` thì về setup; điểm các câu đã chấm được giữ. | `frontend/src/features/kana/typing/KanaTypingPage.test.tsx` test "Kết thúc thì quay về màn setup", "hết dãy thì tự về setup" và "hết dãy thì báo phiên hoàn thành; bấm Kết thúc thì báo phiên bỏ dở";`backend/src/test/java/com/ganbarou/kana/KanaProgressIntegrationTest.java` test `practiceCreatesRecordAndProgressReturnsIt`; `ActivityIntegrationTest` test `quittingEarlyStillAccumulatesAnswersAndExpButNotARound`; chưa test UI trả lời vài câu rồi Kết thúc. |
| `AC-5` | Sau phiên gõ, quay về `/kana` lưới phản ánh điểm mới. | Nguồn `KanaTypingPage.tsx:94`, `progressApi.ts:37-48`, `KanaPage.tsx:28-29`; chưa có test end-to-end từ phiên gõ về `/kana`. |
| `AC-6` | Lỗi API khi ghi điểm hiện thông báo nhỏ, không dừng phiên. | `frontend/src/features/kana/typing/KanaTypingPage.test.tsx` test "lỗi ghi điểm hiện thông báo nhỏ, phiên tiếp tục và câu sau ghi lại được"; nguồn `KanaTypingPage.tsx` hiện thông báo và gọi `onError`. |

## Câu hỏi mở

- Phiên gõ có tự phát âm chữ mới không; hiện spec để không; chơi thử thấy cần thì bổ sung.
