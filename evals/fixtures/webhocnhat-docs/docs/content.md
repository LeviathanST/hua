---
serve-purpose: Nguồn, giấy phép, cách sinh và hình hài của nội dung học dùng chung cho từ vựng và kanji.
related-docs:
  - docs/introduction.md
  - docs/roadmap.md
  - docs/features/mastery.md
---

# Nguồn và mô hình nội dung

## Mục tiêu

Nội dung học lấy từ đâu, dưới giấy phép nào, được sinh và bổ sung thế nào, và có hình hài ra sao. Đây là nguồn sự thật chung để mọi spec chức năng dựng lên — từ điển, chi tiết kanji, Kho, quiz — thay vì mỗi nơi tự định nghĩa lại.

## Nguyên tắc

Có nguồn phù hợp thì dùng nguồn. Chỉ sinh bằng AI khi không tìm được nguồn nào đáp ứng nhu cầu. Nội dung AI sinh luôn được ghi rõ và cần người duyệt. Điều này khớp với mục Thú nhận ở `introduction.md`.

## Phạm vi

Trong phạm vi:

- Nguồn dữ liệu gốc cho từ vựng N5, kanji, nét vẽ, câu ví dụ và âm thanh.
- Giấy phép của từng nguồn và nghĩa vụ đi kèm.
- Quy trình sinh phần nội dung chưa có nguồn — nghĩa tiếng Việt, câu ví dụ, từ dễ nhầm.
- Hình hài dữ liệu của một mục nội dung.
- Scheme `item_id`.
- Cơ chế ghi nhận khoảng trống và bổ sung nội dung.

Ngoài phạm vi:

- Giao diện. Popup hay trang riêng cho chi tiết thuộc spec chức năng.
- Nội dung do người dùng tạo, kiểm duyệt nội dung, bộ và chia sẻ. Để phase sau.
- Ngữ pháp.
- Kanji thông thạo. Để Phase 3.
- Endpoint và code.

## Nguồn dữ liệu

| Nguồn | Dữ liệu | Giấy phép | Thương mại | Share-alike |
| --- | --- | --- | --- | --- |
| JMdict | từ, cách đọc, nghĩa tiếng Anh, đánh dấu tần suất | CC BY-SA 4.0 | Được | Có |
| JmdictFurigana | furigana theo từ | CC BY-SA 4.0 | Được | Có |
| KANJIDIC2 | kanji, âm on và kun, nghĩa tiếng Anh, bộ thủ, số nét | CC BY-SA 4.0 | Được | Có |
| KanjiVG | nét vẽ | CC BY-SA 3.0 | Được | Có |
| open-anki-jlpt-decks | tập từ N5, mặt chữ và cách đọc | MIT | Được | Không |
| Tatoeba | câu ví dụ, cặp Nhật–Việt | CC BY 2.0 FR | Được | Không |
| edge-tts | âm thanh | — | — | — |

JMdict và KANJIDIC2 do EDRDG phát hành. JmdictFurigana dẫn xuất từ JMdict, gắn cách đọc vào từng chữ trong từ. Danh sách N5 gốc từ tanos.co.uk (Jonathan Waller, CC BY); bậc N4–N1 của các mục bù lấy từ bộ tanos qua bản chuyển JSON của Bluskyo/JLPT_Vocabulary (MIT). Mục không có trong bộ này tra bổ sung qua agy + jisho, nguồn lưu ở `frontend/scripts/data/jlpt-research.json`.

### Tải nguồn về

Nguồn tải về cache ở `frontend/scripts/content/.cache/` (không commit). Riêng danh sách N5 thì vendor sẵn ở `frontend/scripts/data/n5-source.csv` để pipeline không phụ thuộc mạng.

