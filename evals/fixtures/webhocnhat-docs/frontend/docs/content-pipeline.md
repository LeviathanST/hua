---
serve-purpose: Toàn cảnh pipeline nội dung từ vựng — cụm là đơn vị công việc, từng tầng làm gì, luật khớp từ trong câu, luật chọn câu, fields của mục từ, runbook.
related-docs:
  - docs/content.md
  - docs/features/dictionary/vocab.md
updated-on: 2026-11-15
---

# Pipeline nội dung từ vựng — toàn cảnh

> Tài liệu này mô tả **cách pipeline làm ra nội dung**. Chân lý về sản phẩm nằm ở `../../docs/content.md`; spec chức năng ở `../../docs/features/dictionary/`.

## 1. Mục đích, phạm vi, ranh giới

Pipeline sinh dữ liệu cho màn tra cứu từ vựng của app Ganbarou. Từ đợt chuyển sang CMS, app đọc nội dung qua `GET /api/content` (`docs/features/content-store.md`); pipeline vẫn là nơi sinh, kiểm và chuẩn hoá nội dung, nhưng pipeline ghi `vocab.json` và `out/clusters`; muốn vào prod thì nhập file qua `POST /api/admin/content/imports`, và app đọc `content_item` qua `GET /api/content`.

**Dữ liệu local.** `.content/` (ignored) giữ `vocab.json` (snapshot của kho) và `clusters/` (manifest). Không commit; đặt `CONTENT_HOME` nếu muốn chỗ khác. CI không có thư mục này nên chỉ chạy test component; các suite cần kho đầy đủ tự bỏ qua.

**Đơn vị công việc là cụm.** Một cụm là một tập mục khai trong manifest, sinh cùng lượt, duyệt cùng lượt, ship cùng lượt. Cụm không phải đơn vị hiển thị: người dùng thấy một kho liền, không thấy ranh giới cụm. Chi tiết ở §2.

**Pipeline là công cụ chạy theo cụm, không phải dịch vụ thường trực.** Không có trạng thái sống giữa hai lần chạy, không có hàng đợi, không có tiến trình nền. Chạy lại một cụm là chạy lại từ đầu cụm đó, không đụng cụm khác.

**Phạm vi hiện tại: bậc JLPT.** N5 và N4 đã ship (721 + 116 mục). N3 mới có lô đầu 31 mục; phần còn lại chưa sinh. Cụm chủ đề — kaiwa, doanh nghiệp — nằm trong kế hoạch nhưng chưa làm; mô hình dữ liệu và luật ở §2 đã tính tới để thêm sau không phải sửa lại.

Mỗi mục trong một cụm phải có:

- mặt chữ, cách đọc, romaji, nghĩa tiếng Việt, nghĩa tiếng Anh, loại từ, bậc JLPT;
- **3–6 câu ví dụ hai tầng** (phổ thông / nâng cao), mỗi câu có furigana theo từng từ, vị trí từ đang xét trong câu, bản dịch, nguồn câu và nguồn dịch;
- liên kết **từ dễ nhầm** sang các mục liên quan.

Ngoài phạm vi: dữ liệu người dùng (kho cá nhân, SRS, quiz — thuộc backend), giao diện, âm thanh phát lúc chạy.

Ràng buộc chung: mọi nội dung do AI sinh (nghĩa, câu, dịch, ghi chú) đều đi qua bước duyệt của người trước khi ship; mọi thay đổi hành vi bắt đầu từ tài liệu (spec-first).

## 2. Cụm nội dung

Manifest nằm ở `.content/clusters/<id>.json` — thư mục local, ignored (`CONTENT_HOME` đổi gốc). Nó là nguồn sự thật của tập mục: adapter và tầng chọn câu đọc manifest, không đọc danh sách nguồn cố định.

| Trường | Kiểu | Ý nghĩa / ràng buộc |
| --- | --- | --- |
| `id` | string | Định danh cụm, kebab-case: `jlpt-n5`, `jlpt-n4`, `theme-kaiwa`. Ổn định sau khi ship; đổi tên là một lần di trú, không phải sửa tay |
| `kind` | `jlpt` \| `unlevelled` \| `theme` | Loại cụm. `unlevelled` là cụm kỹ thuật cho mục chưa có bậc; `theme` chưa dùng |
| `level` | string | Với `kind: jlpt` — `N5`…`N1`. Với `theme` — rỗng |
| `title` | string | Tên hiển thị ở đầu file duyệt |
| `max_items` | number | Trần số mục của cụm. Bỏ trống thì lấy 100 |
| `chunk_size` | number | Số mục một lời gọi AI. Bỏ trống thì lấy 25. Không lớn hơn `max_items` |
| `item_ids` | string[] | `item_id` của cụm |
| `status` | `sinh` \| `duyet` \| `ship` | Dấu vết cho người đọc, **không phải cổng máy**. Cổng là checker ở bước ghi (§4.5) |
| `exclude` | string[] | `item_id` bị loại khỏi tập dựng. Dùng cho mục danh sách nguồn sinh sai (mặt chữ và cách đọc không khớp từ điển) mà chưa sửa danh sách gốc |
| `note` | string | Ghi chú của người khai: lý do chia, ngoại lệ đã chấp nhận |

**Ràng buộc (invariants).**

- Mỗi `item_id` thuộc **đúng một** cụm không phải `theme`. Hai manifest chứa cùng id là lỗi; cụm `theme` chỉ chọn trên kho nên được phép trùng.
- Một `item_id` chỉ nhận nội dung từ **một** cụm. Bước ghép mà thấy nội dung thứ hai cho cùng id thì dừng và báo lỗi — không ghi đè im lặng.
- Cụm `kind: theme` chỉ chọn trên kho đã có: không tạo mục, không sửa trường của mục. Chưa có cụm theme nào; luật ghi ở đây để mô hình dữ liệu không phải đổi khi thêm.
- `max_items` mặc định 100, cấu hình được theo cụm. Cụm vượt trần thì **chia cụm**, không nới trần. Lý do: một file duyệt phải đọc hết trong một buổi, và một lần gọi AI phải nằm trong khoảng cắt được khi hỏng.
- Manifest thiếu `item_ids`, hoặc `item_ids` rỗng, là lỗi — không có cụm rỗng.

**Vòng đời.** `sinh` là cụm vừa khai, chưa qua file duyệt. `duyet` là người đã đọc file duyệt và chấp nhận nội dung. `ship` là nội dung đã vào bản ship. Trạng thái ghi lại tiến độ cho người; nó không thay cho checker, và không cụm nào được ship khi chưa qua gate.

**Cụm đã ship.** Nội dung hiện có sinh trước khi cơ chế cụm ra đời, nên `build-clusters.mjs` ghi nhận nó thành bảy manifest theo bậc: `jlpt-n5` 721 mục, `jlpt-n4` 17, `jlpt-n4-02` 99, `jlpt-n3` 31, `jlpt-n2` 14, `jlpt-n1` 18, và `unlevelled` 56. Cả bảy có `status: ship` và `max_items` bỏ trống — chúng ghi nhận tập đã duyệt, không chia nhỏ, không sinh lại. 56 mục chưa có bậc nằm trong `unlevelled` (§8).

Manifest làm ba việc: kiểm trùng id khi sinh cụm sau, biết mục nào đã qua duyệt, và chia cụm mới thành lô. `build-clusters.mjs` chỉ ghi manifest **còn thiếu** — manifest đã có là bản ghi lịch sử, thêm mục vào cụm là việc khai tay có chủ đích.

## 3. Nguồn dữ liệu và giấy phép

| Nguồn | Dùng cho | Giấy phép | Ghi chú |
| --- | --- | --- | --- |
| JMdict | nghĩa Anh, loại từ, từ ghép (headword), cách viết kanji của mục kana | EDRDG (CC BY-SA) | cache `JMdict_e.gz` |
| KANJIDIC2 | dữ liệu chữ (âm đọc, nghĩa, số nét…) | EDRDG | cache `kanjidic2.xml.gz` |
| JmdictFurigana | furigana theo từng chữ trong từ | CC BY-SA | cache JSON |
| Tatoeba | câu ví dụ Nhật, cặp Nhật–Việt | CC BY 2.0 FR | cache TSV |
| tanos.co.uk (Jonathan Waller) | danh sách N5 gốc + bậc N4–N1 cho mục bù | CC BY | qua `n5-source.csv` và bộ chuyển Bluskyo |
| Bluskyo/JLPT_Vocabulary | bản JSON của danh sách tanos (khớp mặt chữ + cách đọc) | MIT | cache `jlpt/JLPT_vocab_ALL.json` |
| KanjiVG | nét vẽ chữ | n-SA 3.0 | cho màn chữ |
| edge-tts | audio phát lúc chạy | — | không sinh trong pipeline |

