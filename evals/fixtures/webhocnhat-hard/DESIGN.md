# Design — Ganbarou

Hệ thị giác "mực trên giấy", đảo tối. Chữ Nhật là nhân vật chính, chữ Việt là sàn đọc.

---

## 1. Nền tảng

### Màu

| Token | Giá trị | Dùng cho |
|---|---|---|
| `--bg` | `#151614` | nền mực toàn app |
| `--fg` | `#ECECE6` | chữ giấy |
| `--fg-60` / `--fg-38` | `rgba(236,236,230,.60)` / `rgba(236,236,230,.34)` | chữ phụ / chữ mờ |
| `--rule` / `--rule-strong` | `rgba(236,236,230,.14)` / `rgba(236,236,230,.30)` | đường dữ liệu / đường biên |
| `--card` | `#1B1C19` | bề mặt phụ (flyout, thẻ học) |
| `--rank` | `#7FA98B` | cấp độ, thanh EXP ở Bộ sưu tập, trạng thái "đang đứng" |
| `--heat-1` … `--heat-4` | `#E5A05C` `#E07A3C` `#D9563F` `#B93A2A` | **họ màu nóng** — hai việc: số **ngày liên tiếp** đổ màu theo độ dài (1–6 · 7–13 · 14–29 · 30+), và **nút gợi ý của hệ** dùng `--heat-2` |
| `--red` | `#D96A5C` | chữa bài (tensaku) |
| `--gold` | `#D9B15C` | **thông báo** — chuông hai dáng và nút `Mở →` trong chi tiết tin (xem §4) |
| `--info` | `#7B99CC` | **nhãn loại góp ý và khối thống kê Chủ đề** — nhãn nền đặc trên trang Góp ý của khu quản trị (xem §4); khối `Mục` ở chi tiết Chủ đề dùng tint 20% |

Ngoại lệ bổ sung: màu tier được dùng trên thẻ kho cá nhân (`docs/features/inventory.md`), không chỉ trên ô thông thạo.

Luật: **hai màu có việc** — xanh đai (tiến độ/cấp độ, ✓ liên kết) và đỏ chữa bài (lỗi, ✕ chưa liên kết). Thêm năm ngoại lệ có tên: hệ **màu tier** (chỉ ô thông thạo), **họ màu nóng** `--heat-1…4` (số ngày liên tiếp và nút gợi ý), **bảng màu vườn** (chỉ chế độ Isometric của khối Nhịp học — xem §4), **vàng thông báo** `--gold` (chỉ widget thông báo — xem §4), và **màu loại góp ý** (nhãn loại trên trang Góp ý của khu quản trị: lỗi = `--red`, góp ý = `--heat-2`, khác = `--rank`, nội dung = `--info`; khối `Mục` ở chi tiết Chủ đề dùng `--info` tint 20%). Nhãn đó tô nền đặc, chữ `--bg`; badge trạng thái góp ý vẫn là mực. Mọi thứ còn lại là mực, phân biệt bằng *độ đậm* (opacity của `--fg`). Tracker mật độ đọc bằng mực, không bằng màu.

Cấm: gradient, glow, bóng đổ, kính mờ, xám riêng ngoài thang mực. Ngoại lệ đã chốt: hệ **màu tier** + gradient/halo cho trạng thái thông thạo trên lưới nội dung (xem §4, "Thông thạo từng chữ"), **họ màu nóng** cho số ngày liên tiếp cùng nút gợi ý (xem §4, "Nhịp học"), và **bảng màu vườn** cho chế độ Isometric của khối Nhịp học (xem §4, "Nhịp học"), và **vàng thông báo** cho widget chuông (xem §4, "Thông báo") — chỗ duy nhất trong app được phép có chiều sâu thật, ánh sáng và bóng đổ.

### Chữ

- **JP — `Noto Serif JP`** (300/400/600): tiêu đề, nav, văn bản tiếng Nhật dài
- **JP — `Noto Sans JP`** (400/600): chữ học trên bảng chữ kana (lưới, chữ lớn trong chi tiết, dãy gõ)
- **JP viết tay — `Zen Kurenaido`**: mẫu "viết tay" trong khối dạng chữ của chi tiết kana
- **VI — `Be Vietnam Pro`** (400/500/600): nhãn, ghi chú, nút

Thang chữ dùng thật:

| Cỡ | Vai |
|---|---|
| 76px serif 300 | chữ học lớn (kana, từ) |
| 30px sans 600 | tiêu đề màn |
| 22–24px serif 600 | con số trạng thái (cấp, EXP) |
| 21px serif 300 | câu ví dụ tiếng Nhật |
| 16–18px | nav JP, nghĩa từ |
| 13.5–14.5px | body |
| 12.5px | chữ phụ |
| 10.5–11px caps, tracking .14–.18em | nhãn nhỏ |

Không dùng font mảnh ở cỡ nhỏ — body tối thiểu 12.5px; nét mảnh chỉ thuộc về thứ lớn (kana, con số, đường kẻ).

**Chữ trên giao diện.** Không dùng dấu chấm giữa (U+00B7) và gạch dài (U+2014) trong bất kỳ chuỗi nào người dùng đọc: nhãn, tiêu đề, thông báo, tooltip, `aria-label`, nội dung modal. Dùng dấu phẩy, dấu hai chấm, ngoặc, hoặc tách thành câu mới; khoảng số dùng gạch nối. Lý do: hai ký tự đó vừa dễ thành lỗi font khi chữ Việt viết hoa, vừa không mang nghĩa ổn định. Tài liệu này và các chuỗi cũ còn sót; sửa khi chạm tới chỗ đó.

### Hình khối & khoảng cách

- Bo góc **0** ở mọi nơi; không bóng; không viền panel
- Thanh cuộn mảnh, nền trong suốt, ngón mực `--rule-strong` — cùng luật phân cấp bằng độ đậm; trỏ vào đậm lên
- Nhịp dọc: sàn `28px` giữa các khối, `56px` giữa các hàng, `80px` giữa hai cột
- Trong khối: nhãn cách nội dung `22px`; nhãn hàng lưới cách ô đầu `16px`
- Sidebar rộng `216px`; nav cách nhau `18px`, mỗi mục đệm `7px` dọc
- Lưới ô có nhịp riêng, dày hơn nhịp khối: khe `20×28px`, khe giữa khối mực `48×56px` (desktop)
- Chuyển động: opacity + nhích `6px`, `120ms` cho nội dung / `90ms` cho hàng tool, easing `cubic-bezier(.22,.61,.36,1)`; không bounce, không trượt dài (chi tiết §3)

## 2. Luật bố cục

