---
serve-purpose: Hợp đồng giữa bộ kiểm và nơi gọi — dữ liệu vào ra, mã thoát, thời hạn, đường dẫn.
---

# Hợp đồng

## Đường của người và của máy

| Lệnh | Vào | Ra | Dùng khi |
| --- | --- | --- | --- |
| `node check.mjs` | đọc snapshot `.content/vocab.json` (hoặc `--items=<file>`) | báo cáo dạng text | kiểm tay, hook pre-commit |
| `node check.mjs --checks=reading,quotes` | như trên | text | chạy một tập |
| `node check.mjs --items=- --format=json` | mục từ stdin | JSON | nối vào công cụ khác |
| `node check-cli.mjs` | `{ items, corpus }` từ stdin | JSON | một lượt rồi thoát |
| `node check-server.mjs` | NDJSON, nhiều lượt | NDJSON | **backend** |

Cả năm gọi **cùng** `runChecks`; khác nhau ở hình dạng vào ra, không ở luật.

## Tiến trình sống (backend dùng cái này)

`check-server.mjs` giữ tiến trình qua nhiều yêu cầu. Lý do là con số: analyzer và JMdict parse mất **1,95 giây** mỗi lần dựng, còn phần kiểm 956 mục chỉ **0,39 giây**.

Đo thực tế ba lượt liên tiếp trên cùng kho:

| Lượt | Thời gian |
| --- | --- |
| 1 (khởi tạo) | 1.951 ms |
| 2 | 407 ms |
| 3 | 386 ms |

Giao thức NDJSON:

```
vào:  { "id": 1, "items": [...], "corpus": [...] }
ra:   { "id": 1, "ok": true,  "report": { checked, errors, warnings, statuses, hashes, collisions } }
      { "id": 1, "ok": false, "failure": "..." }
```

- `id` do backend cấp; trả lời lệch `id` là hỏng.
- Một yêu cầu lỗi không giết tiến trình: lỗi nằm trong `failure`, lượt sau vẫn dùng phần đã nạp.
- Tiến trình chết thì backend dựng lại ở yêu cầu kế tiếp.
- Rảnh quá `CONTENT_GATE_IDLE_MS` (mặc định 10 phút) thì tiến trình tự thoát để trả lại ~800 MB.
  Timer chỉ hẹn khi **đang rảnh**: hẹn lúc nhận yêu cầu là giết tiến trình giữa lượt,
  vì một lượt lạnh mất 1,8 giây còn timer thì không biết. Đã có test hồi quy.
- **Sửa code checker thì phải dựng lại tiến trình con.** Nó nạp module đúng một lần lúc khởi động; sửa `checks/*.mjs` rồi gọi lại sẽ vẫn chạy luật cũ cho tới khi tiến trình chết (dừng nó, hoặc đợi rảnh 10 phút). Đã mất một lượt debug vì đúng cái này.
- Pipe vỡ (backend chết) thì thoát sạch, không in stack trace.
- Backend giới hạn hàng đợi dòng ở 8; nhiều hơn là sai giao thức và tiến trình bị dừng.
- Ngữ cảnh (analyzer, spellings, kanji) được cache theo `here` + tập `needs` — không có cache này thì lượt thứ hai vẫn chậm như lượt đầu.

## Hình dạng `check-cli.mjs`

Vào:

```json
{ "items": [ /* VocabItem */ ], "corpus": [ { "id": "", "surface": "", "reading": "", "source": "kho" } ] }
```

Ra:

```json
{
  "checked": 956,
  "durationMs": 1836,
  "errors": [ { "item_id": "", "field": "", "code": "", "message": "", "related_item_id": "" } ],
  "warnings": [ "" ],
  "statuses": { "v-雨-あめ": "ok" },
  "hashes": { "v-雨-あめ": { "content": "", "examples": "" } },
  "collisions": [ { "kind": "cung-cach-doc", "surface": "", "members": [] } ]
}
```

`corpus` là kho hiện có **cộng** các mục đang chờ ở lô khác. Thiếu vế thứ hai thì hai lô cùng thêm một chữ sẽ cùng qua cổng.

## Năm luật backend thi hành

Một lượt chạy chỉ được coi là xong khi đủ cả năm. Thiếu bất kỳ điều nào là thất bại — **không có báo cáo không bao giờ được đọc thành "0 lỗi"**.

| Luật | Bắt được |
| --- | --- |
| process còn sống | chết giữa lượt |
| stdout parse được thành JSON | process chết, output cụt |
| `id` trong trả lời khớp yêu cầu | trả lời lẫn giữa hai lượt |
| `checked` bằng số mục đưa vào | chết sau khi kiểm 400/956 |
| xong trong 60 giây | treo, deadlock pipe |

Quá hạn thì backend `destroyForcibly()`. Ghi stdin, đọc stdout và stderr phải chạy **song song**: ghi hết rồi mới đọc là deadlock khi pipe đầy.

## Chi phí một lượt

Đo trên kho 956 mục:

| Phần | Thời gian | RSS sau khi chạy |
| --- | --- | --- |
| 10 checker không cần dữ liệu | 31 ms | 112 MB |
| `kanji-coverage` | 5 ms | 116 MB |
| `match` (analyzer + JMdict) | **1.817 ms** | **799 MB** |