Bậc JLPT của mục bù: ưu tiên **sửa tay > kết quả research > tanos**. Kết quả research (agy tra Internet, **bắt buộc kèm URL nguồn**, soi chéo jisho) nằm ở `frontend/scripts/data/jlpt-research.json` — mỗi mục một dòng lý do + nguồn. Không nguồn nào xếp bậc thì để rỗng, không đoán.

Nguồn làm phần sinh, AI chỉ điền chỗ trống. Mặt chữ, cách đọc, nghĩa Anh, âm đọc chữ, số nét, câu ví dụ, nét vẽ đều có nguồn — không để AI viết lại. Chỗ trống AI điền: nghĩa tiếng Việt, `note`, câu khi corpus cạn, âm Hán-Việt, tên bộ thủ. Nguyên tắc này ở `../../docs/content.md` (mục "Nguyên tắc").

## 4. Từng phần của pipeline

### 4.1 Tầng nền — adapter và dựng chỉ mục (`build-*.mjs`)

| Script | Chức năng | Vào → Ra |
| --- | --- | --- |
| `build-vocab.mjs` | Danh sách mục của cụm + JMdict → dữ liệu nền từ (mặt chữ, cách đọc, nghĩa Anh, loại từ) | manifest + nguồn từ + JMdict → `out/clusters/<id>.base.json` |
| `build-kanji.mjs` | KANJIDIC2 + KanjiVG → dữ liệu nền chữ (chỉ chữ có trong kho từ) | cache → `out/kanji.base.json` |
| `build-radicals.mjs` | Bộ thủ dùng bởi chữ trong kho | KANJIDIC2 → `out/radicals.base.json` |
| `build-notes.mjs` | Chọn mục cần `note` + dựng input cho tầng AI | vocab → input của cụm |
| `build-confusables.mjs` | Dò ứng viên từ dễ nhầm theo mặt chữ/cách đọc/nghĩa | vocab → `out/confusables-candidates.json` |
| `build-kanji-words.mjs` | Chỉ mục "chữ này đọc gì trong từ này" cho màn chữ (kèm alt-key cho biến thể kana nhỏ: `みつ` ↔ `みっつ`) | kanjidic2 + vocab + kanji → `kanji-words.json` |
| `build-input.mjs` | Sinh danh sách mục của một bậc từ danh sách open-anki (vendor, hoặc tải và cache), trừ mục đã có trong kho | `n<bậc>-source.csv`/cache → `out/inputs/<bậc>.json` |
| `seed-cluster-examples.mjs` | Seed `out/clusters/<id>.json` cho một cụm đã ship, để nội dung của nó đi qua cụm. Không ghi đè file đã có | bản ship → `out/clusters/<id>.json` |
| `apply-content-review.mjs` | Áp kết quả rà của một cụm: sửa `meaning_vi`, bỏ câu bị đề nghị bỏ. Từ chối chạy nếu dữ liệu cụm mới hơn bản rà | `out/review/<id>.agy.json` → `out/clusters/<id>.{vi,}.json` |
| `build-clusters.mjs` | Sinh manifest cụm cho các bậc đã ship (chỉ ghi file còn thiếu); kiểm mục ngoài cụm | snapshot → `.content/clusters/jlpt-*.json` |
| `build-gap-report.mjs` | Đo âm đọc chữ nào chưa có từ minh hoạ; `--level=N4 --existing-only` chốt tập ứng viên cho cụm | kanji + vocab → `out/gap-report.json` |
| `build-gap-items.mjs` | Từ chọn cho cụm → mục từ bù hoàn chỉnh | `out/gap-words.json` + JMdict → mục bù của cụm |
| `build-extra-items.mjs` | Các mục bù thủ công (mặt chữ dùng chung nhiều cách đọc) + nối chéo tay | danh sách trong script → mục bù |

Adapter đọc **danh sách mục từ manifest cụm** (`--cluster=<id>`), không đọc danh sách nguồn trực tiếp. Mục trong manifest mà nguồn không có thì ghi vào báo cáo thiếu; không tự bịa mục.

**Danh sách nguồn phải có nghĩa tiếng Anh.** Nghĩa là tín hiệu duy nhất để tra JMdict cho mục kana thuần: `くれる` chỉ ra đúng 呉れる "to give" nếu có nghĩa, còn không thì khớp 暮れる "trời tối". Bản JSON chuyển từ tanos không có nghĩa; danh sách open-anki thì có, nên `build-input` đọc CSV.

Hai ca bị **loại khỏi cụm**, không lấy nghĩa của danh sách làm phương án dự phòng:

- **`kana-1`** — mặt chữ chỉ một kana (`あ`). Không có gì để chọn giữa hàng loạt mục JMdict.
- **`ambiguous`** — tra ra nhiều mục cùng cách đọc, không nghĩa nào khớp và không nhãn tần suất nào phân biệt. `same[0]` là thứ tự trong XML, không phải lựa chọn.

Cả hai ghi ra `out/clusters/<id>.rejected.json` kèm lý do. Mục bị loại được khai tay ở `vocab.base-extra.json` nếu thật sự cần. Mục tra không ra entry nào (`none`) thì vẫn giữ, dùng nghĩa của danh sách.

### 4.2 Tầng máy chọn câu — `build-examples-v2.mjs`

Mục đích: từ kho câu Tatoeba, chọn ra **ứng viên hai tầng** cho từng mục của một cụm, đã kiểm khớp từ bằng máy.

1. **Lọc thô:** câu chứa thân từ hoặc cách viết kanji, độ dài ≤ 50 ký tự; lấy tối đa 60 câu (30 ngắn nhất + 30 dài nhất) để cả hai tầng có nguyên liệu.
2. **Lọc nhạy cảm:** loại câu bạo lực/tình dục/xúc phạm (`lib/sensitive.mjs`).
3. **Tách từ + khớp:** kuromoji tách câu, `findHits` xác nhận từ thật sự có mặt và **đúng cách đọc** (toàn bộ luật ở §6.1). Trượt cổng chặt → thử chế độ nới; chỉ nhận câu nới khi ghi đè được ruby.
4. **Chấm điểm:** `ratio` = tỉ lệ từ nội dung là từ quen (có trong kho hoặc có nhãn tần suất JMdict: `ichi1`, `news1`, `nf01`–`nf48`); điểm phổ thông = `ratio×100 − độ_dài×0.4`; điểm nâng cao = `độ_dài×0.6 + (1−ratio)×100`.
5. **Chia tầng phổ thông:** ưu tiên câu ≤ 10 ký tự, nới dần 15 → 20 → còn lại; xếp theo **bậc độ dài trước, điểm thông dụng sau**; lấy 2–3 câu (2 cơ bản + 1 nếu mục có `confusables` hoặc `note`).
6. **Cờ `plainHard`:** mục mà corpus **không có câu ≤ 10 ký tự với ≥ 75% từ nội dung là từ quen** — tầng phổ thông phải để tầng AI soi lại (§4.3, rule 8). Câu ngắn mà toàn từ khó (tục ngữ `下衆の後思案`) cũng tính là "chưa có".
7. **Tầng nâng cao:** 8 ứng viên điểm cao nhất gửi cho tầng AI chọn.
8. **Chế độ nới (`relaxed`):** mục mà corpus không có câu nào qua cổng chặt (từ ít gặp, kanji ghép đặc biệt) thì nhận câu khớp mặt chữ + ghi đè ruby — tầng AI soi ngữ cảnh ở bước sau. Mục không relaxed giữ luật chặt, không hiển thị ruby sai.
9. **Corpus cạn:** mục không có câu thô nào → để trống, tầng AI viết từ đầu.

Tầng này chạy trên tập mục của **đúng một cụm**. Nó là bộ lọc, không phải bộ sinh: câu vẫn đến từ corpus.

### 4.3 Tầng AI — agy

