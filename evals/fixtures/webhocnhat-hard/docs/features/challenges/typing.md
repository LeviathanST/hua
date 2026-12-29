---
serve-purpose: Thử thách gõ romaji, hiện mặt chữ, gõ cách đọc bằng chữ latin, chấm theo cách viết thay thế.
status: approved
decided-by: chủ dự án
decided-on: 2026-12-11
related-docs:
  - docs/features/challenges/overview.md
  - docs/features/challenges/practice.md
  - docs/features/inventory.md
  - docs/features/mastery.md
---

# Thử thách: Gõ romaji

## Mục tiêu

Luyện nhớ chủ động. Người học thấy mặt chữ và nghĩa, phải gõ cách đọc bằng romaji, không chọn từ danh sách.

Nối vào hub của mức Trung bình trong lượt luyện tập (`practice.md`). Lượt bắt không có thử thách này.

## Cách chơi

- Hiện `surface` cỡ lớn, dưới là `meaning_vi` làm gợi ý.
- Ô nhập nhận chữ latin. Con trỏ nhấp nháy, đường kẻ dưới là ô, không khung.
- Đồng hồ 20 giây cho từng mục, hiện ở hộp nhỏ cạnh nút `Đóng` và đếm từng giây; còn 5 giây trở xuống hộp đổi viền và chữ đỏ.
- Bấm `Kiểm` hoặc Enter để chấm. Đồng hồ chạm 0 thì tự chấm sai với phần đã gõ. Đúng: hiện `reading` ngay dưới mặt chữ rồi tự sang câu kế sau 0.8 giây, không cần bấm `Tiếp`; bấm Enter trong lúc chờ thì sang ngay. Sai hoặc hết giờ: ô nhập khoá, dưới mặt chữ hiện `Sai.` hoặc `Hết giờ.` kèm `reading` và `romaji` đúng. Chỉ đi tiếp được bằng `Tiếp` hoặc Enter.

## Deck và chấm

- Deck lấy từ deck của lượt luyện tập. Mỗi mục được tra trong kho từ vựng đã nạp; mục không tra thấy hoặc không có `romaji` thì bỏ khỏi lượt. Deck không còn mục nào thì hiện báo chưa tải được nội dung.
- Chấm từng câu qua `POST /api/library/practice` với `{ itemId, correct }` như các bàn chấm ở client khác: đúng cộng `gain`, sai trừ `loss`, EXP theo `collection.md`.
- Hết lượt hiện `Đúng x/y câu.` rồi `Đóng`.

## Chấm

So chuỗi người học gõ với `romaji` của mục sau khi chuẩn hoá cả hai bên. Chuẩn hoá chấp nhận cách viết thay thế:

| Gõ | Cũng nhận |
| --- | --- |
| `shi` | `si` |
| `tsu` | `tu` |
| `fu` | `hu` |
| `ji` | `zi` |
| `chi` | `ti` |
| `wo` | `o` |
| `sha`, `shu`, `sho` | `sya`, `syu`, `syo` |
| `ja`, `ju`, `jo` | `zya`, `zyu`, `zyo` |

Chữ thường, bỏ khoảng trắng hai đầu. Không chấp nhận cách đọc khác của cùng mặt chữ: `行く` chỉ nhận `iku`, không nhận `yuku`. Muốn nhận cả hai thì phải sinh romaji cho `reading_variants` trước.

## Trường hợp biên

- `surface` trùng `reading` (từ thuần kana như `キロ`): nhịp này chỉ kiểm tra đọc lại mặt chữ. Vẫn giữ và chấm như mục thường, kể cả điểm và EXP.
- Mục không có `romaji`: không dựng được thử thách này, màn luyện bỏ qua mục đó.
- Hết giờ: tính sai.

## Acceptance criteria

- Gõ đúng `romaji` hoặc một cách viết trong bảng trên đều được chấm đúng.
- Gõ sai một ký tự thì sai; không có gợi ý từng ký tự.
- Nhịp không tự chấm trước khi bấm Kiểm, Enter, hoặc đồng hồ chạm 0.
- Hết 20 giây mà chưa chấm thì tự chấm sai, khoá ô nhập và hiện `reading` cùng `romaji` đúng.
- Đúng thì tự sang câu kế sau 0.8 giây, không cần bấm `Tiếp`.
- Sai thì khoá ô nhập, hiện `reading` và `romaji` đúng dưới mặt chữ, chỉ đi tiếp được bằng `Tiếp` hoặc Enter.
- Mục không có `romaji` bị bỏ khỏi lượt; mọi mục đều bị bỏ thì hiện báo chưa tải được nội dung.
- Câu đúng cộng `gain`, câu sai trừ `loss` qua `POST /api/library/practice`.
