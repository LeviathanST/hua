---
serve-purpose: Kế hoạch và luật test của frontend.
---

# Frontend — Kiểm thử

Stack: Vitest + Testing Library + jsdom, cấu hình `test` trong `vite.config.ts`, setup ở `src/test/`. Chạy `npm test` (một lượt) hoặc `npm run test:watch`.

Luật: logic thuần mới (thuật toán, tính điểm, format) phải có test, và test phải ánh xạ tới acceptance criteria của spec chức năng tương ứng.

Hiện có: dữ liệu kana (đếm, nhóm, cột nguyên âm, lọc romaji, asset tồn tại), bậc thông thạo (band, chấm bậc), engine phiên gõ thuần (`typingSession`, `levelUpTracker`), tương tác CollectionPage (heatmap 24 tuần, cấp độ và EXP, tiến độ theo bộ, danh hiệu chỉ hiện mốc đã đạt, popup danh hiệu), KanaPage, KanaTypingPage và KanaWritingPage (tabs, tìm, chi tiết, popup, lỗi audio, setup, phiên gõ, browse, canvas 2D mock, toggle, Ctrl+Z), app shell (sidebar, flyout, drawer mobile, thu gọn, đăng xuất) cùng guard route, trải nghiệm khách (chuyển hướng kèm `next` sau đăng nhập, Dashboard hai mặt, sidebar khách, modal góp ý với khách), khu quản trị `/admin` (dashboard có bốn biểu đồ cột, trang Góp ý với thống kê trạng thái, lọc, phân trang và đổi trạng thái, lưu cấu hình, lỗi theo trường, 403) cùng phép tính biểu đồ (`charts.ts`), tra cứu (phân trang + `?page`/`?q` trên cả ba lưới, nạp theo lô sau khung xương, cụm trang + nút tìm nổi, chrome một hàng trên mobile, chỉ mục tra cứu), và vườn 3D (luật lượt → mức cây, nhiễu tất định, cửa sổ tuần, phép chiếu).

## Known limitations

Chưa có e2e (Playwright) và visual regression.

Phần dựng hình 3D của vườn không unit-test được — jsdom không có WebGL. Chỉ luật và phép tính thuần được test; phần render kiểm bằng mắt. Xem `../../docs/features/garden.md`.