Toàn bộ chi phí nằm ở `match`. Backend giữ một semaphore FIFO: request thứ hai xếp hàng, chờ tối đa 30 giây; chỉ trả **429** khi hàng đợi đầy (8) hoặc chờ quá trần. Không chạy song song — hai lượt là 1,6 GB.

## Bộ nhớ

### Số đo

100 lượt liên tiếp trên cùng một tiến trình, cùng kho:

| Cách đo | heapUsed | heapTotal |
| --- | --- | --- |
| Không ép GC | 234 → **356 MB** | 288 → 400 MB |
| Ép `global.gc()` sau mỗi lượt | **197,8 MB, đứng yên** | ~256 MB, đứng yên |

Đọc ra: **không rò rỉ.** V8 để rác tích lại rồi mới dọn, và nới heap theo tốc độ cấp phát. Con số leo dần trong lần đo đầu là rác chưa dọn, không phải bộ nhớ bị giữ.

Tách theo checker để chắc: 10 checker rẻ giữ heap phẳng ở 9 MB; `match` một mình phẳng ở 210 MB. Không có chỗ nào tự phình.

### Tái lập

```bash
# ép GC để thấy bộ nhớ thật sự được giữ
node --expose-gc -e '
  const { runGate } = await import("./scripts/content/lib/gate.mjs");
  const items = JSON.parse(readFileSync(".content/vocab.json","utf8")).slice(0,120);
  for (let i = 1; i <= 100; i++) {
    await runGate({ items, corpus: [] }, { here: process.cwd()+"/scripts/content" });
    global.gc();
    if (i % 20 === 0) console.log(i, Math.round(process.memoryUsage().heapUsed/1048576));
  }'
```

### Đọc RSS của tiến trình checker

RSS của checker **gồm rác V8 chưa dọn**, nên 900 MB không có nghĩa là rò rỉ. Ba mốc để đọc (số đo của từng lượt nằm trong `metrics`; muốn xem trực tiếp thì `ps -o rss= -p <pid>`):

| RSS | Nghĩa |
| --- | --- |
| ~200 MB | chưa chạy lượt nào có `match` |
| 800–950 MB | đã nạp analyzer + JMdict, cộng rác chưa dọn |
| không còn tiến trình | đã tự thoát vì rảnh 10 phút |

Cần trần cứng thì đặt `--max-old-space-size` cho tiến trình con; V8 sẽ dọn sớm hơn thay vì nới heap.

## Vòng đời tiến trình

- **Timer idle chỉ hẹn khi đang rảnh.** Hẹn lúc nhận yêu cầu là giết tiến trình giữa lượt — một lượt lạnh mất 1,8 giây còn timer thì không biết. Đã có test hồi quy với idle 100 ms và một lượt thật.
- Rảnh quá `CONTENT_GATE_IDLE_MS` (mặc định 10 phút) thì tự thoát để trả lại ~800 MB; backend dựng lại ở yêu cầu kế tiếp.
- Tiến trình chết thì backend dựng lại. Lỗi của một yêu cầu **không** giết tiến trình: lỗi nằm trong `failure`, lượt sau vẫn dùng phần đã nạp.
- **Sửa code checker thì phải dựng lại tiến trình con.** Nó nạp module đúng một lần lúc khởi động; sửa `checks/*.mjs` rồi gọi lại sẽ vẫn chạy luật cũ cho tới khi tiến trình chết (dừng nó, hoặc đợi rảnh 10 phút). Đã mất một lượt debug vì đúng cái này.
- Pipe vỡ (backend chết) thì thoát sạch, không in stack trace.
- Backend giới hạn hàng đợi dòng ở 8; nhiều hơn là sai giao thức và tiến trình bị dừng, thay vì để hàng đợi phình trong heap JVM.
- Ngữ cảnh (analyzer, spellings, kanji) cache theo `here` + tập `needs` — không có cache này thì lượt thứ hai vẫn chậm như lượt đầu.
- **Dữ liệu dẫn xuất được dựng lại khi thiếu.** Câu ví dụ thiếu `furigana` hoặc `hits` (ví dụ do người sửa bằng form) được tách từ lại và sinh hai trường đó trước khi kiểm; kết quả trả trong `derived: [{ id, examples }]` để backend ghi bản đã bổ sung. Từ điển furigana lấy từ `CONTENT_FURIGANA_DICT` (mặc định `<gốc>/.cache/JmdictFurigana.json`); không có thì ruby lấy thẳng từ cách đọc kuromoji.

## Biến môi trường

Đường dẫn tham chiếu không suy ra từ vị trí file, vì trong image backend thư mục không nằm ở `../../` như trong repo.

| Biến | Mặc định | Dùng cho |
| --- | --- | --- |
| `CONTENT_SCRIPTS_DIR` | thư mục chứa `check-server.mjs` | gốc của `scripts/content` |
| `CONTENT_JMDICT_GZ` | `<gốc>/.cache/JMdict_e.gz` | `match` — cách viết kanji của JMdict |
| `CONTENT_KANJI_DIR` | `<gốc>/../../src/features/dictionary/data` | `kanji-coverage` — `kanji.json`, `kanji-words.json` |

Bên backend, ba biến này là env của tiến trình con. Phía Spring đọc bảy property `app.content.gate.*` từ bảy biến `CONTENT_GATE_*`; bảng đầy đủ ở `backend/docs/configuration.md` §Biến môi trường.
