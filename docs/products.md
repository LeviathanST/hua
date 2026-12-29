# Products: ai đang isolate knowledge cho agent, ở lớp nào

Khảo sát ngày 2026-12-23. Mỗi sản phẩm ghi cơ chế isolation cụ thể, không ghi marketing.

## Năm lớp isolation

| Lớp | Cơ chế | Sản phẩm điển hình |
| --- | --- | --- |
| 1 | Profile, instructions cho agent | Mọi harness, AGENTS.md, custom agent |
| 2 | Tool allowlist, MCP theo agent | GitHub Copilot, Claude Code, Kiro, OpenCode, CrewAI |
| 3 | Knowledge hoặc skill gắn riêng cho agent, nạp khi cần | CrewAI, Dust, Relevance AI, Copilot Studio, OpenAI file search, Google ADK, Letta |
| 4 | Context sạch cho agent phụ hoặc session tạm | Claude Code, Cursor, Kiro, OpenCode |
| 5 | Model riêng hoặc fine-tune | Hiếm, không có trong coding agent phổ biến |

Không sản phẩm nào trong danh sách bán "specialist bằng persona". Họ bán knowledge scoped, tool scoped, context clean.

## Harness và IDE

### Claude Code

- Subagent là file `.claude/agents/*.md`, frontmatter `name, description, tools, disallowedTools, model`. ([docs](https://code.claude.com/docs/en/sub-agents))
- Skill có `allowed-tools`, `disallowed-tools`, `context: fork`. Progressive disclosure: startup chỉ nạp name và description, body nạp khi gọi. ([skills](https://code.claude.com/docs/en/skills))
- Anthropic gọi đây là Agent Skills, pre-load name và description của mọi skill vào system prompt lúc start. ([bài gốc](https://www.anthropic.com/engineering/equipping-agents-for-the-real-world-with-agent-skills))

### Kiro (AWS)

- Custom agent JSON: `prompt`, `tools`, `permissions.rules`, `mcp`, `model`, `resources`. ([configuration reference](https://kiro.dev/docs/custom-agents/configuration-reference))
- `resources` nhận `file://` nạp lúc start, và `skill://` nạp metadata lúc start, body khi cần.
- Mặc định agent kế thừa steering, skills, AGENTS.md. Tắt bằng `chat.disableInheritingDefaultResources`.
- Subagent chạy context window, spec state, hook riêng; share steering, MCP, quyền file. ([subagents](https://kiro.dev/docs/custom-agents/subagents))

### GitHub Copilot custom agents

- File `.github/agents/<name>.md`. Frontmatter `tools` nhận `server/tool`, `server/*`; `mcp-servers` riêng cho agent; `model`. ([configuration](https://docs.github.com/en/copilot/reference/custom-agents-configuration))

### Cursor

- Subagent chạy context sạch, không thấy history của cha. ([subagents](https://cursor.com/docs/customizing/subagents))
- Rules `.mdc` scoped theo glob; nested AGENTS.md combine với cha. ([rules](https://cursor.com/docs/rules))

### OpenCode

- OpenCode V2 có permission `skill`, `<server>_<tool>`, subagent context riêng; đối chiếu với yêu cầu ở `design-notes.md` mục 6.

## Platform cho agent doanh nghiệp

### CrewAI

- `Agent(knowledge_sources=[...])` riêng từng agent, collection tách theo `role`.
- `Agent(skills=["./skills/..."])` cho quy trình; `mcps` lọc tới `server#tool`. ([knowledge](https://docs.crewai.com/concepts/knowledge), [capabilities](https://docs.crewai.com/en/concepts/agent-capabilities))

### Dust

- Agent chọn data source theo Space, chọn kiểu đọc: content search, table query, full document, structured extraction.
- Folder ở Space khác chỉ agent được gắn mới dùng. ([agent knowledge](https://docs.dust.tt/docs/user-documentation/agents/knowledge))

### Relevance AI

- Gắn knowledge base vào agent, chọn "add all to prompt" hoặc retrieval. ([docs](https://relevanceai.com/docs/get-started/core-concepts/knowledge))

### Microsoft Copilot Studio

- Knowledge source gắn theo agent: SharePoint, Dataverse, connector, file upload, website.
- Policy admin chặn được loại nguồn. ([knowledge](https://learn.microsoft.com/en-us/microsoft-copilot-studio/agents-experience/knowledge-copilot-studio))

### OpenAI Agents SDK và Responses API

- `FileSearchTool(vector_store_ids=[...])` gắn vector store riêng cho từng agent. ([file search](https://developers.openai.com/api/docs/guides/tools-file-search))

### Google ADK

- `SkillToolset` theo agent. Progressive disclosure 3 tầng: L1 metadata khoảng 100 token/skill, L2 instructions dưới 5k token khi load, L3 resources.
- Skill Registry để tìm skill từ catalog lớn. ([skills](https://adk.dev/skills), [registry](https://adk.dev/integrations/skills-registry))

### Letta

- Memory block là một phần context window, attach/detach theo agent, read-only được, shared block được, có cross-agent memory guard.
- MemFS: memory là git repo của agent, project thành file. `system/` nằm trong system prompt, phần còn lại agent tự đọc. ([blocks](https://docs.letta.com/guides/agents/memory-blocks), [MemFS](https://docs.letta.com/concepts/memfs))

## Pattern chung

1. Knowledge pack là thư mục có `SKILL.md` hoặc `resources` glob. Metadata nạp trước, body nạp sau. Chuẩn `agentskills.io` được Anthropic, Cloudflare, Google ADK nhận. ([spec](https://agentskills.io/specification))
2. Isolation thật cần tool allowlist và context sạch. Thiếu hai thứ đó thì agent vẫn là general agent đeo bảng tên.
3. Nested instructions thường vẫn combine với cha (Cursor), hoặc bị kế thừa (Kiro, OpenCode global). Phải tắt inheritance hoặc dùng subagent mới sạch.
4. Fine-tune là lớp cuối. Không platform coding nào bắt buộc nó.

## Nguồn về fine-tune so với RAG

| Nguồn | Năm | URL | Số chốt |
| --- | --- | --- | --- |
| ACL CLPsych, mental health | 2025 | https://aclanthology.org/2025.clpsych-1.14/ | Fine-tune 91% và 80%, prompt/RAG 40-68%, fine-tune cần much training data |
| MDPI, RAG so với domain fine-tune | 2025 | https://mdpi.com/2504-4990/7/1/15 | RAG hơn DFT 17% ROUGE, 13% BLEU, 36% CS |
| Frontiers, additive manufacturing | 2026 | https://www.frontiersin.org/journals/manufacturing-technology/articles/10.3389/fmtec.2026.1875357/full | RAG được chấm chính xác hơn ở 75.5% ca; fine-tune trên text thô chỉ 5.6% |
| KCI, sLLM tiếng Hàn | 2025 | https://www.kci.go.kr/kciportal/ci/sereArticleSearch/ciSereArtiView.kci?sereArticleSearchBean.artiId=ART003217000 | RAG tăng 10.2% KorQuAD, 32.3% NSMC; RAG + fine-tune tăng 11.5% và 41.9% |