1. **Một điểm neo mỗi màn.** Màn "làm" (phiên học): điểm neo là nội dung. Màn "trạng thái" (dashboard): điểm neo là khối dữ liệu lớn nhất. Không hai thứ cùng tranh sáng.
2. **Đường kẻ chỉ khi mang thông tin** — lưới ô viết, baseline đồ thị, vạch tiến độ. Không kẻ phân cách, không khung bao: phân chia bằng khoảng trống và cỡ chữ.
3. **Lưới phẳng, cột đều nhau.** Mọi khối fluid, lấp đủ bề ngang màn hình — không `max-width`.
4. **Nhịp dọc giãn đều** giữa header / các hàng / footer (`space-between` + sàn gap).
5. **Mobile ngang hàng laptop.** Mọi tương tác hover có đường tap tương đương; nav nhóm mở bằng tap, flyout chuyển thành inline trên mobile.
6. **Căn giữa khối có tiêu điểm; bảng quét theo hàng thì sát trái.** Hàng tabs/tooling và khối nội dung có tiêu điểm — lưới bảng chữ + panel, workbench viết, phiên gõ, hero, card auth — đặt giữa theo chiều ngang. Bảng chọn dày mà người dùng quét theo hàng — hiện là màn setup luyện gõ — dàn sát trái để nhãn nhóm/nhãn hàng xếp cùng một trục dọc. Cân đối bằng cách căn giữa cả khối, không phải bằng cách kéo giãn từng component.

## 3. Chuyển động

Chuyển động trả lời đúng một câu: "tôi vừa tới đâu". Không phải trang trí.

- **Nhịp.** `--motion-page: 120ms` cho khối nội dung, `--motion-tool: 90ms` cho hàng tool, easing `cubic-bezier(.22,.61,.36,1)`. Không bounce, không spring, không trượt dài.
- **Chỉ hai vùng chuyển động.** Hàng tool và khối nội dung. Tabs, sidebar và mọi thứ cố định không chuyển động, không nhấp nháy.
- **Chữ đang chọn là phần tử nối.** Cùng một chữ có mặt ở cả ba màn kana: panel chi tiết (`/kana`), header (`/kana/writing`), ô giữa dãy gõ (`/kana/typing`). Đổi màn thì chính nó đi theo — cùng một chữ, ba kỹ năng.
- **Ba tầng.** Tầng A là nền, chạy mọi trình duyệt: fade + nhích `6px`. Tầng B là View Transitions: morph tabs, hàng tool và chữ. Tầng C: morph trong `/kana/typing` khi bắt đầu phiên. Hai tầng không chạy chồng — trình duyệt có Tầng B thì Tầng A đứng im, không có thì rơi về A; không có nhánh code riêng. Hành vi đầy đủ ở `docs/features/kana/transition.md`.
- **Luật name.** Mỗi màn chỉ **một** phần tử mang name chữ, và chỉ gắn trong lúc đang chuyển. Canvas viết không mang name.
- **Reduced motion.** `prefers-reduced-motion: reduce` → bỏ morph và transform, chỉ đổi nội dung.
- **Trang Bộ sưu tập — nhịp đóng dấu.** Mọi dấu vào bằng `scale .35 → 1` + opacity, `240ms`, trễ `8ms` mỗi cột (heatmap) và `45ms` mỗi ô (dải 7 ngày); cả lưới 24 tuần "đóng" xong trong ~250ms. Khung danh hiệu **tự vẽ ra** (`stroke-dashoffset`, `420ms`, trễ `55ms` mỗi thẻ), rồi dấu bên trong mới đóng vào, trễ thêm `240ms`. Thanh tiến độ mọc từ trái (`scaleX`, `560ms`) và vạch mốc bật lên (`scaleY`, `180ms`). Mười ô EXP hiện lần lượt, trễ `40ms` mỗi ô. Số **đếm lên** `620–700ms` ease-out — không lăn chữ số, không odometer. Nhãn mục hiện theo từng ký tự, `18ms` mỗi ký tự. Mỗi mục hiện khi cuộn tới (ngưỡng `20%`): fade + nhích `10px`, `260ms`.
- **Thông báo — chuông nhịp thở (ngoại lệ của "thứ cố định không chuyển động").** Chuông lắc — nghỉ — lắc theo vòng `4.4s` (`bell-ring`), đổi dáng theo pha: nghỉ = viền mực chữ vàng, reo = nền vàng chữ mực (`bell-wake`); số chưa đọc đổi màu theo dáng, nảy nhẹ khi reo (`bell-count`). Nhịp chỉ chạy khi **còn tin chưa đọc** — hết tin thì chuông đứng yên ở dáng nghỉ. Popover mọc từ mép chuông `220ms` (`noti-pop`); tin hiện lần lượt, trễ `30ms` mỗi tin (`noti-item`); mở chi tiết: lá thư trải ngang từ giữa — bề ngang từ `0` bung ra hai bên, cả bốn mép viền trượt ra như mở tờ giấy, `300ms` (`noti-letter`). `prefers-reduced-motion` tắt hết — chuông giữ dáng nghỉ.
- **Lưới tra cứu — nạp trang.** Đổi trang: lưới thay bằng khung xương — bốn vạch mực mờ theo hàng chữ của thẻ, thở nhẹ (`1.1s`/vòng) — giữ `200ms` rồi thay dần từng lô `10` card, mỗi lô cách `120ms`; mỗi card vào bằng fade + nhích `6px`, `240ms`, so le `20ms` trong lô. Khung xương cao đúng bằng card thật. `prefers-reduced-motion` bỏ khung xương và so le. Số là chọn tay — chỉnh khi chơi thử.

## 4. Thành phần

**Sidebar** — cột `216px` nền `--card`, thu gọn được bằng nút mép phải (mở: `‹` ở mép cột, gọn: `›` ở mép màn hình); `inert` khi đóng để không tab vào mục ẩn. Dưới `900px` là drawer: nút mở góc trái, backdrop `bg-scrim`, `✕` trong header, Esc và bấm nền đóng, khoá scroll nền. Mục điều hướng chỉ gồm trạm đã có màn — hiện tại `Dashboard`, `Bộ sưu tập`, `Từ vựng`, `Kanji` và nhóm `Chữ viết` với `Hiragana` / `Katakana`. Nhãn hiển thị tiếng Việt; config giữ cặp `{jp, vi}` cho mode `ja-vn / vn / ja` sau này. Nhóm mở flyout bằng hover chuột (pointer events, không dựa `@media (hover:hover)`), click/tap; đóng bằng rời chuột, click ngoài, Esc hoặc blur. Flyout: nền `--card`, rộng tối thiểu `188px`, mục cách `9px 18px`, hover tint; mobile chuyển inline dưới mục cha. Mục đang xem: vạch mực `2px` bên trái (`--fg`) + nhãn đậm; khung mực mờ trên/dưới và dải mực quét trái→phải khi mục đổi; không dùng `--rank` (xanh chỉ thuộc cấp tài khoản). Đứng ở route con vẫn đánh dấu nhóm cha. Cuối cột: với khách là nút `Đăng nhập` và mục cần phiên (`Bộ sưu tập`) không hiện; đã đăng nhập thì cuối cột chỉ còn bản quyền — khu tài khoản chuyển lên notch (xem **Khu tài khoản — notch**). Dưới cùng là dòng bản quyền `© 2026 Phạm Quốc Hưng (LeviathanST)` `10.5px` `fg-38`, hiện cho cả hai mặt.

