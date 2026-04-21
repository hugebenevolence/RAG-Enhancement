from __future__ import annotations

from langchain_openai import ChatOpenAI
from pydantic import SecretStr

from raglab.settings import AppSettings, get_settings


def get_llm(
    settings: AppSettings | None = None,
    *,
    model_name: str | None = None,
    temperature: float = 0.0,
    max_tokens: int = 8192,
    seed: int | None = None,
) -> ChatOpenAI:
    active_settings = settings or get_settings()
    return ChatOpenAI(
        model=model_name or active_settings.openai_model,
        temperature=temperature,
        seed=seed if seed is not None else active_settings.seed,
        api_key=SecretStr(active_settings.openai_api_key),
        model_kwargs={"max_tokens": max_tokens},
    )
