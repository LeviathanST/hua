---
serve-purpose: Thử thách điền từ vào câu, khoét đúng vị trí từ trong câu ví dụ của mục, chọn từ khớp trong bốn lựa chọn.
status: draft
related-docs:
  - docs/features/challenges/overview.md
  - docs/features/inventory.md
---

# Thử thách: Điền từ vào câu

## Mục tiêu

Luyện đọc hiểu ở mức câu: phải hiểu cả câu mới loại được từ sai. Chưa nối vào màn nào.

## Cách chơi

- Lấy câu ví dụ đầu tiên của mục mà vị trí từ (trường `hits`) cắt ra đúng bằng `surface`.
- Hiện câu với đoạn đó thay bằng một khoảng trống có gạch chân, phần còn lại giữ nguyên.
- Bốn lựa chọn: đáp án đúng là `surface`, ba từ còn lại lấy từ các mục cùng `pos` và cùng `jlpt`, khác mặt chữ.
- Đồng hồ 15 giây.

## Khi không dựng được câu

Nếu mục không có câu ví dụ nào mà đoạn bị cắt bằng đúng `surface` (thường là động từ chia, hoặc câu chưa có `hits`), bỏ nhịp này và dùng lại nhịp nghĩa với bộ lựa chọn khác. Không cắt bừa một đoạn khác, vì câu sẽ vô nghĩa.

## Phạm vi

- **Lượt luyện tập**: chưa làm. Dùng lại `examples` sẽ lặp câu và hẹp, cần một kho câu riêng có quy trình duyệt. Xem `overview.md` §Bảng index.
- **Lượt bắt**: không dùng. Lượt bắt chỉ thêm mục vào kho.

## Chấm

- Đúng: cộng `gain`.
- Sai: trừ `loss` như mọi câu luyện tập.
- Sai thì lựa chọn tô đỏ và rung, đáp án đúng tô xanh.

## Acceptance criteria

- Khoảng trống nằm đúng vị trí từ trong câu, không cắt vào chữ khác.
- Bốn lựa chọn không trùng chuỗi hiển thị, đáp án đúng xuất hiện đúng một lần.
- Mục không dựng được câu thì bỏ qua mục đó, không hiện câu hỏng.
