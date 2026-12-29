# Sources

Đọc ngày 2026-12-23. Mỗi dòng một nguồn, kèm số chốt dùng trong `findings.md`.

| Nguồn | Năm | URL | Số chốt |
| --- | --- | --- | --- |
| Zheng et al., When a Helpful Assistant Is Not Really Helpful (EMNLP Findings) | 2024 | https://aclanthology.org/2024.findings-emnlp.888/ | 162 role, 4 họ model, 2.410 câu MMLU; persona không cải thiện accuracy |
| Aider, Separating code reasoning and editing | 2024 | https://aider.chat/2024/09/26/architect.html | Sonnet 77.4% lên 80.5%; o1-preview + o1-mini 85.0% |
| Aider, R1+Sonnet set SOTA on polyglot | 2025 | https://aider.chat/2025/01/24/r1-sonnet.html | R1+Sonnet 64.0% với $13.29; Sonnet solo 51.6% |
| Anthropic, How we built our multi-agent research system | 2025 | https://www.anthropic.com/engineering/multi-agent-research-system | +90.2% internal eval; 15x token; token giải thích 80% variance BrowseComp |
| Cemri et al., Why Do Multi-Agent LLM Systems Fail? (MAST) | 2025 | https://arxiv.org/abs/2503.13657 | 1.642 trace; 44.2 / 32.3 / 23.5%; role spec lỗi 1.5%; kiểm objective +15.6% |
| Single-agent or Multi-agent Systems? Why Not Both? | 2025 | https://arxiv.org/abs/2505.18286 | MetaGPT HumanEval +10.7% với ChatGPT, +3.0% với Gemini-2.0-Flash |
| Capable language models can outgrow the benefits of collaboration (Nature Machine Intelligence) | 2026 | https://www.nature.com/articles/s42256-026-01268-y | 260 cấu hình; mean 0.0%, CI [-58.7%, +77.2%]; ngưỡng dự đoán đúng 94% |
| Cognitive decomposition on OlympiadBench (Scientific Reports) | 2026 | https://doi.org/10.1038/s41598-026-57330-7 | Council 65.45%, CoT single 55.15%, metacognitive single 64.12% (p=0.627) |
| Specialists or Generalists? Essay Grading | 2026 | https://arxiv.org/abs/2601.22386 | Multi few-shot QWK 0.7453 so single 0.7165; few-shot +26% |
| Orchestrated multi agents under clinical workloads | 2025 | https://pmc.ncbi.nlm.nih.gov/articles/PMC12393657/ | Multi 90.6% xuống 65.3%; single 73.1% xuống 16.6%; token giảm tới 65 lần |
| Laban et al., LLMs Get Lost in Multi-Turn Conversation (ICLR) | 2025 | https://arxiv.org/abs/2505.06120 | Giảm trung bình 39%; unreliability +112%; 200.000 hội thoại |
| LongFuncEval | 2025 | https://arxiv.org/abs/2505.10570 | Giảm 7% tới 85% khi số tool tăng; 13% tới 40% khi nhiều lượt |
| How Many Tools Should an LLM Agent See? (BoR) | 2026 | https://arxiv.org/abs/2605.24660 | 93.1% so 87.1% accuracy chọn tool với 2.2 so 5 tool |
| CONFETTI | 2025 | https://arxiv.org/abs/2506.01859 | Accuracy giảm khi số API tăng trên phần lớn model |
| Harada et al., Curse of Instructions (ICLR) | 2025 | https://openreview.net/forum?id=R6q67CDBCH | p^N cho N chỉ dẫn; số 15% và 44% lấy từ tóm tắt thứ cấp |
| Xia et al., Agentless | 2024 | https://arxiv.org/abs/2407.01489 | 27.33% SWE-bench Lite với $0.34/bài |
| Cognition, Don't Build Multi-Agents | 2025 | https://cognition.ai/blog/dont-build-multi-agents | Hai nguyên lý: chia sẻ context, hành động mang quyết định ngầm |
| BERTRAG, Scientific Reports | 2026 | https://www.nature.com/articles/s41598-026-69728-4 | Hallucination 35.8% xuống 8.7%, faithfulness 91.3% |
| OpenCode docs, Agents | 2026 | https://opencode.ai/docs/agents/ | mode, system, permissions, subagent |
| OpenCode docs, Skills | 2026 | https://opencode.ai/docs/skills/ | permission skill theo agent; deny ẩn skill |
| OpenCode docs, Permissions | 2026 | https://opencode.ai/docs/permissions/ | action `<server>_<tool>`, rule cuối thắng |
| OpenCode docs, Instructions | 2026 | https://opencode.ai/docs/instructions/ | global AGENTS.md vào mọi agent; thứ tự ghép |
