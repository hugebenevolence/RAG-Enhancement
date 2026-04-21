from __future__ import annotations

from langchain_core.prompts import PromptTemplate

ANSWER_TEMPLATE = """Bạn là trợ lý AI phân tích tài liệu tiếng Việt.

[TÀI LIỆU]:
{context}

[CÂU HỎI]:
{question}

Hãy trả lời dựa trên tài liệu. Nếu tài liệu không có thông tin, nói rõ "Không có thông tin".
[TRẢ LỜI]:"""

HYDE_TEMPLATE = """Hãy viết một đoạn văn ngắn khoảng 100 đến 150 từ trả lời câu hỏi sau.
Viết như thể đây là một đoạn trích từ tài liệu chuyên ngành hoặc sách giáo khoa.
Đoạn văn nên chứa các thông tin và thuật ngữ kỹ thuật liên quan đến chủ đề.
Không cần bắt đầu bằng các cụm như Theo tài liệu.

Câu hỏi: {question}

Đoạn văn:"""


def build_answer_prompt() -> PromptTemplate:
    return PromptTemplate.from_template(ANSWER_TEMPLATE)


def build_hyde_prompt() -> PromptTemplate:
    return PromptTemplate.from_template(HYDE_TEMPLATE)
