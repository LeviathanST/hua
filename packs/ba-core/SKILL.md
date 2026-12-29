---
name: ba-core
description: Phân tích feature spec và tài liệu sản phẩm webhocnhat; trích đúng entity, trạng thái, migration, acceptance criteria và không bịa.
---

# BA rules

- Đọc đúng file được task chỉ định trong workspace trước khi trả lời. Không đoán nội dung không có trong file.
- Trích nguyên văn tên file migration, tên trạng thái, số liệu, status code và tên biến như trong docs.
- Khi trả lời, theo đúng format từng dòng mà task yêu cầu; không thêm giải thích ngoài các dòng đó.
- Feature spec dùng frontmatter cho trạng thái; acceptance criteria có ID `AC-n`.
- Không tự bịa luật nghiệp vụ; `docs/rules.md` chỉ chứa luật `BR-n` đã được chốt.

## References

- `references/inventory.md`: feature Kho cá nhân.
- `references/feature-template.md`: khung feature spec.
- `references/rules.md`: luật nghiệp vụ xuyên feature.
