from __future__ import annotations

from abc import ABC, abstractmethod
from dataclasses import dataclass, field
from typing import Any

from langchain_core.documents import Document

from raglab.batch import BatchRAG
from raglab.domain import RetrievedBatchItem, StrategyDescriptor, StrategyResult
from raglab.settings import AppSettings
from raglab.vectorstore import VectorDB


@dataclass(slots=True)
class StrategyResources:
    settings: AppSettings
    llm: Any
    embeddings: Any | None = None
    baseline_documents: list[Document] = field(default_factory=list)
    semantic_documents: list[Document] = field(default_factory=list)
    baseline_vector_db: VectorDB | None = None
    semantic_vector_db: VectorDB | None = None


def serialize_document(
    doc: Document,
    *,
    rank: int,
    source: str,
    score: float | None = None,
) -> dict[str, Any]:
    payload: dict[str, Any] = {
        "rank": rank,
        "source": source,
        "content": doc.page_content,
        "metadata": dict(doc.metadata),
    }
    if score is not None:
        payload["score"] = score
    return payload


class BaseStrategy(ABC):
    descriptor: StrategyDescriptor

    def __init__(self, resources: StrategyResources) -> None:
        self.resources = resources
        self.settings = resources.settings
        self.batch_rag = BatchRAG(resources.llm, batch_size=resources.settings.batch_size)

    @abstractmethod
    def retrieve(self, question: str, top_k: int | None = None) -> RetrievedBatchItem:
        raise NotImplementedError

    def answer_many(self, questions: list[str], top_k: int | None = None) -> list[StrategyResult]:
        retrieved_data = [self.retrieve(question, top_k=top_k) for question in questions]
        prompts = [
            self.batch_rag.prompt.format(context=item.formatted_context, question=item.question)
            for item in retrieved_data
        ]
        answers = self.batch_rag.batch_generate(prompts)
        return [
            StrategyResult(
                question=item.question,
                strategy_id=self.descriptor.strategy_id,
                answer=answer,
                contexts=item.contexts,
                debug=item.debug,
            )
            for item, answer in zip(retrieved_data, answers)
        ]

    def answer_one(self, question: str, top_k: int | None = None) -> StrategyResult:
        return self.answer_many([question], top_k=top_k)[0]