| Nguồn | URL |
| --- | --- |
| JMdict | `https://www.edrdg.org/pub/Nihongo/JMdict_e.gz` |
| JmdictFurigana | `https://github.com/Doublevil/JmdictFurigana/releases/latest` |
| KANJIDIC2 | `https://www.edrdg.org/pub/Nihongo/kanjidic2.xml.gz` |
| KanjiVG | `https://raw.githubusercontent.com/KanjiVG/kanjivg/master/kanji/<mã hex>.svg` |
| Unihan (đối chiếu âm Hán-Việt) | `https://www.unicode.org/Public/UCD/latest/ucd/Unihan.zip` |
| open-anki-jlpt-decks, danh sách N5 | `https://raw.githubusercontent.com/jamsinclair/open-anki-jlpt-decks/main/src/n5.csv` |
| Tatoeba, câu Nhật | `https://downloads.tatoeba.org/exports/per_language/jpn/jpn_sentences.tsv.bz2` |
| Tatoeba, câu Việt | `https://downloads.tatoeba.org/exports/per_language/vie/vie_sentences.tsv.bz2` |
| Tatoeba, liên kết câu | `https://downloads.tatoeba.org/exports/links.tar.bz2` |

### Thêm nguồn mới

Pipeline nối với nguồn qua **file trung gian**, không qua định dạng gốc. Mỗi nguồn có một adapter đọc định dạng của nó rồi ghi ra cùng một bản ghi (`out/vocab.base.json` cho từ, `out/kanji.base.json` cho chữ). Mọi bước sau — ghép nghĩa Việt, khớp âm đọc, dựng chỉ mục, câu ví dụ — không đổi khi thêm nguồn.

Ba điều kiện để thêm một nguồn:

- **Sinh đúng `item_id`.** Nguồn mới cho cùng một từ phải ra cùng khoá `v-<mặt chữ chính>-<cách đọc chính>`, nếu không sẽ thành hai mục cho một từ. Đây chính là lý do scheme `item_id` chốt trước khi có dữ liệu.
- **Có luật khi hai nguồn trùng.** Hiện pipeline đọc một bản nền. Thêm nguồn thứ hai thì phải chốt nguồn nào thắng, hoặc ưu tiên theo từng trường.
- **Dùng nguồn cho việc nó giỏi.** Danh sách N5 chỉ dùng để chọn tập từ, nghĩa tiếng Anh vẫn lấy từ JMdict. Nguồn mới theo cùng nguyên tắc, không lấy hết mọi trường.

Hàm chuẩn hoá `item_id` dùng chung cho mọi adapter, không chép lại ở từng nguồn.

## Nghĩa vụ giấy phép

- Màn "Nguồn" ghi attribution cho JMdict, JmdictFurigana, KANJIDIC2, KanjiVG, open-anki-jlpt-decks và Tatoeba.
- Dữ liệu phái sinh từ nguồn CC BY-SA giữ nguyên CC BY-SA. Code của nền tảng thì không.
- Không claim bản quyền trên dữ liệu của nguồn.
- EDRDG yêu cầu cập nhật dữ liệu định kỳ theo bản mới nhất.

## Phạm vi nội dung

### Từ vựng

Tập từ N5 gốc lấy từ danh sách open-anki-jlpt-decks, 718 mục (kho hiện tại nhiều hơn vì có các bậc khác). Mặt chữ và cách đọc dùng từ danh sách. Nghĩa tiếng Anh lấy từ JMdict, không lấy nghĩa của danh sách.

### Kanji

Các chữ có trong 718 mục từ đó, 450 chữ, không chỉ 103 chữ N5. Nhờ vậy mọi chữ người học gặp trong từ đều tra được, không có link chết. Chữ không mang bậc 4 của KANJIDIC2 thì `jlpt` để rỗng.

### Bộ thủ

Chỉ gồm bộ của các chữ đã có, chưa đủ 214 bộ.

JLPT không công bố danh sách chính thức từ 2010. Các con số trên là số dùng được, không phải chân lý.

## Cụm nội dung

Nội dung được sinh, duyệt và ship theo **cụm**. Một cụm là một tập mục khai trong manifest, không phải một đơn vị hiển thị — người dùng thấy một kho liền, không thấy ranh giới cụm. Đơn vị chia nhỏ vì duyệt: một file duyệt phải đọc hết trong một buổi, mặc định 100 mục một cụm, con số cấu hình được theo cụm.

Cụm chia theo bậc JLPT. Cụm chủ đề — kaiwa, doanh nghiệp — nằm trong kế hoạch, chưa làm; khi làm thì chỉ chọn trên kho đã có, không tạo mục mới và không sửa trường của mục.

