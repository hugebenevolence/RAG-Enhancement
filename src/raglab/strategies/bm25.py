from __future__ import annotations

from raglab.domain import ChunkProfile, RetrievedBatchItem, StrategyDescriptor, StrategyId
from raglab.retrievers import BM25Retriever
from raglab.strategies.base import BaseStrategy, StrategyResources, serialize_document


class BM25Strategy(BaseStrategy):
    descriptor = StrategyDescriptor(
        strategy_id=StrategyId.BM25,
        chunk_profile=ChunkProfile.BASELINE_RECURSIVE,
        title="BM25 keyword search",
        description="Sparse retrieval with Vietnamese BM25 tokenization.",
    )

    def __init__(self, resources: StrategyResources) -> None:
        super().__init__(resources)
        self.retriever = BM25Retriever.from_documents(
            resources.baseline_documents,
            k=resources.settings.bm25_k,
        )

    def retrieve(self, question: str, top_k: int | None = None) -> RetrievedBatchItem:
        ranked = self.retriever.search(question, k=top_k or self.settings.bm25_k)
        docs = [doc for doc, _score in ranked]
        return RetrievedBatchItem(
            question=question,
            contexts=[doc.page_content for doc in docs],
            formatted_context=self.batch_rag.format_docs(docs),
            debug={
                "strategy": self.descriptor.strategy_id,
                "bm25_ranked": [
                    serialize_document(doc, rank=index, source="bm25", score=score)
                    for index, (doc, score) in enumerate(ranked, start=1)
                ],
            },
        )