**Cụm là đơn vị duyệt và ship; lô là đơn vị gọi AI.** Một lời gọi nhận tối đa `chunk_size` mục — mặc định 25. Prompt gửi: các mục của lô (mặt chữ, cách đọc, nghĩa Anh từ JMdict, loại từ, bậc), ứng viên câu hai tầng đã lọc bằng máy, và danh sách chỗ trống cần điền — mục chưa có nghĩa Việt, mục chưa có câu, mục cần `note`, cặp dễ nhầm chưa có note. Kết quả trả theo schema, mỗi phần tử mang `id` của mục.

**Kích thước lô là ràng buộc, không phải khẩu vị.** 100 mục trong một lời gọi sinh ra khoảng ba chục nghìn token đầu ra trong một mảng JSON; một lần chạm trần sinh là mất cả cụm, vì mảng cụt không parse được. Lô 25 giữ đầu ra khoảng bảy nghìn token, nằm dưới trần của mọi model dùng được, và lô hỏng không kéo lô khác.

**Ghi luỹ tiến, một file, không có state thứ hai.** Mỗi lô ghi ngay vào `out/clusters/<id>.json`, ghi nguyên tử (ghi file tạm rồi đổi tên) để hỏng giữa chừng không để lại file cụt. Chạy lại cụm thì **bỏ qua `id` đã có trong file**; `--force` mới sinh lại. File kết quả của cụm *là* state duy nhất — không có file trạng thái song song, không có bản `.bak` tích luỹ.

Phần bỏ qua không phải tiện nghi: người duyệt sửa tay trong chính file đó. Chạy lại để điền ba mục hỏng mà không bỏ qua thì xoá luôn mười hai chỗ đã sửa — mất việc im lặng.

Timeout và thử lại tính **theo lô**, không theo mục.

Cơ chế cũ đã bỏ: vòng lặp per-item, file state riêng `out/examples-v2.agy-raw.json`, biến `PICK_BATCH`, `prune-raw.mjs`. Chúng tồn tại để amortize 861 lời gọi rải rác; với lô 25 và file kết quả làm state, chúng chỉ thêm trạng thái phải giữ đúng.

**Bước assemble dùng chính các checker của gate** (`match`, `quotes`, `plain-length`), không có bộ luật riêng. Trước đây nó có, nên nó nhận câu mà gate từ chối (`はく`, `もし`) và sinh câu vi phạm luật ngoặc kép và độ dài (`行き`) — mỗi ca phải sửa tay một lần. Câu vi phạm bị bỏ ngay khi assemble; mục thiếu câu thành nợ có tên thay vì chặn lần ghi sau.

Máy **kiểm lại toàn bộ** trước khi nhận: câu AI viết phải qua `findHits` (chặt trước, nới sau + ghi đè ruby được), trần độ dài, lọc nhạy cảm, và mọi trường phải qua checker ở §4.5. Kết quả AI không tự vào bản ship.

Ba việc gọi AI:

| Script | Việc |
| --- | --- |
| `pick-advanced.mjs --cluster=<id>` | Sinh nội dung cho một cụm từ vựng: chọn/viết câu hai tầng, dịch, ghi `note` |
| `translate-agy.mjs` | Dịch nghĩa Việt cho chữ (kanji) và bộ thủ — hai danh mục này không thuộc cụm từ vựng |
| `research-jlpt-levels.mjs` | Tra bậc JLPT trên Internet, **bắt buộc kèm URL nguồn**; resume được |

Năm script đổ bảng duyệt cho người hoặc agent: `review-examples.mjs --cluster=<id>` (nội dung AI của cụm), `review-jlpt-research.mjs` (kết quả research bậc), `review-confusables.mjs` (cặp cùng mặt chữ khác cách đọc — checklist quyết nhánh và ngữ cảnh từng cặp), và `review-confusables-agy.mjs` (agy đề xuất nhánh cho từng cặp, xem §6.4), và `review-content-agy.mjs` (agy rà nghĩa Việt + câu ví dụ của một cụm, xem §4.3).

Prompt có 9 luật cố định (§6.3).

### 4.4 Tầng ghép

- **`merge-vocab.mjs`** — ghép mục hoàn chỉnh: mục gốc + mục bù + mục thủ công, ghép nghĩa Việt; ghép `note`, `confusables` (resolve `id` từ mặt chữ, tự trừ chính mình); xử lý `reading_variants`. **Chặn khi hai cụm cùng chứa một `item_id`** (§2) — đây là chỗ luật va chạm được thi hành.
- **`merge-examples-v2.mjs --cluster=<id>`** — nhét ví dụ của cụm vào snapshot `.content/vocab.json`. **Guard trước khi ghi:** kiểm shape từng câu (furigana nối ra đúng `jp`, hits trong biên), và **cụm phải toàn `ok`** — một mục `failed` hoặc `blocked` là chặn lần ghi của cả cụm, kèm danh sách mục phải sửa. Cụm ship trọn hoặc không ship gì. Rồi **publish gate**: ghi bản sắp publish ra `out/vocab.publish.json` và chạy toàn bộ checker ở §4.5 trên chính file đó — fail là không ghi. Có chế độ `--check` chỉ kiểm không ghi.
- `merge-kanji.mjs`, `merge-radicals.mjs` — tương tự cho chữ và bộ thủ.

**Một người ghi:** `merge-vocab.mjs` chỉ ghi bản trung gian `out/vocab.merged.json`; chỉ `merge-examples-v2.mjs` được ghi vào `src/`. Các script đọc mục từ đọc bản trung gian khi có, chưa có thì đọc bản ship.

### 4.5 Tầng kiểm

**Ràng buộc: mọi trường trong bản ship phải có một cổng kiểm, hoặc một dòng ghi rõ vì sao không kiểm được bằng máy.** Bảng dưới là danh sách đầy đủ. Thêm trường mới vào mô hình dữ liệu mà không thêm dòng ở bảng này là lỗi spec.

**Hình dạng của checker.** Ba ràng buộc, độc lập với chỗ gọi:

1. **Hàm thuần trên một tập mục.** Checker nhận một mảng mục và trả danh sách lỗi; nó không biết đường dẫn file. Script chỉ là wrapper mười dòng — đọc file, gọi hàm, in kết quả. Gate publish, công cụ dòng lệnh và màn duyệt (khi có) dùng chung một cài đặt, để hai nơi không thể kiểm bằng hai bộ luật khác nhau.
2. **Hợp đồng JSON vào/ra.** `node check.mjs --items=- --checks=reading,match,notes` đọc mục từ stdin, in báo cáo ra stdout. Hợp đồng này là ranh giới ngôn ngữ: nó cho phép một tiến trình khác gọi checker mà không phải viết lại luật.
3. **Lỗi là đối tượng, không phải chuỗi.** Mỗi lỗi mang `{ item_id, field, code, message, related_item_id? }`. `item_id` để biết mục nào chưa được ghi, `field` để chỉ đúng ô cần sửa, `related_item_id` để chỉ mục khác đang chặn — ca link dễ nhầm hai chiều và ca mục chữ còn thiếu.

Từ đó mỗi mục có **ba trạng thái kiểm**: `ok` qua hết, `failed` lỗi tại chính mục, `blocked` bị mục khác chặn. Chỉ `ok` mới được ghi. Hiện trạng thái này chỉ hiện ra trong báo cáo của gate; nó là cơ sở cho mọi mặt duyệt thêm sau.

| Trường | Kiểm bằng |
| --- | --- |
| `id` | Guard ở bước ghép: trùng id **giữa hai cụm** là lỗi, không dedupe. `confusables` xác nhận mọi `confusables[].id` resolve được |
| `surface`, `surface_variants` | Guard ở bước ghép (khoá id khớp `surface`); `confusables` đối chiếu `surface` của link |
| `reading`, `reading_variants` | `reading` (cách đọc phủ hit); `confusables` đối chiếu cách đọc của link |
| `romaji` | Sinh thẳng từ `reading`, không qua AI — không có nguồn lệch để kiểm |
| `meaning_vi` | `meaning-vi` — khác rỗng, không sót chữ Nhật, không trùng nghĩa với mục khác cách đọc |
| `meaning_en` | Lấy thẳng từ JMdict; gate đọc lại nguồn và so khớp |
| `note` | **không có checker** — không kiểm bằng máy được; `note` nằm trong hash để biết người duyệt đã đọc bản nào. Quy ước: mục có `confusables` nên có note giải thích, nhưng không cổng nào ép |
| `pos`, `verb_transitivity`, `jlpt`, `usually_kana`, `conjugation_group` | Lấy từ JMdict/KANJIDIC2 hoặc bảng research có nguồn; gate đọc lại nguồn và so khớp. `jlpt` rỗng là giá trị hợp lệ |
| `examples` | `reading`, `match`, `check-examples-quality` (chỉ lúc làm pipeline), `translation-sanity`, `quotes`, `plain-length`, `example-count`, `example-derived` |
| `confusables` | `confusables` — id thiếu/chết, kind lạ, tự nối mình, thiếu chiều ngược, mặt chữ/cách đọc lệch, note rỗng |
| `surface_variants[].note`, `reading_variants[].note` | `variants` — mỗi cách viết / cách đọc khác phải có một dòng nói dùng khi nào |

