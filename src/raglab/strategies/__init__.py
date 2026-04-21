from __future__ import annotations

from typing import TYPE_CHECKING

from raglab.domain import StrategyId
from raglab.registry import StrategyRegistry

if TYPE_CHECKING:
    from raglab.strategies.base import StrategyResources


def build_strategy_registry() -> StrategyRegistry:
    from raglab.strategies.bm25 import BM25Strategy
    from raglab.strategies.cross_encoder import CrossEncoderStrategy
    from raglab.strategies.hybrid import HybridStrategy
    from raglab.strategies.hybrid_rrf import HybridRRFStrategy
    from raglab.strategies.hyde import HyDEStrategy
    from raglab.strategies.mmr import MMRStrategy
    from raglab.strategies.semantic import SemanticStrategy

    registry = StrategyRegistry()
    for strategy_cls in (
        BM25Strategy,
        HybridStrategy,
        HybridRRFStrategy,
        HyDEStrategy,
        CrossEncoderStrategy,
        MMRStrategy,
        SemanticStrategy,
    ):
        registry.register(
            strategy_cls.descriptor,
            factory=lambda strategy_cls=strategy_cls, **kwargs: strategy_cls(**kwargs),
        )
    return registry


def create_strategy(strategy_id: StrategyId, resources: "StrategyResources"):
    registry = build_strategy_registry()
    return registry.create(strategy_id, resources=resources)


__all__ = ["build_strategy_registry", "create_strategy"]
