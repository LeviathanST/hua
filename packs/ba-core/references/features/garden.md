---
serve-purpose: Khu vườn — chế độ Vườn của khối Nhịp học — biến số lượt học mỗi ngày thành cây mọc.
status: approved
decided-by: chủ dự án
decided-on: 2026-10-10
updated-on: 2026-10-10
related-docs:
  - docs/features/collection.md
  - docs/features/activity.md
  - frontend/DESIGN.md
---

# Feature — Khu vườn

## Mục tiêu

Chế độ **Vườn** của khối Nhịp học (trang Bộ sưu tập) từ chỗ vẽ cột mực phẳng thành một khu vườn 3D: mỗi ngày là một ô đất, ngày càng nhiều lượt thì ô càng cao, và từ lượt thứ ba trở lên thì **cây mọc** trên ô đó.

Chức năng này tồn tại vì một lý do: cho công sức bỏ ra một hình hài **nhìn thấy được**. Bản `Phẳng` trả lời "tôi học có đều không" bằng ô mực; vườn trả lời "tôi đã trồng được gì". Đây là phần thưởng thị giác, không phải công cụ đọc dữ liệu — nên nó được phép là thứ duy nhất trong app phá hệ mực-on-giấy.

## Phạm vi

Trong phạm vi:

- **Thay nội dung** của chế độ `Vườn` trong khối Nhịp học ở `/collection`. Chế độ `Phẳng` không đổi một hành vi nào.
- **Đổi nhãn nút** thành `Phẳng` và `Vườn` (trước là `2D` và `Isometric`). Hai chế độ đọc ra hai thứ khác nhau có chủ đích, không phải hai bản vẽ lại của một thứ.
- Ô 3D dựng từ chính dữ liệu heatmap: **chiều cao ô** mã hoá số lượt (chặn ở 4), **mức cây** mã hoá số lượt từ ngưỡng mọc cây trở lên (3 → 10+).
- Nền đất **cỏ**; cây **xanh**, dựng bằng hình khối sinh lúc chạy — không asset ngoài, không file nhị phân.
- **Camera cố định**, khớp phép chiếu 2:1 của bản SVG đang có.
- Khung vườn cao `260px` (giống mock). Chế độ `Vườn` và `Phẳng` **ở chung một khung kích thước cố định, nội dung căn giữa** — bấm qua lại không có gì dịch chuyển, không đổi chiều cao card.
- Canvas **trong suốt** — nền `--card` của khối lộ qua.
- Cây **lay nhẹ** khi đứng yên, tôn trọng `prefers-reduced-motion`.
- **Cửa sổ tuần riêng: 12 tuần gần nhất**, không dùng chung với `Phẳng` (bản `Phẳng` vẫn 24 tuần). Bãi ngắn hơn làm cây đọc được. Camera **tự canh khung theo độ dài cửa sổ** — dài ra thì lùi, ngắn lại thì tiến — nên đổi số tuần không phải sửa gì khác.

Ngoài phạm vi:

- **Không** phải trang riêng, không route mới, không mục nav mới.
- **Không** xoay, không thu phóng, không kéo, không thao tác trên ô. Vườn là thứ để nhìn.
- **Không** model hay asset ngoài; **không** Blender, không `.glb`, không mục NOTICE mới. Cây là code.
- **Không** animation mọc cây ở bản này (cây hiện ra cùng lượt dựng). Chuyển động duy nhất là lay nhẹ.
- **Không** thay thế bản `Phẳng`, không đổi cửa sổ tuần của bản `Phẳng`.
- **Không** mùa, không thời tiết, không nhiều người xem vườn nhau, không cho người dùng tự trồng/xoá.
- **Không** ghi dữ liệu: chế độ vườn chỉ đọc.
- Ô trong vườn **không** hover/focus được và không có tooltip. Bản `Phẳng` giữ nguyên khả năng đó cho bàn phím, nên dữ liệu từng ngày vẫn tới được — nhưng riêng chế độ vườn thì không.

## Mô hình

Nguồn dữ liệu là **đúng cái khối Nhịp học đang dùng**: `ActivityStats.heatmap` (`{ day, count }`) từ `GET /api/activity/stats`. Không endpoint mới, không migration, không bảng mới.