**Khu tài khoản — notch** — chip mực `32×32` ở mép trên giữa **vùng nội dung** (tính cả sidebar, đi theo khi thu gọn/mở), **cách mép trên `12px`** — ngang hàng với nút `☰` của drawer; trong khoảng `≤900px` chip neo **mép phải**, cách mép phải `12px`. Chữ cái đầu tên hiển thị serif `14px` trên nền mực `#0b0c0b`; viền `1px --rule-strong` lúc nghỉ/hover, tan đi khi mở để mối nối liền một khối. Hover: khối mực lan sang phải vừa đủ chỗ tên (chip + vệt chồng nhau `4px`, vệt trễ `40ms`, filter goo hòa mối nối, khối mực cắt sát hộp — không tràn viền; tên bị cắt theo bề rộng nên hiện dần), `460ms` `cubic-bezier(.22,1,.36,1)`. Bấm: list `304px` dán liền đáy chip (không khe), nền `--card` + viền `--rule-strong`, mở bằng clip reveal `260ms` `cubic-bezier(.16,1,.3,1)` sau `~240ms`; khối danh tính + hai mục trượt vào `220ms`, lệch `40ms` (như item thông báo). Cảm ứng: không có bước hover — chạm chạy trọn chuỗi; trong khoảng `≤900px` chip **không nở rộng** khi mở (giữ `32px`, list vẫn mở xuống) để không đè lên ô tìm ở hàng chrome. `prefers-reduced-motion` tắt toàn bộ chuyển động.

**Trang Tài khoản** — `/settings/account` trong cột đọc hẹp; thanh tab chuẩn dựng sẵn với mục `Thông tin` active. Hai khối nền `--card` đệm `28px`, cách `56px`: danh tính (avatar chữ cái `56px` + tên + email) và hàng Google — nhãn `Liên kết Google` trái, trạng thái phải: chưa liên kết là `✕` đỏ trong ô viền `26px` (hover hàng đổi thành nút `Liên kết Google`; dưới `900px` nút hiện luôn), đã liên kết là `✓` xanh để trần. Kết quả liên kết hiện bằng toast góc phải trên (pattern Toast), tự tan sau `~3s`.

**Nhịp học** — số ngày streak serif `76px` (`tabular-nums`), **đổ màu theo dải nóng** `--heat-1…4` theo độ dài chuỗi: 0 ngày = mực, 1–6 cam nhạt, 7–13 cam, 14–29 đỏ nhạt, 30+ đỏ. Cạnh số là **ngọn lửa ba lớp** — viền lấy màu nóng **đậm hơn số một nấc**, lớp giữa `--heat-1`, lõi `--fg` (lửa thật có lõi sáng hơn viền) — ba lớp cháy lệch nhịp và lệch biên độ; chưa có chuỗi thì lửa mờ và đứng yên + nhãn `ngày liên tiếp`, ba dòng meta (`Dài nhất · Tổng ngày có học · Hôm nay` — số đậm, nhãn `fg-38`), dải 7 ngày gần nhất (ô `14px` viền `--rule-strong`, ngày có học đặc mực, hôm nay viền `2px`). Cả cụm streak + heatmap **căn giữa thẻ**; cột streak rộng **cố định `320px`** nên số streak dài ra (6 → 156 ngày) không đẩy lưới xê dịch. Cột còn lại khoá bề ngang bằng `flex-1 min-w-0` — nội dung bên trong đổi (lưới ↔ vườn) cũng không làm nút đổi chế độ hay khung nhích. Dưới `1100px` thì xếp dọc, lưới cuộn ngang. Cạnh đó là **heatmap 24 tuần × 7 ngày**: ô `17px`, khe `3px`, bốn mức mực `0.16 / 0.3 / 0.46 / 0.62`, hôm nay viền `2px --fg`; nhãn thứ `9px` ở T2/T4/T6, nhãn tháng `9px` phía trên, legend `Ít → Nhiều`. Trỏ vào ô: ô phóng `1.5` và **mọi ô khác mờ còn 28%**, tooltip nền `--bg` viền `--rule-strong` ghi `số lượt · ngày`. Bàn phím đi được bằng mũi tên.

Hai chế độ xem, nút `Phẳng / Vườn` nằm trên lưới bên phải:
- **Phẳng** (mặc định) — ô `17px` theo mực, đọc quy luật tốt hơn vì không có gì che nhau.
- **Vườn — khu vườn 3D** (`docs/features/garden.md`) — cùng dữ liệu heatmap, dựng bằng `three`: ô đất cao theo số lượt (chặn ở 4), và từ lượt thứ 3 trở lên **cây mọc** trên ô (3 → 10+, chặn ở mức 8). Nền đất **cỏ**, cây **xanh**, dựng bằng hình khối sinh lúc chạy — không asset ngoài. Đây là **chỗ duy nhất trong app được có chiều sâu, ánh sáng và bóng đổ**; ngoại lệ chỉ sống trong chế độ vườn, không ngoại suy ra đâu khác. Camera **cố định** — không xoay, không thu phóng; góc khớp phép chiếu 2:1 của bản SVG cũ nên vườn ngồi đúng chỗ cột mực từng ngồi. Khung cao `260px`; hai chế độ **ở chung một khung kích thước cố định, nội dung căn giữa** nên bấm qua lại không phần tử nào dịch chuyển. Vườn dùng **cửa sổ riêng 12 tuần** (bản `Phẳng` vẫn 24 tuần) và camera **tự canh khung theo độ dài cửa sổ**. Canvas **trong suốt** — nền `--card` của khối lộ qua. Cây lớn lên bằng **chiều cao**, không bằng bề ngang: hộp bao ngang kể cả tán không vượt cạnh ô, không đè sang ô bên — đúng như cột mực cũ chỉ cao lên mà không nở ra. Cây **lay nhẹ** khi đứng yên; `prefers-reduced-motion` tắt. Ô trong vườn không hover/focus được và không có tooltip — bản 2D giữ nguyên khả năng đó cho bàn phím.

**Tiến độ kỹ năng** — màn rộng: mỗi kỹ năng một dòng, tên `14px`, thanh mực cao `10px` (track `--rule`, fill `--fg`) có **vạch mốc nhóm** kéo dài `12px` trên/dưới thanh, số mốc `9.5px` phía trên vạch; cuối dòng là `x/104` serif `20px` căn phải.

Dưới `1100px` thanh ngang đổi thành **vòng**: 60 vạch trên cung `300°` chừa `60°` ở đáy, vạch đã đạt dài `24` và đặc mực, vạch chưa đạt dài `21` mờ `24%`; số `x/104` ở giữa (serif `30px` + tổng `13px` `fg-38`), tên bộ ở dưới. Vòng **không kéo được** — đây là hiển thị, không phải control. Kỹ năng chưa có nội dung hiện `—`, không hiện số 0 giả.

**Cấp độ** — số serif `76px` **màu mực** với nhãn `CẤP` viết hoa `12px` phía trên; EXP là **mười ô** cao `10px` (ô đạt đặc `--rank`, ô chưa viền `--rule`), mỗi ô `10` EXP; ô đã đạt **đậm dần về phía mốc lên cấp** (opacity `0.35 → 1`) nên đọc ra "đang tiến tới đích". Dưới thanh là hai dòng: `x / 100 EXP` (mực mờ `fg-38`), rồi dòng thứ hai **`Tổng:`** in đậm kèm số EXP tích luỹ — **cả dòng này dùng mực đầy `--fg`**, vì tổng mới là con số đáng nhìn. Không có dòng giải thích cơ chế EXP trên giao diện — luật "chỉ tăng, không giảm" sống ở `docs/features/collection.md`, không phơi ra màn hình. Ô EXP là chỗ **duy nhất** dùng `--rank` ngoài ô thông thạo.

