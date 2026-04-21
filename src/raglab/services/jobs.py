from __future__ import annotations

from sqlalchemy.orm import Session

from raglab.domain import JobKind, JobStatus
from raglab.exceptions import JobNotFoundError
from raglab.persistence.models import JobRecord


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


def get_job_record(session: Session, job_id: int) -> JobRecord:
    record = session.query(JobRecord).filter_by(id=job_id).one_or_none()
    if record is None:
        raise JobNotFoundError(f"Job {job_id} was not found")
    return record
