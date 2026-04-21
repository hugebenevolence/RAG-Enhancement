from __future__ import annotations

from raglab.cli import build_parser


def test_cli_parser_supports_evaluate_and_worker_commands() -> None:
    parser = build_parser()

    evaluate_args = parser.parse_args(["evaluate", "hybrid_rrf", "--sample-size", "8"])
    worker_args = parser.parse_args(["jobs", "worker"])

    assert evaluate_args.command == "evaluate"
    assert evaluate_args.strategy == "hybrid_rrf"
    assert evaluate_args.sample_size == 8
    assert worker_args.command == "jobs"
    assert worker_args.jobs_command == "worker"
