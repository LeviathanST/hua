---
serve-purpose: Cấu trúc source, routing và luồng dữ liệu của frontend.
related-docs:
  - docs/features/guest-navigation.md
---

# Frontend — Kiến trúc

Frontend là SPA React 19 build bằng Vite 8, viết TypeScript, style bằng Tailwind CSS 4.3. React Router 8 điều hướng, TanStack Query quản lý server state.

Cố ý không dùng state library (Redux, Zustand), i18n framework, hay UI kit có sẵn hình. Primitive headless dùng Base UI (`@base-ui/react`) theo từng component, tự style bằng token mực — bắt đầu từ Tabs ở `/kana`. UI tiếng Việt viết thẳng; chữ Nhật là dữ liệu nội dung.

## Cấu trúc

```
src/
├── app/      # main.tsx, App.tsx (providers), router.tsx, AppShell.tsx, Sidebar.tsx, nav.ts, pages/, styles/theme.css
├── features/ # auth/, account/, kana/, collection/, dictionary/, feedback/, notifications/ — tự chứa api, hooks, components, pages
└── shared/
    ├── api/  # fetch client, xử lý lỗi ProblemDetail
    ├── ui/   # primitives theo design system
    └── lib/  # tiện ích dùng chung (useMediaQuery...)
```

Code chỉ vào `shared/` khi có từ hai feature trở lên dùng. Feature mới đặt tên khớp nghiệp vụ: `kana/`, `vocab/`, `vault/`...

## Routing

| Route | Màn | Truy cập |
| --- | --- | --- |
| `/login` | LoginPage | GuestOnly |
| `/register` | RegisterPage | GuestOnly |
| `/` | HomePage — hai mặt theo phiên | Công khai |
| `/kana` | KanaPage | Công khai |
| `/kana/writing` | KanaWritingPage | Công khai |
| `/vocabulary` | VocabularyPage | Công khai |
| `/vocabulary/:id` | VocabularyDetailPage | Công khai |
| `/kanji` | KanjiPage | Công khai |
| `/kanji/:literal` | KanjiDetailPage | Công khai |
| `/radical/:glyph` | RadicalDetailPage | Công khai |
| `/library` | LibraryPage (Kho) | RequireAuth |
| `/library/sets` | StudySetsPage (Chủ đề, tab Của tôi và Đã lưu) | RequireAuth |
| `/library/sets/:id` | StudySetDetailPage — chi tiết Chủ đề | RequireAuth |
| `/library/sets/shared/:token` | StudySetDetailPage — mở Chủ đề bằng link chia sẻ; token là slug, không lộ id | RequireAuth |
| `/collection` | CollectionPage | RequireAuth |
| `/kana/typing` | KanaTypingPage | RequireAuth |
| `/settings/account` | AccountPage | RequireAuth |
| `/admin` | DashboardPanel — bốn biểu đồ cột, khung `AppFrame` + `ADMIN_NAV`, dùng chung sidebar | RequireAdmin (client) + 403 ở server |
| `/admin/config` | ConfigurationPanel — ba tham số điểm thông thạo, lưu qua `PUT` | như trên |
| `/admin/feedback` | FeedbackPanel — đếm theo trạng thái, lọc theo loại, 20 dòng một trang, đổi trạng thái | như trên |
| `*` | chuyển về `/` | — |

Mục `Quản trị` trên sidebar khai `requiresAdmin` trong `nav.ts`, nên người dùng thường không thấy. `AppFrame` là khung dùng chung: nhận bộ mục qua prop, nên khu quản trị có sidebar y hệt các màn học nhưng danh sách mục là `ADMIN_NAV` — không hàng tab riêng, không khung tự chế. Các màn nội dung nằm trong `AppShell` (layout route: sidebar điều hướng + vùng nội dung); `/kana` nhận `?script=hiragana|katakana`, `/kana/writing` nhận `?char=<id>` để deep link đúng chữ, `/kana/typing` nhận `?suggest=1` để chọn sẵn hàng đợi ôn tập. HomePage hai mặt: khách thấy thẻ chào, người đã đăng nhập thấy lời chào kèm tên (`Chào <tên>`). Guard dựa trên query `['session']` gọi `GET /api/auth/me` — 401 là trạng thái khách bình thường; chi tiết ở `authentication.md`, ranh giới công khai ở `../../docs/features/guest-navigation.md`.

## Luồng dữ liệu

Server state nằm trong TanStack Query, UI state giữ local trong component. Mọi request API đi qua `shared/api/client.ts`; component không gọi `fetch` trực tiếp — trừ `GET /api/content` trong `dictionaryData.ts`, nơi cần giữ `ETag`/gzip.

## Chunk tải theo nhu cầu

Bundle chính không chứa thư viện 3D. Chế độ **Vườn** của khối Nhịp học (`/collection`) là khu vườn dựng bằng `three`; thư viện chỉ được `import()` động ở lần đầu người dùng bấm sang chế độ đó, nên người chỉ dùng chế độ `2D` không tải byte nào của `three`. Luật và phép tính của vườn nằm ở module thuần, không import `three` — điều kiện để test được trong jsdom. Chi tiết ở `../../docs/features/garden.md`.
