from __future__ import annotations

import argparse


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(prog="raglab", description="RAG Lab command line interface")
    parser.add_argument("--version", action="store_true", help="Print the current package version")

    subparsers = parser.add_subparsers(dest="command")

    data_parser = subparsers.add_parser("data", help="Bootstrap project data")
    data_subparsers = data_parser.add_subparsers(dest="data_command")
    data_subparsers.add_parser("bootstrap", help="Download the corpus and testset")

    index_parser = subparsers.add_parser("index", help="Build retrieval indexes")
    index_subparsers = index_parser.add_subparsers(dest="index_command")
    build_parser = index_subparsers.add_parser("build", help="Build a named index profile")
    build_parser.add_argument(
        "profile",
        choices=["baseline_recursive", "semantic", "all"],
        help="The corpus profile to build",
    )
    build_parser.add_argument(
        "--force",
        action="store_true",
        help="Rebuild and overwrite any existing profile artifacts",
    )

    evaluate_parser = subparsers.add_parser("evaluate", help="Run an evaluation for a strategy")
    evaluate_parser.add_argument(
        "strategy",
        choices=["bm25", "hybrid", "hybrid_rrf", "hyde", "cross_encoder", "mmr", "semantic"],
        help="The strategy to evaluate",
    )
    evaluate_parser.add_argument(
        "--sample-size",
        type=int,
        default=None,
        help="Optional sample size cap for the evaluation set",
    )

    jobs_parser = subparsers.add_parser("jobs", help="Run local background jobs")
    jobs_subparsers = jobs_parser.add_subparsers(dest="jobs_command")
    jobs_subparsers.add_parser("worker", help="Start the Redis worker")
    return parser


def main() -> None:
    parser = build_parser()
    args = parser.parse_args()
    if args.version:
        print("raglab 0.1.0")
        return

    if args.command == "data" and args.data_command == "bootstrap":
        from raglab.bootstrap import bootstrap_data

        result = bootstrap_data()
        print("Bootstrapped data")
        for key, value in result.items():
            print(f"{key}: {value}")
        return

    if args.command == "index" and args.index_command == "build":
        from raglab.domain import ChunkProfile
        from raglab.indexing import build_index

        if args.profile == "all":
            profiles = [ChunkProfile.BASELINE_RECURSIVE, ChunkProfile.SEMANTIC]
        else:
            profiles = [ChunkProfile(args.profile)]

        for profile in profiles:
            manifest = build_index(profile, force_rebuild=args.force)
            print(f"Built {profile}")
            print(manifest)
        return

    if args.command == "evaluate":
        from raglab.domain import StrategyId
        from raglab.evaluation import run_evaluation

        result = run_evaluation(StrategyId(args.strategy), sample_size=args.sample_size)
        print("Evaluation completed")
        for key, value in result.items():
            print(f"{key}: {value}")
        return

    if args.command == "jobs" and args.jobs_command == "worker":
        from rq import Worker

        from raglab.persistence.db import init_db
        from raglab.queueing import get_queue, get_redis_connection

        init_db()
        queue = get_queue()
        connection = get_redis_connection()
        worker = Worker([queue], connection=connection)
        worker.work()
        return

    parser.print_help()
