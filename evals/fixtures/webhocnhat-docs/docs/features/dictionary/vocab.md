---
serve-purpose: Tra từ vựng và xem chi tiết một từ; tìm bằng gì, hiện gì, đi đâu tiếp.
status: implemented
decided-by: chủ dự án
decided-on: 2026-10-10
updated-on: 2026-12-17
implementation: code sửa AC-4 trên nhánh docs/story chờ merge; không cờ riêng; không migration mới; chạy dev local và prod
verification: 2026-12-17; npm run lint (exit 0), npm test (389 pass, 53 file), npm run build (pass); AC-1..AC-14 met; local dev, jsdom
related-docs:
  - docs/features/dictionary/overview.md
  - docs/content.md
---

# Feature: Tra từ vựng

## Mục tiêu

Cho người học tìm một từ N5 để xem nghĩa và thu thập vào Kho. Người mới tra được bằng kana, romaji hoặc nghĩa tiếng Việt, không cần gõ kanji.

## Phạm vi

Trong phạm vi:

- Ô tra từ và lưới kết quả.
- Trang chi tiết một từ.

Ngoài phạm vi:

- Thu thập vào Kho. Hành vi thuộc spec Kho.
- Quiz và luyện tập.

## Tìm và danh sách

Một ô nhập nhận mặt chữ, cách đọc kana, romaji hoặc nghĩa tiếng Việt. Kết quả là lưới thẻ từ. Mỗi thẻ có bậc JLPT, loại từ, mặt chữ, cách đọc và nghĩa tiếng Việt. Gõ không khớp thì hiện dòng báo. Lưới chia 48 mục một trang, kèm cụm trang, thanh nổi và chuyển động nạp trang; cách bày chung ở `overview.md` (mục "Lưới: phân trang và điều khiển").

Tra chạy trên dữ liệu đã nạp sẵn trong bộ nhớ trình duyệt, nên mỗi phím gõ không gọi mạng. Lần mở app đầu tiên cần mạng để tải nội dung (`GET /api/content`); bản tải rồi được trình duyệt giữ lại và hỏi lại bằng `ETag`. App không có chế độ offline.

### Khớp và xếp hạng

Tra trên bốn trường: mặt chữ, cách đọc, romaji, nghĩa tiếng Việt.

- Khớp bỏ dấu tiếng Việt và không phân biệt hoa thường. Gõ `nha` ra `nhà`.
- Một mục khớp khi chuỗi nhập là chuỗi con của một trong bốn trường. Không dùng khớp mờ.
- Xếp theo mức khớp: bằng đúng cả trường, rồi bắt đầu bằng, rồi chứa. Trong cùng mức, xếp theo bậc JLPT (N5 trước), rồi theo thứ tự kana của mặt chữ.
- Ngưỡng và thứ tự là số chọn tay, chơi thử thấy nhiễu thì chỉnh.

## Chi tiết từ

Dùng bố cục chung của họ tra cứu (`overview.md`).

Cột trái, phần định danh:

- Mặt chữ lớn. Kèm `Cách viết khác` khi từ có nhiều cách viết; mỗi cách viết một dòng nhỏ nói cách dùng khác ở đâu.
- `Âm đọc`; cách đọc của từ, kèm `Cách đọc khác` khi có.
- `Loại từ`.
- `Tự / tha`; chỉ hiện khi mục là động từ: `tự`, `tha`, `tự tha`, hoặc `chưa xác định`. Người Việt dùng một động từ cho cả hai chiều nên chỗ này đáng nói.
- `Bậc`; bậc JLPT.

Cột phải:

