"""RAG Lab Python package."""

from raglab.domain import ChunkProfile, StrategyId
from raglab.profiles import CORPUS_PROFILES, get_corpus_profile
from raglab.settings import AppSettings, get_settings

__all__ = [
    "__version__",
    "AppSettings",
    "ChunkProfile",
    "CORPUS_PROFILES",
    "StrategyId",
    "get_corpus_profile",
    "get_settings",
]

__version__ = "0.1.0"
