---
serve-purpose: Luyện tập có thiết lập, chọn nhóm từ và mức khó trước khi chơi, lưu nhóm tự chọn, xếp trò vào từng mức và luật điểm của lượt.
status: approved
decided-by: chủ dự án
decided-on: 2026-12-07
updated-on: 2026-12-10
related-docs:
  - docs/features/challenges/overview.md
  - docs/features/challenges/multiple-choice.md
  - docs/features/challenges/memory-match.md
  - docs/features/challenges/word-build.md
  - docs/features/challenges/typing.md
  - docs/features/challenges/cloze.md
  - docs/features/challenges/shark.md
  - docs/features/inventory.md
  - docs/features/mastery.md
  - backend/docs/practice.md
---

# Feature: Luyện tập

## Mục tiêu

Trang `/library/practice` cho người học chọn **nhóm từ** và **mức khó** trước khi chơi. Trước đây nút `Luyện tập` ở kho mở thẳng hai bàn Lật thẻ và Xếp chữ với sáu mục yếu nhất; người học không chọn được phần muốn ôn và không có mức khó.

Một lượt luyện là một trò, người học chọn trong danh sách trò của mức đã chọn. Mỗi trò giữ một file riêng; file này xếp trò vào mức, giữ hệ số điểm và luật của lượt.

## Phạm vi

**Trong**

- Trang thiết lập, đường dẫn `/library/practice`, vào từ nút `Luyện tập` ở kho.
- Bốn nguồn nhóm từ: toàn bộ kho, chưa luyện, một bậc thông thạo, nhóm tự chọn.
- Lưu nhóm tự chọn: tạo, đổi tên, thêm bớt từ, xoá; dùng lại ở các lượt sau.
- Ba mức khó: danh sách trò của từng mức và hệ số điểm.
- Hệ số điểm áp cho cả phần cộng lẫn phần trừ.
- Luồng bắt đầu, chơi, kết thúc, chơi lại.

**Ngoài**

- Cách dựng câu, chấm điểm và hoạt ảnh của từng trò. Mỗi trò giữ file riêng: `multiple-choice.md`, `cloze.md`, `typing.md`, `memory-match.md`, `word-build.md`, `shark.md`.
- Nội dung câu cho điền từ và âm thanh; hai nguồn này chưa có.
- Hạng, bậc và giải đấu; đang hoãn ở `overview.md`.
- Việc tạo thử thách cho bộ nội dung.

## Thuật ngữ

- **Lượt luyện**: một lần bắt đầu từ `/library/practice`, với một nguồn nhóm và một mức khó.
- **Nhóm từ**: tập mục trong kho của người học, dùng làm nguồn cho lượt luyện.
- **Nhóm tự chọn**: nhóm do người học tạo, có tên riêng, lưu lại để dùng nhiều lượt. Không phải bậc thông thạo.
- **Bậc thông thạo**: sáu dải của `mastery.md`: chưa luyện, mới, quen, nhớ, vững, thuần thục. Ngưỡng điểm lấy đúng từ file đó.
- **Mức khó**: một trong ba mức dễ, trung bình, khó; quyết định các trò của lượt và hệ số điểm.
- **Hệ số**: số nhân vào `gain` và `loss` của từng câu trong lượt.

## Mô hình dữ liệu

Bảng `practice_group`:

| Trường | Kiểu | Ràng buộc |
| --- | --- | --- |
| `id` | khoá chính | |
| `user_id` | tham chiếu người dùng | không đổi sau khi tạo |
| `name` | chuỗi | sau khi trim dài 1 tới 40 ký tự; duy nhất trong một `user_id` |
| `created_at`, `updated_at` | thời điểm | |

Bảng `practice_group_item`:

| Trường | Kiểu | Ràng buộc |
| --- | --- | --- |
| `group_id` | tham chiếu `practice_group` | xoá nhóm thì xoá các dòng này |
| `item_id` | tham chiếu `inventory_item` | phải thuộc cùng `user_id` với nhóm |
| `added_at` | thời điểm | |

Khoá chính của `practice_group_item` là cặp `(group_id, item_id)`.

- Không có nhóm hệ thống. Các bậc thông thạo là nguồn ảo, không lưu thành bảng.
- Mục đang bị ẩn khỏi kho vẫn nằm trong nhóm, nhưng bị bỏ qua khi dựng deck.
- Xoá một nhóm không đụng tới `inventory_item`.

## Luồng chính

