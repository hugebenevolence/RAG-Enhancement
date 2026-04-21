from __future__ import annotations

import json
from pathlib import Path

from langchain_core.documents import Document


def save_documents(documents: list[Document], output_path: str | Path) -> None:
    target_path = Path(output_path)
    target_path.parent.mkdir(parents=True, exist_ok=True)
    with target_path.open("w", encoding="utf-8") as handle:
        for doc in documents:
            payload = {
                "page_content": doc.page_content,
                "metadata": doc.metadata,
            }
            handle.write(json.dumps(payload, ensure_ascii=False) + "\n")


def load_documents(input_path: str | Path) -> list[Document]:
    source_path = Path(input_path)
    if not source_path.exists():
        raise FileNotFoundError(f"Document store not found: {source_path}")

    documents: list[Document] = []
    with source_path.open("r", encoding="utf-8") as handle:
        for line in handle:
            payload = json.loads(line)
            documents.append(
                Document(
                    page_content=payload["page_content"],
                    metadata=payload.get("metadata", {}),
                )
            )
    return documents
