from __future__ import annotations

from typing import cast

from langchain_core.documents import Document

from raglab.settings import AppSettings
from raglab.strategies.base import StrategyResources
from raglab.strategies.mmr import MMRStrategy
from raglab.vectorstore import VectorDB


class FakeVectorStore:
    def __init__(self) -> None:
        self.calls: list[dict] = []

    def max_marginal_relevance_search(
        self,
        query: str,
        *,
        k: int,
        fetch_k: int,
        lambda_mult: float,
    ) -> list[Document]:
        self.calls.append(
            {
                "query": query,
                "k": k,
                "fetch_k": fetch_k,
                "lambda_mult": lambda_mult,
            }
        )
        return [
            Document(page_content="Chunk 1", metadata={"source": "a"}),
            Document(page_content="Chunk 2", metadata={"source": "b"}),
        ]


def test_mmr_strategy_uses_settings_for_retrieval_configuration() -> None:
    settings = AppSettings(mmr_k=2, mmr_fetch_k=8, mmr_lambda_mult=0.25)
    vector_db = FakeVectorStore()
    resources = StrategyResources(
        settings=settings,
        llm=object(),
        baseline_vector_db=cast(VectorDB, vector_db),
    )
    strategy = MMRStrategy(resources)

    result = strategy.retrieve("điều kiện có hiệu lực", top_k=2)

    assert result.contexts == ["Chunk 1", "Chunk 2"]
    assert vector_db.calls == [
        {
            "query": "điều kiện có hiệu lực",
            "k": 2,
            "fetch_k": 8,
            "lambda_mult": 0.25,
        }
    ]
    assert result.debug["mmr_settings"] == {"k": 2, "fetch_k": 8, "lambda_mult": 0.25}