**Danh hiệu** — thẻ `132×124`, không bo góc, khung `1px --rule-strong` **tự vẽ ra** khi vào màn; bên trong là dấu **chữ Hán** serif `30px`, tên `12.5px` (tối đa 2 dòng, quá thì cắt), ngày `10.5px` `fg-38` hiện khi trỏ — **neo cố định ở đáy thẻ**, không phụ thuộc độ dài tên. Mốc chưa đạt **không hiện** — không khung trống, không mờ, không chỗ giữ. Bấm một danh hiệu mở **popup** nền `--card` (scrim `--scrim`, không bo góc): dấu serif `56px`, tên `15px`, mô tả `13px` `fg-60`, ngày `11.5px` `fg-38`; đóng bằng `✕`, `Esc` hoặc bấm ra ngoài. Đỏ **không** dùng cho dấu — đỏ đã có việc riêng (chữa bài sai).

**Trang Bộ sưu tập** — **không hiện tiêu đề**: chữ `Bộ sưu tập` chỉ nằm ở `sr-only` cho screen reader, mục đầu vào thẳng mép trên vùng nội dung. Thứ tự mục: `Cấp độ` → `Nhịp học` → `Tiến độ` → `Danh hiệu` — mở trang là thấy ngay mình đang ở đâu. Không đường kẻ giữa các mục: phân chia bằng khoảng trống `64px` và nền thẻ `--card` đệm `28px`. Nhãn mục `10.5px` chữ hoa, hiện theo từng ký tự (xem §3).

Tham số đã chốt cho các component này (đổi thì sửa ở đây):

| Tham số | Giá trị |
| --- | --- |
| Ô heatmap · khe | `17px` · `3px` |
| Camera vườn | cố định, chiếu 2:1 (azimuth 45° / elevation 30°) |
| Khung vườn | cao `260px`, chung khung cố định với chế độ Phẳng |
| Mức cây | `clamp(lượt − 2, 0, 8)` — 3 lượt là mầm, 10+ là cây chặn |
| Cây trong ô | hộp bao ngang ≤ cạnh ô; lớn theo chiều cao |
| Mức mực | `0.16 · 0.3 · 0.46 · 0.62` |
| Ngăn mục | không đường kẻ, cách `64px` |
| Thanh tiến độ | mực liền + vạch mốc nhóm |
| Danh hiệu | khung tự vẽ + dấu chữ Hán |
| EXP | mười ô mực, mỗi ô `10` |
| Số | đếm lên (không lăn chữ số) |

**Bỏ:** đồ thị hoạt động 30 ngày — heatmap đã phủ 24 tuần, thêm biểu đồ cột là trùng thông tin.

**Thông thạo từng chữ** — không hiện thanh trên lưới bảng chữ; chi tiết (âm đọc, thông thạo…) hiện khi chọn một chữ. Trên lưới, bậc thông thạo hiển thị bằng nền ô + chấm bậc: chưa luyện = ô trần chữ mờ; Mới/Quen = nền mực nhạt đậm dần; Nhớ/Vững/Thuần thục = gradient dọc + viền `1px` theo **màu tier** (`#8A8F8B` xám · `#7FA98B` lục · `#6F93C4` lam · `#A97FC4` tím · `#D9B15C` vàng) và 5 chấm dưới chân chữ lấy màu tier (tròn từ Nhớ trở lên); riêng Thuần thục có halo vàng `14px`. Hover: sóng chấm chạy lần lượt. Mục vừa lên bậc: khi quay lại lưới chạy một lần hiệu ứng nảy chấm + loang vòng màu tier. **Ngoại lệ có kiểm soát**: màu tier, gradient và halo chỉ sống trên ô thông thạo — không ngoại suy ra chỗ khác. Trong chi tiết mục: nhãn `Thông thạo` in đậm, cạnh đó là chip `bậc · điểm` nền `rgba(tier, .18)` viền `rgba(tier, .45)`; chưa luyện thì chip thay bằng chữ `chưa luyện` không màu.

**Bảng chữ kana** — dùng **khung chung mọi màn kana** (`KanaLayout` + `KanaScriptTabs`): một hàng đầu duy nhất gồm hai tab `Hiragana / Katakana` (tab đang xem mực đậm + gạch chân) và tooling của màn — ô tìm romaji theo chuẩn input search + nút `Gợi ý luyện tập` (nền `--heat-2`, đây là thứ hệ tự gợi ý) + `Luyện gõ` + `Luyện viết`; rồi mới tới nội dung màn. Gõ tới đâu lưới chỉ còn ô khớp đầu từ, không khớp thì hiện dòng báo. Lưới ba khối dọc `Cơ bản / Âm đục / Âm ghép`, nhãn hàng bên trái, ô xếp đúng cột nguyên âm; ô theo track `minmax(44px,88px)` — **co giãn theo bề ngang, không bao giờ tràn** — ô vuông theo bề ngang đó, khối mực `68%` ô, chữ gothic theo `cqw` (`40cqw`; chữ **ghép** dùng `32cqw` và không xuống dòng — hai ký tự CJK chiếm ~`2 × cỡ chữ` mà khối mực rộng `68%` ô, nên trần là `34cqw`; mục **âm ghép** chỉ 3 cột nên ô to hơn, chặn ở `110px` thay vì `88px`); hover nền tint, chữ đang chọn nền mực đặc; khối lưới + panel đứng giữa vùng nội dung. Panel chi tiết `320px` nền `--card` đệm `28px` sticky bên phải: chữ lớn theo dạng đang chọn (nút loa ở góc phải, đổi trạng thái trong lúc phát và trở lại khi hết), romaji, nét KanjiVG đánh số, khối `Dạng chữ` ba nút `Gothic / Mincho / Viết tay` (chọn để đổi dạng chữ lớn, giữ nguyên khi xem chữ khác). Dưới `1100px` chi tiết là popup nền `--card` như modal. Cuối trang có dòng attribution KanjiVG (CC BY-SA).

**Phiên ôn từ vựng — trắc nghiệm** — thẻ nền `--card`; từ hiển thị serif `clamp(44px,9vw,68px)`. Câu hỏi ngẫu nhiên *nghĩa tiếng Việt* hoặc *cách đọc (kana)*; từ thuần kana luôn hỏi nghĩa. 4 đáp án xếp dọc (phím 1–4, nhiễu lấy từ các từ trong phiên). Sau khi chọn, kết quả hiện trong **popup**: kết quả → danh tính của từ (furigana → từ → nghĩa) → khối `Ví dụ` có nhãn → nút `Tiếp theo (Space)`; đáp án sai chọn viền đỏ (`--red`). Đúng → SRS `GOOD`; sai → `FORGOT` (ôn lại phiên sau). Nút `!` cạnh số tiến độ mở panel hướng dẫn.

