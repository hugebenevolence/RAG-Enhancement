from __future__ import annotations

from typing import cast

from langchain_core.documents import Document
from langchain_openai import OpenAIEmbeddings

from raglab.chunking import RecursiveDocumentSplitter, SemanticChunker


class FakeEmbeddings:
    def __init__(self, vectors: list[list[float]]) -> None:
        self.vectors = vectors

    def embed_documents(self, sentences: list[str]) -> list[list[float]]:
        return self.vectors[: len(sentences)]


def test_recursive_document_splitter_creates_multiple_chunks() -> None:
    splitter = RecursiveDocumentSplitter(chunk_size=40, chunk_overlap=5)
    documents = [
        Document(
            page_content=(
                "Điều kiện có hiệu lực của giao dịch dân sự cần năng lực phù hợp "
                "và sự tự nguyện của các bên."
            ),
            metadata={"source": "law.pdf"},
        )
    ]

    chunks = splitter.split(documents)

    assert len(chunks) >= 2
    assert all(chunk.metadata["source"] == "law.pdf" for chunk in chunks)


def test_semantic_chunker_groups_similar_sentences_before_splitting() -> None:
    chunker = SemanticChunker(
        embeddings=cast(
            OpenAIEmbeddings,
            FakeEmbeddings(
            [
                [1.0, 0.0],
                [0.99, 0.01],
                [0.0, 1.0],
            ],
            ),
        ),
        breakpoint_threshold=0.8,
        overlap_size=0,
        min_chunk_size=0,
        max_chunk_size=500,
    )
    sentences = [
        "Điều kiện đầu tiên là các bên phải có năng lực pháp luật phù hợp.",
        "Điều kiện tiếp theo là việc giao kết phải hoàn toàn tự nguyện.",
        "Nếu pháp luật yêu cầu công chứng thì hình thức cũng trở thành điều kiện bắt buộc.",
    ]

    chunks = chunker._chunk_by_semantic_similarity(sentences)

    assert len(chunks) == 2
    assert "năng lực pháp luật" in chunks[0]
    assert "tự nguyện" in chunks[0]
    assert "công chứng" in chunks[1]
