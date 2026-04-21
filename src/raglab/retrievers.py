from __future__ import annotations

from collections import defaultdict
from typing import Any

import numpy as np
from langchain_core.callbacks import CallbackManagerForRetrieverRun
from langchain_core.documents import Document as LangchainDocument
from langchain_core.retrievers import BaseRetriever
from pydantic import ConfigDict, Field
from rank_bm25 import BM25Okapi
from underthesea import word_tokenize


class BM25Retriever(BaseRetriever):
    model_config = ConfigDict(arbitrary_types_allowed=True)

    documents: list[Any] = Field(description="List of documents")
    bm25: Any = Field(description="BM25 index")
    k: int = Field(default=5, description="Number of documents to retrieve")

    @classmethod
    def from_documents(cls, documents: list[Any], k: int = 5) -> "BM25Retriever":
        if not documents:
            raise ValueError("No documents provided")

        tokenized_docs = [word_tokenize(doc.page_content.lower()) for doc in documents]
        bm25 = BM25Okapi(tokenized_docs)
        return cls(documents=documents, bm25=bm25, k=k)

    def search(self, query: str, k: int | None = None) -> list[tuple[LangchainDocument, float]]:
        limit = k or self.k
        tokenized_query = word_tokenize(query.lower())
        bm25_scores = self.bm25.get_scores(tokenized_query)
        top_k_indices = np.argsort(bm25_scores)[::-1][:limit]
        return [(self.documents[index], float(bm25_scores[index])) for index in top_k_indices]

    def _get_relevant_documents(
        self,
        query: str,
        *,
        run_manager: CallbackManagerForRetrieverRun | None = None,
    ) -> list[LangchainDocument]:
        return [doc for doc, _score in self.search(query)]


def reciprocal_rank_fusion(
    results_list: list[list[tuple[LangchainDocument, float, str]]],
    *,
    rrf_k: int,
) -> list[tuple[LangchainDocument, float, list[str]]]:
    rrf_scores: defaultdict[str, float] = defaultdict(float)
    source_map: defaultdict[str, list[str]] = defaultdict(list)
    doc_map: dict[str, LangchainDocument] = {}

    for results in results_list:
        for rank, (doc, _score, source) in enumerate(results, start=1):
            doc_id = doc.page_content
            rrf_scores[doc_id] += 1 / (rrf_k + rank)
            doc_map[doc_id] = doc
            source_map[doc_id].append(source)

    sorted_docs = sorted(rrf_scores.items(), key=lambda item: item[1], reverse=True)
    return [(doc_map[doc_id], score, source_map[doc_id]) for doc_id, score in sorted_docs]
