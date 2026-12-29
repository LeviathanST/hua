---
serve-purpose: Thử thách, khung chung cho mọi trò luyện ngắn, bảng index các loại, và luật điểm theo nguồn.
status: draft
related-docs:
  - docs/features/inventory.md
  - docs/features/mastery.md
  - docs/features/dictionary/vocab.md
---

# Feature: Thử thách

## Mục tiêu

Một chỗ định nghĩa **thử thách** là gì, gồm những phần nào, và mọi loại trò trong hệ thống tuân theo luật nào. Mỗi loại chi tiết có file riêng; file này là bảng index và luật chung.

Thử thách là đơn vị luyện ngắn: một trò chơi vài giây tới một phút, nhắm vào một mục nội dung, trả về đúng hoặc sai cho từng câu. Kết quả đổ vào điểm thông thạo (`mastery.md`) và tiến độ kho cá nhân (`inventory.md`).

Lượt bắt không phải thử thách: nó chỉ thêm mục vào kho. Thử thách bắt đầu từ luyện tập và thuần hóa.

## Thuật ngữ

Bốn từ dễ lẫn, định nghĩa ở đây và dùng đúng một nghĩa:

- **Thử thách**: khung luyện tập của hệ thống, gồm một trò và luật điểm. Là chủ đề của file này.
- **Chủ đề**: một course gồm nhiều nội dung ghép lại, người dùng tạo và chia sẻ (spec ở `docs/features/sets.md`). Không phải thử thách.
- **Bài đọc**: nội dung văn xuôi kèm câu hỏi đọc hiểu. Cũng là nội dung chia sẻ, không phải thử thách.
- **Quiz**: một loại thử thách, cụ thể là trắc nghiệm. Không phải tên chung của cả họ.

`docs/introduction.md` dùng "thử thách" với đúng nghĩa này: một trò luyện ngắn, do người tạo thiết kế, ghép vào bộ hoặc dùng riêng. Hệ thống cũng dựng thử thách từ kho cá nhân khi người học luyện.

## Một loại thử thách khai gì

Mỗi file chi tiết phải trả lời bốn câu, thiếu câu nào là chưa đủ để code:

1. **Luyện kỹ năng gì**: nhận mặt chữ, nhớ nghĩa, nhớ cách đọc, hiểu ngữ cảnh, phân biệt cặp dễ nhầm.
2. **Nhập bằng gì**: chọn một trong N, gõ bàn phím, vẽ nét.
3. **Áp lên cái gì**: một mục, một cặp mục, hay một tập mục trong cùng một lượt.
4. **Kết quả trả về dạng gì**: số câu đúng trên tổng, hoặc đúng sai cho từng câu.

Mọi loại dùng chung một khung: thanh trên, vạch tiến độ, danh sách lựa chọn, cách phản hồi. Sau khi trả lời:

- **Đúng**: đáp án viền xanh `--rank`, vài tia bắn ra từ chính ô đó.
- **Sai**: lựa chọn viền đỏ `--red`, gạch ngang, rung ngang một nhịp; đáp án đúng vẫn tô xanh.

Không có dòng chữ "đáp án là ...". Màu và chuyển động nói đủ, chữ chỉ làm rối. Ở trò không có ô lựa chọn (xếp chữ), hiệu ứng áp lên hàng ô vừa xếp.

Phần khác nhau giữa các loại chỉ là cách tính điểm và cách chuyển câu.

## Một lượt thử thách

1. Người học vào từ một nguồn ở bảng dưới.
2. Hệ thống chọn mục và dựng câu theo luật của loại thử thách đó.
3. Người học chơi.
4. Kết quả ghi điểm và, nếu nguồn là thuần hóa, cập nhật `inventory_item`.

## Nguồn của thử thách và luật điểm

Điểm cộng của lượt luyện tập là `gain × hệ số của mức`; thi đấu nhân đôi theo bảng §Điểm thông thạo trong hai chế độ. Phần **trừ khi sai** thì tuỳ nguồn:

| Nguồn | Ví dụ | Sai có trừ? | Lý do |
| --- | --- | --- | --- |
| Thuần hóa | lượt mỗi ngày cho mục đang hoang dã | **Không** | giữ nguyên như `inventory.md` đã chốt |
| Luyện tập | tự mở một lượt từ kho | **Có**, trừ `loss` | đã biết mục, sai là quên thật |

Ngoại lệ "sai không trừ" của lượt thuần hóa nằm ở `mastery.md`; đây là chỗ khai báo thêm lần nữa để người viết loại thử thách mới không phải suy.

Thử thách tính theo thời gian (gõ nhanh, tìm nhanh) vẫn quy về **số câu đúng**: mỗi câu đúng cộng `gain`, không có thang điểm riêng, không có điểm thưởng tốc độ ở đợt này.

Câu hỏi lấy mục theo thứ tự ưu tiên của `mastery.md`: điểm thấp trước, lâu chưa luyện trước, mục đang hoang dã trước.

## Hai chế độ: luyện tập và thi đấu

- **Luyện tập**: không đồng hồ, một mục một câu hoặc lượt trộn, sai thì biết ngay. Là nơi học.
- **Thi đấu**: một trò, có đồng hồ, nhiều mục trong một lượt, có điểm của lượt và kỷ lục cá nhân. Là nơi tự kiểm tra.

