# Experiment: đo xem isolate knowledge có giúp không

Mục tiêu: trả lời bằng số liệu của chính mình câu hỏi "agent có knowledge pack riêng có chính xác hơn general agent không", trên model và task mình thật sự dùng. Các nghiên cứu ngoài không đo đúng thiết lập này.

## Câu hỏi và giả thuyết

Câu hỏi: cùng model, cùng task, cùng ngân sách token, nhánh có knowledge pack riêng (tài liệu, prompt hẹp, tool hẹp) có tăng tỉ lệ đúng so với nhánh general agent không.

Giả thuyết theo `findings.md`: nhánh isolate thắng nhờ prompt hẹp, tool hẹp, context sạch, và grounding tài liệu. Nếu nhánh isolate thắng, đóng góp chính không phải nhãn persona.

## Thiết kế

- Số task: 10 tới 20 task cho mỗi domain, lấy từ việc thật đã xong và có đáp án kiểm được. Anthropic cũng bắt đầu eval agent với khoảng 20 query.
- Hai nhánh:
  - A: một general agent, prompt chung, thấy toàn bộ tool và tài liệu.
  - B: một agent có knowledge pack riêng, system prompt ngắn, chỉ thấy tool và tài liệu của domain.
- Giữ nguyên: model, temperature và tham số lấy mẫu, thời gian tối đa, số tool-call tối đa, ngươi chấm.
- Chạy mỗi task 3 lần cho mỗi nhánh, thứ tự trộn ngẫu nhiên, để thấy cả phương sai chứ không chỉ giá trị trung bình.
- Ghi lại: prompt đầy đủ, danh sách tool, danh sách tài liệu mỗi nhánh thấy, output, số token vào và ra, thời gian, số lượt.

## Metric

| Metric | Cách đo | Vì sao |
| --- | --- | --- |
| Tỉ lệ đúng | Chấm theo rubric viết trước, pass hoặc fail, không chấm theo thang mơ hồ | Metric chính |
| Điểm checklist | Số tiêu chí đạt trên tổng tiêu chí | Phân biệt đúng gần và đúng hẳn |
| Hallucination | Số khẳng định không có căn cứ trong tài liệu hoặc output | Giả thuyết chính khi tách knowledge |
| Token vào, token ra | Từ log | Nhánh isolate có thể tốn kém hơn |
| Thời gian, số lượt | Từ log | Chi phí thực tế |
| Lỗi gọi tool | Số tool-call sai hoặc thừa | Tách được hiệu ứng "tool hẹp" |

Chấm bằng 2 lớp: rubric tự động cho phần kiểm được bằng code hoặc bằng tiêu chí cứng; một người chấm mù nhãn nhánh cho phần cần phán. Nếu dùng LLM judge, chạy cùng judge cho cả hai nhánh và chấm lại một mẫu bằng người.

## Quy tắc chống nhiễu

- Chốt rubric và ngưỡng trước khi chạy. Ngưỡng đề xuất, sửa được trước khi chạy: nhánh B hơn nhánh A từ 10 điểm phần trăm trở lên, hoặc bằng accuracy với không quá 0.6 lần token.
- Nhánh A không được thiếu tài liệu mà B có. B khác A ở cách chọn và giới hạn, không phải ở nguồn kiến thức. Nếu không, đang đo "có tài liệu hay không" chứ không phải "isolate".
- Một model cho một lần thí nghiệm. Muốn so model thì lặp lại từ đầu. Lợi thế tách agent co lại khi model mạnh lên.
- Không sửa task giữa chừng. Task lỗi thì ghi lỗi và báo riêng, không loại âm thầm.
- Báo cáo cả fail, không chỉ phần thắng.

## Phân tích

- Bảng mỗi task: tỉ lệ đúng, token, thời gian, ghi chú lỗi. Một hàng mỗi task, mỗi nhánh một cột.
- Tổng: tỉ lệ đúng, phương sai giữa 3 lần chạy, token trên mỗi task đúng.
- Phân loại lỗi theo MAST cho lỗi có yếu tố nhiều bước: sai task spec, sai role spec, không kiểm, kiểm sai. Mỗi lỗi một dòng.
- Nếu có điều kiện, trình bày biểu đồ: trục x là token hoặc thời gian, trục y là tỉ lệ đúng, mỗi nhánh một cụm điểm.

## Cái không đo được bằng thí nghiệm này

- Lợi ích của việc chia nhiều agent nối tiếp. Thí nghiệm chỉ so 1 agent với 1 agent + knowledge pack. Muốn đo pipeline nhiều agent thì thêm biến số bàn giao, tách thành thí nghiệm riêng.
- Lợi ích dài hạn của knowledge pack, như tốc độ học từ tài liệu mới. Đó là chuyện tài liệu được maintain đúng, không phải accuracy một lần chạy.

## Thứ tự làm đề xuất

1. Viết rubric và chọn 10 task.
2. Dựng nhánh A. Chạy, ghi log.
3. Dựng knowledge pack và nhánh B. Chạy, ghi log.
4. Người chấm mù. Tính bảng. Viết kết luận 1 trang, trỏ về file này.
