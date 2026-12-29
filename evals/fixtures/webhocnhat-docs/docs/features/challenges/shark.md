---
serve-purpose: Trò Cá mập, bàn ba làn, gõ romaji hạ cá, ba tim, kết thúc an toàn hoặc bị cắn.
status: approved
decided-by: chủ dự án
decided-on: 2026-12-07
updated-on: 2026-12-10
related-docs:
  - docs/features/challenges/practice.md
  - docs/features/challenges/overview.md
  - docs/features/mastery.md
---

# Thử thách: Cá mập

Cá mập là trò của mức Khó, hệ số ×1.3; bảng xếp trò vào mức ở `practice.md` §Các thử thách trong từng độ khó. Người chơi gõ cách đọc bằng romaji của từ trên lưng từng con. Hạ đủ 30 con thì an toàn, mất 3 tim thì bị cắn.

## Deck

- Cá mập lấy từ đầu deck của lượt, tối đa 30 mục. Deck ít hơn 30 thì quay vòng lại từ đầu; một từ có thể xuất hiện nhiều lần trong cùng lượt, nhưng không lặp liền hai lần nếu deck có từ hai mục trở lên.

## Bàn chơi

- Một ô vuông giấy ở đầu trái của sân, đây là người chơi. Ô vuông có ba mặt: mặt thường, mặt vui khi hạ được cá mập, mặt đau khi bị cắn.
- Ba làn ngang: trên, giữa, dưới. Cá mập bơi từ phải sang trái.
- Tối đa ba con cùng lúc, mỗi làn một con. Con mới vào làn vừa trống.
- Gần tới ô vuông, ba làn xiên vào giữa để con nào cũng chạm được người chơi.
- Mỗi con mang một bong bóng chữ ở trên lưng: mặt chữ và nghĩa tiếng Việt. Không hiện cách đọc.

## Cách chơi

- Ô nhập nằm dưới sân, luôn nhận phím. Gõ cách đọc bằng romaji của một bong bóng đang có trên sân rồi Enter.
- Đúng: con mang từ đó nổ, biến mất, cộng `gain × hệ số` cho mục đó. Con khác không đổi.
- Sai: ô nhập rung một nhịp và viền đỏ, không đổi điểm, không đổi tim, không đổi vị trí cá mập. Gõ lại.
- Không có đồng hồ riêng cho từng từ. Tốc độ bơi của cá mập là đồng hồ.
- Con chạm ô vuông: cắn, người chơi mất một tim, con đó biến mất, trừ `loss × hệ số` cho mục của con đó, cả khung tối đi một nhịp đỏ.
- Hết 3 tim: lượt Cá mập kết thúc ở trạng thái bị cắn.
- Hạ đủ 30 con: lượt Cá mập kết thúc ở trạng thái an toàn.
- Cá mập xuất hiện theo thứ tự deck. Hết deck mà chưa đủ 30 con thì quay vòng.

## Hoạt ảnh và phản hồi

- Hạ: một vòng nước xanh bung ra từ đầu con cá mập, kèm vài bong bóng giấy bay lên; ô vuông đổi sang mặt vui và nảy nhẹ.
- Cắn: ô vuông đổi sang mặt đau, ba vết cào đỏ ở góc trên, cả khung tối đi một nhịp đỏ, sân rung ngang.
- Không dùng chùm tia nhiều cánh cho hiệu ứng hạ.
- `prefers-reduced-motion: reduce`: bỏ nảy, bỏ rung, bỏ vòng nước; chỉ đổi mặt và số tim.

## Kết thúc

- Bị cắn: hiện số con đã hạ và số lần bị cắn, hai nút `Về kho` và `Bơi lại`.
- An toàn: hiện số con đã hạ và số lần bị cắn, hai nút như trên.
- `Bơi lại` giữ nguyên nguồn nhóm và mức đã chọn, dựng lại deck theo thứ tự ưu tiên hiện tại.

## Acceptance criteria

- Cá mập có đúng ba làn, tối đa ba con sống, mỗi làn một con.
- Một lần gõ đúng chỉ hạ đúng con mang từ đó; số con bị hạ tăng một; các con khác giữ nguyên vị trí.
- Gõ sai không đổi số con bị hạ, số tim hay vị trí cá mập.
- Một con chạm ô vuông làm giảm đúng một tim và biến mất; không con nào chạm lần hai.
- Đủ 30 lần hạ kết thúc ở trạng thái an toàn; hết 3 tim kết thúc ở trạng thái bị cắn; hai trạng thái không cùng xảy ra.
- Bong bóng của cá mập hiện mặt chữ và nghĩa, không hiện cách đọc.
- Hoạt ảnh hạ dùng vòng nước và bong bóng, không dùng chùm tia nhiều cánh.
- `prefers-reduced-motion: reduce` tắt nảy, rung và vòng nước; mặt ô vuông và số tim vẫn đổi.
