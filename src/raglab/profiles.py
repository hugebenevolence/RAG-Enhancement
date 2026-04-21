from __future__ import annotations

from dataclasses import dataclass

from raglab.domain import ChunkProfile


@dataclass(frozen=True, slots=True)
class CorpusProfile:
    profile_id: ChunkProfile
    collection_name: str
    persist_subdir: str
    chunking_mode: str


BASELINE_RECURSIVE_PROFILE = CorpusProfile(
    profile_id=ChunkProfile.BASELINE_RECURSIVE,
    collection_name="vietnamese_docs_baseline",
    persist_subdir="baseline_recursive",
    chunking_mode="recursive",
)

SEMANTIC_PROFILE = CorpusProfile(
    profile_id=ChunkProfile.SEMANTIC,
    collection_name="vietnamese_docs_semantic",
    persist_subdir="semantic",
    chunking_mode="semantic",
)

CORPUS_PROFILES: dict[ChunkProfile, CorpusProfile] = {
    BASELINE_RECURSIVE_PROFILE.profile_id: BASELINE_RECURSIVE_PROFILE,
    SEMANTIC_PROFILE.profile_id: SEMANTIC_PROFILE,
}


def get_corpus_profile(profile_id: ChunkProfile) -> CorpusProfile:
    return CORPUS_PROFILES[profile_id]
