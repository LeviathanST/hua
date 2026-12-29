---
serve-purpose: Trò Đua gõ, 60 giây gõ cách đọc liên tiếp, tính số câu đúng, lưu kỷ lục cá nhân.
status: draft
related-docs:
  - docs/features/challenges/overview.md
  - docs/features/inventory.md
---

# Thi đấu: Đua gõ

## Mục tiêu

Trò thi đấu đầu tiên. Đo xem sau khi luyện, người học nhớ âm nhanh tới đâu: 60 giây, gõ cách đọc của từng từ, không có lựa chọn để đoán.

## Cách chơi

- Lấy mục từ kho, xếp thành hàng đợi. Mỗi mục ít nhất một lần mỗi lượt nếu còn giờ.
- Hiện mặt chữ, dưới là nghĩa. Gõ romaji, Enter để chấm.
- Đúng: mục tiếp theo, chuỗi đúng tăng một. Sai: chuỗi về 0, vẫn sang mục tiếp theo, không dừng lượt.
- Đồng hồ 60 giây chạy từ câu đầu, không dừng giữa lượt.
- Cách viết thay thế dùng đúng luật của `typing.md`: `shi` và `si` cùng đúng.

## Điểm

- Điểm lượt = số câu đúng trong 60 giây.
- Mỗi câu đúng và sai áp luật điểm của thi đấu ở `overview.md`: thông thạo `+2 × gain` hoặc `−2 × loss`. Hạng chưa làm, xem mục đã hoãn trong `overview.md`.
- Chuỗi đúng chỉ để hiển thị và tạo nhịp, không nhân điểm. Nhân theo chuỗi thì một người gõ nhanh làm điểm phình nhanh hơn thông thạo, và luật điểm thông thạo mất nghĩa.

## Kỷ lục

- Lưu theo người và theo trò: điểm cao nhất, ngày đạt.
- Không có bảng xếp hạng giữa các tài khoản ở đợt này. Xếp hạng cần chống gian lận và so sánh giữa người mới với người học lâu, chưa đáng làm.
- Màn Đấu trường hiện kỷ lục của chính người học dưới mỗi trò.

## Điều kiện chơi

- Cần ít nhất 3 mục trong kho. Kho rỗng thì trò không mở, hiện lời mời bắt từ trước.
- Chỉ dùng mục trong kho, không dùng toàn kho nội dung.

## Chấm và hiển thị

- Không lộ đáp án đúng trong lúc chơi: sai là sang từ tiếp theo, đáp án hiện ở màn kết quả nếu người học chọn xem.
- Màn kết quả: điểm, kỷ lục cũ, kỷ lục mới nếu phá, danh sách từ đã sai kèm đáp án.

## Đối kháng (ý tưởng, chưa làm)

Ghi lại để không mất, chưa nằm trong đợt này.

Hai bên chạy cùng một đường đua. Kết thúc, bên nhiều điểm hơn nhận toàn bộ phần cộng của trận, bên ít điểm hơn nhận toàn bộ phần trừ. Không ai vừa được vừa mất.

Ba điều phải giải trước khi làm:

- **Đối thủ**: hai người cùng lúc cần phòng và đồng bộ; đối thủ ghi sẵn cần lưu từng câu của lượt; so với kỷ lục của chính mình thì không cần ai.
- **Công bằng**: người mới gặp người giỏi sẽ ăn trọn phần trừ. Cần trần mỗi trận, ví dụ tổng trừ không quá 10 điểm thông thạo, hoặc giới hạn số mục bị trừ.
- **Gian lận**: hiện client gửi kết quả. Khi kết quả của người này ảnh hưởng điểm của người kia, server phải sinh câu và giữ đáp án trước, nếu không thì gian lận làm hại người khác.

## Acceptance criteria

- Đồng hồ dừng đúng 60 giây, không phụ thuộc số câu đã trả lời.
- Điểm bằng đúng số câu trả lời đúng; câu sai không trừ điểm lượt.
- Mỗi câu đúng cộng `2 × gain` thông thạo; mỗi câu sai trừ `2 × loss` thông thạo.
- Thông thạo không vượt 100 và không xuống dưới 0.
- Kỷ lục chỉ đổi khi điểm lượt lớn hơn kỷ lục cũ.
- Kho dưới 3 mục thì trò không mở được.
