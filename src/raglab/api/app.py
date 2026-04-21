from __future__ import annotations

from contextlib import asynccontextmanager

from fastapi import FastAPI

from raglab.api.routes import router
from raglab.layout import ensure_runtime_layout
from raglab.persistence.db import init_db
from raglab.settings import get_settings


@asynccontextmanager
async def lifespan(_app: FastAPI):
    settings = get_settings()
    ensure_runtime_layout(settings)
    init_db()
    yield


def create_app() -> FastAPI:
    app = FastAPI(title="RAG Lab API", version="0.1.0", lifespan=lifespan)

    @app.get("/health")
    def health() -> dict[str, str]:
        return {"status": "ok"}

    app.include_router(router)
    return app
