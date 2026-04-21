from __future__ import annotations

from pathlib import Path

from raglab.profiles import CorpusProfile, get_corpus_profile
from raglab.settings import AppSettings


def ensure_runtime_layout(settings: AppSettings) -> None:
    for path in (
        settings.data_root,
        settings.raw_data_dir,
        settings.testsets_dir,
        settings.indexes_dir,
        settings.artifact_root,
        settings.evaluation_dir,
        settings.logs_dir,
    ):
        path.mkdir(parents=True, exist_ok=True)


def get_profile_root(settings: AppSettings, profile: CorpusProfile) -> Path:
    return settings.indexes_dir / profile.persist_subdir


def get_profile_documents_path(settings: AppSettings, profile_id) -> Path:
    profile = get_corpus_profile(profile_id)
    return get_profile_root(settings, profile) / "documents.jsonl"


def get_profile_manifest_path(settings: AppSettings, profile_id) -> Path:
    profile = get_corpus_profile(profile_id)
    return get_profile_root(settings, profile) / "manifest.json"


def get_profile_chroma_dir(settings: AppSettings, profile_id) -> Path:
    profile = get_corpus_profile(profile_id)
    return get_profile_root(settings, profile) / "chroma"