**Nút & focus** — viền `1px`, radius 0; hover đảo mực/giấy. Focus bàn phím: viền mảnh `1px --fg-38`, offset `3px`.

**Nút dùng chung** — primary: nền mực/chữ giấy, hover `opacity .9`; secondary: viền `--rule-strong`, hover đảo mực/giấy. Gợi ý phím tắt (kbd) = viền `currentColor`, chữ 10px.

**Toast (FeedbackAlert)** — thẻ nền `--card` viền `--rule`, **vạch trái `2px`**: lỗi `--red`, thành công mực đậm, thông tin `fg-38`; góc phải trên, trượt vào từ phải `0.3s`; bề rộng tối đa theo màn, chừa lề hai bên — không tràn mép trái. Không dùng xanh dương/xanh lá riêng — chỉ 2 màu có việc.

Cỡ chữ trong popover là một nấc riêng, to hơn hệ thường để khớp khung lớn: tiêu đề khung `20px`, tab `16px`, tiêu đề tin `19px`, nội dung `16px` dãn dòng `26px`; chi tiết mở rộng tiêu đề `22px` bọc 「」 căn giữa, dãn dòng `28px`, nút `Mở →` `15px`.

**Thông báo — chuông nổi** — góc phải dưới `24px`, ô `44×44` viền `--rule-strong` nền `--card`, chuông `--gold`; luôn hiện cho phiên đã đăng nhập — số chưa đọc là ô `18px` ở góc phải trên (chữ mực trên nền vàng khi nghỉ, đảo màu khi reo; `99+` khi vượt 99), hết tin thì thôi số. Bấm mở **popover gắn chuông** (mũi nhọn chỉ xuống): cỡ cố định `784×840` trên màn đủ rộng — màn hẹp co bề ngang (chừa `24px` mỗi bên), màn thấp co chiều cao (chặn ở `100dvh − 130px`); hai tab `Chưa đọc / Đã đọc` (tab đang xem mực đậm + gạch chân `2px`, hàng tab không kẻ ngang) — không còn tin chưa đọc thì mở thẳng tab Đã đọc. Tin = tiêu đề `19px` + nội dung markdown cắt `3` dòng — không hiện thời gian; mỗi tin là một **mảnh giấy** viền `--rule` nền `--bg` đệm `16/20`, cách nhau `12px`, hover đổi viền `--rule-strong` nền tint; danh sách chừa `24px` hai bên. Bấm tin mở **chi tiết trong cùng khung** (giữ nguyên chiều cao; nút `←` trong header): chi tiết là **lá thư** — tiêu đề `22px` bọc 「」 căn giữa + nội dung dãn dòng `28px`, đoạn cách `12px`, mục cách `6px` — bọc trong mảnh giấy `max 640px` căn giữa bề ngang, đệm `24/20`; thư **lóe ra** khi mở (§3); nút `Mở →` viền vàng khi có link nội bộ — link ngoài luật bị bỏ. Tab trống hiện `Không có gì mới :/`; còn trang thì chân khung có `Xem thêm` (20 tin một trang). Đóng bằng `✕`, `Esc` hoặc bấm ra ngoài. Chuông né toast — toast xếp trên (`bottom 96px`). Chuông lắc/đổi dáng là ngoại lệ chuyển động ở §3; vàng là ngoại lệ màu ở §1.

**Modal & popup** — overlay dùng token `bg-scrim` (`--color-scrim`); **không viết `bg-[rgba(...)]`** vì Tailwind v4 không sinh class đó (đã dính một lần: backdrop trong suốt ở 7 chỗ). Thẻ modal: nền `--card`, không radius, `max-h` + `overflow-y-auto` khi nội dung dài, nút `X` viền `--rule` góc phải, bấm nền hoặc `X` để đóng. **Chi tiết trên màn nhỏ (< `1100px`) là popup**, không xếp dọc — gate bằng media query để desktop không render markup thừa.

**Nội dung dài** — đoạn dài trong panel/popup cắt bằng `line-clamp-6` + nút chữ `Xem thêm` / `Thu gọn`; nút **chỉ hiện khi thật sự bị cắt** (so `scrollHeight > clientHeight`), đổi điểm ngữ pháp thì tự thu gọn. Khi nào tách màn đọc riêng: rule có `explanation + notes > ~400 ký tự` hoặc có 例文.

**Chi tiết dùng chung — từ, chữ, bộ** — ba màn chi tiết riêng nhưng cùng một cách bày (`docs/features/dictionary/overview.md`): link `←` về danh sách, rồi hai cột — cột trái dính `300px` nền `--card` đệm `28px` giữ phần định danh (mặt chữ serif `84px`, cách đọc serif `22px` `fg-60`, vài dòng dữ kiện), cột phải là nội dung chính; cuối là dải foot để đi tiếp. Link nội bộ chỉ hoạt động khi mục đích có trong kho, không có thì để chữ thường. Trường rỗng hiện `chưa cập nhật`. Dưới `1100px` cột trái xuống trên cột phải.

**Ô tìm kiếm** — icon kính lúp `32×32` viền `--rule-strong` (hover viền mực) đứng **đầu hàng tool**; bấm thì ô nhập bung từ trái sang phải (`224px`, `120ms`), các nút còn lại trong hàng bị đẩy sang phải. Khi mở, focus nằm trong ô và viền ô đổi sang mực. Bấm icon lần nữa hoặc `Esc` để đóng — **đóng thì xoá luôn từ khoá**, lưới trở về không lọc; nút `×` (`28×28`, glyph `18px`) trong ô chỉ xoá từ khoá và giữ ô mở. Lúc đóng, ô là `inert` để Tab không vào được. `prefers-reduced-motion` thì không bung, hiện thẳng. Dùng chung cho trạm Từ vựng và tab `Chữ` của trạm Kanji.

**Thanh nổi phân trang** — *desktop (≥901px)*. Mảnh mực nổi cao `44px`, nền `--card`, viền `--rule-strong`, chứa `↑` về đầu · khoảng đang xem · `‹ x/y ›`, mỗi nút `32×32`; hiện khi cuộn quá `~80px`, vào bằng fade + nhích `6px`, `90ms` (nhịp tool). Thanh **căn giữa vùng nội dung** (trừ sidebar) và cách đáy `24px`; vị trí lấy từ biến `--content-side` do app shell đặt, nên sidebar mở/thu gọn thì thanh dịch theo (`transition` `left` `150ms`) — cùng công thức với chip tài khoản. Nút lùi và tiến mờ `35%` khi khoá ở trang đầu/cuối. Dùng chung cho lưới Từ vựng và lưới Kanji.

