# Story

## Nó là gì

Một platform nhỏ chạy local để định nghĩa agent chuyên môn bằng file manifest: knowledge pack nào, skill nào, tool nào, prompt nào, kiểm bằng tiêu chí gì. Platform biên dịch manifest ra cấu hình của một harness qua adapter, chạy agent trong context sạch và chỉ cho agent thấy đúng phần được cấp, rồi đo kết quả bằng một bộ eval hai nhánh gồm general agent và agent có knowledge pack riêng. Nhãn hiện tại là đồ chơi có hạn.

## Cho ai

leviathanst, dev solo dùng agent hằng ngày trên máy local. Tôi tự làm vì chưa có platform nào vừa cấp knowledge pack và tool riêng theo từng agent, vừa kiểm được bằng số rằng cách tách đó có lợi.

## Điều gì đổi

Mỗi lần bắt đầu một việc, tôi biết rõ việc cần làm và chọn đúng agent cho việc đó thay vì nhồi tài liệu lĩnh vực vào một agent chung. Agent chỉ thấy pack, skill và tool của mình nên trả lời sát việc hơn, bớt đốt token vào prompt không liên quan. Tôi có số đo để so với cách cũ trước khi tin vào nó.

## Stop if

Dừng sử dụng nếu các role không cho nhận thức tốt hơn mà chỉ đốt token vào prompt vô ích. Dừng phát triển chỉ khi mọi hướng đều là ngõ cụt; còn phương án thì vẫn làm tiếp.
