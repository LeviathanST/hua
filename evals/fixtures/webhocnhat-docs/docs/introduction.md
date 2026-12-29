---
serve-purpose: Sản phẩm là gì, vì sao tồn tại, cho ai và định hướng chức năng.
---

# Introduction

## Overview

**Ganbarou** là nền tảng học tiếng Nhật cho người Việt, được thiết kế để việc học diễn ra như một trò chơi sưu tầm. Người học khám phá bảng chữ cái, từ vựng và kanji, thu thập chúng vào kho cá nhân, luyện tập để nâng điểm thông thạo của từng mục.

Vòng lặp lõi của nền tảng là **Khám phá → Thu thập → Luyện tập → Thành thạo**. Mọi hoạt động đều đổ về vòng lặp này. Không tồn tại khái niệm "bài học" hay "khóa học".

Khái niệm trung tâm của nền tảng là **kho cá nhân**: nơi chứa toàn bộ số liệu học tập của người học, gồm các mục đã thu thập (chữ cái, từ vựng, kanji), điểm thông thạo, streak và thành tích.

Nội dung học có nhiều dạng khác nhau: bộ, bài đọc, và thử thách. Thử thách là một trò luyện ngắn do người tạo thiết kế, gồm quiz, nghe, viết và các dạng khác; chi tiết ở `docs/features/challenges/overview.md`. Mỗi nội dung là một bản đồ luyện tập ghép từ các thử thách đó. Người dùng tạo nội dung và chia sẻ cho nhau. Nội dung cũng có thể được sinh ra từ chính kho cá nhân của mỗi người. Nền tảng lo lưu trữ, chia sẻ, chấm bài và ghi tiến độ.

## Context

Người Việt học tiếng Nhật ngày càng đông, phần lớn vì nhu cầu công việc (kỹ sư, BrSE, lao động) và du học. Việc học chủ yếu diễn ra ngoài lớp học, tự túc, và cần duy trì đều đặn mỗi ngày để không rơi mất.

Các công cụ hiện có như Mazii, Riki, Migii mạnh về từ điển và luyện thi nhưng nặng tính học thuật. Người học phải tự tạo động lực quay lại, trong khi việc học bị đóng khung như một nghĩa vụ.

Lớp học tiếng Nhật truyền thống khô khan và bị giới hạn bởi thời gian lên lớp. Người học cần môi trường va chạm với tiếng Nhật nhiều hơn những gì một buổi học cung cấp được. Tài liệu học ở lớp không có công cụ để mang về luyện lại tại nhà hoặc chia sẻ cho nhóm cùng học.

## Target

- **Người học**: muốn học tiếng Nhật cho công việc, du học hoặc sở thích. Phần lớn bắt đầu từ con số không, một phần đã có nền cơ bản và cần luyện tập mỗi ngày.
- **Người tạo nội dung**: muốn thiết kế nội dung học tiếng Nhật (bộ, bài đọc, thử thách) cho chính mình hoặc để chia sẻ cho người khác.
- **Cả hai**: vừa học vừa tạo nội dung. Tạo nội dung cũng là một cách luyện tập, nên đây là kiểu người phổ biến nhất.

## Goals

- Người học tự nguyện quay lại nền tảng mỗi ngày. Cảm giác "phải học" được thay bằng cảm giác chơi và sưu tầm.
- Tiến bộ đo được ở cấp từng mục (từng chữ cái, từ vựng, kanji), không phải cấp bài học hay chương.
- Nội dung học do người dùng dẫn dắt, không theo một lộ trình đóng. Ai cũng tạo được nội dung học (bộ, bài đọc, thử thách) và chia sẻ cho người khác.
- Tạo nội dung học chỉ mất vài phút. AI hỗ trợ sinh bài đọc và thử thách từ chất liệu đưa vào, người tạo duyệt trước khi chia sẻ.
- Nhiều người dùng chung một nền tảng, mỗi người có kho, tiến độ và trải nghiệm riêng.

Nền tảng không nhắm tới: mạng xã hội, hệ thống quản lý lớp học (điểm danh, thời khóa biểu, chat).

## Functional Development Orientation

Các nguyên tắc dưới đây định hướng mọi quyết định về chức năng và trải nghiệm.

- **Xóa nhòa chữ "học"**: giao diện không dùng "bài học", "khóa học", "chương trình". Ngôn ngữ xoay quanh sưu tầm, luyện tập và thành thạo.
- **Một hệ điểm duy nhất là xương sống**: gamification là cơ chế chính, không phải phần trang trí. Điểm thông thạo của từng mục (chữ cái, từ vựng, kanji) thể hiện thành tích, quyết định mục nào cần ôn theo lịch spaced repetition, điều chỉnh độ khó của nội dung sinh ra. Mọi lớp sưu tầm, mục tiêu, streak và thành tựu xây quanh hệ điểm này. Không thêm điểm, tiền tệ hay năng lượng song song.
- **Người dùng bình đẳng**: mọi người dùng có cùng quyền và cùng một giao diện, ai cũng có thể tạo nội dung, học và chia sẻ. Tiến độ luôn gắn với một người dùng cụ thể.
- **Nội dung đa dạng**: nội dung có nhiều dạng (bộ, bài đọc, thử thách), do người dùng tạo hoặc sinh từ kho cá nhân. Nội dung AI sinh phải được người tạo duyệt trước khi chia sẻ.
- **Nền tảng dữ liệu mở**: từ vựng từ JMdict, kanji từ KANJIDIC2, nét viết từ KanjiVG, câu ví dụ từ Tatoeba, phần thiếu do AI sinh, audio qua TTS. Giữ attribution theo giấy phép.

## Thú nhận

Chúng tôi không đua nội dung. Từ điển và dữ liệu tiếng Nhật là thứ có sẵn; Mazii, Riki đã làm rất tốt phần đó. Ganbarou không thắng ở chỗ ấy.

Nói trước cho rõ: nội dung ở đây sẽ thiếu. Có thể chưa đủ từ, chưa hết kanji, nghĩa tiếng Việt có chỗ sai. Chúng tôi không giấu điều đó.

Phần lớn nội dung mới do AI sinh: nghĩa tiếng Việt, câu ví dụ, và vài thứ khác, dựng trên nền dữ liệu mở. Nó có thể sai. Chúng tôi nói trước, và sửa dần khi phát hiện.

Bù lại, chúng tôi tìm và bổ sung nội dung liên tục, cố gắng đầy đủ nhất có thể. Nhưng không hứa "đầy đủ" như một tính năng.

**Mục tiêu của nền tảng** là dựng một môi trường để người học tiếng Nhật va chạm với nó mỗi ngày, và luôn biết mình nên làm gì tiếp, theo vòng lặp Khám phá → Thu thập → Luyện tập → Thành thạo.