**Nút tìm nổi** — *desktop (≥901px)*. Nút kính lúp `44×44` nền `--card` viền `--rule-strong`, neo góc trái dưới **vùng nội dung**: cách mép trái vùng nội dung `24px`, cách đáy `24px` — đối xứng với chuông ở góc phải. Hiện khi cuộn quá `~80px` cùng nhịp với thanh nổi (fade + nhích `6px`, `90ms`), `inert` khi ẩn; vị trí cũng theo `--content-side`. Bấm: ô nhập cao `44px` hiện **phía trên nút**, cách nút `20px`, rộng `360px`, focus vào ô. Bấm nút lần nữa hoặc `Esc` thì đóng **và xoá từ khoá**; nút `×` trong ô chỉ xoá từ khoá và giữ ô mở — cùng luật với **Ô tìm kiếm**. Gõ là lọc ngay và về trang 1. `prefers-reduced-motion` tắt chuyển động.

**Mobile — dải chrome cố định và phân trang cuối lưới** — *≤900px, không có phần tử nào dính theo cuộn*. Hàng tool của trang **không dựng ở mobile**. Đầu trang là một **dải chrome cố định** cao `64px` kể từ mép trên — đúng bằng phần chừa nội dung ở mobile, nên nội dung cuộn không bao giờ hở ra trong dải — nền `--bg`, không kẻ đường; bên trong, cùng một hàng ở `top 12px`, bắt đầu sau `☰` `16px` và kết thúc trước mép phải `64px` (12 mép + 32 chip + 20 khe): chứa **ô tìm luôn hiện** — khung `1px` viền `--rule-strong`, cao `32px`, giãn hết chỗ còn lại (tối đa `320px`) và dồn sát phía chip, icon kính lúp `13px` ở đầu (focus thì viền đổi sang mực), nền `--bg` — và ở trạm Kanji, hai **tab `Chữ` / `Bộ`** đứng trước ô tìm, nền trong suốt như `☰`. Chip tài khoản neo mép phải cách `12px`. Không phần tử nào dịch chuyển khi cuộn. `×` chỉ hiện khi có từ khoá. Cụm phân trang nằm ở **cuối lưới**: khoảng đang xem một dòng rồi `‹ x/y ›` với nút `44×44` (cỡ ngón tay), dồn về trái để chừa góc phải dưới cho chuông.

**Trạm Từ vựng** — không hiện tiêu đề (chữ `Từ vựng` chỉ nằm ở `sr-only`); ô tìm theo mục **Ô tìm kiếm** ở trên, nhận mặt chữ, cách đọc, romaji hoặc nghĩa Việt; lưới thẻ từ `repeat(auto-fill, minmax(158px, 1fr))`: bậc JLPT + loại từ (caps `10.5px` `fg-38`), mặt chữ serif `22px`, cách đọc serif `12.5px` `fg-60`, nghĩa Việt `13.5px`. Gõ không khớp hiện dòng báo. Bấm thẻ mở chi tiết từ. Lưới chia `48` mục một trang — cụm trang ở hàng tool, cuộn qua thì **Thanh nổi phân trang** tiếp quản; đổi trang chạy khung xương + lô card (§3).

**Trạm Kanji** — không hiện tiêu đề (chữ `Kanji` chỉ nằm ở `sr-only`); hai tab `Chữ` / `Bộ`, dùng lại tab có thanh trượt `2px` của bảng chữ kana. Đổi tab thì nội dung vào bằng tầng View Transitions của §3 (fade + nhích `6px`, `120ms`), không đổi tức thì.

Chi tiết chữ có hai khối `Âm on` và `Âm kun`, mỗi khối hai cột: trái là **selector dọc** — mỗi âm một nút, cả nút lẫn cột đều **ôm nội dung**, không giãn bề ngang (âm đang chọn viền mực + nền `--card`, mặc định mở âm đầu); phải là danh sách từ trong kho dùng âm đang chọn, mỗi từ là link sang mục từ, âm chưa có từ hiện `chưa cập nhật`. Hai cột cách nhau `24px` và **giữ nguyên ở mọi bề ngang** — chip âm đọc chỉ vài ký tự nên không giành chỗ của danh sách từ. Nhóm không có âm nào thì không hiện khối.

Chi tiết chữ còn một khối `Đọc đặc biệt` (chỉ hiện khi có từ): một dòng giải thích cỡ `14px` `fg-60`, rồi danh sách từ — mặt chữ serif `19px`, cách đọc serif `15px` `fg-60`, nghĩa `14px` `fg-60`, mỗi từ là link sang mục từ. Đây là chỗ ở của 熟字訓: chữ chọn theo nghĩa, cách đọc thuộc về cả từ. Tab `Chữ`: ô tìm theo mục **Ô tìm kiếm** ở trên, nhận ký tự, âm đọc hoặc nghĩa; lưới thẻ chữ `repeat(auto-fill, minmax(104px, 1fr))` — bậc + mặt chữ serif `36px` + Hán-Việt `12px` `fg-60` + nghĩa `12.5px` `fg-38`. Tab `Bộ`: lưới thẻ bộ cùng kiểu — chữ bộ serif `36px` + tên Hán-Việt + nghĩa. Bấm thẻ mở chi tiết chữ hoặc chi tiết bộ. Hai lưới `Chữ` và `Bộ` chia `60` mục một trang, cùng cụm trang và thanh nổi như trạm Từ vựng.

**Nét vẽ kanji** — trong chi tiết chữ, cột trái: hình nét KanjiVG, nét vẽ dần theo thứ tự; bấm hình để chạy hoặc dừng, một nút tốc độ xoay vòng `x1 → x0.5 → x0.25`, một slider theo **nét** (kéo thì tự dừng), khi không chạy hiện biểu tượng phát lại giữa hình. `prefers-reduced-motion: reduce` thì hiện đủ nét ngay, không chạy.

**Luyện gõ kana** — mở tab là màn **setup**: chọn ký tự theo **nhóm → hàng → từng chữ**, dàn thẳng trên nền tab (không khung), **sát trái** (luật 6: bảng quét theo hàng): nhãn nhóm viết hoa, mỗi hàng là nhãn trái `96px` + các ô chữ `64px` (gothic `28px`), khe `16×20px`, bấm nhãn nhóm/hàng để chọn hoặc bỏ cả cụm, bấm ô để chọn lẻ — mặc định chọn sẵn nhóm Cơ bản. Thanh dưới **sticky** (`bottom-0`, nền giấy): trái là *số ký tự · ký tự hay gõ sai sẽ lặp nhiều hơn*, phải là nút `Bắt đầu` — dính trong màn khi cuộn. Phiên gõ kiểu typekana.com: **khung dãy** viền `1px --rule`, rộng tối đa `880px`, hiện đúng **5 chữ** một hàng (lưới 5 cột, khe `16px`, ô cao `176px`), chữ **đang gõ luôn ở ô giữa** (ô 3/5), các ô hai bên là chữ trước/sau; chữ gothic `clamp(34px,7vw,56px)`. Gõ romaji tự do bằng bàn phím, **Enter mới chấm** (Backspace xoá lùi; máy cảm ứng chạm vào dãy để mở bàn phím); **ô nhập** dưới khung nền `--card` `320×52px` hiện romaji đang gõ + **caret nhấp nháy** (`animate-caret` 1.1s steps), dưới cùng là dòng gợi ý. Chữ hiện tại có **gạch chân mực** `2px`, chữ đã gõ mờ `fg-38`, chữ chưa tới `fg-60`. Enter khớp đáp án → chữ done; sai → chữ **hoá đỏ**, hiện **cách đọc đúng ngay trên chữ đó**, lượt đi tiếp ngay (không chặn), và một bản sao **được nhét lại cuối dãy** (không animation), nhốt tối đa **5 bản** mỗi phiên. Không có nút nghe lại / đặt lại / đếm đúng-sai; chỉ có `Kết thúc` góc phải về màn setup. Phiên gồm **toàn bộ tập đã chọn**, mỗi chữ một lần; thứ tự xáo theo trọng số `101 − điểm` (chữ điểm thấp lên trước).