Một mục thuộc **đúng một** cụm JLPT. Hai cụm cùng chứa một `item_id` là lỗi, không phải ca để gộp: gộp im lặng để cụm sau ghi đè cụm trước, và người duyệt từng cụm sẽ không thấy ca đó.

Chi tiết manifest, trần mục, trạng thái và luật va chạm ở `frontend/docs/content-pipeline.md` §2.

## Sinh nội dung

Mỗi trường của một mục đến từ một nguồn, hoặc do AI sinh. Trường nào AI sinh phải được ghi rõ.

- **Nghĩa tiếng Việt.** Sinh từ sense tiếng Anh của JMdict. Không nguồn mở nào có sẵn nghĩa tiếng Việt.
- **Nghĩa tiếng Anh.** Giữ nguyên từ JMdict. Đây là bản gốc của nguồn có giấy phép và là cái neo để duyệt bản dịch. Không hiện trên giao diện.
- **Giải thích cách dùng.** Một dòng ngắn. Viết khi nghĩa tiếng Việt chưa đủ: từ dễ nhầm thì nói khác ở đâu, phụ tố và trợ từ thì nói gắn vào đâu. Nghĩa đã rõ thì không viết gì.
- **Câu ví dụ.** Hai mức. Mặc định mỗi mục 2 câu phổ thông và 2 câu nâng cao, mục có `confusables` hoặc `note` để phân biệt được thêm, tối đa 3 câu mỗi mức. Mức phổ thông chọn theo **độ dễ đọc** — câu rất ngắn (ưu tiên ≤ 10 ký tự, nới dần khi từ quá ít câu) và từ ngữ thông dụng: ưu tiên từ có trong kho hoặc có nhãn tần suất của JMdict (`ichi1`, `news1`, `nf01`–`nf48`), tránh từ hiếm và từ phức tạp. Câu dài để dành cho mức nâng cao. Mục mà corpus không có câu nào ≤ 10 ký tự với từ ngữ thông dụng thì agy soi lại các câu ngắn nhất hiện có (11–15 ký tự): câu thật sự đơn giản giữ nguyên, câu khó viết thay bằng câu ngắn mới. Mức nâng cao chọn câu dài hơn, có từ ngoài kho, máy lọc thô rồi agy chọn trong danh sách rút gọn — hết ứng viên hợp lý thì agy viết câu mới. Mức nâng cao được dùng khẩu ngữ đời thường, kể cả từ thô (`クソ暑い`) — ví dụ để người học gặp tiếng Nhật thật, không chỉ tiếng Nhật sách vở. Mức phổ thông giữ từ ngữ trung tính. Câu chứa nội dung nhạy cảm — bạo lực, tình dục, xúc phạm cá nhân — bị loại ở cả hai mức, cơ chế lọc chốt khi làm bước chọn câu. Bản dịch giữ đúng sắc thái của câu, khẩu ngữ dịch ra khẩu ngữ. `note` do agy ghi: cả vì sao câu này được chọn — minh hoạ gì, phân biệt gì — lẫn cảnh báo cách dùng khi câu dùng khẩu ngữ thô hoặc khiếm nhã (ví dụ "câu nói khẩu ngữ thô, không dùng với người trên"). Lọc câu bằng tách từ và so dạng gốc, không so mặt chữ thô, để câu dùng dạng chia vẫn chọn được. Lọc câu kiểm cả cách đọc: từ trong câu phải đọc khớp cách đọc của mục, kể cả cách đọc trong `reading_variants` — câu dùng cách đọc khác bị loại (`一月` いちがつ cho mục `ひとつき`); dạng chia chấp nhận khi giữ kana đầu (`いった` của `いく`, `きた` của `くる`); mục `～` miễn kiểm vì cách đọc phụ thuộc từ ghép. Từ chỉ được tính khi đứng độc lập: không khớp trong lòng từ ghép (`青菜` không phải `青い`), không tính token tên riêng đọc lệch, hậu tố dính, hay chữ số giữa số lớn hơn (`五` trong `七十五日`). Mục mà bộ tách từ hầu như không đọc ra cách đọc của mục (熟字訓 ngày tháng, `大勢` おおぜい, `明後日` あさって, `辺` bị đọc あたり trong この辺 — còn quá ít câu kiểm chứng được) thì tìm ở chế độ nới: nhận câu khớp mặt chữ rồi ghi đè ruby theo cách đọc của mục, và agy soi từng câu theo nghĩa — câu thuộc cách đọc khác bị loại. Chế độ nới chỉ mở cho mục không kiểm chứng được; mục còn lại giữ luật chặt, không hiển thị ruby sai. Ngoại lệ: cặp **cùng nghĩa khác tầng nói** (`明日` あす / あした, `私` わたくし / わたし, `行く` ゆく / いく, `百` もも / ひゃく) — câu của tầng kia vẫn dùng được, ruby ghi đè theo mục. Nguồn câu ưu tiên Tatoeba. Tatoeba chỉ có cặp Nhật–Việt cho khoảng 78% mục, phần còn lại AI dịch sang tiếng Việt, câu agy viết thì AI sinh cả câu — mỗi câu ghi rõ nguồn câu và nguồn bản dịch. Internet chỉ để tham khảo cách dùng, không lấy nguyên văn. Thêm nguồn mới theo điều kiện ở mục "Thêm nguồn mới". Furigana gắn cho cả hai mức: kuroshiro (MIT) tách câu thành từ, JmdictFurigana (CC BY-SA 4.0) tra furigana theo từng từ. Kuroshiro cắm bộ tách từ qua plugin, dùng `kuroshiro-analyzer-kuromoji` (thuần JS, cài bằng npm). `kuroshiro-analyzer-mecab` là phương án thay nếu chất lượng không đạt. Chỗ hai bộ không giải được để trống, không đoán. Ví dụ chỉ để minh hoạ, không bao quát hết cách dùng.
- **Tự/tha của động từ.** Lấy từ tag `vt` và `vi` của JMdict. Không tra được thì để rỗng và giao diện hiện "chưa xác định" — nói rõ là chưa tra ra, không phải app quên.
- **Từ dễ nhầm.** Bốn loại, xem bảng `confusables` ở phần cấu trúc. Hai loại đầu tự gom, không có nguồn sẵn. Hai loại sau máy dò từ dữ liệu: cặp tự/tha khi hai mục cùng chữ chính mà một tự một tha, đồng tự khi hai mục cùng mặt chữ khác cách đọc. Loại cùng nghĩa phải nói rõ là cùng nghĩa, kẻo người học tưởng hai từ khác nhau.
- **Cách dùng của biến thể.** Một dòng cho mỗi cách viết hoặc cách đọc khác, nói khác ở đâu. Chỉ viết khi từ có nhiều dạng.
- **Âm thanh.** Sinh bằng edge-tts, tái dùng script kana của Phase 1.
- **Từ ví dụ cho âm đọc kanji.** Không lưu trong mục chữ. Giao diện tra kho theo mặt chữ và âm đọc.
- **Âm Hán-Việt của kanji.** KANJIDIC2 có sẵn nhưng sai một phần; Unihan `kVietnamese` thiếu nhiều và thiên về cách đọc dân gian. Không có nguồn mở đủ tốt, nên AI sinh với KANJIDIC2 làm gợi ý; chỗ lệch tra nguồn đối chiếu rồi duyệt.
- **Cụm minh hoạ âm Hán-Việt.** Chỉ viết khi chữ có từ hai âm Hán-Việt hợp lệ trở lên. Là cụm Hán-Việt ngắn, không phải từ trong kho nên không link.
- **Tên tiếng Việt của bộ thủ.** Chưa chốt nguồn. Không có bảng tra thì AI sinh.

