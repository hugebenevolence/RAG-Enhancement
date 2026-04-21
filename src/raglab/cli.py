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

    parser.print_help()