Hai lần mã hoá cùng một con số, cố ý:

- **Chiều cao ô** = `min(count, 4)` lượt. Chặn ở 4 vì cột cao hơn nữa thì ô bên cạnh bị che hết — cùng lý do bản isometric cũ chặn ở bốn mức mực.
- **Mức cây** = `clamp(count − 2, 0, 8)`. Mức 0 là ngày không có cây; mức 1–8 ứng với 3–10 lượt, và **10 lượt trở lên chặn ở mức 8**. Ngưỡng mọc cây là **3 lượt một ngày**.

Luật này là **hàm thuần**: cùng số lượt luôn ra cùng mức, test được trong jsdom, không phụ thuộc dữ liệu thật hay thời gian.

Hình dáng từng cây **suy từ chỉ số ngày bằng nhiễu tất định**, không dùng ngẫu nhiên lúc chạy. Cùng một bộ dữ liệu luôn ra cùng một khu vườn — nếu không, vườn sẽ đổi hình mỗi lần render và không test được gì.

Phép chiếu lấy đúng hằng số của bản SVG đang có (`TILE = 9`, `TILE_H = 4.5`, `UNIT = 6`, chừa `4 × UNIT + 28` phía trên cho cây) và dựng theo **chiếu 2:1** — azimuth 45°, elevation 30°. Ô đặt trên lưới vuông trong thế giới, không phải lưới hình thoi; lưới hình thoi cộng camera 45° sẽ làm lệch trục. Khung hình tính bằng cách **chiếu mọi đỉnh ô lên trục phải và trục lên của camera** rồi lấy biên, không ước lượng.

**Ràng buộc gói gọn:** mỗi cây phải nằm trọn trong ô của nó — hộp bao ngang của cây, kể cả tán, không được vượt cạnh ô và không đè sang ô bên. Cây lớn lên bằng **chiều cao**, không bằng bề ngang. Đây đúng là cách bản SVG cũ hành xử: cột chỉ cao lên, không nở ra. Giữ ràng buộc này vì lưới còn phải đọc được — cây đè sang ô bên thì không còn biết cây thuộc ngày nào. Đổi sang 3D là đổi màu và thêm cây, không đổi luật không gian.

**Máy yếu chỉ dùng `Phẳng`.** Chế độ `Vườn` chỉ được chào khi thiết bị qua được cổng năng lực: WebGL2 khả dụng, và khi trình duyệt có cung cấp thì `deviceMemory` cùng `hardwareConcurrency` trên ngưỡng. Không đạt thì **nút `Vườn` không hiện** — người dùng chỉ thấy `Phẳng`, không thấy một thứ chạy giật hay trắng trơn. Ngưỡng cụ thể chỉnh lúc làm; xem câu hỏi mở.

Bảng màu vườn là **ngoại lệ có phạm vi** khai ở `DESIGN.md` §1 và §4 — chỉ sống trong chế độ này, không rò sang phần còn lại của app.

## Luồng chính

1. Vào `/collection`. Khối Nhịp học mở ở chế độ **`Phẳng`** như hiện tại.
2. Bấm **`Vườn`**. Lần đầu, chunk 3D được tải rồi vườn dựng. Các lần sau dùng lại chunk đã có.
3. Vườn dựng: ô cao theo số lượt, cây mọc theo mức, camera cố định đặt đúng khung mà bản SVG cũ đứng.
4. Bấm **`Phẳng`** quay lại lưới mực. Trạng thái vườn không cần giữ — dựng lại là ra đúng hình cũ vì mọi thứ tất định.

Trên thiết bị không qua cổng năng lực, bước 2 không tồn tại: chỉ có `Phẳng`, không có nút `Vườn`.

Trạng thái lỗi: máy có WebGL nhưng việc dựng hoặc tải chunk thất bại → khung hiện **một dòng chữ báo lỗi**, phần còn lại của trang vẫn dùng được. Không màn hình trắng, không vỡ layout.

## Hợp đồng API / interface

Không có endpoint mới. Dùng `GET /api/activity/stats` qua hook sẵn có của khối Nhịp học.

Ràng buộc tách lớp: **luật và phép tính là module thuần**, không import `three`. Phần dựng hình mới được chạm tới `three`. Đây là điều kiện để logic còn test được — jsdom không có WebGL.