Danh sách checker, hợp đồng tiến trình, hash và cách so trùng nằm ở thư mục riêng: **`frontend/docs/content-checker/`**.

- `content-checker/checkers.md` — 12 checker chạy trên bản ship, `needs` từng cái, ba trạng thái `ok`/`failed`/`blocked`.
- `content-checker/contract.md` — `check.mjs` cho người, `check-cli.mjs` cho backend, bốn luật backend thi hành, biến môi trường.
- `content-checker/hashes.md` — hai hash và projection.
- `content-checker/collisions.md` — cùng kí tự, số đo trên kho thật.
- `content-checker/tests.md` — test các tầng, gồm test backend.

Hai điểm chỉ có ở tầng pipeline, không thuộc bộ kiểm:

- **Gate publish** chạy trong `merge-examples-v2.mjs`: ghi bản sắp ghi ra file tạm rồi chạy toàn bộ registry trên chính bản đó; checker nào fail là không ghi. `merge-examples-v2` vẫn chạy registry cục bộ trước khi ghi snapshot; khi nội dung vào DB, **`ContentGate` ở backend** là cổng thứ hai (`docs/features/content-store.md`).
- **`check-examples-quality.mjs`** đọc `out/` nên chỉ chạy lúc làm pipeline, không nằm trong registry.

### 4.6 Thư viện lõi (`lib/`)

- **`furigana.mjs`** — bộ khớp từ trong câu (`findHits`) + các cổng cách đọc + sinh furigana + ghi đè ruby. Toàn bộ luật ở §6.1. Đây là phần phức tạp nhất của pipeline; mọi luật đều có test.
- **`checks/`** — ruột của từng checker. Mỗi file một hàm `run(items, ctx)` trả lỗi có cấu trúc (§4.5); `index.mjs` là danh sách checker chạy trên bản ship. Script `check-*.mjs` và `check.mjs` chỉ là wrapper mỏng gọi vào đây, nên gate và dòng lệnh không thể lệch luật.
- **`clusters.mjs`** — đọc và kiểm manifest cụm: `id`, `kind`, `item_ids` khác rỗng, `chunk_size` ≤ `max_items`, không cụm nào vượt trần (trừ cụm đã ship), và một `item_id` không nằm trong hai cụm JLPT.
- **`reading-merges.mjs`** — bảng mục đã gộp vào mục khác (nhánh 1: cùng mặt chữ, khác môi trường âm). Dùng ở `merge-vocab.mjs` để gộp và xoá, ở `build-kanji-words.mjs` để loại khoá chỉ mục của mục đã bỏ — một nguồn duy nhất, không chép bảng.
- **`confusable-note.mjs`** — tầng máy của `note` trong liên kết Dễ nhầm, ba nhãn có lý do cấu trúc; `khac-ngu-canh` cố ý không có.
- **`check.mjs`** — runner + CLI gộp: dựng context đúng nhu cầu của tập checker được chọn, gom lỗi, tính trạng thái `ok`/`failed`/`blocked`.
- **`spellings.mjs`** — đọc JMdict: `headwords` (mọi mặt chữ kanji để nhận diện từ ghép), `kanjiSpellings` (cách viết kanji của mục kana: `はく` → `履く`), `isSuffixWord` (mục là hậu tố từ điển).
- **`jlpt-levels.mjs`** — tra bậc từ bộ tanos chuyển đổi + đọc bảng research đã duyệt.
- **`sensitive.mjs`** — lọc câu nhạy cảm (từ khóa + ngữ cảnh).
- **`romaji.mjs`** — sinh romaji từ cách đọc.

## 5. Fields của mục từ vựng

Mỗi mục trong snapshot:

| Field | Kiểu | Ý nghĩa / ràng buộc |
| --- | --- | --- |
| `id` | string | Khóa ổn định `v-{mặt chữ}-{cách đọc}`; dùng để nối chéo (confusables), không đổi khi sửa nội dung |
| `surface` | string | Mặt chữ chính. Mục tiền tố/hậu tố có `～` (`～月`) |
| `surface_variants` | string[] | Mặt chữ viết khác cùng từ (thường rỗng) |
| `reading` | string | Cách đọc (kana; giữ `～` cho mục phụ tố) |
| `reading_variants` | `{read, note}[]` | Cách đọc khác **cùng nghĩa, khác môi trường âm** (`何` なに/なん). Chính sách đang mở — xem §6.4 |
| `romaji` | string | Romaji của cách đọc chính |
| `meaning_vi` | string | Nghĩa tiếng Việt (agy dịch, người duyệt) |
| `meaning_en` | string | Nghĩa tiếng Anh gốc (JMdict) — dùng đối chiếu, không hiện |
| `note` | string | Một dòng phân biệt/cảnh báo khi cần (`Hiện tượng thời tiết mưa rơi; 買う là động từ mua hàng`) |
| `pos` | string | Loại từ tiếng Việt (`danh từ`, `động từ`…) |
| `verb_transitivity` | string | Tự/tha cho động từ, rỗng nếu không |
| `jlpt` | string | `N5`…`N1` hoặc rỗng (không nguồn nào xếp — không đoán). Nguồn: tanos → research → sửa tay |
| `usually_kana` | boolean | Nhãn `uk` của JMdict — từ thường được viết bằng kana dù có mặt chữ kanji (`ありがとう`, `たくさん`). UI gắn nhãn nhắc người học (120 mục) |
| `conjugation_group` | string | Mã nhóm chia của JMdict (`v1`, `v5r`, `vk`, `vs`, `adj-i`, `adj-na`…) để FE tự dựng bảng chia; rỗng với danh từ/phó từ (349 mục) |
| `examples` | Example[] | 3–6 câu ví dụ hai tầng, xem dưới |
| `confusables` | Confusable[] | Liên kết từ dễ nhầm, xem dưới |

**Example:**

| Field | Ý nghĩa |
| --- | --- |
| `jp` | Câu tiếng Nhật (nguyên văn nếu lấy từ Tatoeba) |
| `vi` | Bản dịch tiếng Việt |
| `note` | Một dòng: vì sao câu này có mặt / cảnh báo cách dùng, rỗng nếu không có gì |
| `furigana` | Mảng `{base, ruby}` phủ toàn câu — nối các `base` ra đúng `jp`; đoạn không cần furigana có `ruby` rỗng |
| `hits` | Mảng `{start, end, kind}` — vị trí từ đang xét; `kind: "goc"` (phần gốc) tô xanh lục, `kind: "chia"` (đuôi chia) tô cam |
| `tier` | `pho-thong` hoặc `nang-cao` |
| `jp_source` | `tatoeba` (nguyên văn corpus), `agy` (AI viết) hoặc `tay` (người viết — dùng khi máy không sinh nổi câu hợp lệ) |
| `vi_source` | `tatoeba` (bản dịch gốc), `agy` hoặc `tay` |

**Confusable:** `{id, surface, reading, kind, note}` — `id` là neo sang mục kia (đổi mặt chữ không gãy link); `kind` một trong bốn: `khac-nghia`, `khac-ngu-canh`, `cap-tu-tha`, `dong-tu` (§6.4).

**Ví dụ thật** — mục `v-雨-あめ`:

