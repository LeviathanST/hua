---
serve-purpose: Trò Lật thẻ, sáu cặp mặt chữ và nghĩa trên bàn mười hai thẻ, ghép đúng thì cộng điểm.
status: draft
related-docs:
  - docs/features/challenges/overview.md
  - docs/features/inventory.md
---

# Luyện tập: Lật thẻ

## Mục tiêu

Luyện nhận mặt chữ và nhớ nghĩa bằng một bàn thẻ, thay vì trả lời từng câu.

## Cách chơi

- Lấy sáu mục trong kho, mỗi mục hai thẻ: một thẻ mặt chữ, một thẻ nghĩa.
- Mười hai thẻ úp. Lật hai thẻ một lượt.
- Khớp: hai thẻ ở lại, đánh dấu đã ghép.
- Không khớp: úp lại sau khoảng 0,7 giây.
- Hết bàn khi cả sáu cặp đã ghép.

Không đồng hồ, không giới hạn lượt lật.

## Điểm

- Ghép đúng một cặp: mục đó tính một câu đúng, cộng `gain`.
- Lật sai: không trừ. Một lượt lật sai động vào hai mục khác nhau, không biết trừ mục nào, nên hình phạt là mất lượt chứ không mất điểm.
- Kết thúc: số lượt lật, số cặp, tổng điểm cộng.

## Điều kiện

- Cần ít nhất ba mục trong kho. Ít hơn thì dùng số mục đang có, mỗi mục một cặp.
- Không dùng mục đang bị ẩn.

## Acceptance criteria

- Bàn luôn có đúng hai thẻ cho mỗi mục, một mặt chữ và một nghĩa, không trùng.
- Ghép đúng cộng đúng `gain` cho mục đó, mỗi cặp chỉ cộng một lần.
- Lật sai không đổi điểm thông thạo.
- Bàn đóng khi mọi cặp đã ghép.
