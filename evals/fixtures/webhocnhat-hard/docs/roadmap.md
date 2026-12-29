---
serve-purpose: Thứ tự các phase, phạm vi từng phase và tiêu chí thoát.
---

# Roadmap

## Bối cảnh lập kế hoạch

- Nhịp độ: khoảng 1 ngày công mỗi tuần.
- Mỗi phase phải dùng được ngay khi xong, không chờ phase sau.
- Hạ tầng tự host bằng Docker Compose trên một máy tự quản.
- Ước lượng ngày công là con số thô, dùng để xếp thứ tự chứ không phải cam kết.

## Tổng quan

| Phase | Nội dung | Dùng được nghĩa là | Ước lượng |
| --- | --- | --- | --- |
| 0 | Hạ tầng và nền móng | Chạy local, đăng nhập được | 2-4 ngày |
| 1 | Kana (MVP) | Tự học hiragana và katakana mỗi ngày trên web | 8-12 ngày |
| 2 | Từ vựng, từ điển và Kho | Thu thập, luyện từ vựng, tra cứu từ và kanji | 6-10 ngày |
| 3 | Kanji (thông thạo) | Thu thập và luyện kanji N5 như từ vựng | 8-12 ngày |
| 4 | Mascot và dẫn đường | Người mới tự biết mình phải làm gì | chưa chốt |
| 5 | Sinh bài đọc | Đọc bài sinh từ chính vốn từ của mình | 15-30 ngày |
| 6 | Bộ và chia sẻ | Tạo bộ nội dung và chia sẻ cho người khác học | 10-20 ngày |

**MVP = Phase 0 + Phase 1.**

## Phase 0: Hạ tầng và nền móng

- [x] Khung dự án monorepo: backend Spring Boot, frontend React.
- [x] Docker + Docker Compose cho môi trường dev local (Postgres).
- [x] Design system: tái sử dụng bộ thiết kế đã có (màu, typography, token) qua agent skill Impeccable.
- [x] Tài khoản đăng nhập cơ bản. Dữ liệu gắn `user_id` từ đầu.
- [x] Migration cơ sở dữ liệu (Flyway).

Deploy chạy bằng Docker Compose trên máy tự host, ngoài thứ tự phase (`infra.md`).

Tiêu chí thoát: `docker compose up` cho hạ tầng dev, chạy local cả frontend lẫn backend, đăng nhập, tạo được bản ghi thuộc một người dùng.

## Phase 1: Kana (MVP)

Phạm vi chữ: gojūon, dakuon, handakuon, yōon.

- [x] Bảng chữ: lưới hiragana và katakana, hiển thị trạng thái theo điểm thông thạo.
- [x] Luyện gõ: hiện chữ, gõ romaji kiểu type-kana.
- [x] Luyện viết: canvas tô theo nét, dữ liệu KanjiVG, shadow bật tắt.
- [x] Điểm thông thạo: tăng khi luyện đúng, giảm dần theo thời gian.
- [x] Bậc thông thạo hữu hình: Mới, Quen, Nhớ, Vững, Thuần thục. Lên bậc có hiệu ứng.
- [x] Bộ sưu tập: tiến độ theo script (104 chữ mỗi bộ) và chuỗi mốc thành tích.
- [x] Streak: chuỗi ngày học.
- [x] Hàng đợi ôn tập kana: hàng kế tiếp + hàng đã học; xem `features/kana/review-queue.md`.

Ghi chú: luyện nghe không làm riêng cho kana; nằm trong quiz từ vựng/kanji (Phase 2–3).

Tiêu chí thoát:
- Chủ dự án tự học hết kana trên web, không cần công cụ khác.
- Một người chưa biết gì dùng thử và hoàn thành vài phiên đầu mà không cần hướng dẫn. (Chưa đạt; đây là đích của Phase 4.)

## Phase 2: Từ vựng và Kho

