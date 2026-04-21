from __future__ import annotations

from redis import Redis
from rq import Queue

from raglab.settings import AppSettings, get_settings

QUEUE_NAME = "raglab"


def get_redis_connection(settings: AppSettings | None = None) -> Redis:
    active_settings = settings or get_settings()
    return Redis.from_url(active_settings.redis_url)


def get_queue(settings: AppSettings | None = None) -> Queue:
    connection = get_redis_connection(settings)
    return Queue(name=QUEUE_NAME, connection=connection, default_timeout=60 * 60)
