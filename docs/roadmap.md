---
serve-purpose: Thứ tự milestone, kết quả và cổng thoát để xây platform tách knowledge theo agent, từ MVP tới các giai đoạn sau.
status: draft
related-docs:
  - docs/index.md
  - docs/architecture.md
  - docs/integrations/harness-requirements.md
  - docs/integrations/dsh.md
  - specs/index.md
---

# Roadmap: hua

Platform cho phép định nghĩa agent chuyên môn bằng manifest (knowledge pack, skill, tool, prompt), biên dịch ra cấu hình harness, chạy trong context sạch và đo bằng số. Mốc chứng minh giá trị lõi là MS-1: ba agent BA, BE dev, FE dev cô lập được knowledge và tool, và có báo cáo so với general agent.

## MVP

- Người dùng đích: leviathanst, dev solo, chạy local.
- Kết quả phải chứng minh: ba agent BA, BE dev, FE dev định nghĩa bằng manifest với knowledge pack và tool riêng, chạy trên DSH và chỉ thấy đúng phần được cấp, kèm eval hai nhánh cho số đo thật.
- Ngoài MVP: nhiều agent nối tiếp và handoff, tích hợp runemark, pack registry và version, retrieval, UI, harness thứ hai, multi-user, cloud, fine-tune.

## Lộ trình

```mermaid
timeline
    title hua
    MS-1 : MVP : 3 agent BA, BE, FE cô lập có eval
    MS-2 : Runemark cơ bản : agent chạy như một runemark run
    MS-3 : Eval hồi quy : đổi pack thấy chênh lệch có số
    MS-4 : Version pack và agent
    MS-5 : Retrieval : pack lớn vẫn tìm đúng tài liệu
    MS-6 : UI local : tạo agent, chọn pack, xem report
    MS-7 : Harness thứ hai : cùng manifest, adapter mới
```

## Milestone

### [ ] MS-1: MVP

- Kết quả: Mình tạo ba agent BA, BE dev, FE dev bằng manifest, mỗi agent chỉ thấy knowledge pack và tool của mình, chạy trên DSH, và có báo cáo so với general agent trên cùng bộ task.
- Có gì: `specs/pack-store.md`, `specs/manifest-compiler.md`, `specs/dsh-adapter.md`, `specs/eval-runner.md`.
- Ngoài: nhiều agent nối tiếp và handoff, runemark, pack registry, retrieval, UI, harness thứ hai, multi-user, cloud, fine-tune.
- Cổng thoát: toàn bộ AC-1 tới AC-9 của `specs/pack-store.md`, AC-1 tới AC-12 của `specs/manifest-compiler.md`, AC-1 tới AC-12 của `specs/dsh-adapter.md`, AC-1 tới AC-10 của `specs/eval-runner.md` được implement và kiểm chứng; DSH vẫn pass T2, T3, T7 ở `docs/integrations/dsh.md`; có report eval cho BA, BE, FE với hai nhánh cùng model.
- Phụ thuộc: 4 spec của MS-1 đã duyệt; DSH pass T2, T3, T7; chốt nguồn task eval cho mỗi role.
- Câu hỏi mở: model nào dùng cho hai nhánh; task eval lấy từ đâu cho BA, BE, FE; knowledge pack của 3 role lấy tài liệu từ đâu.

### [ ] MS-2: Tích hợp runemark cơ bản

- Kết quả: Một agent của platform nhận brief, chạy và wrap như một runemark run ở mức cơ bản; kết quả nằm trong runemark journal.

### [ ] MS-3: Eval hồi quy

- Kết quả: Đổi pack hoặc prompt thì chạy lại bộ eval và thấy chênh lệch có số so với bản trước.

### [ ] MS-4: Version pack và agent

- Kết quả: Pack và agent có version, thêm gỡ pack không cần sửa manifest, run log ghi đúng version đã dùng.

### [ ] MS-5: Retrieval

- Kết quả: Pack lớn hơn vài chục tài liệu vẫn tìm đúng tài liệu, có số recall; thêm retrieval khi skill load hết nổi.

### [ ] MS-6: UI local

- Kết quả: UI local tạo được agent, chọn pack, chạy task và xem report.

### [ ] MS-7: Harness thứ hai

- Kết quả: Harness thứ hai chạy cùng manifest qua adapter mới, chứng minh platform không khoá vào DSH.
