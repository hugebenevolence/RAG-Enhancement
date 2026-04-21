"""RAG Lab Python package."""

from raglab.domain import ChunkProfile, StrategyId, StrategyResult
from raglab.profiles import CORPUS_PROFILES, get_corpus_profile
from raglab.settings import AppSettings, get_settings
from raglab.strategies import build_strategy_registry, create_strategy

__all__ = [
    "__version__",
    "AppSettings",
    "ChunkProfile",
    "CORPUS_PROFILES",
    "StrategyId",
    "StrategyResult",
    "build_strategy_registry",
    "create_strategy",
    "get_corpus_profile",
    "get_settings",
]

__version__ = "0.1.0"
