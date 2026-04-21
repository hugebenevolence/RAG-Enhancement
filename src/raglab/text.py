from __future__ import annotations

import re
import unicodedata


def clean_vietnamese_text(text: str) -> str:
    normalized = unicodedata.normalize("NFC", text)
    normalized = "".join(
        char
        for char in normalized
        if not unicodedata.category(char).startswith("C") or char in "\n\t"
    )
    normalized = re.sub(r"\s+", " ", normalized)
    normalized = re.sub(r"\n\s*\n", "\n", normalized)
    return normalized.strip()
