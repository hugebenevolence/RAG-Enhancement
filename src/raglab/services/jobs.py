from __future__ import annotations

from sqlalchemy.orm import Session

from raglab.domain import JobKind, JobStatus
from raglab.exceptions import JobNotFoundError
from raglab.persistence.models import JobRecord
from raglab.queueing import get_queue


def create_job_record(session: Session, kind: JobKind, params: dict) -> JobRecord:
    record = JobRecord(
        kind=kind.value,
        status=JobStatus.PENDING.value,
        params=params,
        progress={"message": "Queued"},
    )
    session.add(record)
    session.commit()
    session.refresh(record)
    return record


def list_job_records(session: Session, limit: int = 50) -> list[JobRecord]:
    return session.query(JobRecord).order_by(JobRecord.created_at.desc()).limit(limit).all()


def update_job_record(
    session: Session,
    job_id: int,
    *,
    status: JobStatus,
    progress: dict | None = None,
    artifact_path: str | None = None,
    error: str | None = None,
) -> JobRecord:
    record = get_job_record(session, job_id)
    record.status = status.value
    if progress is not None:
        record.progress = progress
    if artifact_path is not None:
        record.artifact_path = artifact_path
    if error is not None:
        record.error = error
    if status in {JobStatus.SUCCEEDED, JobStatus.FAILED}:
        from raglab.persistence.models import utcnow

        record.finished_at = utcnow()
    session.commit()
    session.refresh(record)
    return record


def enqueue_index_job(session: Session, params: dict) -> JobRecord:
    from raglab.worker_tasks import run_index_job

    record = create_job_record(session, JobKind.INDEX, params)
    rq_job = get_queue().enqueue(run_index_job, record.id)
    return update_job_record(
        session,
        record.id,
        status=JobStatus.PENDING,
        progress={"message": "Queued", "rq_job_id": rq_job.id},
    )


def enqueue_evaluation_job(session: Session, params: dict) -> JobRecord:
    from raglab.worker_tasks import run_evaluation_job

    record = create_job_record(session, JobKind.EVALUATE, params)
    rq_job = get_queue().enqueue(run_evaluation_job, record.id)
    return update_job_record(
        session,
        record.id,
        status=JobStatus.PENDING,
        progress={"message": "Queued", "rq_job_id": rq_job.id},
    )


def get_job_record(session: Session, job_id: int) -> JobRecord:
    record = session.query(JobRecord).filter_by(id=job_id).one_or_none()
    if record is None:
        raise JobNotFoundError(f"Job {job_id} was not found")
    return record