```json
{
  "id": "v-雨-あめ", "surface": "雨", "reading": "あめ", "romaji": "ame",
  "meaning_vi": "mưa", "pos": "danh từ", "jlpt": "N5",
  "note": "Hiện tượng thời tiết mưa rơi; 買う là động từ mua hàng",
  "examples": [
    { "jp": "雨らしい。", "vi": "Giống như mưa vậy.", "tier": "pho-thong",
      "furigana": [{"base":"雨","ruby":"あめ"},{"base":"らしい","ruby":""},{"base":"。","ruby":""}],
      "hits": [{"start":0,"end":1,"kind":"goc"},{"start":1,"end":4,"kind":"chia"}],
      "jp_source": "tatoeba", "vi_source": "tatoeba" },
    { "jp": "また雨だ。", "vi": "Lại mưa rồi.", "tier": "pho-thong" },
    { "jp": "雨は好き？", "vi": "Cậu có thích mưa không?", "tier": "pho-thong" },
    { "jp": "いろいろトラブルもあったけど、雨降って地固まるってことになってほしいね。",
      "vi": "Dù cũng xảy ra đủ thứ rắc rối, nhưng mong là sau cơn mưa trời lại sáng.",
      "tier": "nang-cao", "jp_source": "tatoeba" }
  ],
  "confusables": [
    { "id": "v-飴-あめ", "surface": "飴", "reading": "あめ", "kind": "khac-nghia", "note": "kẹo, đồ ngọt" }
  ]
}
```

## 6. Các điều luật của pipeline

### 6.1 Luật khớp từ trong câu (`findHits`)

Đây là bộ luật quyết định "câu này có thật sự dùng từ đang xét không". Nguyên tắc gốc: **khớp theo token của bộ tách từ, không khớp mặt chữ thô** — để câu dùng dạng chia vẫn nhận, còn mặt chữ nằm trong từ khác hẳn thì loại. Tóm tắt theo nhóm:

1. **Khớp cơ bản:** token khớp mặt chữ, dạng gốc, hoặc dạng chia; kèm **cổng cách đọc** — token phải đọc đúng cách đọc của mục (`後` のち ≠ `後` ご trong 数ヶ月後). Dạng chia chấp nhận khi giữ kana đầu (`いった` của `いく`), có bảng ngoại lệ bất quy tắc.
2. **Luật biên — không khớp trong lòng từ ghép:** từ có kanji phải đứng tự do. Chữ đứng cạnh chữ chỉ chặn khi hai phần **ghép thành một từ có trong JMdict**: `二日` trong `二日酔い` chặn, `見` trong `見上げる` chặn — nhưng hai từ rời là tiếng Nhật bình thường, cho qua (`青い空`, `新しい法`).
3. **Luật kana — không khớp chôn trong token kana dài hơn:** `たて` trong `たてる`, `なる` trong `なるほど`, `く` trong `ください` đều chặn (bộ tách từ gộp cả cụm). Luật áp cho cả nhánh cụm nhiều token: khớp phải **vắt qua ranh giới token**, không được nằm gọn trong token đầu (`ください。` không khớp `く` — bug thật đã bắt được và vá 2026-10-16).
4. **Mục tiền tố/hậu tố (`お～`, `～じゅう`):** từ nằm trong từ ghép chính là ví dụ đúng (`怖がる` cho `～がる`), nên được phép khớp trong từ; cách đọc ghép so phần đầu/đuôi, chấp nhận rendaku (`いっぱい` cho `～はい`, `じゅうぶん` cho `～ふん`); token là một từ JMdict thì phần khớp là mảnh của từ khác — chặn (`撤回` cho `～回`).
5. **Loại token không tính là từ ví dụ:** tên riêng đọc lệch (`朝` ちょう trong `朝型人間`), hậu tố kanji dính ngay sau kanji khác (`家` trong `資産家`, `分` trong `十分`), chữ số nằm giữa số lớn hơn (`五` trong `七十五日`). Hậu tố đứng sau kana vẫn là từ thật (`辺` trong `ここら辺`).
6. **Khớp trong lòng token (mặt chữ dài hơn):** chỉ nhận khi không dính kanji hai bên (`白い` trong `面白い` chặn) **và** cách đọc của token hợp (`嫌` いや không khớp trong `嫌い` きらい — khác nghĩa là từ khác; `忙しい` trong `お忙しい` thì hợp).
7. **Cụm nhiều token:** ghép mặt chữ/dạng gốc của các token liền nhau để bắt từ bị bộ tách từ chẻ đôi (`九日` trong `九` + `日間`), kèm luật biên và cổng đọc ghép; nhánh riêng cho thân chia bị chẻ (`会わせ` = `会わ` + `せ`).
8. **Mục kana, câu viết kanji:** tra "cách viết kanji" của mục qua JMdict (`はく` → `履く`); token nguyên dạng phải đọc đúng cách đọc mục (`家` いえ không lọt cho mục `うち`).
9. **Chế độ nới:** chỉ mở cho mục mà bộ tách từ hầu như không bao giờ đọc ra cách đọc của mục (熟字訓 ngày tháng, `大勢` おおぜい, `明後日` あさって, `辺` bị đọc あたり trong `この辺`). Nhận câu khớp mặt chữ rồi **ghi đè ruby** theo cách đọc mục — tầng AI soi từng câu theo nghĩa. Chế độ nới **không nhận câu mang cách đọc của mục cùng mặt chữ khác** (`風` ふう không nhận câu đọc かぜ) — trừ danh sách ngoại lệ "cùng nghĩa khác tầng nói" (`明日` あす, `私` わたくし, `行く` ゆく, `百` もも — 7 mục).
10. **Ghi đè ruby chỉ khi cần:** câu nới phải "ghi đè được" — đoạn furigana phủ trọn token (không cắt lửng); đoạn thuần kana miễn. Câu khớp cổng chặt thì giữ ruby từ điển (vốn đã đúng: `万が一` まんいち chứa `まん`).

Mọi luật trên có test đơn vị (`lib/furigana.test.mjs`, 55 test). Ví dụ thật:

| Ca | Kết quả | Vì sao |
| --- | --- | --- |
| `評判のベーカリーは毎朝七時に開くが…` cho mục `開く` あく | **loại** | `開く` trong câu đọc ひらく (mục khác — cổng cách đọc) |
| `ちょうど七時半です。` cho mục `七` しち | nhận | token `七時半` đọc しちじはん, khớp phần đầu |
| `午後七時を過ぎると…` cho mục `七` しち | loại | `七` + `時` ghép thành từ JMdict `七時` — luật biên |
| `く` trong `…してください。` cho mục `九` く | loại | kana chôn trong token dài hơn |
| `水を得た魚` cho mục `魚` うお | loại | token `魚` đọc さかな (mục khác) — ca còn thiếu cơ chế, xem §8 |
| `お手洗いはどこですか。` cho mục `お手洗い` | nhận | câu ≤ 10–15 ký tự, từ thông dụng — tầng phổ thông chuẩn |

### 6.2 Luật chọn câu hai tầng

- **Mức phổ thông:** câu rất ngắn + từ ngữ thông dụng. Ưu tiên khung ngoài từ ≤ 10 ký tự (`netLength = độ dài câu − độ dài từ`, để từ dài như `テープレコーダー` không ăn hết budget); nới 15 → 20 → còn lại khi corpus thiếu; xếp theo bậc độ dài khung trước rồi mới đến điểm thông dụng. Tên riêng không tính vào mẫu số điểm thông dụng (`トム` không làm câu thành khó). Câu vướng **ngữ pháp vượt cấp** (blocklist mẫu nổi + thể bị động/sai khiến, trừ khi chính mục là dạng đó — `会わせる`) không được vào tầng phổ thông. Mục **không có câu khung ≤ 10 ký tự với ≥ 75% từ quen** (`plainHard`) thì tầng AI soi lại các câu ngắn nhất (11–15 ký tự): giữ câu thật sự đơn giản, câu khó viết thay bằng câu ≤ 15 ký tự. Mục corpus cạn (0 ứng viên) thì tầng AI viết từ đầu.
- **Mức nâng cao:** câu dài hơn, từ ngoài kho; máy lọc thô + chấm điểm, tầng AI chọn trong 8 ứng viên; hết ứng viên hợp lý thì AI viết mới. Được dùng khẩu ngữ đời thường kể cả từ thô, kèm note cảnh báo cách dùng.
- **Số câu:** mặc định 2 phổ thông + 2 nâng cao; mục có `confusables` hoặc `note` được thêm 1 câu mỗi tầng, tối đa 3 câu mỗi tầng. Mục dưới 3 câu tổng là bất thường; **0 câu chặn merge**.
- **Lọc nhạy cảm** áp cả hai tầng. Bản dịch giữ sắc thái (khẩu ngữ dịch ra khẩu ngữ).
- **Nguồn câu:** ưu tiên Tatoeba (nguyên văn); câu AI viết chỉ khi corpus không đủ. Hiện: 2.907/3.594 câu từ Tatoeba, 687 câu agy viết; 3.190 bản dịch agy, 404 bản dịch Tatoeba gốc.

