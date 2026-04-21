from __future__ import annotations

from raglab.strategies import build_strategy_registry


def list_strategy_descriptors():
    return build_strategy_registry().list_descriptors()