Nghĩa tiếng Việt phải phân biệt, không nhập nhằng. Một từ viết bằng nhiều cách kanji thì chỉ một nghĩa, các cách viết khác nhau ở sắc thái. Nhiều từ khác nhau cùng ra một nghĩa tiếng Việt thì mỗi gloss kèm phần phân biệt.

Ví dụ một từ nhiều cách viết: `足` và `脚` đều là `あし`, nghĩa "chân". Ví dụ nhiều từ cùng nghĩa Việt: `いえ` là "nhà, căn nhà" còn `うち` là "nhà (của mình)".

### Quy tắc tính "Dễ nhầm"

Từ dễ nhầm không có nguồn sẵn — gom bằng ba đường, ra bốn nhãn (`build-confusables.mjs`). Mỗi cặp ghi vào **cả hai mục**; khi ghép lọc trùng theo mặt chữ + cách đọc, note theo thứ tự agy → tay → máy.

**Mỗi liên kết phải có note** nói rõ lẫn vì cái gì — thiếu là lỗi chặn ghi. Ba nhãn có lý do cấu trúc nên tầng máy viết được, không cần AI; riêng `khác ngữ cảnh` phải người hoặc agy viết, vì khác nhau ở chỗ dùng là chuyện ngữ nghĩa.

| Nhãn | Phát hiện bằng | Duyệt | Note | Kiểm tự động hiện tại |
| --- | --- | --- | --- | --- |
| `khác nghĩa` | Ứng viên trong kho cùng cách đọc (đồng âm), hoặc lệch đúng một cặp hữu thanh / bán hữu thanh (`あじ` / `あし` — lệch một kana bất kỳ thì quá loãng) | agy chọn cặp thật sự dễ lẫn, chọn nhãn theo nghĩa | agy viết một dòng phân biệt; chưa có thì máy lấy nghĩa Việt của mục đích | `check-confusables` |
| `khác ngữ cảnh` | ứng viên đồng âm ở trên, hoặc thêm tay cho cặp cùng nghĩa khác âm (`いえ` / `うち`) | agy chọn — cặp cùng nghĩa, khác chỗ dùng | agy hoặc tay viết. **Không có tầng máy** | `check-confusables` |
| `cặp tự / tha` | Máy: hai mục là động từ cùng chữ kanji chính, một tự một tha, cách đọc lệch ≤ 2 | Danh sách loại trừ tay cho ca gần âm nhưng không phải một cặp (`着る` / `着く`) | Máy: "`入る` là tự động từ của cùng việc" — theo thẻ tự / tha của hai mục | `check-confusables` |
| `cùng mặt chữ` | Máy: hai mục trùng mặt chữ nối tự động, không qua agy | Cặp đã rà tay có note phân biệt ghi riêng (`一月` ひとつき / いちがつ, `明日` あした / あす) | Tay đứng trước, máy sau: cùng mặt chữ + cách đọc kia nghĩa là gì; nghĩa trùng thì nói thẳng là khác cách đọc, không bịa khác biệt | `check-confusables` |

