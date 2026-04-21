from __future__ import annotations

from functools import lru_cache
from pathlib import Path

from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict


class AppSettings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    app_env: str = "development"
    openai_api_key: str = ""
    openai_model: str = "gpt-4o-mini"
    openai_embedding_model: str = "text-embedding-3-small"
    reranker_model: str = "Qwen/Qwen3-Reranker-0.6B"
    redis_url: str = "redis://redis:6379/0"
    database_url: str = "sqlite:///./data/raglab.db"
    cors_origins: str = "http://localhost:3000,http://127.0.0.1:3000"
    data_root: Path = Field(default_factory=lambda: Path("./data"))
    artifact_root: Path = Field(default_factory=lambda: Path("./artifacts"))
    batch_size: int = 32
    embedding_batch_size: int = 100
    chunk_size: int = 1024
    chunk_overlap: int = 128
    bm25_k: int = 5
    vector_k: int = 5
    hybrid_top_k: int = 5
    hybrid_k: int = 7
    rrf_k: int = 40
    retrieve_k: int = 10
    rerank_top_k: int = 3
    mmr_k: int = 3
    mmr_fetch_k: int = 10
    mmr_lambda_mult: float = 0.5
    semantic_breakpoint_threshold: float = 0.5
    semantic_min_chunk_size: int = 600
    semantic_max_chunk_size: int = 1024
    eval_max_workers: int = 64
    eval_timeout: int = 180
    seed: int = 42

    @property
    def raw_data_dir(self) -> Path:
        return self.data_root / "raw"

    @property
    def testsets_dir(self) -> Path:
        return self.data_root / "testsets"

    @property
    def indexes_dir(self) -> Path:
        return self.data_root / "indexes"

    @property
    def evaluation_dir(self) -> Path:
        return self.artifact_root / "evaluations"

    @property
    def logs_dir(self) -> Path:
        return self.artifact_root / "logs"

    @property
    def cors_origin_list(self) -> list[str]:
        return [origin.strip() for origin in self.cors_origins.split(",") if origin.strip()]


@lru_cache(maxsize=1)
def get_settings() -> AppSettings:
    return AppSettings()
