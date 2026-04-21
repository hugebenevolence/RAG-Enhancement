from __future__ import annotations

from pathlib import Path
from zipfile import ZipFile

import gdown

from raglab.layout import ensure_runtime_layout
from raglab.settings import AppSettings, get_settings

CORPUS_FILE_ID = "1Ebcv-0kq6_eF6QYfIMSL6ZXQUnETnWKW"
TESTSET_FILE_ID = "1a5RL7ex88w_5tZ1g6R31QTrfibvxqT_Q"


def _download_google_drive_file(file_id: str, target_path: Path) -> Path:
    target_path.parent.mkdir(parents=True, exist_ok=True)
    url = f"https://drive.google.com/uc?id={file_id}"
    gdown.download(url, str(target_path), quiet=False)
    return target_path


def bootstrap_data(
    settings: AppSettings | None = None,
    *,
    corpus_file_id: str = CORPUS_FILE_ID,
    testset_file_id: str = TESTSET_FILE_ID,
) -> dict[str, str]:
    active_settings = settings or get_settings()
    ensure_runtime_layout(active_settings)

    corpus_zip_path = active_settings.raw_data_dir / "rag_corpus.zip"
    corpus_extract_dir = active_settings.raw_data_dir / "RAG_DATA"
    testset_path = active_settings.testsets_dir / "testset.json"

    _download_google_drive_file(corpus_file_id, corpus_zip_path)
    with ZipFile(corpus_zip_path, "r") as archive:
        archive.extractall(active_settings.raw_data_dir)

    _download_google_drive_file(testset_file_id, testset_path)

    return {
        "corpus_zip": str(corpus_zip_path),
        "corpus_dir": str(corpus_extract_dir),
        "testset_path": str(testset_path),
    }
