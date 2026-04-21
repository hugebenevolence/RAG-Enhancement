from __future__ import annotations

from dataclasses import dataclass, field
from enum import StrEnum
from typing import Any


class StrategyId(StrEnum):
    BM25 = "bm25"
    HYBRID = "hybrid"
    HYBRID_RRF = "hybrid_rrf"
    HYDE = "hyde"
    CROSS_ENCODER = "cross_encoder"
    MMR = "mmr"
    SEMANTIC = "semantic"


class ChunkProfile(StrEnum):
    BASELINE_RECURSIVE = "baseline_recursive"
    SEMANTIC = "semantic"


class JobKind(StrEnum):
    INDEX = "index"
    EVALUATE = "evaluate"


class JobStatus(StrEnum):
    PENDING = "pending"
    RUNNING = "running"
    SUCCEEDED = "succeeded"
    FAILED = "failed"


@dataclass(slots=True)
class RetrievedContext:
    content: str
    metadata: dict[str, Any] = field(default_factory=dict)


@dataclass(slots=True)
class RetrievedBatchItem:
    question: str
    contexts: list[str]
    formatted_context: str
    debug: dict[str, Any] = field(default_factory=dict)


@dataclass(slots=True)
class BatchAnswer:
    answer: str
    contexts: list[str]
    debug: dict[str, Any] = field(default_factory=dict)


@dataclass(slots=True)
class StrategyDescriptor:
    strategy_id: StrategyId
    chunk_profile: ChunkProfile
    title: str
    description: str


@dataclass(slots=True)
class StrategyResult:
    question: str
    strategy_id: StrategyId
    answer: str
    contexts: list[str]
    debug: dict[str, Any] = field(default_factory=dict)
