from __future__ import annotations

from raglab.domain import ChunkProfile, RetrievedBatchItem, StrategyDescriptor, StrategyId
from raglab.strategies.base import BaseStrategy, StrategyResources, serialize_document


class SemanticStrategy(BaseStrategy):
    descriptor = StrategyDescriptor(
        strategy_id=StrategyId.SEMANTIC,
        chunk_profile=ChunkProfile.SEMANTIC,
        title="Semantic chunk retrieval",
        description="Vector retrieval over the semantic chunked corpus.",
    )

    def __init__(self, resources: StrategyResources) -> None:
        super().__init__(resources)
        if resources.semantic_vector_db is None:
            raise ValueError("Semantic vector database is required for semantic retrieval")
        self.vector_db = resources.semantic_vector_db

    def retrieve(self, question: str, top_k: int | None = None) -> RetrievedBatchItem:
        limit = top_k or self.settings.mmr_k
        ranked = self.vector_db.similarity_search_with_score(question, k=limit)
        docs = [doc for doc, _score in ranked]
        return RetrievedBatchItem(
            question=question,
            contexts=[doc.page_content for doc in docs],
            formatted_context=self.batch_rag.format_docs(docs),
            debug={
                "strategy": self.descriptor.strategy_id,
                "vector_ranked": [
                    serialize_document(doc, rank=index, source="semantic_vector", score=float(score))
                    for index, (doc, score) in enumerate(ranked, start=1)
                ],
            },
        )
