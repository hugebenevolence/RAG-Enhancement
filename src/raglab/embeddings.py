from __future__ import annotations

from langchain_openai import OpenAIEmbeddings
from pydantic import SecretStr

from raglab.settings import AppSettings, get_settings


def get_embeddings(
    settings: AppSettings | None = None,
    *,
    model_name: str | None = None,
    chunk_size: int | None = None,
) -> OpenAIEmbeddings:
    active_settings = settings or get_settings()
    return OpenAIEmbeddings(
        model=model_name or active_settings.openai_embedding_model,
        api_key=SecretStr(active_settings.openai_api_key),
        chunk_size=chunk_size or active_settings.embedding_batch_size,
    )
