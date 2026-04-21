from __future__ import annotations

from raglab.domain import ChunkProfile, RetrievedBatchItem, StrategyDescriptor, StrategyId
from raglab.strategies.base import BaseStrategy, StrategyResources, serialize_document


class MMRStrategy(BaseStrategy):
    descriptor = StrategyDescriptor(
        strategy_id=StrategyId.MMR,
        chunk_profile=ChunkProfile.BASELINE_RECURSIVE,
        title="MMR retrieval",
        description="Vector retrieval tuned for diversity with maximal marginal relevance.",
    )

    def __init__(self, resources: StrategyResources) -> None:
        super().__init__(resources)
        if resources.baseline_vector_db is None:
            raise ValueError("Baseline vector database is required for MMR retrieval")
        self.vector_db = resources.baseline_vector_db

    def retrieve(self, question: str, top_k: int | None = None) -> RetrievedBatchItem:
        limit = top_k or self.settings.mmr_k
        docs = self.vector_db.max_marginal_relevance_search(
            question,
            k=limit,
            fetch_k=self.settings.mmr_fetch_k,
            lambda_mult=self.settings.mmr_lambda_mult,
        )
        return RetrievedBatchItem(
            question=question,
            contexts=[doc.page_content for doc in docs],
            formatted_context=self.batch_rag.format_docs(docs),
            debug={
                "strategy": self.descriptor.strategy_id,
                "mmr": [
                    serialize_document(doc, rank=index, source="mmr")
                    for index, doc in enumerate(docs, start=1)
                ],
                "mmr_settings": {
                    "k": limit,
                    "fetch_k": self.settings.mmr_fetch_k,
                    "lambda_mult": self.settings.mmr_lambda_mult,
                },
            },
        )
