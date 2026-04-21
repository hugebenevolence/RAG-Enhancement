from __future__ import annotations

import argparse


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(prog="raglab", description="RAG Lab command line interface")
    parser.add_argument(
        "--version",
        action="store_true",
        help="Print the current package version",
    )
    return parser


def main() -> None:
    parser = build_parser()
    args = parser.parse_args()
    if args.version:
        print("raglab 0.1.0")
        return
    parser.print_help()
