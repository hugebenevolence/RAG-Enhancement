from __future__ import annotations

import re

from langchain_core.output_parsers import StrOutputParser


class FocusedAnswerParser(StrOutputParser):
    def parse(self, text: str) -> str:
        candidate = (text or "").strip()
        if "[TRẢ LỜI]:" in candidate:
            answer = candidate.split("[TRẢ LỜI]:")[-1].strip()
        else:
            answer = candidate

        answer = re.sub(r"^\s*[•\-\*]\s*", "", answer, flags=re.MULTILINE)
        answer = re.sub(r"\n+", " ", answer).strip()
        return answer
