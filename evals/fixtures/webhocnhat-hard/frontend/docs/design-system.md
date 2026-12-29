---
serve-purpose: Token ink-on-paper và quy trình làm UI với impeccable.
---

# Frontend — Design system

Visual authority là `../DESIGN.md`. Token hiện thực ở `src/app/styles/theme.css` bằng `@theme` của Tailwind v4; palette, radius và shadow mặc định của Tailwind đã bị xoá nên chỉ dùng token của hệ: `text-fg-60`, `border-rule`, `font-serif`...

Các luật chính, đầy đủ ở DESIGN.md: không bo góc, không bóng, không gradient; chỉ hai màu có việc là `--rank` và `--red`; phân cấp bằng độ đậm của mực; Noto Serif JP cho văn bản, Noto Sans JP cho chữ học kana, Zen Kurenaido cho mẫu viết tay, Be Vietnam Pro cho chữ Việt.

## Impeccable

Skill vendor dạng text ở `.opencode/skills/impeccable/`; engine binary tự tải về `~/.impeccable/` lần chạy đầu. Cập nhật bằng `npx impeccable update`.

Artifact được track: `PRODUCT.md`, `DESIGN.md`, và `.impeccable/` (surfaces, live config). Ảnh chụp, session, cache bị gitignore.

Quy trình cho màn mới: viết surface brief (`shape` hoặc new-work), code theo brief, chạy `npx impeccable detect <path>`, và finish review khi cần. Mọi lệnh impeccable chạy với cwd là `frontend/`.
