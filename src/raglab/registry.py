from __future__ import annotations

from collections.abc import Callable

from raglab.domain import StrategyDescriptor, StrategyId

StrategyFactory = Callable[..., object]


class StrategyRegistry:
    def __init__(self) -> None:
        self._descriptors: dict[StrategyId, StrategyDescriptor] = {}
        self._factories: dict[StrategyId, StrategyFactory] = {}

    def register(self, descriptor: StrategyDescriptor, factory: StrategyFactory | None = None) -> None:
        self._descriptors[descriptor.strategy_id] = descriptor
        if factory is not None:
            self._factories[descriptor.strategy_id] = factory

    def get_descriptor(self, strategy_id: StrategyId) -> StrategyDescriptor:
        return self._descriptors[strategy_id]

    def create(self, strategy_id: StrategyId, **kwargs: object) -> object:
        factory = self._factories[strategy_id]
        return factory(**kwargs)

    def list_descriptors(self) -> list[StrategyDescriptor]:
        return list(self._descriptors.values())


registry = StrategyRegistry()