Hai chế độ dùng chung khung và cách tô đáp án; khác nhau ở luật điểm dưới đây.

## Điểm thông thạo trong hai chế độ

| Câu trả lời | Thông thạo |
| --- | --- |
| Luyện tập, đúng | `+gain` |
| Luyện tập, sai | `−loss` |
| Thi đấu, đúng | `+2 × gain` |
| Thi đấu, sai | `−2 × loss` |

Thông thạo vẫn chặn 0..100 và vẫn giảm dần theo ngày như `mastery.md`.

## Đã hoãn: Hạng và Bậc

Thiết kế đã chốt nhưng chưa làm. Đợt này thi đấu chỉ đổi điểm thông thạo, chưa có đại lượng thứ hai. Khi làm, luật như sau:

- **Bậc**: mức lớn, hiện thành tên. Năm bậc, ngưỡng hạng để lên bậc là 200, 600, 1500, 3500.
- **Hạng**: điểm trong bậc hiện tại. Đủ ngưỡng thì lên bậc, phần dư giữ lại.
- Đúng cộng hạng: luyện tập `+gain × 0.5`, thi đấu `+gain`, kể cả khi mục đã 100 thông thạo.
- Sai trừ hạng trước: luyện dưới 100 `−loss × 0.5`, luyện khi đang 100 `−loss`, thi đấu `−loss`.
- Hạng không xuống dưới 0. Hạng đang 0 mà vẫn bị trừ thì bậc tụt một mức, mỗi câu một bậc; ở bậc thấp nhất thì hạng đứng ở 0.
- Hệ số `0.5` của luyện tập là giá trị cấu hình.

## Bảng index

| Thử thách | Luyện gì | Nhập liệu | Phạm vi | Trạng thái | File |
| --- | --- | --- | --- | --- | --- |
| Trắc nghiệm | nhận mặt chữ, nhận nghĩa, nhớ cách đọc | chọn 1 trong 6 | một mục | đã có | `multiple-choice.md` |
| Điền từ vào câu | hiểu ngữ cảnh | chọn 1 trong 4 | một mục | chờ kho câu cho luyện tập | `cloze.md` |
| Gõ romaji | nhớ chủ động | bàn phím | một mục | chờ luyện tập | `typing.md` |
| Cặp dễ nhầm | phân biệt hai mục gần nhau | chọn 1 trong 2 | một cặp | đề xuất | chưa viết |
| Lật thẻ | nhận mặt chữ, nhớ nghĩa | lật hai thẻ | sáu cặp | đã có | `memory-match.md` |
| Xếp chữ | nhớ âm | xếp mảnh kana | sáu mục | đã có | `word-build.md` |
| Cá mập | nhớ chủ động dưới áp lực | bàn phím romaji | một lượt 30 mục | chờ triển khai | `shark.md` |
| Đua gõ | nhớ âm dưới áp lực | bàn phím | nhiều mục, 60 giây | đề xuất | `typing-sprint.md` |
| Nghe chọn chữ | nghe | chọn | một mục | chờ nguồn audio | chưa viết |
| Viết kanji | viết | vẽ nét | một mục | chờ phần kanji | chưa viết |

Trạng thái dùng bốn giá trị: `đã có`, `đề xuất`, `chờ <điều kiện>`, `chưa viết`. Thêm một loại mới thì thêm một dòng và một file, không sửa file của loại khác.

**Điền từ vào câu không dùng `examples` của mục từ.** Câu ví dụ hiện có là câu minh hoạ cho nghĩa, dùng lại làm đề điền từ sẽ lặp và hẹp. Loại này cần một kho câu riêng, mỗi câu gắn đúng một mục đích, và phải có quy trình duyệt như nội dung khác. Chưa có kho đó thì loại này chưa làm được.

## Acceptance criteria

- Mọi loại thử thách trong bảng index có đúng một file chi tiết, và file đó trả lời đủ bốn câu ở §Một loại thử thách khai gì.
- Không loại nào tự đặt thang điểm riêng: kết quả cuối cùng là số câu đúng, điểm theo bảng ở §Điểm thông thạo trong hai chế độ.
- Sai trong lượt thuần hóa không làm giảm điểm thông thạo; lượt bắt không chấm điểm nên không áp luật này.
- Sai trong lượt luyện tập làm giảm `loss` điểm của đúng mục vừa trả lời.
- Thêm một loại thử thách mới chỉ cần thêm một dòng trong bảng index và một file chi tiết.

## Câu hỏi mở

- **Thuần hóa có trừ điểm không.** Hiện giữ "không trừ" theo `inventory.md`. Nếu muốn thuần hóa cũng trừ như luyện tập thì sửa bảng trên, `mastery.md` và `inventory.md` cùng lúc.
- **Kho câu cho điền từ.** Chưa có nguồn. Cần chốt ai sinh, duyệt thế nào, mỗi câu gắn mục bằng gì.
- **Nguồn audio.** Chưa có file âm thanh trong `content_item`. Phương án đọc bằng giọng tổng hợp của trình duyệt chưa được thử và không kiểm soát được chất lượng.