**Luyện viết kana** — `/kana/writing`, dùng **chung khung màn kana** (`KanaLayout`: một hàng đầu gồm tabs script + nút `← Bảng chữ` cùng kiểu nút với tooling của `/kana`, rồi mới tới nội dung) — workbench hai tầng. Hàng header ngang: mặt chữ lớn theo dạng đang chọn, âm đọc + cách gõ, nút loa, chip bậc thông thạo, ảnh nét KanjiVG có số, ba chip dạng chữ `Gothic / Mincho / Viết tay` (chọn để đổi mặt chữ và mẫu trên canvas; nét đã vẽ giữ nguyên). Dưới: cột browse dùng **chung lưới và ô chữ với bảng chữ** (`kanaGridLayout` + `KanaGridCell`: ba khối nhóm, ô `64px`/desktop `88px`, khối mực `48/60px`, nền bậc + dấu bậc theo điểm, hover tint, chọn = mực đặc); canvas nền `--card` viền `--rule-strong`, tối đa `420px`, mẫu chữ mờ `rgba(fg,.16)` vẽ bằng font theo dạng, ô ly nét đứt (đường giữa + chéo); hai cột căn giữa, hết chỗ thì canvas xuống dưới browse; thanh công cụ `Chữ mẫu / Ô ly` (chip bật-tắt) và `Xoá nét cuối / Xoá hết` nằm ở **hàng tooling chung** — cùng hàng, cùng độ cao với tooling của `/kana`; `Ctrl/Cmd+Z` xoá nét cuối. Mobile: thanh công cụ xuống dưới canvas, browse là popup mở bằng nút `Chọn chữ`, canvas xếp dưới header. Trang này **không chấm điểm** — điểm thông thạo do luyện gõ quyết.

**Trạm Ngữ pháp** — header `Grammar 文法` + nút `(!)`; hai tab `Tra cứu` / `Luyện tập`. **Tra cứu**: chip lọc bài + **search chạy ngay khi gõ, bỏ dấu tiếng Việt** (tìm trên `title + structure + explanation + notes`; gõ "phu dinh" ra "phủ định"), kèm số `x/y điểm ngữ pháp`; hàng rule = **cấu trúc serif `16px`** làm dòng chính + snippet `explanation` (`96` ký tự, `fg-60`) + `#số · bài` (`fg-38`), số câu bên phải; hàng đang chọn nền `tint`; panel chi tiết `320px` sticky: cấu trúc serif `22px` + meta + giải thích (clamp `6` dòng + `Xem thêm`) + **khối `Lưu ý` nền `tint`** (chỗ hiện `notes`) + nút `Luyện tập phần này`; trên màn nhỏ panel này là popup. **Luyện tập**: chip phạm vi (`Tất cả điểm ngữ pháp` / `Chỉ nhóm bẫy`) + nhãn `Đang luyện: <cấu trúc>` kèm `Bỏ chọn`; dòng trạng thái `Đúng x/y câu · câu i/n · phạm vi`; câu hỏi serif `22px`; đáp án là hàng `kbd 1–4` + chữ serif — **đúng = viền mực, chọn sai = viền + chữ đỏ, các đáp án còn lại mờ `fg-38` sau khi chấm**; khối kết quả nền `tint` (`Chính xác` / `Giải thích`, kèm đáp án đúng khi sai); nút `Câu tiếp theo (Enter)`. Không có toast "chưa đúng" — thông tin đã nằm inline.

**Route (React Router)** — app dùng URL thật: `/` dashboard · `/kana` · `/vocabulary` · `/vocabulary/:id` · `/kanji` · `/kanji/:literal` · `/radical/:glyph` · `/settings/account` · `/grammar` · `/grammar/:ruleId` · `/exam` · `/admin` · `*` → về `/`. Mục nav ở sidebar là **link** (`NavLink`), không phải nút state; màn nào cũng F5 được và back/forward chạy đúng. Ở Vercel có `rewrites` về `index.html` để deep link không 404.

**Trang chi tiết điểm ngữ pháp** (`/grammar/:ruleId`) — mặt đọc rộng `720px` trong vùng nội dung, sidebar vẫn đứng: link `← Danh sách ngữ pháp`, tiêu đề = cấu trúc (serif `32px`), meta `#số · bài · N câu`, rồi giải thích cỡ đọc (`14px/2`), khối `Lưu ý` nền `tint`, cuối là `Luyện tập phần này` → về `/grammar?practice=<id>` (query được xoá sau khi áp). Cuối trang có khối **`Ngữ pháp khác`**: lưới card ngang (desktop `auto-fill minmax(220px)`, mobile 2 cột), card = cấu trúc serif `15px` + `#số · bài · N câu`, viền `--rule` hover viền mực + nền `tint`; gợi ý ưu tiên **cùng bài**, thiếu thì lấp các điểm liền kề, tối đa 6, kèm link `Xem tất cả →`; bấm card thì sang trang đó và **cuộn lên đầu**. Đây là chỗ để nhét 例文 sau này mà không phải sửa layout.

**Trạm Thi thử** — header `Exam 試験` + nút `(!)`; hàng thống kê `fg-38` (*streak hiện tại · dài nhất · đã học · hôm nay x/y lượt ôn · N lượt thi*); đề sinh từ ngân hàng đã duyệt và chấm hoàn toàn ở server. Card đề: chip `Số câu` (10/20/30) + `Thời gian` (10/20/30) + `Bắt đầu thi thử`; hai cột `Mascot & điều kiện tính streak` và `Streak heatmap` (ô `12px`, đậm theo thang tracker `0.06–0.9`, legend mờ, ghi múi giờ); `Bảng xếp hạng` bảng viền `--rule`: **hạng 1 = đặc mực, 2–3 = viền mực, còn lại `fg-38`** (không vàng/bạc/đồng), hàng `is-me` nền `tint`, số căn phải `tabular-nums`; quản lý mã lớp dưới bảng. `Lịch sử thi thử` bảng cùng kiểu. **Đang thi**: bar sticky (`Câu i/n` · đồng hồ serif `tabular-nums` · chú thích TTS · `Nộp bài`), thẻ câu: meta (type + `Nghe` TTS + `Đã chọn`), câu serif `20px`, đáp án hàng `kbd 1–4` — hàng được chọn viền mực; card đang làm viền mực + nền `--card`. **Kết quả**: card `--card`, review từng câu có **vạch trái `2px`** (đúng mực / sai đỏ) kèm lựa chọn + đáp án + giải thích.

