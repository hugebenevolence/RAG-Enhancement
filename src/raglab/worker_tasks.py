from __future__ import annotations

from pathlib import Path

from raglab.domain import ChunkProfile, JobStatus
from raglab.indexing import build_index
from raglab.persistence.db import SessionLocal
from raglab.services.jobs import get_job_record, update_job_record
from raglab.services.query import load_strategy_resources


def run_index_job(job_record_id: int) -> None:
    session = SessionLocal()
    try:
        record = get_job_record(session, job_record_id)
        update_job_record(
            session,
            record.id,
            status=JobStatus.RUNNING,
            progress={"message": "Building indexes"},
        )

        profile_value = record.params.get("profile") or ChunkProfile.BASELINE_RECURSIVE.value
        force_rebuild = bool(record.params.get("force", False))
        built_manifests = []

        profiles = (
            [ChunkProfile.BASELINE_RECURSIVE, ChunkProfile.SEMANTIC]
            if profile_value == "all"
            else [ChunkProfile(profile_value)]
        )

        for profile in profiles:
            manifest = build_index(profile, force_rebuild=force_rebuild)
            built_manifests.append(manifest)
            update_job_record(
                session,
                record.id,
                status=JobStatus.RUNNING,
                progress={
                    "message": f"Built {profile}",
                    "profiles": [item["profile_id"] for item in built_manifests],
                },
            )

        load_strategy_resources.cache_clear()
        artifact_root = str(Path(built_manifests[-1]["documents_path"]).parent)
        update_job_record(
            session,
            record.id,
            status=JobStatus.SUCCEEDED,
            progress={
                "message": "Index build completed",
                "profiles": [item["profile_id"] for item in built_manifests],
            },
            artifact_path=artifact_root,
        )
    except Exception as exc:
        update_job_record(
            session,
            job_record_id,
            status=JobStatus.FAILED,
            progress={"message": "Index build failed"},
            error=str(exc),
        )
        raise
    finally:
        session.close()


def run_evaluation_job(job_record_id: int) -> None:
    session = SessionLocal()
    try:
        update_job_record(
            session,
            job_record_id,
            status=JobStatus.RUNNING,
            progress={"message": "Evaluation worker is connected"},
        )
        update_job_record(
            session,
            job_record_id,
            status=JobStatus.SUCCEEDED,
            progress={"message": "Evaluation queue wiring complete"},
        )
    except Exception as exc:
        update_job_record(
            session,
            job_record_id,
            status=JobStatus.FAILED,
            progress={"message": "Evaluation worker failed"},
            error=str(exc),
        )
        raise
    finally:
        session.close()