Kiểm chung: ghi hai chiều, lọc trùng và thứ tự note ép ở bước ghép (`merge-vocab.mjs`); `check-confusables` gác link chết, nhãn lạ, tự trỏ mình, thiếu chiều ngược, lệch mặt chữ / cách đọc, và note rỗng.

Cặp **cùng mặt chữ khác cách đọc** không để máy quyết nhãn: ba nhánh (một mục + biến thể đọc / hai mục khác tầng nói / hai mục khác nghĩa) khác nhau ở sắc thái và ngữ cảnh dùng, mà không trường nào trong mục lưu sắc thái. Người hoặc agent quyết theo file rà do `review-confusables.mjs` dựng — mỗi cặp kèm ngữ cảnh và checklist ba nhánh. Kết quả chép vào bằng tay; xem `frontend/docs/content-pipeline.md` §6.4.

## Hình hài dữ liệu

Một mục nội dung có các trường:

- `id` — khoá ổn định, xem mục `item_id`.
- `surface` — mặt chữ chính.
- `surface_variants` — các cách viết khác của **cùng** một từ. Mỗi phần tử gồm `surface` và `note` (một dòng nói cách dùng khác ở đâu). Mảng rỗng khi từ chỉ có một cách viết.
- `reading` — cách đọc chính.
- `reading_variants` — các cách đọc khác của cùng từ, mỗi phần tử gồm `read` và `note`.
- `romaji` — phiên âm La-tinh.
- `meaning_vi` — nghĩa tiếng Việt, AI sinh.
- `meaning_en` — nghĩa tiếng Anh, lấy từ JMdict.
- `note` — một dòng giải thích cách dùng, phân biệt với từ dễ nhầm.
- `pos` — loại từ.
- `verb_transitivity` — với động từ: `tu` (tự động từ), `tha` (tha động từ), `tu-tha` (dùng cả hai). Rỗng với từ không phải động từ, hoặc khi chưa tra được. Không nhét vào `pos`: thẻ từ chỉ ghi `động từ`, chi tiết mới nói tự hay tha.
- `examples` — câu ví dụ, hai mức. Mỗi phần tử gồm `jp` (câu tiếng Nhật), `vi` (nghĩa tiếng Việt), `note` (một dòng tiếng Việt: vì sao câu này được chọn — minh hoạ gì, phân biệt gì — kèm cảnh báo cách dùng khi câu dùng khẩu ngữ thô hoặc khiếm nhã, rỗng khi không có gì đáng nói), `furigana` (mảng phân đoạn `{ base, ruby }` phủ toàn câu — nối các `base` ra đúng `jp`, đoạn không cần furigana có `ruby` rỗng, câu không tách được để rỗng), `hits` (mảng phần tử `{ start, end, kind }` — khoảng ký tự của từ đang xét trong `jp`, `kind` là `goc` cho phần gốc khớp và `chia` cho phần chia của dạng chia, giao diện tô nền hai màu khác nhau), `tier` (`pho-thong` hoặc `nang-cao`), `jp_source` và `vi_source` (`tatoeba` | `agy` | `tay`).
- `confusables` — từ dễ nhầm. Mỗi phần tử gồm `id` (mục đích — link theo id, chính xác cả khi hai mục trùng mặt chữ lẫn cách đọc như `キロ` kg/km), `surface` và `reading` (để hiển thị), `kind` và `note`. `note` bắt buộc, rỗng là lỗi chặn ghi. Bốn loại `kind`:

  | `kind` | Nghĩa là | Ví dụ |
  | --- | --- | --- |
  | `khac-nghia` | Cùng âm đọc, khác nghĩa | 暑い / 厚い |
  | `khac-ngu-canh` | Cùng nghĩa, khác chỗ dùng — âm đọc có thể khác | 在る / 有る; いえ / うち |
  | `cap-tu-tha` | Cặp tự / tha của cùng một việc | 出る (tự) / 出す (tha) |
  | `dong-tu` | Cùng mặt chữ, khác cách đọc | 一月 ひとつき / いちがつ |