### 6.3 Luật prompt AI (9 luật)

1. Mỗi mục chọn **đúng 2 câu nâng cao** — tự nhiên, ngữ cảnh thật.
2. Câu lấy từ ứng viên phải giữ **nguyên văn**.
3. Ứng viên không hợp lý thì tự viết; ứng viên rỗng thì **bắt buộc tự viết đủ 2 câu**. Từ đang xét phải **đứng trọn vẹn như một từ** — không nhét vào từ ghép dài hơn (`七つ` đứng riêng, không nằm trong `七つ道具`; `万` đứng riêng trong `万が一`, không nằm trong `一万` hay `何万`).
4. `note` một dòng tiếng Việt — vì sao câu hợp mức nâng cao; câu khẩu ngữ thô phải cảnh báo cách dùng.
5. `vi` giữ đúng sắc thái; câu từ ứng viên đã có `vi` thì chép nguyên.
6. `translations` — dịch các câu phổ thông chưa có bản dịch.
7. Không chạy lệnh shell; giữ nguyên `id`.
8. Chỉ giữ câu dùng **đúng từ với nghĩa và cách đọc** (bộ tách từ có thể đọc lệch — `後` bị đọc ご, `私` bị đọc わたし cho mục わたくし). Mục `relaxed`: câu phổ thông sai thì liệt kê vào `phoThongLoai`; dưới 2 câu dùng được thì viết thêm vào `phoThongThem`. Mục `plain_hard`: soi câu 11–15 ký tự — câu đơn giản giữ, câu khó loại; đảm bảo **ít nhất 2 câu phổ thông dùng được**.
9. Mục có cờ `bat_buoc_kana` (từ có mục cùng mặt chữ khác): từ **phải viết bằng kana** trong mọi câu — mặt chữ kanji luôn bị bộ tách từ đọc sang mục kia. Kana phải **đứng riêng** như một từ (`ちを数える`, `「ち」と読む` — không viết `ちの鳥` dính の). Chỉ đặt trong ngoặc kép khi câu thật sự giải thích cách đọc (`「X」と読む`) — không bọc ngoặc cho câu thường.

Lời gọi theo cụm gộp cả 9 luật vào một prompt; kết quả trả theo `id`, nên một mục hỏng không kéo cả cụm.

### 6.4 Luật dữ liệu

**Từ dễ nhầm (`confusables`)** — bốn kiểu, mỗi liên kết kèm `note` nói rõ lẫn vì cái gì:

| `kind` | Nghĩa | Ví dụ thật |
| --- | --- | --- |
| `khac-nghia` | Cùng mặt chữ/cách đọc, khác nghĩa | `雨` あめ ↔ `飴` あめ (kẹo) |
| `khac-ngu-canh` | Cùng nghĩa, khác ngữ cảnh/tầng nói | `家` いえ ↔ `うち` (nhà mình) |
| `cap-tu-tha` | Cặp tự/tha của cùng một việc | `出る` ↔ `出す` |
| `dong-tu` | Cùng mặt chữ, khác cách đọc | `一月` ひとつき ↔ `いちがつ` |

Liên kết neo theo `id`, lưu một chiều nhưng checker đòi chiều ngược tồn tại. Hiện 130 liên kết: `dong-tu` 48, `khac-nghia` 32, `cap-tu-tha` 30, `khac-ngu-canh` 20.

Nhãn do máy chọn phải theo ba nhánh của `docs/content.md` §Cùng mặt chữ khác cách đọc: cặp cùng mặt chữ **cùng nghĩa** là khác tầng nói → `khac-ngu-canh`; **khác nghĩa** mới là `dong-tu`.

Nhãn của cặp cùng mặt chữ **không do máy quyết**. Máy chỉ đặt một nhãn **tạm** bằng cách so chuỗi `meaning_vi` — trùng thì `khac-ngu-canh`, khác thì `dong-tu` — và đó là suy đoán chứ không phải phân loại, vì ba nhánh khác nhau ở sắc thái và ngữ cảnh dùng, không ở nghĩa tiếng Việt: `いえ` / `うち` cùng nghĩa mà là khác tầng nói; `一月` ひとつき / いちがつ khác nghĩa mà vẫn là cùng mặt chữ khác cách đọc.

Chỗ quyết là file rà: `review-confusables.mjs` dựng `out/review/confusables.md` cho người hoặc agent đọc — mỗi nhóm kèm nghĩa Anh của JMdict, câu ví dụ, loại từ, tự/tha, hay viết kana, bậc, và gợi ý `ent_seq` của JMdict (hai cách đọc về hai mục từ điển khác nhau thì gần như chắc chắn là hai từ). File có checklist ba nhánh, phép thử cho từng nhánh, và câu ghi rõ nghĩa tiếng Việt trùng hay khác **không** dùng làm căn cứ. Kết quả chép vào `LINK_ONLY` trong `build-extra-items.mjs`; nhánh 1 thì gộp mục và chuyển cách đọc phụ vào `reading_variants`, việc này đổi `item_id`.

**Một cách đọc, một lối vào.** Bước ghép bỏ cách đọc phụ nếu đã có mục cùng mặt chữ mang đúng cách đọc đó; nếu không, người học thấy hai lối vào cùng một từ và tiến độ bị chia đôi.

**Rà nội dung là bước bắt buộc của mỗi cụm, không phải việc chạy sau.** `review-content-agy` đứng giữa lúc sinh câu và lúc merge; `apply-content-review` áp kết quả. Lý do: đo trên 50 mục đã ship cho thấy 13/14 câu hỏng là câu Tatoeba bị chọn sai, không phải câu agy viết (0,1% câu agy viết bị bắt, 0,4% câu Tatoeba) — nên sửa prompt không giúp, chỉ có rà mới bắt.

**Rà nội dung bằng mô hình là sàng lọc, không phải duyệt.** `review-content-agy.mjs` cho agy đọc nghĩa Việt, câu ví dụ và bản dịch của từng mục, trả về danh sách mục bị nghi kèm lý do. Nó bắt được lỗi lộ liễu (nghĩa thiếu sense chính, câu dùng sai từ, dịch lệch) và không có thẩm quyền về ngữ nghĩa — nên kết quả chỉ dùng để giảm số mục người phải đọc, không thay bước đọc.

**Đo độ tin, không hỏi model tự chấm.** `review-confusables-agy.mjs` từng có trường `confidence` để agy tự cho điểm 0–1; bỏ sau khi đo: 36 cặp rơi hết vào 0,82–0,98, không cặp nào dưới 0,7, kể cả cặp mà lần chạy sau nó đổi nhánh. Thay bằng **bất ổn giữa hai lần chạy** — script giữ bản lần trước ở `out/review/confusables-answers.prev.json` và đánh dấu cặp đổi nhánh; đó mới là chỗ cần người đọc. Nó cũng bắt agy khai `evidence` (một tín hiệu đã quyết định nhánh), và máy đối chiếu lại: khai `jmdict-khac-muc` mà hai mục cùng `ent_seq`, hoặc khai `tang-noi` mà note không có dấu hiệu tầng nói, là bị đánh dấu.

**Chưa có cổng cho "cặp đã rà":** hiện nhãn tạm của máy vẫn vào được bản ship nếu chưa ai rà. Khi bảng tay phủ hết các cặp cùng mặt chữ thì bật luật "mọi cặp cùng mặt chữ trong bản ship phải có dòng tay" — lúc đó nhãn không còn do máy đoán. Xem §8.

**`note` bắt buộc cho mọi nhãn.** Thứ tự: agy hoặc tay viết trước, máy suy sau (`lib/confusable-note.mjs`). Máy suy được ba nhãn vì lý do là cấu trúc: `khac-nghia` lấy nghĩa Việt của mục đích; `cap-tu-tha` đọc thẻ tự / tha của hai mục; `dong-tu` nói cách đọc kia nghĩa là gì, và khi hai nghĩa trùng thì nói thẳng là khác cách đọc thay vì bịa ra khác biệt. `khac-ngu-canh` không có tầng máy — khác nhau ở chỗ dùng là chuyện ngữ nghĩa, phải người hoặc agy viết; gate chặn nếu rỗng.

