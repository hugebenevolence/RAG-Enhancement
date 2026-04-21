from __future__ import annotations

from dataclasses import dataclass

import numpy as np
from langchain_core.documents import Document
from langchain_openai import OpenAIEmbeddings
from langchain_text_splitters import RecursiveCharacterTextSplitter
from pydantic import SecretStr
from tqdm import tqdm
from underthesea import sent_tokenize

from raglab.settings import AppSettings, get_settings


class RecursiveDocumentSplitter:
    def __init__(
        self,
        chunk_size: int = 1024,
        chunk_overlap: int = 128,
    ) -> None:
        self.splitter = RecursiveCharacterTextSplitter(
            separators=["\n\n", "\n", " ", ""],
            chunk_size=chunk_size,
            chunk_overlap=chunk_overlap,
            length_function=len,
        )

    def split(self, documents: list[Document]) -> list[Document]:
        return self.splitter.split_documents(documents)


@dataclass(slots=True)
class SemanticChunker:
    embeddings: OpenAIEmbeddings
    breakpoint_threshold: float
    overlap_size: int
    min_chunk_size: int
    max_chunk_size: int

    @classmethod
    def from_settings(cls, settings: AppSettings | None = None) -> "SemanticChunker":
        active_settings = settings or get_settings()
        embeddings = OpenAIEmbeddings(
            model=active_settings.openai_embedding_model,
            api_key=SecretStr(active_settings.openai_api_key),
        )
        return cls(
            embeddings=embeddings,
            breakpoint_threshold=active_settings.semantic_breakpoint_threshold,
            overlap_size=active_settings.chunk_overlap,
            min_chunk_size=active_settings.semantic_min_chunk_size,
            max_chunk_size=active_settings.semantic_max_chunk_size,
        )

    def _split_into_sentences(self, text: str) -> list[str]:
        sentences = sent_tokenize(text)
        return [sentence.strip() for sentence in sentences if sentence.strip() and len(sentence) > 20]

    @staticmethod
    def _calculate_cosine_similarity(embedding_a: list[float], embedding_b: list[float]) -> float:
        return float(
            np.dot(embedding_a, embedding_b)
            / (np.linalg.norm(embedding_a) * np.linalg.norm(embedding_b))
        )

    def _chunk_by_semantic_similarity(self, sentences: list[str]) -> list[str]:
        if not sentences:
            return []

        sentence_embeddings = self.embeddings.embed_documents(sentences)
        chunks: list[str] = []
        current_chunk = [sentences[0]]

        for index in range(1, len(sentences)):
            previous_embedding = sentence_embeddings[index - 1]
            current_embedding = sentence_embeddings[index]
            similarity = self._calculate_cosine_similarity(previous_embedding, current_embedding)

            chunk_text = " ".join(current_chunk)
            if len(chunk_text) >= self.max_chunk_size:
                chunks.append(chunk_text)
                current_chunk = [sentences[index]]
            elif similarity >= self.breakpoint_threshold or len(chunk_text) < self.min_chunk_size:
                current_chunk.append(sentences[index])
            else:
                chunks.append(chunk_text)
                current_chunk = [sentences[index]]

        if current_chunk:
            chunks.append(" ".join(current_chunk))

        return chunks

    def split(self, documents: list[Document]) -> list[Document]:
        all_chunks: list[Document] = []
        for doc in tqdm(documents, desc="Semantic chunking"):
            sentences = self._split_into_sentences(doc.page_content)
            if not sentences:
                continue

            chunks = self._chunk_by_semantic_similarity(sentences)
            for index, chunk_text in enumerate(chunks):
                if not chunk_text.strip():
                    continue
                if index > 0 and self.overlap_size > 0:
                    previous_chunk = chunks[index - 1]
                    if len(previous_chunk) >= self.overlap_size:
                        overlap = previous_chunk[-self.overlap_size :]
                        chunk_text = f"{overlap} {chunk_text}"
                all_chunks.append(Document(page_content=chunk_text, metadata=doc.metadata.copy()))
        return all_chunks
