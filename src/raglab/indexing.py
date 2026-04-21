from __future__ import annotations

import json
import shutil
from datetime import UTC, datetime
from pathlib import Path

from raglab.chunking import RecursiveDocumentSplitter, SemanticChunker
from raglab.documents import load_documents, save_documents
from raglab.domain import ChunkProfile
from raglab.embeddings import get_embeddings
from raglab.layout import (
    ensure_runtime_layout,
    get_profile_chroma_dir,
    get_profile_documents_path,
    get_profile_manifest_path,
)
from raglab.loaders import SimpleLoader
from raglab.profiles import CorpusProfile, get_corpus_profile
from raglab.settings import AppSettings, get_settings
from raglab.vectorstore import VectorDB


def get_default_corpus_dir(settings: AppSettings) -> Path:
    return settings.raw_data_dir / "RAG_DATA"


def build_index(
    profile_id: ChunkProfile,
    *,
    settings: AppSettings | None = None,
    source_dir: str | Path | None = None,
    force_rebuild: bool = False,
) -> dict[str, str | int]:
    active_settings = settings or get_settings()
    profile = get_corpus_profile(profile_id)
    ensure_runtime_layout(active_settings)

    corpus_dir = Path(source_dir) if source_dir else get_default_corpus_dir(active_settings)
    documents_path = get_profile_documents_path(active_settings, profile.profile_id)
    manifest_path = get_profile_manifest_path(active_settings, profile.profile_id)
    chroma_dir = get_profile_chroma_dir(active_settings, profile.profile_id)
    profile_root = documents_path.parent
    profile_root.mkdir(parents=True, exist_ok=True)

    if force_rebuild:
        if chroma_dir.exists():
            shutil.rmtree(chroma_dir)
        if documents_path.exists():
            documents_path.unlink()
        if manifest_path.exists():
            manifest_path.unlink()

    loader = SimpleLoader()
    raw_documents = loader.load_dir(corpus_dir)
    split_documents = split_documents_for_profile(profile, raw_documents, active_settings)
    save_documents(split_documents, documents_path)

    embeddings = get_embeddings(active_settings)
    vector_db = VectorDB(
        collection_name=profile.collection_name,
        persist_dir=chroma_dir,
        embedding=embeddings,
        documents=split_documents,
    )
    vector_db.get_retriever()

    manifest = {
        "profile_id": profile.profile_id,
        "collection_name": profile.collection_name,
        "chunking_mode": profile.chunking_mode,
        "document_count": len(split_documents),
        "source_dir": str(corpus_dir),
        "documents_path": str(documents_path),
        "chroma_dir": str(chroma_dir),
        "built_at": datetime.now(UTC).isoformat(),
    }
    manifest_path.write_text(json.dumps(manifest, ensure_ascii=False, indent=2), encoding="utf-8")
    return manifest


def split_documents_for_profile(
    profile: CorpusProfile,
    raw_documents,
    settings: AppSettings,
):
    if profile.profile_id == ChunkProfile.SEMANTIC:
        return SemanticChunker.from_settings(settings).split(raw_documents)
    splitter = RecursiveDocumentSplitter(
        chunk_size=settings.chunk_size,
        chunk_overlap=settings.chunk_overlap,
    )
    return splitter.split(raw_documents)


def load_index_bundle(profile_id: ChunkProfile, settings: AppSettings | None = None) -> tuple[list, VectorDB]:
    active_settings = settings or get_settings()
    profile = get_corpus_profile(profile_id)
    documents = load_documents(get_profile_documents_path(active_settings, profile.profile_id))
    embeddings = get_embeddings(active_settings)
    vector_db = VectorDB(
        collection_name=profile.collection_name,
        persist_dir=get_profile_chroma_dir(active_settings, profile.profile_id),
        embedding=embeddings,
        documents=None,
    )
    return documents, vector_db