Thư viện 3D (`three`) chỉ được nạp bằng `import()` động ở lần đầu chuyển sang chế độ vườn, không nằm trong bundle chính.

## Acceptance criteria

- Nút chế độ mang nhãn `Phẳng` và `Vườn`; không còn nhãn `2D` hay `Isometric`.
- Chế độ `Vườn` dựng vườn từ đúng `heatmap` của `GET /api/activity/stats`; không có endpoint, migration hay bảng mới.
- Số lượt của một ngày mã hoá hai lần: chiều cao ô chặn ở 4 lượt, mức cây từ 3 đến 10+ chặn ở mức 8; ngày 0 lượt không có cây.
- Luật lượt → mức cây là hàm thuần, không import `three`, và test được trong jsdom.
- Hình cây suy từ chỉ số ngày bằng nhiễu tất định; cùng dữ liệu luôn ra cùng khu vườn, không gọi ngẫu nhiên lúc chạy.
- Camera cố định: không xoay, không thu phóng, không kéo; không có thao tác chuột nào làm đổi khung.
- Mỗi cây nằm trọn trong ô của nó: hộp bao ngang kể cả tán không vượt cạnh ô và không đè sang ô bên; cây lớn lên bằng chiều cao, không bằng bề ngang.
- Khung và góc khớp phép chiếu 2:1 của bản SVG đang có.
- Khung hình bao trọn bãi và chừa chỗ trên đỉnh cho cây; tính bằng phép chiếu thật, không ước lượng. Bãi càng kín lượt thì khung càng cao và vườn tự thu lại — **kể cả khi mọi ngày đều kín lượt, vườn vẫn nằm trong khung**.
- Chế độ `Vườn` và `Phẳng` ở chung một khung kích thước cố định và nội dung căn giữa; bấm qua lại không phần tử nào dịch chuyển.
- Canvas trong suốt: nền `--card` của khối lộ qua; không vẽ nền riêng cho canvas.
- Cửa sổ tuần của chế độ `Vườn` là 12 tuần gần nhất, độc lập với cửa sổ của `Phẳng`.
- Camera canh khung theo độ dài cửa sổ: cửa sổ càng dài thì càng lùi ra, và cả bãi luôn nằm trong khung.
- Thiết bị không qua cổng năng lực thì **không hiện nút `Vườn`**, chỉ có `Phẳng`.
- `three` chỉ được nạp khi người dùng bấm sang chế độ vườn lần đầu; người chỉ dùng chế độ `Phẳng` không tải byte nào của `three`.
- Dựng hình hoặc nạp chunk thất bại thì khung hiện dòng chữ báo lỗi và phần còn lại của trang vẫn dùng được.
- `prefers-reduced-motion` tắt lay cây.
- Chế độ `Phẳng` không đổi hành vi so với trước.
- Chế độ vườn không ghi dữ liệu; không request nào ngoài đọc.

## Câu hỏi mở

- **Số tuần của cửa sổ vườn.** Chốt 12 tuần. Đây là tham số chọn tay: 8 tuần cho cây to hơn nữa, nhiều tuần hơn cho cây nhỏ lại. Đổi một hằng số là xong, vì camera tự canh khung.
- **Ngưỡng mọc cây.** Đã hạ từ 5 xuống 3 lượt một ngày sau khi nhìn dữ liệu thật — 5 là con số chốt khi chưa có dữ liệu, và nó khiến phần lớn người học không bao giờ thấy cây. Chơi thử thấy cây mọc quá dày thì nâng lại; đổi một hằng số.
- **Ngưỡng cổng năng lực.** `deviceMemory` và `hardwareConcurrency` chỉ là phỏng đoán, không đo được máy yếu thật. Chốt ngưỡng lúc làm, sau khi thử trên máy thật.
- **Danh sách loài cây.** Hiện ba dáng (lá rộng, lá kim, bụi). Thêm loài là thêm code, không thêm asset — chốt số lượng khi nhìn thấy vườn thật.
- **Nguồn hình cây về sau.** Bản này dựng bằng hình khối trong code. Nếu sau thấy cần phong phú hơn thì thay ruột hàm dựng cây bằng model pack — chỉ đổi một hàm, phần còn lại không đụng.
