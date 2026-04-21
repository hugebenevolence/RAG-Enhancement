from __future__ import annotations

from raglab.domain import ChunkProfile, RetrievedBatchItem, StrategyDescriptor, StrategyId
from raglab.retrievers import BM25Retriever
from raglab.strategies.base import BaseStrategy, StrategyResources, serialize_document


class HybridStrategy(BaseStrategy):
    descriptor = StrategyDescriptor(
        strategy_id=StrategyId.HYBRID,
        chunk_profile=ChunkProfile.BASELINE_RECURSIVE,
        title="Hybrid interleave",
        description="Interleave keyword and vector retrieval results.",
    )

    def __init__(self, resources: StrategyResources) -> None:
        super().__init__(resources)
        if resources.baseline_vector_db is None:
            raise ValueError("Baseline vector database is required for hybrid retrieval")
        self.bm25 = BM25Retriever.from_documents(resources.baseline_documents, k=resources.settings.bm25_k)
        self.vector_db = resources.baseline_vector_db

    def retrieve(self, question: str, top_k: int | None = None) -> RetrievedBatchItem:
        limit = top_k or self.settings.hybrid_top_k
        bm25_ranked = self.bm25.search(question, k=self.settings.bm25_k)
        vector_ranked = self.vector_db.similarity_search_with_score(question, k=self.settings.vector_k)

        merged = []
        merge_order = []
        seen_contents: set[str] = set()
        max_len = max(len(bm25_ranked), len(vector_ranked))

        for index in range(max_len):
            if index < len(bm25_ranked):
                doc, score = bm25_ranked[index]
                if doc.page_content.strip() and doc.page_content not in seen_contents:
                    merged.append(doc)
                    merge_order.append({"source": "bm25", "rank": index + 1, "score": score})
                    seen_contents.add(doc.page_content)
                    if len(merged) >= limit:
                        break
            if index < len(vector_ranked):
                doc, score = vector_ranked[index]
                if doc.page_content.strip() and doc.page_content not in seen_contents:
                    merged.append(doc)
                    merge_order.append({"source": "vector", "rank": index + 1, "score": float(score)})
                    seen_contents.add(doc.page_content)
                    if len(merged) >= limit:
                        break

        return RetrievedBatchItem(
            question=question,
            contexts=[doc.page_content for doc in merged[:limit]],
            formatted_context=self.batch_rag.format_docs(merged[:limit]),
            debug={
                "strategy": self.descriptor.strategy_id,
                "bm25_ranked": [
                    serialize_document(doc, rank=index, source="bm25", score=score)
                    for index, (doc, score) in enumerate(bm25_ranked, start=1)
                ],
                "vector_ranked": [
                    serialize_document(doc, rank=index, source="vector", score=float(score))
                    for index, (doc, score) in enumerate(vector_ranked, start=1)
                ],
                "merge_order": merge_order,
            },
        )
