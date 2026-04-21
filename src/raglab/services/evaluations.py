from __future__ import annotations

from sqlalchemy.orm import Session

from raglab.exceptions import EvaluationNotFoundError
from raglab.persistence.models import EvaluationRecord


def list_evaluations(session: Session) -> list[EvaluationRecord]:
    return session.query(EvaluationRecord).order_by(EvaluationRecord.created_at.desc()).all()


def get_evaluation(session: Session, evaluation_id: int) -> EvaluationRecord:
    record = session.query(EvaluationRecord).filter_by(id=evaluation_id).one_or_none()
    if record is None:
        raise EvaluationNotFoundError(f"Evaluation {evaluation_id} was not found")
    return record


def create_evaluation_record(
    session: Session,
    *,
    strategy: str,
    dataset_name: str,
    sample_size: int | None,
    metrics: dict,
    artifact_paths: dict,
) -> EvaluationRecord:
    record = EvaluationRecord(
        strategy=strategy,
        dataset_name=dataset_name,
        sample_size=sample_size,
        metrics=metrics,
        artifact_paths=artifact_paths,
    )
    session.add(record)
    session.commit()
    session.refresh(record)
    return record