- Nghĩa tiếng Việt. Kèm một dòng giải thích cách dùng khi cần phân biệt (`note`).
- Ví dụ; bộ chọn tầng dạng segmented badge (`Phổ thông` mặc định, `Nâng cao`) nằm cạnh nhãn khối. Mỗi câu có chip "ふ" mở/đóng trợ đọc của riêng câu đó: mở thì hiện furigana trên chữ kanji và tô nền từ đang xét, mặc định đóng, trạng thái chỉ nhớ trong lượt xem; đổi mục hay tải lại là reset. Từ đang xét tô nền hai phần: gốc lục, phần chia cam. Có hai kiểu tô; gạch chân (mặc định) và dải nền overlay; chọn trong cài đặt. Câu tiếng Nhật kèm nghĩa tiếng Việt. Câu có `note` hiện dòng nhỏ bên dưới: vì sao câu này có mặt hoặc lưu ý cách dùng. Tab chưa có câu hiện "chưa cập nhật".
- Dễ nhầm; từng từ dễ lẫn, mỗi từ kèm nhãn nói rõ lẫn vì cái gì: `khác nghĩa`, `khác ngữ cảnh`, `cặp tự / tha`, `cùng mặt chữ`. Mỗi từ là link theo `id` sang mục đích trong kho. Cặp tự/tha là chỗ người Việt hay lẫn nhất; mình dùng một động từ cho cả hai chiều.
- Chữ kanji có trong từ; lấy từ **cách viết chính** của từ, và từ mọi cách viết khác. Mỗi chữ là link sang mục chữ. Từ thuần kana thì hiện "không có kanji"; đây là sự thật về từ, không phải chỗ còn thiếu nội dung.

Foot: `Từ khác`; vài từ liên quan, bấm để mở.

## Luồng chính

1. Vào trạm Từ vựng.
2. Gõ mặt chữ, cách đọc, romaji hoặc nghĩa.
3. Bấm một thẻ để mở chi tiết.
4. Từ chi tiết, bấm chữ kanji, một từ dễ nhầm, hoặc một từ ở foot để đi tiếp.

## Acceptance criteria