- [x] Từ điển: tra cứu theo kanji, romaji, nghĩa.
- [x] Chi tiết kanji: âm đọc, nghĩa, bộ thủ, nét vẽ, âm Hán-Việt. Dạng tra cứu thuần, chưa gắn thông thạo.
- [x] Kho: thu thập từ vào kho cá nhân. Mỗi từ có điểm thông thạo riêng - `features/inventory.md`.
- [ ] Quiz: nhìn chữ Nhật chọn nghĩa, nghe chọn chữ, gõ romaji.
- [ ] Hàng đợi ôn tập gộp: chọn loại nội dung (kana theo hàng, từ vựng, ngữ pháp, kanji, theo bộ) và màn `Dashboard`. Mỗi loại nội dung có luật riêng trong spec của nó; kana ở `features/kana/review-queue.md`.
- [x] Cấp độ tổng: EXP tích luỹ từ câu trả lời đúng (kana theo báo cáo kết thúc phiên, từ vựng theo từng câu), cấp suy từ EXP ở `docs/features/collection.md`.
- [ ] Nhiệm vụ hàng ngày: 3 việc xoay vòng mỗi ngày.
- [ ] Bổ sung nội dung: nút báo sai trong màn chi tiết (ghi chú kèm, trạng thái "đã kiểm, không sai" để câu đã rà không bị báo lại), và cơ chế ghi nhận khoảng trống để chủ động cập nhật từ vựng, kanji.
- [x] Khu quản trị: chỉnh tham số điểm thông thạo và xem số liệu vận hành, không phải deploy; xem `features/admin.md`. Là chức năng nền tảng, làm cùng Phase 2.

Tiêu chí thoát: mỗi ngày có ít nhất một lý do mở web, gồm ôn đến hạn, nhiệm vụ, hoặc thu thập từ mới.

Câu hỏi mở: nguồn nghĩa tiếng Việt cho từ vựng (JMdict không có sẵn tiếng Việt).

## Phase 3: Kanji (thông thạo)

- [ ] Kanji được thu thập vào kho như từ vựng.
- [ ] Nội dung bắt đầu từ kanji N5, kèm 214 bộ thủ.
- [ ] Luyện viết tái sử dụng canvas của Phase 1, dữ liệu KanjiVG.
- [ ] Mnemonic: tự viết hoặc AI gợi ý bản nháp, người dùng duyệt trước khi lưu.

Ghi chú: phần tra cứu kanji đã làm ở Phase 2. Phase này tái sử dụng hạ tầng Kho, nên chỉ còn phần thông thạo và luyện tập.

Tiêu chí thoát: học kanji N5 theo cùng vòng lặp thu thập, luyện tập, thành thạo như từ vựng.

## Phase 4: Mascot và dẫn đường

Một nhân vật sống trong web, chịu trách nhiệm hướng dẫn và điều hướng người mới như một người bạn: chỉ việc cần làm, chỉ chỗ cần tới, nhắc khi lạc.

Đặt ở đây vì chức năng chỉ phát huy khi đã có đủ thứ để dẫn. Hết kana, có từ vựng và kanji thì mới có đường để chỉ. Dẫn người mới đi vòng quanh một sản phẩm gần rỗng thì không giúp được gì.

- [ ] Mascot có mặt ở các trạm, biết người dùng đang ở đâu và nên làm gì tiếp.
- [ ] Hướng dẫn lượt học đầu tiên mà không cần đọc tài liệu.
- [ ] Điều hướng: chỉ tới trạm còn thiếu, không chỉ liệt kê menu.

Tiêu chí thoát: chưa chốt; chốt khi làm tới. Đích đã biết là tiêu chí thoát thứ hai của Phase 1: người chưa biết gì hoàn thành vài phiên đầu mà không cần hướng dẫn.

## Phase 5: Sinh bài đọc

- [ ] Sinh bài đọc từ chính kho của người học: chỉ dùng từ đã thu thập, độ khó theo điểm thông thạo.
- [ ] Kèm furigana, audio, và câu hỏi đọc hiểu.
- [ ] Kiểm tra đầu ra tự động trước khi hiển thị.

Tiêu chí thoát: người học đọc bài sinh ra hiểu được mà không cần tra từ ngoài.

Câu hỏi mở: nhà cung cấp LLM (ưu tiên free tier) và cơ chế kiểm tra chất lượng đầu ra.

## Phase 6: Bộ và chia sẻ

