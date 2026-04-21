from __future__ import annotations

from langchain_core.documents import Document

from raglab.retrievers import BM25Retriever, reciprocal_rank_fusion


def test_bm25_retriever_returns_best_matching_document() -> None:
    documents = [
        Document(page_content="Điều kiện có hiệu lực của hợp đồng dân sự bao gồm năng lực và tự nguyện."),
        Document(page_content="Thủ tục đăng ký doanh nghiệp được thực hiện tại cơ quan đăng ký kinh doanh."),
    ]
    retriever = BM25Retriever.from_documents(documents, k=2)

    ranked = retriever.search("hợp đồng dân sự có hiệu lực", k=2)

    assert len(ranked) == 2
    assert any("hợp đồng dân sự" in doc.page_content.lower() for doc, _score in ranked)


def test_reciprocal_rank_fusion_prioritizes_documents_seen_in_multiple_lists() -> None:
    doc_a = Document(page_content="A")
    doc_b = Document(page_content="B")
    doc_c = Document(page_content="C")

    fused = reciprocal_rank_fusion(
        [
            [(doc_a, 0.9, "vector"), (doc_b, 0.8, "vector")],
            [(doc_b, 1.4, "bm25"), (doc_c, 1.0, "bm25")],
        ],
        rrf_k=40,
    )

    assert fused[0][0].page_content == "B"
    assert set(fused[0][2]) == {"vector", "bm25"}
