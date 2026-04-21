from __future__ import annotations

from functools import lru_cache

from raglab.domain import ChunkProfile, StrategyId
from raglab.exceptions import IndexNotBuiltError
from raglab.indexing import load_index_bundle
from raglab.llm import get_llm
from raglab.settings import AppSettings, get_settings
from raglab.strategies import create_strategy
from raglab.strategies.base import StrategyResources


@lru_cache(maxsize=1)
def load_strategy_resources() -> StrategyResources:
    settings = get_settings()
    llm = get_llm(settings)

    baseline_documents, baseline_vector_db = _load_profile_bundle(settings, ChunkProfile.BASELINE_RECURSIVE)
    try:
        semantic_documents, semantic_vector_db = _load_profile_bundle(settings, ChunkProfile.SEMANTIC)
    except IndexNotBuiltError:
        semantic_documents, semantic_vector_db = [], None

    return StrategyResources(
        settings=settings,
        llm=llm,
        baseline_documents=baseline_documents,
        semantic_documents=semantic_documents,
        baseline_vector_db=baseline_vector_db,
        semantic_vector_db=semantic_vector_db,
    )


def _load_profile_bundle(settings: AppSettings, profile_id: ChunkProfile):
    try:
        return load_index_bundle(profile_id, settings=settings)
    except FileNotFoundError as exc:
        raise IndexNotBuiltError(f"Index for profile {profile_id} has not been built") from exc


def query_strategy(question: str, strategy_id: StrategyId, top_k: int | None = None):
    resources = load_strategy_resources()
    strategy = create_strategy(strategy_id, resources=resources)
    return strategy.answer_one(question, top_k=top_k)


def compare_strategies(question: str, strategy_ids: list[StrategyId], top_k: int | None = None):
    resources = load_strategy_resources()
    results = []
    for strategy_id in strategy_ids:
        strategy = create_strategy(strategy_id, resources=resources)
        results.append(strategy.answer_one(question, top_k=top_k))
    return results