- `jlpt` — bậc. Mục gốc N5 theo danh sách; mục bù gắn theo bộ tanos N4–N1 (ước lượng cộng đồng, không phải chân lý), mục ngoài bộ tra thêm qua agy + jisho (`frontend/scripts/data/jlpt-research.json`, có nguồn từng mục); không nguồn nào xếp thì để rỗng, không đoán — chờ góp ý người dùng hoặc research sau.

Model không phụ thuộc chỗ lưu: cùng bộ trường và cùng `item_id`, chỉ khác đường đọc. Nội dung base là seed; nội dung người dùng, khi có, là bản ghi riêng ghép theo `item_id`.

Chỗ lưu: **nội dung từ vựng nằm trong cơ sở dữ liệu**, app đọc qua `GET /api/content` (`docs/features/content-store.md`). File JSON chỉ còn là định dạng để nhập; snapshot đầy đủ nằm ở `.content/vocab.json` (ignored) cho checker/pipeline và test toàn kho, không phải bản ship.

Kanji, bộ thủ và `kanji-words.json` vẫn là file đi kèm frontend: chúng sinh hàng loạt và không ai sửa tay, nên đưa vào DB là nhân đôi bề mặt mà không thêm giá trị.

Kèm theo đó có chỉ mục dẫn xuất `kanji-words.json`: chữ → âm đọc → danh sách từ, cộng nhánh `special` cho các từ đọc đặc biệt. Chỉ mục này sinh bởi pipeline — khớp cách đọc của từ với từng chữ, và nhận diện đọc đặc biệt (熟字訓) bằng thẻ `gikun` của JMdict. Nó không phải một mục nội dung, không có `item_id` riêng. Hiện 520 chữ đều có chỉ mục; tỉ lệ âm đọc chưa có từ đo bằng `report-stats.mjs` — bù dần theo cơ chế ở mục "Bổ sung và cập nhật", không phải lỗi pipeline.

Mục kanji có các trường:

