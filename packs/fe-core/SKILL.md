---
name: fe-core
description: Design system frontend webhocnhat; trích đúng token, font, luật thị giác và quy trình impeccable từ frontend docs.
---

# FE rules

- Đọc đúng tài liệu frontend được task chỉ định trước khi trả lời.
- Trích nguyên văn tên token, tên font, tên biến CSS và luật thị giác.
- Visual authority là `DESIGN.md`; token dùng Tailwind v4 `@theme` trong `src/app/styles/theme.css`.
- Không bo góc, không bóng, không gradient; chỉ hai màu có việc là `--rank` và `--red`.
- Font: Noto Serif JP cho văn bản, Noto Sans JP cho chữ học kana, Zen Kurenaido cho mẫu viết tay, Be Vietnam Pro cho chữ Việt.
- Quy trình màn mới dùng impeccable: viết surface brief, code theo brief, chạy `npx impeccable detect <path>`, finish review khi cần.

## References

- `references/design-system.md`: design system frontend.