**Cách đọc khác nhau của cùng mặt chữ** — luật 3 nhánh (chốt dần, nhánh 1 còn mở — issue #22):

1. Khác do **môi trường âm** (`なに`/`なん`, `よん`/`し`, `なな`/`しち`) → một mục + `reading_variants`. Hiện 13 mục mang trường này.
2. Khác do **tầng nói** (`あす`/`あした`, `さくじつ`/`きのう`, `わたくし`/`わたし`) → **mục riêng** + liên kết `khac-ngu-canh`.
3. Khác do **nghĩa** (`いちがつ`/`ひとつき`) → **mục riêng** + liên kết `dong-tu`.

**Bù âm đọc theo cụm** — màn chữ liệt kê âm đọc; bấm âm nào phải ra ít nhất một từ. Âm nào chưa có từ thì lên danh sách (`gap-report`), xử theo cụm (cụm chữ N5 xong: 160 ứng viên → 130 mục; còn 1.032 âm trống, cụm N4 kế tiếp). Từ hiếm vẫn vào kho kèm `note` "từ ít dùng"; chỉ loại từ cổ/lỗi thời.

**Bậc JLPT** — mục gốc N5 theo danh sách tanos; mục bù theo bộ tanos N4–N1, mục ngoài bộ tra qua research (agy + soi jisho, nguồn từng mục lưu file) + sửa tay khi nguồn xếp lệch rõ; không nguồn nào xếp thì **để rỗng, không đoán** (hiện 56 mục rỗng — chờ góp ý người dùng hoặc research sau).

### 6.5 Luật quy trình

- **Spec-first:** thay đổi hành vi bắt đầu từ tài liệu; spec duyệt trước, code sau.
- **Cụm là đơn vị duyệt và ship; lô là đơn vị gọi AI.** Không có trạng thái ẩn giữa các cụm. Chạy lại một cụm không sửa và không phụ thuộc cụm khác.
- **File kết quả của cụm là state duy nhất.** Sửa tay và sinh lại cùng sống trong `out/clusters/<id>.json`; sinh lại bỏ qua `id` đã có. Không có file trạng thái song song, không có `.bak` tích luỹ.
- **Chỉ cụm toàn `ok` mới được ghi.** Mục `failed` hoặc `blocked` chặn lần ghi của cả cụm và được liệt kê để sửa.
- **Guard ghi:** `merge-examples-v2` từ chối ghi khi có mục rỗng câu, sai shape, trùng `id` giữa hai cụm, hoặc còn mục chưa `ok` — không ship dữ liệu hỏng.
- **Checker phải 0** trước commit; test lib + FE phải xanh.
- **Một commit một thay đổi logic**; commit message tiếng Anh, issue/PR tiếng Việt.
- **Người duyệt nội dung AI:** `review-examples.mjs --cluster=<id>` + `review-jlpt-research.mjs` đổ bảng duyệt; kết quả AI không tự động vào bản ship.

## 7. Runbook

**Chu kỳ một cụm (thứ tự bắt buộc):**

```bash
cd frontend
npm ci --prefix scripts                 # deps pipeline (một lần; scripts/package.json riêng)
cd scripts/content
node build-input.mjs --level=N4 --limit=100    # danh sách mục chưa ship của bậc
node build-vocab.mjs --cluster=jlpt-n4-02 --input=out/inputs/n4.json   # dựng mục + manifest
node translate-agy.mjs vocab out/clusters/jlpt-n4-02.translate-in.json out/clusters/jlpt-n4-02.vi.json 35
node merge-vocab.mjs --cluster=jlpt-n4-02      # mục đủ trường: nghĩa Việt, romaji, pos, chia
node build-examples-v2.mjs --cluster=jlpt-n4-02  # ứng viên câu của cụm
node pick-advanced.mjs --cluster=jlpt-n4      # mỗi lô 25 mục một lời gọi, ghi luỹ tiến
node review-examples.mjs --cluster=jlpt-n4    # đổ out/review/jlpt-n4.md
# người đọc file duyệt, sửa thẳng out/clusters/jlpt-n4.json
node merge-examples-v2.mjs --cluster=jlpt-n4  # guard + gate + cụm toàn ok, ghi src/
node check-examples-quality.mjs
node --test lib/furigana.test.mjs
```

Chữ kanji mới của cụm cần ba bước riêng, sau khi cụm có mục: `build-kanji --cluster=<id>` (thêm chữ vào `out/kanji.base.json`), `translate-agy.mjs kanji` + `translate-agy.mjs kanji-hanviet` cho phần chữ còn thiếu nghĩa, rồi `merge-kanji.mjs` và `build-kanji-words.mjs --cluster=<id>`. Bỏ bước nào thì cổng `kanji-coverage` báo liên kết chết hoặc giao diện chi tiết chữ trống.

**Mục của cụm phải qua `merge-vocab --cluster` trước khi ghép ví dụ.** Bước đó mới suy `romaji`, `pos`, `tự/tha`, nhóm chia và gắn nghĩa Việt đã dịch. Bỏ qua thì mục vào kho ở dạng thiếu trường: cổng cũ vẫn xanh (không checker nào đòi `meaning_vi`), test giao diện mới là thứ đỏ lên. Giờ `meaning-vi` và `pos` chặn ở cổng.

`build-vocab --cluster=<id> --input=<file>` dựng mục từ danh sách input (`.csv` cùng cột với `n5-source.csv`, hoặc `.json` `[{surface, reading, jlpt}]`), ghi `out/clusters/<id>.base.json`, và tạo manifest `status: sinh` nếu chưa có — manifest đã có thì không ghi đè. `build-input.mjs` sinh file input của một bậc từ cache JLPT, tự trừ mục đã ship.

`build-examples-v2 --cluster=<id>` giới hạn **mục được xử lý** theo cụm nhưng vẫn dùng cả kho làm mẫu số của điểm "từ quen" — cắt mẫu số thì mọi từ đều thành từ lạ và thang dễ đọc sai hết.

`pick-advanced --cluster=<id>` bỏ qua mục đã có trong `out/clusters/<id>.json`; `--force` sinh lại cả cụm và xoá sửa tay. `merge-examples-v2 --cluster=<id>` chỉ thay ví dụ của mục trong cụm, mục ngoài cụm giữ nguyên bản đang ship.

**Sinh lại toàn bộ:** chạy chu kỳ trên cho từng cụm, theo thứ tự bậc.

**Thêm mục vào cụm:** thêm `item_id` vào manifest → chạy lại chu kỳ cụm (tầng nền chỉ dựng mục mới, mục đã có giữ nguyên).

**Sửa một mục hỏng:** sửa thẳng trong `out/clusters/<id>.json` rồi `merge-examples-v2 --cluster=<id>`. Muốn máy sinh lại một mục thì gỡ mục đó khỏi file, chạy `pick-advanced.mjs --cluster=<id>` — lần chạy bỏ qua mục còn trong file, chỉ điền mục đã gỡ. `--force` sinh lại cả cụm và xoá mọi sửa tay. Không còn `prune-raw`.

**Một người ghi:** `merge-vocab.mjs` chỉ ghi `out/vocab.merged.json`; chỉ `merge-examples-v2.mjs` ghi vào `src/` (kèm guard) — chạy lẻ từng bước không hạ cấp ví dụ.

## 8. Số liệu hiện tại và giới hạn đã biết

**Số liệu (2026-11-21, đo bằng `report-stats.mjs`):** 956 mục (N5 721 · N4 116 · N3 31 · N2 14 · N1 18 · rỗng 56) · 3.801 câu (Tatoeba 3.113 · agy 674 · tay 14) · 520 chữ · 520 khoá chỉ mục · 130 liên kết dễ nhầm (`dong-tu` 46 · `khac-nghia` 32 · `cap-tu-tha` 30 · `khac-ngu-canh` 22) · 93 mục có `note` · 17 mục `reading_variants` · 82 test lib · 310 test FE. Kiểm: **11 lỗi `doc-sai`** (nợ đã biết: 9 câu ở lượt `fix-wrong-word-examples.json` chờ duyệt, 2 ruby `女子高生`/`円居`), 158 cảnh báo.

**Giới hạn đã biết (đang mở):**

1. **Cách đọc sống trong từ ghép** — câu đúng nhưng viết kanji trong từ ghép đang bị luật biên chặn: `七` しち trong `七時`, `九` く trong `九月`, `魚` うお trong `魚河岸`, `空` から trong `グラスが空になる`. Hệ quả: `魚-うお` chỉ có 1 câu, `空-から` không có câu nâng cao. Cơ chế đề xuất: căn chỉnh furigana của từ ghép để biết chữ nào mang cách đọc mục (issue #22).
2. **56 mục `jlpt` rỗng** — không nguồn nào xếp bậc; chờ góp ý người dùng.
3. **1.032 âm đọc trống** — cụm N4 (~226 âm) chờ làm, sau khi chốt luật #22.
4. **15 chữ lọt chỉ mục** — chữ xuất hiện trong mục từ nhưng chưa có mục chữ (具 場 妻 役 惚 檀 残 焼 献 神 組 虫 陰 雲 駄).
5. **Màn "Nguồn" của app chưa có** — giấy phép CC BY của tanos cần attribution; đang là việc FE.
6. `out/clusters/<id>.json` nằm trong `out/` (không commit), nên skip-existing của `pick-advanced` chỉ có tác dụng trên máy đã chạy — máy mới phải sinh lại từ đầu. Cụm đã ship mà chưa có file này thì seed bằng `seed-cluster-examples.mjs`; chưa seed thì nội dung của cụm đó không sửa được qua đường cụm và không được hưởng bước rà.
7. **56 mục không có bậc** nằm trong cụm kỹ thuật `unlevelled`, nen chúng đi qua đường cụm và được rà như mọi mục. Gán bậc cho chúng vẫn là việc nội dung chưa làm (`jlpt-research` mới phủ một phần).
8. **Cụm chủ đề chưa có** — luật ở §2 mới là luật, chưa có manifest và chưa có code.
9. ~~`surface_variants[].note` / `reading_variants[].note` không có checker~~ — đã đóng: 11 note còn thiếu được agy soạn nháp (`review-variants-agy.mjs`), người đọc lại, chép vào `VARIANT_NOTES`; checker `variants` giờ chặn mọi biến thể thiếu note. Tổng 30 biến thể trên 16 mục, 0 thiếu.
10. **`check-examples-quality` chưa có hình dạng §4.5** — nó kiểm đầu ra agy trước khi ghép (đọc `out/`, cần trạng thái pipeline), không kiểm một mảng mục đã ship, nên vẫn là script riêng. Các checker từng thiếu (`meaning-vi`, `quotes`, `plain-length`, `example-count`, `example-derived`) đã có trong registry; `notes` không phải checker — nó nằm trong hash và quy ước nội dung.
11. ~~`行く` hai lần biểu diễn~~ — đã đóng: bước ghép giờ tự bỏ cách đọc phụ nếu có mục cùng mặt chữ mang đúng cách đọc đó (`bỏ cách đọc phụ trùng mục riêng`), nên `v-行く-いく` mất biến thể ゆく và hai mục nối nhau bằng `khac-ngu-canh`. Luật chung: **một cách đọc không thể vừa là biến thể vừa là mục riêng.** Bốn cặp cùng lớp đã gộp xong: `何` なに←なん, `四` よん←し, `九` きゅう←く, `千` せん←ち — mỗi mục giữ `reading_variants` kèm note, bậc lấy bậc dễ nhất. Câu của bốn mục bị bỏ không mang sang: phần lớn là câu meta ("「し」と読む") hoặc kana ép sai (`く月`).
12. ~~Cặp cùng mặt chữ còn ca mở~~ — đã chốt. `review-confusables.mjs` báo 32 nhóm / 36 cặp; `review-confusables-agy.mjs` đề xuất nhánh, người quyết. Kết quả: 25 cặp khớp dữ liệu, 8 cặp đổi sang `khac-ngu-canh` (`明日`, `行く`, `魚`, `九`, `昨日`, ba cặp của `私`), cộng `十` じゅう/とお (`とお` là cách đếm thuần Nhật, không phải biến âm trong từ ghép nên giữ hai mục). "
       "`今日` きょう/こんにち giữ `dong-tu`: nghĩa khác thật (hôm nay / ngày nay), note đã nói rõ. "
       "`キロ` kg/km giữ `khac-nghia` — trùng cả mặt chữ lẫn cách đọc nên không phải `dong-tu`; prompt của agy đã sửa cho ca này. "
       "`後` のち/あと không thuộc nhóm: JMdict xếp hai mục riêng.
13. **Chất lượng nội dung hiện tại (đo 2026-11-21).** Hai lượt rà toàn kho bằng `review-content-agy`: lượt một bắt 200/956 mục (21%), lượt hai sau khi áp còn **129/956 (13%)**. Đã áp lượt một; lượt hai chưa áp. Lỗi còn lại chia ba nhóm: câu dùng nghĩa khác của cùng từ (160 câu), nghĩa tiếng Việt thiếu sense chính của JMdict (39 mục), note khẳng định sai ngữ pháp (4). Đây là **sàn do mô hình phát hiện** — tỉ lệ thật có thể cao hơn, và lớp ngữ nghĩa không có cổng máy nào gác. Câu người viết tay cũng bị đánh dấu (`はく`), nên nguồn không phải bảo đảm.

14. **Cách chia động từ bị nhận nhầm là cùng từ:** `来たる` (sắp tới, văn viết) nhận câu của `来る` (`電車来たよ。`) vì cổng đọc cho qua dạng chia giữ kana đầu. Cùng lớp với `青`/`青い` nhưng đi qua đường chia, không phải đường mặt chữ. Chỉ rà ngữ nghĩa bắt được.
15. **Nợ của hai luật mới** — `quotes` cảnh báo 5 mục (câu phổ thông bọc tên riêng hoặc cả đoạn hội thoại: `うち`, `エレベーター`, `空く`, `魚`, `落る`), `plain-length` cảnh báo 33 câu trên 28 mục vượt trần 20. Cả hai là nội dung ship từ trước khi có luật; danh sách nằm trong file checker và phải ngắn dần, không được dài thêm. Nội dung mới vi phạm là lỗi chặn ghi. `example-count` cảnh báo 42 mục chỉ có 1 câu một tầng và 5 mục rỗng hẳn một tầng (`はく`, `空-から`, `行き`, `～会`, `もし`) — mục rỗng tầng hiện "chưa cập nhật" ở cả tab. Riêng cụm `jlpt-n4-02`, agy rà ra 23 câu hỏng và 7 nghĩa thiếu sense; đã bỏ câu và sửa nghĩa. Hai mục `～会`, `もし` mất hết câu phổ thông vì cả hai câu đều sai — tab Phổ thông của chúng hiện "chưa cập nhật" cho tới lần sinh lại.
16. **Chưa có màn duyệt nội dung** — vòng duyệt hiện tại là `review-examples.mjs` đổ markdown rồi sửa tay trong file. Màn duyệt và câu hỏi lưu ở đâu (file hay cơ sở dữ liệu) chưa chốt; nó cần một spec riêng, và nên viết sau khi có một cụm thật đã đi hết vòng duyệt để biết chỗ đau thật.

**Số liệu lấy từ đâu:** `node frontend/scripts/content/report-stats.mjs` in đúng các con số trên. Chép tay đã trôi hai lần (test lib ghi 42 khi thực tế 52; liên kết dễ nhầm ghi 172 khi thực tế 138), nên mỗi lần số đổi thì chạy script rồi dán kết quả.

## 9. Nhờ góp ý

Gửi người review (không cần đọc code — mọi thứ ở trên là đủ ngữ cảnh):

1. **Cụm (§2)** — mỗi mục thuộc đúng một cụm JLPT, cụm chủ đề chỉ chọn trên kho. Luật này có chặn mất ca nào bạn cần không? Trần 100 mục có hợp với nhịp duyệt thật không?
2. **Bảng phủ checker (§4.5)** — trường nào còn thiếu cổng? Hai lỗ hổng đã biết là note của biến thể và `meaning_vi` (đang có checker mới nhưng ngưỡng cần chốt).
3. **Bộ luật khớp từ (§6.1)** — 10 nhóm luật có chồng lấn/thiếu sót gì không? Cách xử ca "cách đọc sống trong từ ghép" (§8.1) nên làm gì?
4. **Định nghĩa hai tầng phổ thông/nâng cao (§6.2)** — ngưỡng ≤10 ký tự + 75% từ quen cho "phổ thông" có hợp lý cho người học N5 không?
5. **Mô hình dữ liệu (§5)** — fields có thừa/thiếu cho màn tra cứu + SRS tương lai?
6. **Mở rộng N4–N3** — với cụm 100 mục, điểm nghẽn nào sẽ vỡ trước: corpus Tatoeba, luật khớp, hay bước duyệt?