| ID | Điều kiện | Cách kiểm |
| --- | --- | --- |
| `AC-1` | Tra bằng mặt chữ, cách đọc, romaji và nghĩa Việt đều ra mục đúng. | `frontend/src/features/dictionary/dictionaryData.test.ts` nhóm `searchVocab` (các test `tra được bằng mặt chữ`, cách đọc kana, romaji, nghĩa Việt, bỏ dấu; cần `.content/vocab.json`); `VocabularyPage.test.tsx` test gõ `gakkou` ra `学校`. |
| `AC-2` | Chi tiết từ hiện đủ mọi trường đã định nghĩa. Trường có khối nhưng rỗng hiện "chưa cập nhật"; cách viết khác ẩn khi không có, tự/tha hiện "chưa xác định" khi dữ liệu trống, từ thuần kana hiện "không có kanji". | `VocabularyDetailPage.tsx:108,118,136,148,180` dùng `<EmptyValue />` (`DictionaryDetail.tsx:57`); khối biến thể rỗng ẩn ở `:81,94`, tự/tha trống hiện `chưa xác định` ở `:113`, từ thuần kana hiện `không có kanji` ở `:202`; chưa có test giao diện. |
| `AC-3` | Khối "Ví dụ" có bộ chọn tầng dạng segmented badge, mặc định `Phổ thông`; đổi tầng thì danh sách đổi và trợ đọc reset. Tầng chưa có câu hiện "chưa cập nhật". | `frontend/src/features/dictionary/ExampleSentences.test.tsx` test "tầng phổ thông chỉ hiện câu phổ thông" và "bấm badge Nâng cao thì đổi sang câu nâng cao"; mặc định `Phổ thông` ở `VocabularyDetailPage.tsx:51`, reset trợ đọc ở `:145`; tầng trống ở `ExampleSentences.tsx:175`, chưa có test. |
| `AC-4` | Mỗi câu ví dụ có chip "ふ" bật/đóng trợ đọc của riêng câu đó, mặc định đóng. Mở thì cách đọc hiện trên chữ kanji và từ đang xét được tô nền. Lựa chọn chỉ nhớ trong lượt xem. | `frontend/src/features/dictionary/ExampleSentences.test.tsx` test "trợ đọc mặc định đóng, bấm chip ふ thì furigana hiện, bấm lại thì ẩn"; `VocabularyDetailPage.tsx:145` dùng key `${item.id}-${tier}` nên đổi mục hoặc đổi tầng thì state trợ đọc reset; chưa có test đổi mục. |
| `AC-5` | Từ đang xét được tô nền mọi lần xuất hiện trong câu. Phần gốc và phần chia của dạng chia khác màu nhau (gốc lục, chia cam). | `frontend/src/features/dictionary/ExampleSentences.test.tsx` test "trợ đọc đóng thì câu sạch; mở thì tô hai phần gốc và chia"; nguồn `ExampleSentences.tsx:44`, màu `theme.css:29`. |
| `AC-6` | Kiểu tô mặc định là gạch chân; đọc `localStorage['ganbarou.hit-style']` để đổi sang dải nền overlay. Màn Cài đặt chưa tồn tại nên chưa có lối đổi trong UI. | chưa có test; nguồn `ExampleSentences.tsx:24,32` đọc `localStorage['ganbarou.hit-style']`, mặc định `underline`; xem `vocab.md` mục Câu hỏi mở. |
| `AC-7` | Câu ví dụ có `note` hiện dòng nhỏ bên dưới câu, nói vì sao câu này có mặt hoặc lưu ý cách dùng. | `frontend/src/features/dictionary/ExampleSentences.test.tsx` test "note hiện dưới câu khi có"; nguồn `ExampleSentences.tsx:170`. |
| `AC-8` | "Chữ kanji có trong từ" lấy từ cách viết chính và mọi cách viết khác. | `frontend/src/features/dictionary/dictionaryData.test.ts` test "chữ kanji trong từ lấy từ cách viết chính, không lấy biến thể"; `content.test.ts` test "mọi chữ trong mọi cách viết đều có từ trong chỉ mục"; nguồn `dictionaryData.ts:227`. |
| `AC-9` | Bấm một chữ kanji mở đúng mục chữ. Bấm một từ dễ nhầm mở đúng mục từ. | chưa có test thao tác bấm; nguồn `VocabularyDetailPage.tsx:163` link từ dễ nhầm tới `/vocabulary/${id}`, `:188` link kanji tới `/kanji/${ch}`; `dictionaryData.test.ts` test "mọi từ dễ nhầm đều nối được về mục từ trong kho". |
| `AC-10` | Lưới chia 48 mục một trang; `?page` và `?q` nằm trên URL; F5, back/forward và link chia sẻ giữ đúng chỗ; đổi từ khoá thì về trang 1. | `frontend/src/features/dictionary/VocabularyPage.test.tsx` các test trang 48 thẻ, `?page`, `Back đưa về trang vừa xem`, `deep link ?page=2`, `gõ từ khoá ... về trang 1`, `deep link ?q`; chưa test forward và F5 thật. |
| `AC-11` | Cuộn qua hàng tool thì thanh nổi hiện; đổi trang được từ thanh nổi lẫn hàng tool; nút lùi và tiến khoá ở trang đầu và trang cuối. | `frontend/src/features/dictionary/DictionaryPagerBar.test.tsx` test "ở đầu trang thì ẩn (inert)", "cuộn quá 80px thì hiện...", "đổi trang được từ thanh nổi"; `DictionaryPager.test.tsx` test nút Trang trước/Sau và khoá ở biên. |
| `AC-12` | Đổi trang về thẳng đầu trang; khung xương hiện trước rồi card vào theo lô; `prefers-reduced-motion` bỏ hiệu ứng. | `frontend/src/features/dictionary/VocabularyPage.test.tsx` test bấm Trang sau kiểm `window.scrollTo(0, 0)`; `DictionaryGrid.test.tsx` test khung xương, lô 10 đầu, đổi trang nạp lại, `prefers-reduced-motion: hiện thẳng`. |
| `AC-13` | Nội dung nạp một lần từ `GET /api/content`; app cần mạng để tải nội dung và không có chế độ offline. | `backend/src/test/java/com/ganbarou/content/ContentEndpointIntegrationTest.java` test `isPublic` và `servesItemsWithEtagAndAnswersNotModified`; `frontend/src/features/dictionary/refreshContent.test.ts` test `keeps the list when the server answers 304`; chưa có test frontend chỉ gọi một lần. |
| `AC-14` | Từ chưa có điểm thông thạo vẫn xem được. | chưa có test trên trang chi tiết; nguồn `VocabularyDetailPage.tsx:54` chỉ chặn khi không có mục, không đọc điểm thông thạo. |

## Câu hỏi mở

- Nút thu thập vào Kho đặt ở đâu, chốt ở spec Kho.
- Chỗ đổi kiểu tô: màn Cài đặt chưa tồn tại; tạm lưu cục bộ, mặc định gạch chân. Khi mở feature Cài đặt thì nâng thành lựa chọn chính thức.
