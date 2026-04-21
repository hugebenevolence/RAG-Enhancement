from __future__ import annotations

from raglab.text import clean_vietnamese_text


def test_clean_vietnamese_text_normalizes_spacing_and_control_chars() -> None:
    raw = "  Hợp\u0000 đồng   dân sự \n\n có   hiệu lực\tkhi đáp ứng đủ điều kiện.  "

    cleaned = clean_vietnamese_text(raw)

    assert cleaned == "Hợp đồng dân sự có hiệu lực khi đáp ứng đủ điều kiện."