- `id` — khoá ổn định.
- `literal` — ký tự.
- `readings` — các âm đọc. Mỗi phần tử gồm `type` (`on` hoặc `kun`), `read` (âm đọc) và `romaji` (phiên âm La-tinh, để tra được bằng chữ La-tinh). Không lưu từ ví dụ: giao diện tra kho theo mặt chữ và âm đọc để ra danh sách từ dùng âm đó.
- `meaning_vi` — mảng nghĩa tiếng Việt, AI sinh.
- `meaning_en` — mảng nghĩa tiếng Anh, từ KANJIDIC2.
- `han_viet` — mảng âm Hán-Việt, phần tử đầu là âm chính, viết HOA. Mỗi phần tử gồm `read` (âm) và `example` (cụm Hán-Việt ngắn minh hoạ). Ví dụ chữ 本: `BẢN` — "cơ bản", `BỔN` — "bổn phận". Chữ một âm thì mảng một phần tử; không có cụm minh hoạ thì `example` để rỗng.
- `radical` — glyph của bộ thủ, trỏ tới danh mục bộ.
- `stroke_count` — số nét, từ KANJIDIC2.
- `stroke_svg` — đường dẫn tới file nét vẽ trong `public/`, nguồn KanjiVG. Không nhúng SVG vào JSON.
- `jlpt` — bậc. Lấy từ trường `jlpt` cũ của KANJIDIC2, quy về bậc mới: 4 → N5, 3 → N4, 2 → N3, 1 → N2. Đây là quy đổi gần đúng vì JLPT cũ chỉ có bốn bậc, không khớp một-một với năm bậc mới. Chữ không có bậc thì để rỗng.

Danh mục bộ thủ là một danh sách riêng. Mỗi bộ có các trường:

- `glyph` — chữ bộ.
- `name_vi` — tên Hán-Việt của bộ, viết HOA.
- `meaning_vi` — nghĩa của bộ.

Mỗi chữ trỏ tới bộ của nó bằng `radical`, là glyph. Không nhúng tên và nghĩa vào từng chữ. Một bộ dùng chung cho nhiều chữ.

## item_id

`item_id` là khoá chung cho nội dung base, nội dung người dùng và điểm thông thạo. Đổi scheme sau khi đã có dữ liệu là vỡ tiến độ người học, nên chốt ngay.

- Kanji dùng chính ký tự.
- Từ vựng dùng khoá chuẩn hoá từ mặt chữ và cách đọc, để hai nguồn khác nhau vẫn trỏ về cùng một mục. Dấu `～` giữ lại trong khoá: nó phân biệt hậu tố với từ (`時間` và `～時間` là hai mục).

### Cùng mặt chữ, khác cách đọc

Vì khoá gồm cả mặt chữ lẫn cách đọc, hai cách đọc của cùng một mặt chữ là **hai mục**. Không gộp.

| Trường hợp | Xử lý | Ví dụ |
| --- | --- | --- |
| Khác cách đọc, khác nghĩa | Hai mục, nối nhau ở khối Dễ nhầm với nhãn `khác nghĩa` | `一月` ひとつき (một tháng) và `一月` いちがつ (tháng Một) |
| Khác cách đọc, cùng nghĩa chỉ khác sắc thái | Hai mục, nhãn `khác ngữ cảnh` | `明日` あした (nói chuyện) và `明日` あす (tin tức) |
| Cùng cách đọc, khác cách viết | Một mục, các cách viết ở `surface_variants` | `足` và `脚` đều là あし |

## Bổ sung và cập nhật

Cơ chế ghi nhận khoảng trống và chủ động cập nhật từ vựng, kanji. Việc này nối với mục tương ứng trong `roadmap.md` ở Phase 2.

### Khoảng trống âm đọc

Khoảng trống là âm đọc của một chữ chưa có từ nào trong kho dùng — mở chi tiết chữ gặp danh sách rỗng. Script đo đối chiếu `kanji.json` với `kanji-words.json`, loại hai ca giả: từ đã có nhưng chỉ mục lưu dạng kana khác (`みっつ` với `みつ`) — ca này khớp biến thể khi dựng chỉ mục; và âm không tồn tại từ nào trong JMdict — ca này để trống có ghi chú.

### Tiêu chí ứng viên

