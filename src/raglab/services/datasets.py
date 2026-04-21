from __future__ import annotations

from pathlib import Path

from sqlalchemy.orm import Session

from raglab.domain import ChunkProfile
from raglab.layout import get_profile_manifest_path
from raglab.persistence.models import DatasetStatusRecord
from raglab.settings import AppSettings, get_settings


def get_dataset_status(session: Session, settings: AppSettings | None = None) -> list[DatasetStatusRecord]:
    active_settings = settings or get_settings()
    expected_paths = {
        "raw_corpus": active_settings.raw_data_dir / "RAG_DATA",
        "testset": active_settings.testsets_dir / "testset.json",
        "baseline_manifest": get_profile_manifest_path(active_settings, ChunkProfile.BASELINE_RECURSIVE),
        "semantic_manifest": get_profile_manifest_path(active_settings, ChunkProfile.SEMANTIC),
    }

    records: list[DatasetStatusRecord] = []
    for name, path in expected_paths.items():
        record = session.query(DatasetStatusRecord).filter_by(name=name).one_or_none()
        details = {
            "is_dir": Path(path).is_dir(),
            "path": str(path),
        }
        if record is None:
            record = DatasetStatusRecord(name=name, path=str(path), exists=path.exists(), details=details)
            session.add(record)
        else:
            record.path = str(path)
            record.exists = path.exists()
            record.details = details
        records.append(record)

    session.commit()
    for record in records:
        session.refresh(record)
    return records
