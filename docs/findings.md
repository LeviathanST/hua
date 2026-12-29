# Findings

Tổng hợp 2026-12-23. Mọi số dưới đây lấy từ abstract, bảng kết quả, hoặc thân bài tại URL ghi kèm. Chỗ nào tôi đọc qua tóm tắt thứ cấp thì ghi rõ.

## 1. Tách 3 cơ chế trước khi nhìn số

Isolate knowledge theo agent thường bị gộp thành một khối với 3 thứ có bằng chứng khác nhau:

| Cơ chế | Ví dụ trong thiết kế | Bằng chứng |
| --- | --- | --- |
| Nhãn persona | "Bạn là senior BA" | Không cải thiện accuracy, có thể giảm nhẹ |
| Grounding tri thức | Tài liệu BA đúng chủ đề nằm trong context khi trả lời | Giảm hallucination, độ lớn tùy domain và retriever |
| Tách module | Prompt hẹp, tool hẹp, context tươi, cổng kiểm riêng | Có lợi trong nhiều benchmark, mạnh nhất ở task dài, nhiều bước, trộn nhiều loại việc |

Kết luận đầu tiên: kỳ vọng số liệu phải đặt vào grounding và tách module, không đặt vào nhãn persona.

## 2. Nhãn persona: không cải thiện accuracy

Zheng et al., EMNLP 2024 Findings. 162 role, 4 họ model, 2.410 câu MMLU.

- Không role nào tốt hơn control (không có role) một cách có ý nghĩa thống kê. Vài role còn giảm nhẹ.
- Có oracle chọn role tốt nhất cho từng câu thì accuracy tăng, nhưng chọn tự động không khác random.
- Prompt dạng "bạn đang nói chuyện với X" (audience) hơi tốt hơn "bạn là X" (speaker), hiệu ứng rất nhỏ.
- Giới hạn của paper: chỉ MMLU, chỉ câu hỏi có đáp án đúng, không đo task mở nhiều bước.

URL: https://aclanthology.org/2024.findings-emnlp.888/ và https://arxiv.org/abs/2311.10054

## 3. Grounding tri thức: có lợi, nhưng là retrieval chứ không phải nhồi

Hướng bằng chứng rõ: cùng model, trả lời dựa trên đoạn tài liệu lấy được giảm hallucination và factual error so với trả lời chay. Độ lớn thay đổi theo domain và chất lượng retriever.