Spec đợt đầu: `docs/features/sets.md` (Chủ đề chỉ từ vựng: tự tìm từ gom vào Chủ đề, chia sẻ bằng link, lưu kèm thêm mọi mục còn thiếu vào kho rồi học, catalog Chủ đề chính thức; ngữ pháp/mẫu câu, AI sinh và lớp học để spec sau).

- [x] Chủ đề từ vựng: tự tìm và lọc từ trên kho nội dung, gom vào Chủ đề, lưu kèm thêm mọi mục còn thiếu vào kho, chọn Chủ đề làm nguồn luyện tập, chia sẻ bằng link; xem `features/sets.md`.
- [x] Chủ đề chính thức: cờ `official`, catalog tab `Có sẵn`, cụm thành viên ở chi tiết, admin sửa và người học lưu kèm thêm kho; xem `features/sets.md`.
- [ ] Người dùng tạo bộ nội dung nhiều loại: ngữ pháp, bài đọc, quiz (từ vựng đã có).
- [ ] Chủ đề chính thức theo buổi học: thêm mẫu câu/ngữ pháp (ví dụ `Watashi wa … desu.`) cạnh từ vựng, kèm trang chi tiết mẫu câu và trò luyện cho mẫu câu. Hiện tại Chủ đề chính thức mới chứa từ vựng.
- [ ] AI sinh nội dung từ chất liệu đưa vào, người tạo duyệt trước khi chia sẻ.
- [ ] Chia sẻ bộ cho nhóm học và lớp học. Tiến độ mỗi người độc lập.
- [ ] Mọi nội dung học được đều đổ về kho và hệ điểm thông thạo.

Tiêu chí thoát: một nhóm hoặc lớp dùng chung bộ nội dung mà không cần thao tác quản lý nào.

## Advanced (non-MVP)

- [ ] Challenge như một dạng nội dung: sprint gõ nhanh, sinh tồn, nghe chớp nhoáng.
- [ ] Mục tiêu cá nhân: tự đặt mục tiêu tuần, hệ thống theo dõi.
- [ ] Game feel nâng cao: âm thanh, animation, combo.
- [ ] Vườn 3D thay cho chế độ isometric của khối Nhịp học; xem `features/garden.md`.
- [ ] Pet: thu thập và chăm sóc; xem `features/pet.md`. Pet xuất hiện khi khám phá, thu phục bằng challenge, chăm mỗi ngày để tăng thiện cảm. Chưa chốt: quan hệ với mascot Phase 4, ngoại lệ cho "độ hiếm" và "điểm song song", và cách chống gian lận.
- [ ] Chi tiết chữ: khối "Gốc Hán": nghĩa gốc của chữ trong tiếng Hán và nhánh nghĩa tiếng Nhật (ví dụ 本: gốc "nguồn, rễ", tiếng Nhật phát triển thành "sách"). AI sinh, cần duyệt. Chưa có nguồn mở cho từ nguyên.
- [ ] Bí kíp: bài ngắn viết như blog, mỗi bài một khái niệm người mới không biết (tự/tha, nhóm động từ, trợ từ, trợ số từ…), đọc 2–3 phút. Mục từ/chữ liên quan link sang bài tương ứng, để bài không nằm riêng một khu không ai tới. AI soạn nháp, người duyệt; đây là loại nội dung mới, văn xuôi, không phải dữ liệu, nên ghi vào `content.md` khi làm. Không thành giáo trình: không theo bài tuần tự, không bài tập. Hiện app chỉ có hai chế độ là ôn tập và tra cứu, cả hai đều giả định người học đã biết khái niệm.
- [ ] Trọng âm (pitch accent) và cách đọc số 4/7 (よん・よ, なな・しち). Chưa có nguồn mở cho trọng âm; chưa chốt có đưa vào hay không.

Ghi chú: game feel mức tối thiểu (âm thanh, điểm nhảy, ăn mừng lên bậc) làm ngay trong phase tương ứng, không dồn tới cuối.

## Quyết định treo

- Nguồn nghĩa tiếng Việt cho từ vựng.
- Nhà cung cấp LLM cho sinh nội dung.
- Cơ chế đăng nhập (một người dùng trước, mở rộng sau).
