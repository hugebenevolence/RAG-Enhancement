from __future__ import annotations

from raglab.domain import ChunkProfile, RetrievedBatchItem, StrategyDescriptor, StrategyId
from raglab.prompts import build_hyde_prompt
from raglab.strategies.base import BaseStrategy, StrategyResources, serialize_document


class HyDEQueryTransformer:
    def __init__(self, llm) -> None:
        self.llm = llm
        self.prompt = build_hyde_prompt()

    def generate_hypothetical_doc(self, question: str) -> str:
        response = self.llm.invoke(self.prompt.format(question=question))
        return response.content.strip()


class HyDEStrategy(BaseStrategy):
    descriptor = StrategyDescriptor(
        strategy_id=StrategyId.HYDE,
        chunk_profile=ChunkProfile.BASELINE_RECURSIVE,
        title="HyDE",
        description="Generate a hypothetical answer passage before vector retrieval.",
    )

    def __init__(self, resources: StrategyResources) -> None:
        super().__init__(resources)
        if resources.baseline_vector_db is None:
            raise ValueError("Baseline vector database is required for HyDE retrieval")
        self.vector_db = resources.baseline_vector_db
        self.transformer = HyDEQueryTransformer(resources.llm)

    def retrieve(self, question: str, top_k: int | None = None) -> RetrievedBatchItem:
        limit = top_k or self.settings.mmr_k
        hypothetical_doc = self.transformer.generate_hypothetical_doc(question)
        ranked = self.vector_db.similarity_search_with_score(hypothetical_doc, k=limit)
        docs = [doc for doc, _score in ranked]
        return RetrievedBatchItem(
            question=question,
            contexts=[doc.page_content for doc in docs],
            formatted_context=self.batch_rag.format_docs(docs),
            debug={
                "strategy": self.descriptor.strategy_id,
                "hypothetical_doc": hypothetical_doc,
                "vector_ranked": [
                    serialize_document(doc, rank=index, source="vector", score=float(score))
                    for index, (doc, score) in enumerate(ranked, start=1)
                ],
            },
        )
