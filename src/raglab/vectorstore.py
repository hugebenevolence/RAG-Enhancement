from __future__ import annotations

from pathlib import Path

from langchain_chroma import Chroma
from langchain_core.documents import Document
from langchain_core.vectorstores import VectorStoreRetriever
from langchain_openai import OpenAIEmbeddings


class VectorDB:
    def __init__(
        self,
        *,
        collection_name: str,
        persist_dir: str | Path,
        embedding: OpenAIEmbeddings,
        documents: list[Document] | None = None,
    ) -> None:
        self.collection_name = collection_name
        self.persist_dir = Path(persist_dir)
        self.embedding = embedding
        self.db = self._build_db(documents)

    def _build_db(self, documents: list[Document] | None) -> Chroma:
        if not documents:
            return Chroma(
                collection_name=self.collection_name,
                embedding_function=self.embedding,
                persist_directory=str(self.persist_dir),
            )

        return Chroma.from_documents(
            documents=documents,
            embedding=self.embedding,
            collection_name=self.collection_name,
            persist_directory=str(self.persist_dir),
        )

    def get_retriever(self, search_type: str = "similarity", search_kwargs: dict | None = None) -> VectorStoreRetriever:
        return self.db.as_retriever(
            search_type=search_type,
            search_kwargs=search_kwargs or {"k": 3},
        )

    def similarity_search(self, query: str, k: int = 3) -> list[Document]:
        return self.db.similarity_search(query, k=k)

    def similarity_search_with_score(self, query: str, k: int = 3) -> list[tuple[Document, float]]:
        return self.db.similarity_search_with_score(query, k=k)

    def max_marginal_relevance_search(
        self,
        query: str,
        *,
        k: int = 3,
        fetch_k: int = 10,
        lambda_mult: float = 0.5,
    ) -> list[Document]:
        return self.db.max_marginal_relevance_search(
            query,
            k=k,
            fetch_k=fetch_k,
            lambda_mult=lambda_mult,
        )