- Một ví dụ domain hẹp: hallucination 35.8% ở baseline llm-only xuống 8.7% khi dùng retrieval domain-adapted, faithfulness 91.3% (BERTRAG, Scientific Reports 2026, https://www.nature.com/articles/s41598-026-69728-4).
- Khác biệt thiết kế quan trọng: RAG retrieve đúng đoạn lúc câu hỏi xuất hiện. Nhồi cả mạng kiến thức vào system prompt là bài toán ngược lại, context dài và loãng, có cùng hại như cột 4.

## 4. Tách module: nơi có số

| Nghiên cứu | Thiết lập | Số chốt |
| --- | --- | --- |
| Aider architect/editor, 2024-09-26 (https://aider.chat/2024/09/26/architect.html) | Tách "nghĩ cách sửa" khỏi "viết edit", benchmark 133 bài | Sonnet solo 77.4% lên 80.5% khi cùng Sonnet làm cả hai vai. o1-preview solo 79.7%, o1-preview + o1-mini 85.0%. GPT-4o solo 71.4%, GPT-4o + DeepSeek 74.4%. |
| Aider R1 + Sonnet, 2025-01-24 (https://aider.chat/2025/01/24/r1-sonnet.html) | Benchmark polyglot 225 bài | R1 + Sonnet 64.0% với $13.29. Sonnet solo 51.6% với $14.41. o1 solo 61.7% với $186.5. Cùng bài đó: o1 ghép editor không hơn o1 solo, nên lợi ích không phổ quát. |
| Anthropic multi-agent research, 2025-06-13 (https://www.anthropic.com/engineering/multi-agent-research-system) | Orchestrator + subagent song song | +90.2% trên internal eval so với single agent cùng model. 15x token so với chat (single agent 4x). Token usage giải thích 80% variance trên BrowseComp. Tác giả ghi rõ phần lớn task code ít song song hơn research. |
| Decomposition on OlympiadBench, Scientific Reports 2026 (https://doi.org/10.1038/s41598-026-57330-7) | Council 3 specialist so với single agent cùng cấu trúc suy nghĩ | Council 65.45%, CoT single 55.15% (p<0.001). Metacognitive single 64.12%, chênh với Council không có ý nghĩa (p=0.627). Cái thắng là decomposition, không phải số agent. |
| MAS so với SAS, 2025 (https://arxiv.org/abs/2505.18286) | MetaGPT trên HumanEval | Lợi thế +10.7% khi chạy ChatGPT, còn +3.0% khi chạy Gemini-2.0-Flash (90.2% lên 93.2%). SelfCol MBPP 16.0% xuống 1.2%. MathDebate GSM8K 9% xuống 0.8%. |
| Nature Machine Intelligence 2026 (https://www.nature.com/articles/s42256-026-01268-y) | 260 cấu hình, 6 benchmark, 5 kiến trúc, 3 họ model | Mean improvement 0.0%, CI [-58.7%, +77.2%], sigma 37.5%. Finance Agent centralized +80.8% (0.631 so 0.349). PlanCraft centralized -50.3% (0.282 so 0.568). Có ngưỡng capability-saturation: model nền càng mạnh, thêm agent càng ít lợi; dự đoán đúng 94% cấu hình validation trên SWE-bench Verified và Terminal-Bench. |
| Multi-agent essay grading, 2026-01-29 (https://arxiv.org/abs/2601.22386) | 3 specialist (Content, Structure, Language) + chairman, ASAP 2.0 | Multi few-shot QWK 0.7453 so single few-shot 0.7165 (+2.88 điểm), exact match 57.11% so 54.00%. Few-shot chỉ 12 ví dụ tăng QWK ~26% ở cả hai kiến trúc. Multi thắng essay yếu, single thắng mid-range. |
| Clinical workload, 2025-08 (https://pmc.ncbi.nlm.nih.gov/articles/PMC12393657/) | 1 agent làm việc trộn so với nhiều worker chuyên task, batch 5 tới 80 | Multi giữ 90.6% ở 5 task, 65.3% ở 80. Single rơi 73.1% xuống 16.6%. Khác biệt có ý nghĩa từ 10 task (p<0.01 FDR). Multi dùng ít token hơn tới 65 lần. |

## 5. Vì sao tách module thắng: 3 thứ đo được

**Prompt hẹp.** Curse of Instructions (ICLR 2025): xác suất làm đúng tất cả N chỉ dẫn xấp xỉ p^N, với p là xác suất đúng một chỉ dẫn. Abstract không ghi số cụ thể; bảng trong paper có nêu, bản tóm tắt thứ cấp dẫn GPT-4o 15% và Claude 3.5 Sonnet 44% khi có 10 chỉ dẫn (chưa đối chiếu lại bảng gốc). URL: https://openreview.net/forum?id=R6q67CDBCH

**Tool hẹp.** LongFuncEval: tăng số tool trong context làm giảm 7% tới 85% accuracy tùy model; tool response dài hơn làm giảm 7% tới 91%; hội thoại nhiều lượt dài hơn giảm 13% tới 40% (https://arxiv.org/abs/2505.10570). Shortlist tool ngắn có adaptive depth: Claude Sonnet 4.6 chọn đúng 93.1% khi thấy trung bình 2.2 tool, còn 87.1% khi luôn thấy 5 tool; ở câu medium 76.8% so 60.9% (https://arxiv.org/abs/2605.24660). CONFETTI: xu hướng accuracy giảm khi số API tăng trên phần lớn model (https://arxiv.org/abs/2506.01859).

**Context tươi.** Lost in Conversation: 15 LLM, hơn 200.000 hội thoại mô phỏng, đa lượt giảm trung bình 39% so với single-turn trên cùng task. Phân rã: aptitude giảm 16%, unreliability tăng 112%. Ngay cả hội thoại 2 lượt đã rơi (https://arxiv.org/abs/2505.06120). Tách mỗi agent một context sạch là cách tránh loại nhiễu này.

**Cổng kiểm.** MAST (NeurIPS 2025 Datasets and Benchmarks), 1.642 trace multi-agent: 3 nhóm lỗi là system design 44.2%, inter-agent misalignment 32.3%, task verification 23.5%. Chi tiết: disobey role specification chỉ 1.5%, disobey task specification 11.8%. Can thiệp trên ChatDev: thêm bước kiểm objective cấp cao +15.6% success, sửa role specification +9.4% (https://arxiv.org/abs/2503.13657). Nghĩa là vấn đề nằm ở spec và verification, không nằm ở nhân dạng.

## 6. Mặt trái phải tính trước

- **Bàn giao giữa agent là chỗ vỡ nhiều nhất.** 32.3% lỗi MAST là misalignment. Cognition (https://cognition.ai/blog/dont-build-multi-agents) nêu 2 nguyên lý: chia sẻ toàn bộ context, và hành động mang quyết định ngầm nên hai agent song song dễ chọn hai kiểu không khớp. Anthropic khuyên subagent ghi output ra file rồi trả pointer thay vì chép qua lead agent.
- **Lợi thế co lại khi model mạnh lên.** Xem dòng MAS-SAS và Nature MI ở bảng trên. Số của Aider 2024 và MetaGPT 2023 không chuyển nguyên cho model 2026.
- **Chi phí.** Multi-agent song song 15x token so với chat. Pipeline tuần tự nhẹ hơn nhưng mỗi agent là một context mới cộng bàn giao.
- **Cấu trúc cứng thắng agent tự do trong phạm vi hẹp.** Agentless, pipeline localization rồi repair, 27.33% SWE-bench Lite với $0.34/bài, hơn mọi agent mở lúc đó (2024, https://arxiv.org/abs/2407.01489).
- **RAG không xóa hallucination.** Grounded generation vẫn còn lỗi; đừng kỳ vọng zero.

## 7. Chart và figure nên lấy

| Figure | Lấy ở đâu |
| --- | --- |
| MAST Figure 1, taxonomy 14 failure mode kèm tỉ lệ | https://arxiv.org/abs/2503.13657 |
| Nature MI Figure 1 và 2, mean improvement theo benchmark và kiến trúc | https://www.nature.com/articles/s42256-026-01268-y |
| Aider bảng pass rate architect/editor so với baseline | https://aider.chat/2024/09/26/architect.html |
| MAS so với SAS Table 2, lợi thế theo model | https://arxiv.org/abs/2505.18286 |
| LongFuncEval heatmap accuracy theo số tool và vị trí | https://arxiv.org/abs/2505.10570 |
| Lost in Conversation Table 1, FULL, CONCAT, SHARDED theo model | https://arxiv.org/abs/2505.06120 |

## 8. Khoảng trống nghiên cứu

Chưa có nghiên cứu đo end-to-end việc isolate knowledge theo agent cho một quy trình làm việc phần mềm thật, với persona tách, knowledge pack tách, tool tách, kèm biểu đồ hiệu quả. Gần nhất:

- MetaGPT, ChatDev: role và SOP trong sinh code, năm 2023, model cũ.
- Aider architect/editor: tách 2 vai trong sửa code, rất gần, nhưng không có knowledge pack.
- Essay grading 3 specialist: tách theo khía cạnh chấm bài.
- Clinical workload: tách task để chống nhiễu context, chứng minh rõ lợi ích isolation.

Nếu tự đo, thiết kế nhỏ được: 1 model, 10 tới 20 task mỗi domain, một nhánh general agent, một nhánh agent có knowledge pack riêng. Xem `experiment.md`.