- Nguồn: JMdict, cùng giấy phép. Loại từ cổ và lỗi thời (nhãn `arch`, `obs`).
- Từ thông dụng (có nhãn tần suất) vào như mục bình thường; từ hiếm nhưng còn sống vẫn vào — `note` do agy ghi rõ "từ ít dùng" để người học biết.
- Mỗi âm đọc nhận từ đầu tiên phù hợp; một từ chọn có thể phủ nhiều âm một lúc.
- Mục mới chạy đủ pipeline như mục cũ: nghĩa tiếng Việt (agy), ví dụ hai mức (pipeline chọn câu), âm thanh, liên kết chữ, từ dễ nhầm (máy dò).

### Quy trình một cụm

Đo khoảng trống → khai cụm → sinh → chủ dự án duyệt file review của cụm → merge → dựng lại `kanji-words.json` → đo lại.

Cụm đầu: chữ N5, chỉ nhận từ mà mọi chữ đã có trong kho (không mở rộng kho chữ) — khoảng 158 mục, phủ 167 âm. Các cụm sau mở dần: chữ N4, N3, rồi từ có chữ mới — kho chữ mở rộng theo và pipeline kanji chạy lại cho chữ mới.

### Ca để trống có chủ đích

Âm đọc không có từ nào trong JMdict để trống, ghi vào file khoảng trống để không ai tưởng thiếu sót; giao diện chi tiết chữ hiển thị rõ "chưa có từ ví dụ" thay vì danh sách trống.

### Acceptance criteria

- Mỗi âm đọc có từ, hoặc nằm trong danh sách để trống có chủ đích.
- Mục mới đủ trường như mục cũ và qua các bộ kiểm hiện có (chất lượng, cách đọc, khớp từ).
- `kanji-words.json` dựng lại sau mỗi cụm, không còn ca lệch dạng kana.
- Không liên kết chết: mọi chữ trong mục mới đều có mục chữ.

## Acceptance criteria

- Mỗi mục nội dung ghi rõ nguồn gốc của từng trường.
- Mỗi mục có `item_id` ổn định.
- Mỗi mục sinh qua cơ chế cụm thuộc đúng một cụm JLPT. Không mục nào nhận nội dung từ hai cụm, và không lần ghi nào gộp im lặng hai cụm cùng `item_id`.
- Mỗi liên kết Dễ nhầm có `note` nói rõ lẫn vì cái gì. Thiếu là lỗi, không phải ca để trống.
- Màn "Nguồn" có mặt và ghi đủ attribution.
- Nội dung AI sinh hiện trên giao diện như mọi nội dung khác. Nguồn từng câu và mức rà của từng mục lưu trong dữ liệu, chỉ hiện ở khu quản trị (`docs/features/content-status.md`); giao diện người học không gắn nhãn.
- Câu ví dụ tách hai mức. Câu mức phổ thông dùng từ ngữ thông dụng. Không câu ví dụ nào chứa nội dung nhạy cảm — bạo lực, tình dục, xúc phạm cá nhân. Mỗi câu ghi rõ nguồn câu và nguồn bản dịch.
- Furigana gắn theo từng từ trong câu, và vị trí từ đang xét có trong dữ liệu để giao diện tô nền — phần gốc và phần chia hai màu khác nhau. Chỗ không tách được để trống, không đoán.
- Dữ liệu ship kèm ghi đúng giấy phép.
- Từ vựng và kanji dùng chung `item_id` với hệ điểm thông thạo.

## Câu hỏi mở

- Nguồn nghĩa tiếng Việt. Đã kiểm Mazii OpenDict và open-dict-data, chưa có nguồn Nhật–Việt mở. Nghĩa tiếng Việt hiện do AI sinh.
- Màn "Nguồn" — chưa làm. Cần ghi attribution đầy đủ, thêm tanos.co.uk (CC BY) và Bluskyo/JLPT_Vocabulary (MIT) cho bậc từ vựng.
- Nguồn cho âm Hán-Việt của kanji. Đây là âm đọc nên có thể có bảng tra. Thuộc Phase 3.
- Ai duyệt nội dung AI sinh và ngưỡng duyệt.
- Chính sách inactive và xoá mềm cho nội dung người dùng, cùng số phận tiến độ của mục bị inactive.
