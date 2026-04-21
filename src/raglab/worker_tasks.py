from __future__ import annotations

from pathlib import Path
from typing import cast

from raglab.domain import ChunkProfile, JobStatus, StrategyId
from raglab.evaluation import run_evaluation
from raglab.indexing import build_index
from raglab.persistence.db import SessionLocal
from raglab.services.evaluations import create_evaluation_record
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
        documents_path = cast(str, built_manifests[-1]["documents_path"])
        artifact_root = str(Path(documents_path).parent)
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
        record = get_job_record(session, job_record_id)
        strategy = StrategyId(record.params.get("strategy") or StrategyId.HYBRID_RRF.value)
        sample_size = record.params.get("sample_size")
        update_job_record(
            session,
            job_record_id,
            status=JobStatus.RUNNING,
            progress={"message": "Running evaluation", "strategy": strategy.value},
        )
        evaluation_result = run_evaluation(strategy, sample_size=sample_size)
        evaluation_record = create_evaluation_record(
            session,
            strategy=evaluation_result["strategy"],
            dataset_name=evaluation_result["dataset_name"],
            sample_size=evaluation_result["sample_size"],
            metrics=evaluation_result["metrics"],
            artifact_paths=evaluation_result["artifact_paths"],
        )
        update_job_record(
            session,
            job_record_id,
            status=JobStatus.SUCCEEDED,
            progress={
                "message": "Evaluation completed",
                "strategy": strategy.value,
                "evaluation_id": evaluation_record.id,
            },
            artifact_path=evaluation_result["output_dir"],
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