1. Người học mở kho, bấm `Luyện tập`. Trang `/library/practice` tải các lựa chọn nhóm và danh sách nhóm tự chọn.
2. Người học mở dropdown `Nhóm từ`, chọn một nguồn có sẵn hoặc một nhóm đã lưu. Mục `Tạo nhóm mới...` mở màn quản lý nhóm.
3. Trong màn quản lý nhóm: tạo nhóm mới gồm tên và các mục đang hiện trong kho, đổi tên, thêm bớt mục, xoá nhóm. Lưu xong quay lại thiết lập và chọn nhóm vừa tạo.
4. Người học chọn một mức khó. Mỗi hàng hiện tên mức, thời lượng ước tính và hệ số; danh sách trò hiện ở hub sau khi bấm `Bắt đầu`. Mức không còn trò nào chạy được thì hàng tắt, có ổ khoá và tooltip `Sắp có`.
5. Nút `Bắt đầu` tắt khi deck ít hơn 3 mục; lý do hiện cạnh nút. Mức bị khoá không chọn được nên không tới được nút.
6. Bấm `Bắt đầu`: client lọc kho theo nguồn, dựng deck, rồi mở hub liệt kê trò của mức. Người học chọn một trò; trò chưa có hiện mờ kèm `Sắp có`. Server không dựng deck.
7. Hết lượt: trò hiện kết quả của lượt đó, gồm số câu đúng trên tổng; Xếp chữ thêm danh sách mục sai cả ba lần, Cá mập thêm số lần bị cắn. `Đóng` trở về trang thiết lập.

## Nguồn nhóm

Nhóm từ là một dropdown. Các mục của dropdown, theo thứ tự:

| Mục | Tập mục |
| --- | --- |
| Toàn bộ kho | mọi mục đang hiện trong kho |
| Chưa luyện | mục chưa có bản ghi thông thạo hoặc điểm bằng 0 |
| Mới, Quen, Nhớ, Vững, Thuần thục | mục có điểm trong dải tương ứng |
| Tên nhóm | mục đang hiện của nhóm tự chọn |
| Tạo nhóm mới... | mở màn quản lý nhóm |

- Ngưỡng của năm bậc lấy từ `mastery.md`; file này không chép lại.
- Mục đang bị ẩn không có trong bất kỳ mục nào của dropdown và không vào deck.
- Mỗi nhóm tự chọn là một mục trong dropdown, đứng sau năm bậc và trước `Tạo nhóm mới...`. Chọn một nhóm là chọn nguồn `group`.
- Chọn `Tạo nhóm mới...` mở màn quản lý nhóm: tạo nhóm mới, đổi tên, thêm bớt mục, xoá. Lưu xong quay lại thiết lập và chọn nhóm vừa tạo.
- Dropdown chỉ hiện tên nguồn, không hiện số đếm. Màn quản lý nhóm hiện số mục đang hiện của từng nhóm.

## Deck của lượt

Deck là danh sách mục mà các trò của lượt dùng làm nguồn.

- Lấy các mục đang hiện của nguồn đã chọn.
- Xếp theo thứ tự ưu tiên của `mastery.md`: điểm thông thạo thấp trước, lâu chưa luyện trước, mục đang hoang dã trước.
- Mục bị ẩn bị bỏ khỏi deck, kể cả khi nằm trong nhóm tự chọn.
- Mỗi trò tự lấy số mục theo file của trò đó.
- Lượt không bắt đầu được khi deck ít hơn 3 mục, vì Lật thẻ và Xếp chữ cần tối thiểu ba. Nút `Bắt đầu` tắt và hiện lý do.
- Deck của các bàn khác do client dựng: lấy kho qua `GET /api/library?type=vocab`, lọc theo nguồn, xếp theo điểm thông thạo tăng dần và cắt số mục của từng trò; không lưu ở server. Deck của Xếp chữ do client chọn 6 mục rồi gửi vào phiên server; phiên lưu danh sách và đáp án.
- Giới hạn hiện tại: `GET /api/library` trả `score` là `null` cho mục đang thuần hóa (chưa thuần hóa xong), nên các nguồn theo bậc chỉ thấy mục đã thuần hóa. Nguồn `Chưa luyện` gồm cả mục đang thuần hóa.

## Các thử thách trong từng độ khó

Mỗi trò giữ một file riêng; mục này chỉ xếp trò vào mức và ghi thời lượng ước tính cùng hệ số.

- **Dễ, 2 tới 5 phút, ×1.1**: trắc nghiệm nghĩa và chọn mặt chữ (`multiple-choice.md`).
- **Trung bình, 10 tới 15 phút, ×1.2**: gõ romaji (`typing.md`), điền vào câu (`cloze.md`), Lật thẻ (`memory-match.md`), Xếp chữ (`word-build.md`).
- **Khó, 15 tới 20 phút, ×1.3**: Cá mập (`shark.md`).

