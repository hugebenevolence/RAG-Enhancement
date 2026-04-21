from __future__ import annotations

import json
from datetime import UTC, datetime
from pathlib import Path

import matplotlib
import matplotlib.pyplot as plt
import pandas as pd
import seaborn as sns
from datasets import Dataset
from openai import OpenAI
from ragas import evaluate
from ragas.embeddings import OpenAIEmbeddings as RagasOpenAIEmbeddings
from ragas.llms import llm_factory
from ragas.metrics import Faithfulness, LLMContextPrecisionWithReference, LLMContextRecall, ResponseRelevancy
from ragas.run_config import RunConfig

from raglab.domain import StrategyId
from raglab.settings import AppSettings, get_settings
from raglab.strategies import create_strategy
from raglab.strategies.base import StrategyResources
from raglab.services.query import load_strategy_resources

matplotlib.use("Agg")

METRIC_COLUMNS = [
    "faithfulness",
    "answer_relevancy",
    "context_precision",
    "context_recall",
]


def load_testset(settings: AppSettings | None = None) -> list[dict]:
    active_settings = settings or get_settings()
    testset_path = active_settings.testsets_dir / "testset.json"
    return json.loads(testset_path.read_text(encoding="utf-8"))


def run_evaluation(
    strategy_id: StrategyId,
    *,
    sample_size: int | None = None,
    settings: AppSettings | None = None,
) -> dict:
    active_settings = settings or get_settings()
    testset = load_testset(active_settings)
    resources = load_strategy_resources()
    strategy = create_strategy(strategy_id, resources=resources)

    questions = [item["user_input"] for item in testset]
    results = strategy.answer_many(questions)

    eval_rows = []
    for original, result in zip(testset, results):
        eval_rows.append(
            {
                "user_input": original["user_input"],
                "response": result.answer,
                "retrieved_contexts": result.contexts,
                "reference": original.get("reference", ""),
                "reference_contexts": original.get("reference_contexts", []),
            }
        )

    eval_df = pd.DataFrame(eval_rows)
    if sample_size is not None:
        eval_df = eval_df.sample(n=min(sample_size, len(eval_df)), random_state=active_settings.seed)

    openai_client = OpenAI(api_key=active_settings.openai_api_key)
    ragas_llm = llm_factory(active_settings.openai_model, client=openai_client)
    ragas_embeddings = RagasOpenAIEmbeddings(
        client=openai_client,
        model=active_settings.openai_embedding_model,
    )

    metrics = [
        Faithfulness(llm=ragas_llm),
        ResponseRelevancy(llm=ragas_llm, embeddings=ragas_embeddings),
        LLMContextPrecisionWithReference(llm=ragas_llm),
        LLMContextRecall(llm=ragas_llm),
    ]
    run_config = RunConfig(
        max_workers=active_settings.eval_max_workers,
        timeout=active_settings.eval_timeout,
        max_retries=1,
        max_wait=60,
    )
    evaluation_dataset = Dataset.from_pandas(eval_df.reset_index(drop=True))
    result = evaluate(
        dataset=evaluation_dataset,
        metrics=metrics,
        llm=ragas_llm,
        embeddings=ragas_embeddings,
        run_config=run_config,
        raise_exceptions=False,
    )
    result_df = result.to_pandas()
    summary = {
        metric: float(result_df[metric].dropna().mean())
        for metric in METRIC_COLUMNS
        if metric in result_df.columns
    }

    output_dir = _get_output_dir(active_settings, strategy_id)
    output_dir.mkdir(parents=True, exist_ok=True)
    summary_path = output_dir / "summary.json"
    row_path = output_dir / "rows.csv"
    predictions_path = output_dir / "predictions.json"
    report_path = output_dir / "report.pdf"

    summary_payload = {
        "strategy": strategy_id.value,
        "dataset_name": "testset.json",
        "sample_size": len(eval_df),
        "metrics": summary,
        "created_at": datetime.now(UTC).isoformat(),
    }
    summary_path.write_text(json.dumps(summary_payload, ensure_ascii=False, indent=2), encoding="utf-8")
    row_path.write_text(result_df.to_csv(index=False), encoding="utf-8")
    predictions_path.write_text(eval_df.to_json(orient="records", force_ascii=False, indent=2), encoding="utf-8")
    _create_pdf_report(summary, report_path)

    return {
        "strategy": strategy_id.value,
        "dataset_name": "testset.json",
        "sample_size": len(eval_df),
        "metrics": summary,
        "artifact_paths": {
            "summary_json": str(summary_path),
            "rows_csv": str(row_path),
            "predictions_json": str(predictions_path),
            "report_pdf": str(report_path),
        },
        "output_dir": str(output_dir),
    }


def _get_output_dir(settings: AppSettings, strategy_id: StrategyId) -> Path:
    stamp = datetime.now(UTC).strftime("%Y%m%d_%H%M%S")
    return settings.evaluation_dir / f"{stamp}_{strategy_id.value}"


def _create_pdf_report(summary: dict[str, float], output_path: Path) -> None:
    if not summary:
        fig, ax = plt.subplots(figsize=(8, 4))
        ax.text(0.5, 0.5, "No metrics available", ha="center", va="center")
        ax.axis("off")
        fig.savefig(output_path, format="pdf", bbox_inches="tight")
        plt.close(fig)
        return

    sns.set_style("whitegrid")
    fig, ax = plt.subplots(figsize=(8, 5))
    metric_names = list(summary.keys())
    metric_values = list(summary.values())
    sns.barplot(x=metric_names, y=metric_values, hue=metric_names, palette="crest", ax=ax, legend=False)
    ax.set_ylim(0, 1)
    ax.set_xlabel("Metric")
    ax.set_ylabel("Score")
    ax.set_title("RAGAS Evaluation Summary")
    for index, value in enumerate(metric_values):
        ax.text(index, min(value + 0.02, 0.98), f"{value:.3f}", ha="center", va="bottom")
    fig.tight_layout()
    fig.savefig(output_path, format="pdf")
    plt.close(fig)
