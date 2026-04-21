from __future__ import annotations

from raglab.domain import ChunkProfile, RetrievedBatchItem, StrategyDescriptor, StrategyId
from raglab.retrievers import BM25Retriever, reciprocal_rank_fusion
from raglab.strategies.base import BaseStrategy, StrategyResources, serialize_document


class HybridRRFStrategy(BaseStrategy):
    descriptor = StrategyDescriptor(
        strategy_id=StrategyId.HYBRID_RRF,
        chunk_profile=ChunkProfile.BASELINE_RECURSIVE,
        title="Hybrid RRF",
        description="Fuse vector and BM25 ranks with reciprocal rank fusion.",
    )

    def __init__(self, resources: StrategyResources) -> None:
        super().__init__(resources)
        if resources.baseline_vector_db is None:
            raise ValueError("Baseline vector database is required for hybrid RRF retrieval")
        self.bm25 = BM25Retriever.from_documents(resources.baseline_documents, k=resources.settings.hybrid_k)
        self.vector_db = resources.baseline_vector_db

    def retrieve(self, question: str, top_k: int | None = None) -> RetrievedBatchItem:
        limit = top_k or self.settings.hybrid_k
        bm25_ranked = self.bm25.search(question, k=limit)
        vector_ranked = self.vector_db.similarity_search_with_score(question, k=limit)
        fused = reciprocal_rank_fusion(
            [
                [(doc, float(score), "vector") for doc, score in vector_ranked],
                [(doc, score, "bm25") for doc, score in bm25_ranked],
            ],
            rrf_k=self.settings.rrf_k,
        )
        fused_docs = [doc for doc, _score, _sources in fused[:limit]]
        return RetrievedBatchItem(
            question=question,
            contexts=[doc.page_content for doc in fused_docs],
            formatted_context=self.batch_rag.format_docs(fused_docs),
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
                "fused_ranked": [
                    {
                        **serialize_document(doc, rank=index, source="rrf", score=score),
                        "sources": sources,
                    }
                    for index, (doc, score, sources) in enumerate(fused[:limit], start=1)
                ],
            },
        )
