from __future__ import annotations

from pathlib import Path
import sys

from rq import Worker

ROOT_DIR = Path(__file__).resolve().parents[2]
SRC_DIR = ROOT_DIR / "src"
if str(SRC_DIR) not in sys.path:
    sys.path.insert(0, str(SRC_DIR))

from raglab.persistence.db import init_db
from raglab.queueing import get_queue, get_redis_connection


def main() -> None:
    init_db()
    queue = get_queue()
    connection = get_redis_connection()
    worker = Worker([queue], connection=connection)
    worker.work()


if __name__ == "__main__":
    main()
