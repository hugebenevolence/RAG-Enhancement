from __future__ import annotations

from pathlib import Path

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from raglab.api.schemas import (
    CompareRequest,
    CompareResponse,
    DatasetStatusSchema,
    EvaluationSchema,
    JobCreateRequest,
    JobSchema,
    QueryRequest,
    QueryResponse,
    StrategySchema,
)
from raglab.domain import JobKind, JobStatus
from raglab.exceptions import EvaluationNotFoundError, IndexNotBuiltError, JobNotFoundError
from raglab.persistence.db import get_db_session
from raglab.persistence.models import JobRecord
from raglab.settings import get_settings
from raglab.services.datasets import get_dataset_status
from raglab.services.evaluations import get_evaluation, list_evaluations
from raglab.services.jobs import enqueue_evaluation_job, enqueue_index_job, get_job_record, list_job_records
from raglab.services.query import compare_strategies, query_strategy
from raglab.services.strategies import list_strategy_descriptors

router = APIRouter(prefix="/api/v1")


def _artifact_url(path: str | None) -> str | None:
    if not path:
        return None

    settings = get_settings()
    artifact_root = settings.artifact_root.resolve()
    artifact_path = Path(path).resolve()
    try:
        relative_path = artifact_path.relative_to(artifact_root)
    except ValueError:
        return None

    suffix = relative_path.as_posix()
    return f"/artifacts/{suffix}" if suffix else "/artifacts"


def _artifact_urls(paths: dict[str, str]) -> dict[str, str]:
    payload: dict[str, str] = {}
    for key, value in paths.items():
        url = _artifact_url(value)
        if url:
            payload[key] = url
    return payload


def _serialize_job(record: JobRecord) -> JobSchema:
    return JobSchema(
        id=record.id,
        kind=JobKind(record.kind),
        status=JobStatus(record.status),
        params=record.params,
        progress=record.progress,
        artifact_path=record.artifact_path,
        artifact_url=_artifact_url(record.artifact_path),
        error=record.error,
        started_at=record.started_at,
        finished_at=record.finished_at,
        created_at=record.created_at,
        updated_at=record.updated_at,
    )


@router.get("/strategies", response_model=list[StrategySchema])
def list_strategies() -> list[StrategySchema]:
    return [
        StrategySchema(
            id=descriptor.strategy_id,
            chunk_profile=descriptor.chunk_profile,
            title=descriptor.title,
            description=descriptor.description,
        )
        for descriptor in list_strategy_descriptors()
    ]


@router.get("/datasets/status", response_model=list[DatasetStatusSchema])
def datasets_status(session: Session = Depends(get_db_session)) -> list[DatasetStatusSchema]:
    records = get_dataset_status(session)
    return [
        DatasetStatusSchema(
            name=record.name,
            path=record.path,
            exists=record.exists,
            details=record.details,
            updated_at=record.updated_at,
        )
        for record in records
    ]


@router.post("/query", response_model=QueryResponse)
def query_endpoint(payload: QueryRequest) -> QueryResponse:
    try:
        result = query_strategy(payload.question, payload.strategy, top_k=payload.top_k)
    except IndexNotBuiltError as exc:
        raise HTTPException(status_code=409, detail=str(exc)) from exc

    contexts = result.contexts if payload.include_contexts else []
    return QueryResponse(
        question=result.question,
        strategy=result.strategy_id,
        answer=result.answer,
        contexts=contexts,
        debug=result.debug,
    )


@router.post("/compare", response_model=CompareResponse)
def compare_endpoint(payload: CompareRequest) -> CompareResponse:
    try:
        results = compare_strategies(payload.question, payload.strategies, top_k=payload.top_k)
    except IndexNotBuiltError as exc:
        raise HTTPException(status_code=409, detail=str(exc)) from exc

    return CompareResponse(
        question=payload.question,
        items=[
            QueryResponse(
                question=result.question,
                strategy=result.strategy_id,
                answer=result.answer,
                contexts=result.contexts,
                debug=result.debug,
            )
            for result in results
        ],
    )


@router.post("/jobs/index", response_model=JobSchema)
def create_index_job(payload: JobCreateRequest, session: Session = Depends(get_db_session)) -> JobSchema:
    record = enqueue_index_job(session, {"profile": payload.profile, "force": payload.force})
    return _serialize_job(record)


@router.post("/jobs/evaluate", response_model=JobSchema)
def create_evaluate_job(payload: JobCreateRequest, session: Session = Depends(get_db_session)) -> JobSchema:
    record = enqueue_evaluation_job(
        session,
        {"strategy": payload.strategy, "sample_size": payload.sample_size},
    )
    return _serialize_job(record)


@router.get("/jobs", response_model=list[JobSchema])
def list_jobs(session: Session = Depends(get_db_session)) -> list[JobSchema]:
    return [_serialize_job(record) for record in list_job_records(session)]


@router.get("/jobs/{job_id}", response_model=JobSchema)
def get_job(job_id: int, session: Session = Depends(get_db_session)) -> JobSchema:
    try:
        record = get_job_record(session, job_id)
    except JobNotFoundError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc

    return _serialize_job(record)


@router.get("/evaluations", response_model=list[EvaluationSchema])
def evaluations(session: Session = Depends(get_db_session)) -> list[EvaluationSchema]:
    return [
        EvaluationSchema(
            id=record.id,
            strategy=record.strategy,
            dataset_name=record.dataset_name,
            sample_size=record.sample_size,
            metrics=record.metrics,
            artifact_paths=record.artifact_paths,
            artifact_urls=_artifact_urls(record.artifact_paths),
            created_at=record.created_at,
        )
        for record in list_evaluations(session)
    ]


@router.get("/evaluations/{evaluation_id}", response_model=EvaluationSchema)
def evaluation_detail(evaluation_id: int, session: Session = Depends(get_db_session)) -> EvaluationSchema:
    try:
        record = get_evaluation(session, evaluation_id)
    except EvaluationNotFoundError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc

    return EvaluationSchema(
        id=record.id,
        strategy=record.strategy,
        dataset_name=record.dataset_name,
        sample_size=record.sample_size,
        metrics=record.metrics,
        artifact_paths=record.artifact_paths,
        artifact_urls=_artifact_urls(record.artifact_paths),
        created_at=record.created_at,
    )
