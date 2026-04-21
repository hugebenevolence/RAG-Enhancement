from __future__ import annotations

from datetime import datetime
from typing import Any

from pydantic import BaseModel, Field

from raglab.domain import ChunkProfile, JobKind, JobStatus, StrategyId


class StrategySchema(BaseModel):
    id: StrategyId
    chunk_profile: ChunkProfile
    title: str
    description: str


class DatasetStatusSchema(BaseModel):
    name: str
    path: str
    exists: bool
    details: dict[str, Any]
    updated_at: datetime


class QueryRequest(BaseModel):
    question: str = Field(min_length=1)
    strategy: StrategyId = StrategyId.HYBRID_RRF
    top_k: int | None = None
    dataset_profile: ChunkProfile | None = None
    include_contexts: bool = True


class QueryResponse(BaseModel):
    question: str
    strategy: StrategyId
    answer: str
    contexts: list[str]
    debug: dict[str, Any]


class CompareRequest(BaseModel):
    question: str = Field(min_length=1)
    strategies: list[StrategyId]
    top_k: int | None = None


class CompareResponse(BaseModel):
    question: str
    items: list[QueryResponse]


class JobCreateRequest(BaseModel):
    profile: ChunkProfile | str | None = None
    strategy: StrategyId | None = None
    sample_size: int | None = None
    force: bool = False


class JobSchema(BaseModel):
    id: int
    kind: JobKind
    status: JobStatus
    params: dict[str, Any]
    progress: dict[str, Any]
    artifact_path: str | None
    artifact_url: str | None = None
    error: str | None
    started_at: datetime
    finished_at: datetime | None
    created_at: datetime
    updated_at: datetime


class EvaluationSchema(BaseModel):
    id: int
    strategy: str
    dataset_name: str
    sample_size: int | None
    metrics: dict[str, Any]
    artifact_paths: dict[str, Any]
    artifact_urls: dict[str, Any] = Field(default_factory=dict)
    created_at: datetime