**Bàn thiết lập luyện tập**: khung nền giấy, mỗi hàng là một nhóm chọn, nhãn nhóm `10.5px` caps `fg-38` ở cột trái `112px`, nội dung sát trái. Hàng mức khó: ô chọn `12px`, tên mức serif `18px` giữ một dòng, thời lượng ước tính `12.5px` `fg-38` căn phải, hệ số `12.5px` căn phải `40px`; hàng đang chọn nền `tint`. Danh sách trò không hiện ở đây, nó nằm ở hub của hộp thoại. Mức chưa mở: cả hàng `fg-38`, `cursor-not-allowed`, ổ khoá `9×11` cạnh tên, tooltip native `Sắp có`, ô chọn tắt.

**Chi tiết Chủ đề**: mục gom theo loại nội dung, mỗi loại một section riêng. Ngay trên danh sách của loại có hai khối đặc cạnh nhau (`grid-cols-2`, đệm `16px`, số `26px`): `Đã học` nền xanh `--rank` đặc 20% chữ `--fg`, ý nghĩa đã vào kho và đạt bậc Quen trở lên; `Mục` nền xanh dương `--info` đặc 20% chữ `--fg`, tổng số mục của loại trong Chủ đề. Hai tông trầm này cố ý không dùng nền đặc tương phản cao để không chói mắt trên nền tối; xanh dương lạnh cùng họ với xanh lá nhưng vẫn tách bạch khỏi khối xám trung tính. Thẻ Chủ đề ở trang danh sách dùng bản thu nhỏ của hai khối này: một cụm dính liền đặt cố định ở góc phải dưới của thẻ, mỗi khối nhãn nằm trái và số nằm phải, không dòng mô tả.

**Hộp thoại luyện tập** (Xếp chữ): khung giữa màn rộng tối đa `448px`, nền `--bg`, viền `--rule-strong`, đệm `20px`. Hàng đầu: nhãn loại `10.5px` caps `tracking .16em` `fg-38`, ba vạch tiến độ `16×2px` (`--fg`, `--fg-60`, `--rule`), đồng hồ phiên là hộp viền `1px --rule-strong` chữ sans `14px` `tabular-nums` `fg-60` sát nút `Đóng` `13px`; còn `5` phút trở xuống thì viền và chữ đổi `--red`. Hàng meta `12px` `fg-60`: `lần n/3` bên trái, `từ x/y` bên phải. Nghĩa từ `18px`. Ô đáp án `48×56px` chỉ viền chân, chữ serif `26px`; mảnh chữ `44×44px` viền `--rule-strong`, chữ serif `22px`. Nút `Xoá`, `Kiểm`, `Tiếp` cao `36px` chữ `14px`, nút chính nền mực chữ `--bg`.

**Hộp thoại luyện tập** (Xếp chữ): khung giữa màn rộng tối đa `448px`, nền `--bg`, viền `--rule-strong`, đệm `20px`. Hàng đầu: nhãn loại `10.5px` caps `tracking .16em` `fg-38`, ba vạch tiến độ `16×2px` (`--fg`, `--fg-60`, `--rule`), đồng hồ phiên là hộp viền `1px --rule-strong` chữ sans `14px` `tabular-nums` `fg-60` sát nút `Đóng` `13px`; còn `5` phút trở xuống thì viền và chữ đổi `--red`. Hàng meta `12px` `fg-60`: `lần n/3` bên trái, `từ x/y` bên phải. Nghĩa từ `18px`. Ô đáp án `48×56px` chỉ viền chân, chữ serif `26px`; mảnh chữ `44×44px` viền `--rule-strong`, chữ serif `22px`. Nút `Xoá`, `Kiểm`, `Tiếp` cao `36px` chữ `14px`, nút chính nền mực chữ `--bg`. Riêng Gõ romaji dùng cùng khung: mặt chữ serif `34px` căn giữa, ô nhập chỉ viền chân cao `44px` chữ `20px` căn giữa, đồng hồ `20s` là hộp cạnh `Đóng` như badge phiên, còn `5` giây trở xuống đổi đỏ. Đúng: tia bắn quanh khối câu hỏi và ô nhập viền `--rank`; sai hoặc hết giờ: ô nhập rung một nhịp và viền `--red`.

**Auth modal** — overlay `bg-scrim` (z `110`, trên mobile drawer), card nền `--card`, `max-w 380px`; field nền `--bg` + viền `--rule-strong`, label `fg-38`, icon `fg-38`; lỗi dùng `tint` + vạch trái `--red`; link chuyển Login/Register gạch chân; nút nạp admin dev viền nét đứt. Nút Google: ô vuông `40×40` nền giấy `--fg` viền `--rule-strong`, logo G **màu gốc** (ngoại lệ thương hiệu duy nhất của hệ), hover `opacity .9`; chỉ icon — nhãn ở `title`/`aria-label`.

**Admin** — số liệu trong card nền `--card`; bảng dùng header hoa nhỏ `fg-38`, hàng kẻ `--rule`, số `tabular-nums`; role ADMIN đặc mực, USER viền; trạng thái hoạt động dùng mực mờ, bị khoá dùng `--red`. Bảng rộng nằm trong `overflow-x-auto`; vùng main có `min-w-0` để không kéo tràn viewport mobile.

**403 / backend offline** — 403 là một trạng thái trống gọn (số serif + lý do + link về `/`); banner backend dùng `tint` + vạch trái `--red`, lời người dùng nói "tạm thời không kết nối được"; chi tiết chạy `mvn`/Docker chỉ hiện trong `import.meta.env.DEV`.

## 5. Quyết định thị giác & Game hóa (Đã chốt 02/10/2026)

- **Công thức EXP (dạng config backend):**
  - Trả lời đúng 1 câu bài tập / quiz: **+10 EXP** (`app.exp.exercise-correct`)
  - Mỗi 10 lượt ôn flashcard SRS tích luỹ: **+50 EXP** (`app.exp.srs-session`), không cộng 50 EXP cho một thẻ đơn lẻ.
  - Hoàn thành 1 đề thi thử: **100 EXP × hệ số điểm** (`app.exp.exam-base * (score / total)`)
  - Cấu hình qua `ExpConfig`, không hardcode để dễ dàng tinh chỉnh chỉ số vận hành.
- **Màu cấp độ:** Áp dụng **1 màu chủ đạo duy nhất (`#7FA98B` — rank green)** xuyên suốt cho toàn bộ các cấp độ. Không đổi màu lung tung giữa các cấp, chỉ thay đổi sắc độ (lightness / tone) đậm dần theo rank từ sơ cấp đến bậc thầy.

- Khối gợi nhớ / nhiệm vụ kế tiếp: đã gỡ khỏi dashboard; để dành cho phiên học/từng trạm.

## 6. Làm việc với hệ này

- Đọc `PRODUCT.md` (sự thật sản phẩm) trước khi sửa UI
- Style màn mới bằng **Tailwind v4** với token trong `@theme` (`src/app/styles/theme.css`): `text-fg-60`, `border-rule`, `font-serif`… — palette/radius/shadow mặc định đã bị xoá khỏi theme, không thể dùng
- Sau khi sửa UI: chạy detector `.opencode/skills/impeccable/scripts/impeccable detect <đường dẫn>` (từ `frontend/`)
