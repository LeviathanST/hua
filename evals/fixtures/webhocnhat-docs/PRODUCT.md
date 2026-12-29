# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Người Việt học tiếng Nhật, chủ yếu tự học ngoài lớp: phần lớn bắt đầu từ con số không, một phần đã có nền cơ bản và cần luyện mỗi ngày. Động cơ chính là công việc (kỹ sư, BrSE, lao động), du học, hoặc sở thích.

Người tạo nội dung: tự thiết kế nội dung học (bộ, bài đọc, quiz, challenge) cho mình hoặc để chia sẻ cho người khác. Kiểu người phổ biến nhất là vừa học vừa tạo — tạo nội dung cũng là một cách luyện tập.

## Product Purpose

Nền tảng học tiếng Nhật cho người Việt, thiết kế để việc học diễn ra như một trò chơi sưu tầm. Vòng lặp lõi: **Khám phá → Thu thập → Luyện tập → Thành thạo**; mọi hoạt động đều đổ về vòng lặp này. Khái niệm trung tâm là kho cá nhân: các mục đã thu thập (chữ cái, từ vựng, kanji), điểm thông thạo, streak và thành tích.

Thành công nghĩa là: người học tự nguyện quay lại mỗi ngày — cảm giác "phải học" được thay bằng cảm giác chơi và sưu tầm; tiến bộ đo được ở cấp từng mục, không phải cấp bài học hay chương; nội dung học do người dùng dẫn dắt và tạo được trong vài phút.

## Positioning

Các công cụ hiện có (Mazii, Riki, Migii) mạnh về từ điển và luyện thi nhưng nặng tính học thuật — người học phải tự tạo động lực quay lại, và việc học bị đóng khung như nghĩa vụ. Ganbarou thay khung đó bằng sưu tầm: không tồn tại khái niệm "bài học" hay "khóa học". Nội dung do người dùng tạo hoặc sinh từ chính kho cá nhân từng người; AI hỗ trợ soạn nhưng người tạo duyệt trước khi chia sẻ.

Không nhắm tới: mạng xã hội, hệ thống quản lý lớp học (điểm danh, thời khóa biểu, chat).

## Operating Context

- Học diễn ra ngoài lớp, tự túc, cần duy trì đều đặn mỗi ngày để không rơi mất. Tài liệu học ở lớp cần mang về luyện tại nhà và chia sẻ cho nhóm cùng học.
- Thiết bị: điện thoại và máy tính ngang nhau — cả hai phải dùng tốt, không có thiết bị chính (chốt 07/10/2026).
- Nhiều người dùng chung một nền tảng; mỗi người có kho, tiến độ và trải nghiệm riêng.
- Domain tạm: heyganba.site.

## Capabilities and Constraints

- Phase 0 — đã có trong repo: monorepo (backend Spring Boot, frontend React), Docker Compose cho dev local (Postgres), đăng nhập email/mật khẩu (JWT trong cookie HttpOnly), dữ liệu gắn `user_id` từ đầu, Flyway baseline, design system ink-on-paper áp vào frontend.
- MVP = Phase 0 + Phase 1: tự học hiragana/katakana mỗi ngày trên web — bảng chữ theo điểm thông thạo, luyện gõ kiểu type-kana, luyện viết canvas, bậc thông thạo, streak.
- Sau MVP: từ vựng + Kho + từ điển (Phase 2), kanji thông thạo N5 (Phase 3), mascot dẫn đường cho người mới (Phase 4), sinh bài đọc từ chính kho cá nhân (Phase 5), bộ nội dung và chia sẻ (Phase 6).
- Nguyên tắc bất biến: **một hệ điểm duy nhất** — điểm thông thạo từng mục là xương sống gamification, điều khiển ôn tập, độ khó nội dung sinh ra, thành tích; không thêm điểm, tiền tệ hay năng lượng song song. Mọi người dùng bình đẳng cùng quyền và cùng giao diện. Tiến độ luôn gắn một người dùng cụ thể. Nội dung AI sinh phải được người tạo duyệt trước khi chia sẻ.
- Phát triển khoảng 1 ngày công mỗi tuần; mỗi phase phải dùng được ngay khi xong; hạ tầng tự host bằng Docker Compose trên một máy tự quản.
- Dữ liệu mở: từ vựng JMdict, kanji KANJIDIC2, nét viết KanjiVG, câu ví dụ Tatoeba, audio qua TTS — giữ attribution theo giấy phép.
- Chưa quyết (ghi nhận, không tự chốt): nguồn nghĩa tiếng Việt cho từ vựng (JMdict không có sẵn); nhà cung cấp LLM cho sinh nội dung (ưu tiên free tier) và cơ chế kiểm tra chất lượng đầu ra; cơ chế đăng nhập khi mở rộng nhiều người (trước mắt một người dùng); domain chính thức.

## Brand Commitments

- Tên sản phẩm: Ganbarou. Giao diện tiếng Việt cho người Việt; nội dung học là tiếng Nhật.
- Ngôn ngữ sản phẩm xóa nhòa chữ "học": không dùng "bài học", "khóa học", "chương trình"; ngôn ngữ xoay quanh sưu tầm, luyện tập và thành thạo.
- Domain chính thức chưa chốt; trước mắt dùng heyganba.site.

## Evidence on Hand

- Tài liệu nghiệp vụ (repo root): `docs/introduction.md`, `docs/roadmap.md`. Kiến trúc kỹ thuật: `frontend/docs/architecture.md`, `backend/docs/architecture.md`.
- Nguồn nội dung mở có giấy phép: JMdict, KANJIDIC2, KanjiVG, Tatoeba, TTS.
- Chưa có: người dùng thật (chỉ chủ dự án, chốt 07/10/2026), testimonial, số liệu, nội dung học do người dùng tạo, bằng chứng hiệu quả học tập. Công việc sau không được bịa những thứ này.

## Product Principles

1. **Học như sưu tầm.** Mọi tính năng đổ về vòng lặp Khám phá → Thu thập → Luyện tập → Thành thạo; không bài học, không khóa học.
2. **Một hệ điểm duy nhất.** Điểm thông thạo từng mục là xương sống; không hệ điểm song song.
3. **Nội dung do người dùng dẫn dắt.** Ai cũng tạo và chia sẻ được, tạo trong vài phút; AI hỗ trợ nhưng người tạo duyệt trước.
4. **Mỗi ngày có lý do mở web.** Ôn đến hạn, nhiệm vụ, hoặc thu thập mục mới.
5. **Tiến độ thuộc về từng người.** Người dùng bình đẳng; kho và tiến độ gắn một user cụ thể.

## Accessibility & Inclusion

- Thao tác bàn phím là ưu tiên đã chốt (07/10/2026): phiên học và quiz phải dùng được hoàn toàn bằng bàn phím.
- Chưa chốt chuẩn khả năng truy cập hình thức (WCAG hay khác) — ghi nhận là chưa quyết.