- Mỗi lượt là một trò, người học chọn trong danh sách trò của mức. Trò chưa có hiện mờ kèm chữ `Sắp có.` và không chọn được. Mức không còn trò nào chọn được thì hàng của mức tắt, `Bắt đầu` không bấm được.
- Hiện trạng: trang thiết lập, nhóm từ tự chọn, đọc mức và ba trò đã nối: trắc nghiệm ở Dễ, Lật thẻ và Xếp chữ ở Trung bình. Khó chưa mở vì Cá mập chưa có; gõ romaji và điền vào câu hiện mờ ở hub của Trung bình. Hệ số điểm chưa nhân ở đâu. Phiên server của Xếp chữ đã nối.

## Điểm

- Điểm mỗi câu: đúng cộng `gain × hệ số`, sai trừ `loss × hệ số`, hệ số của mức chứa trò. Trò không trừ khi sai, như Lật thẻ, chỉ cộng phần đúng. Xếp chữ chia phần cộng theo lần `Kiểm` (lần 2 và lần 3), xem `mastery.md` §Công thức.
- Thông thạo sau mỗi câu vẫn chặn 0 tới 100 và vẫn giảm theo ngày như `mastery.md`.
- Không có thưởng tốc độ, không có điểm riêng của lượt.

## Hợp đồng API

Các endpoint nằm trong module thư viện. Quy ước lỗi và dạng DTO theo `backend/docs/api-conventions.md`.

| Method | Đường dẫn | Vào | Ra |
| --- | --- | --- | --- |
| GET | `/api/library/practice/groups` | | danh sách nhóm: `id`, `name`, `count` là số mục đang hiện |
| GET | `/api/library/practice/groups/{id}` | | nhóm và danh sách `itemIds` |
| POST | `/api/library/practice/groups` | `name`, `itemIds` | nhóm vừa tạo |
| PATCH | `/api/library/practice/groups/{id}` | `name`, `itemIds` | nhóm sau khi sửa |
| DELETE | `/api/library/practice/groups/{id}` | | 204 |

- Server kiểm tra nhóm thuộc người gọi. Mục gửi lên phải thuộc kho người gọi và đang hiện; mục đang ẩn mà nhóm đã có được giữ lại khi sửa.
- Tên nhóm sau khi trim dài 1 tới 40 ký tự; trùng tên trong cùng tài khoản trả 409.
- Xếp chữ có phiên server sống 2 giờ, tự đếm lần kiểm và giữ đáp án; chi tiết ở `word-build.md` và `backend/docs/practice.md`. Các bàn khác không lưu phiên; mỗi câu trả lời cập nhật thông thạo qua đường của trò đó.

## Acceptance criteria

- `/library/practice` yêu cầu phiên đăng nhập; khách bị đưa về đăng nhập.
- Dropdown hiện đủ Toàn bộ kho, Chưa luyện, năm bậc, các nhóm đã lưu và mục Tạo nhóm mới... ở cuối.
- Mục đang bị ẩn không có trong bất kỳ lựa chọn nào của dropdown và không vào deck.
- Tạo nhóm trùng tên với nhóm khác của cùng người dùng trả 409. Tên sau khi trim rỗng hoặc dài quá 40 ký tự trả 422.
- Đọc, sửa, xoá nhóm của người khác trả 404.
- Thêm một mục không thuộc kho của người gọi, hoặc đang bị ẩn, trả 422 và không đổi nhóm.
- Mục đang bị ẩn mà nhóm đã có được phép giữ khi lưu nhóm; mục đang bị ẩn mà nhóm chưa có trả 422.
- Xoá nhóm xoá mọi dòng `practice_group_item` của nhóm; không xoá `inventory_item`.
- Deck chỉ chứa mục đang hiện, xếp theo điểm thông thạo tăng dần, rồi lần luyện gần nhất tăng dần.
- `Bắt đầu` tắt khi deck ít hơn 3 mục; gọi thẳng endpoint trả 422.
- Mức không còn trò nào chọn được thì hàng của mức và `Bắt đầu` tắt ở client; không có endpoint nhận mức.
- Điểm mỗi câu đúng bằng `gain × hệ số` của mức; mỗi câu sai bằng `loss × hệ số`; thông thạo chặn trong 0 tới 100. Xếp chữ ngoại lệ phần cộng theo lần `Kiểm`; phần sai giữ `loss × hệ số`.

## Câu hỏi mở

- Mức Trung bình chờ `typing.md` và `cloze.md` có nguồn luyện tập. Chưa rõ ngày.
- Nguồn theo bậc đang thiếu điểm của mục chưa thuần hóa vì `GET /api/library` trả `score` null cho mục đó. Cần một endpoint trả điểm cho luyện tập, hoặc trả điểm thật ở một trường riêng.
- Xếp chữ chấm ở server; Lật thẻ và các bàn khác còn chấm ở client. Xem câu hỏi mở của `overview.md`.
