from __future__ import annotations

from typing import Any

from raglab.domain import ChunkProfile, RetrievedBatchItem, StrategyDescriptor, StrategyId
from raglab.strategies.base import BaseStrategy, StrategyResources, serialize_document

try:
    import torch
    from transformers import AutoModelForCausalLM, AutoTokenizer
except ImportError:  # pragma: no cover
    torch = None
    AutoModelForCausalLM = None
    AutoTokenizer = None


class CrossEncoderReranker:
    def __init__(self, model_name: str, top_k: int) -> None:
        if torch is None or AutoModelForCausalLM is None or AutoTokenizer is None:
            raise ImportError("transformers and torch are required for cross encoder reranking")

        self.top_k = top_k
        self.model_name = model_name
        self.tokenizer = AutoTokenizer.from_pretrained(model_name, padding_side="left")
        self.model = AutoModelForCausalLM.from_pretrained(
            model_name,
            torch_dtype=torch.float16 if torch.cuda.is_available() else torch.float32,
        ).eval()
        if torch.cuda.is_available():
            self.model = self.model.cuda()

        self.token_false_id = self.tokenizer.convert_tokens_to_ids("no")
        self.token_true_id = self.tokenizer.convert_tokens_to_ids("yes")
        self.max_length = 8192
        self.prefix = (
            "<|im_start|>system\nJudge whether the Document meets the requirements based on the "
            'Query and the Instruct provided. Note that the answer can only be "yes" or "no".'
            "<|im_end|>\n<|im_start|>user\n"
        )
        self.suffix = "<|im_end|>\n<|im_start|>assistant\n<think>\n\n</think>\n\n"
        self.prefix_tokens = self.tokenizer.encode(self.prefix, add_special_tokens=False)
        self.suffix_tokens = self.tokenizer.encode(self.suffix, add_special_tokens=False)

    def _format_instruction(self, query: str, doc: str) -> str:
        instruction = "Given a web search query, retrieve relevant passages that answer the query"
        return f"<Instruct>: {instruction}\n<Query>: {query}\n<Document>: {doc}"

    def _process_inputs(self, pairs: list[str]) -> Any:
        inputs = self.tokenizer(
            pairs,
            padding=False,
            truncation="longest_first",
            return_attention_mask=False,
            max_length=self.max_length - len(self.prefix_tokens) - len(self.suffix_tokens),
        )
        for index, token_ids in enumerate(inputs["input_ids"]):
            inputs["input_ids"][index] = self.prefix_tokens + token_ids + self.suffix_tokens
        inputs = self.tokenizer.pad(inputs, padding=True, return_tensors="pt", max_length=self.max_length)
        for key in inputs:
            inputs[key] = inputs[key].to(self.model.device)
        return inputs

    def _compute_scores(self, inputs: Any) -> list[float]:
        with torch.no_grad():
            batch_scores = self.model(**inputs).logits[:, -1, :]
            true_vector = batch_scores[:, self.token_true_id]
            false_vector = batch_scores[:, self.token_false_id]
            batch_scores = torch.stack([false_vector, true_vector], dim=1)
            batch_scores = torch.nn.functional.log_softmax(batch_scores, dim=1)
            return batch_scores[:, 1].exp().tolist()

    def rerank(self, query: str, documents: list[Any]) -> list[tuple[Any, float]]:
        if not documents:
            return []

        pairs = [self._format_instruction(query, doc.page_content) for doc in documents]
        scores = self._compute_scores(self._process_inputs(pairs))
        doc_score_pairs = list(zip(documents, scores))
        doc_score_pairs.sort(key=lambda item: item[1], reverse=True)
        return doc_score_pairs[: self.top_k]


class CrossEncoderStrategy(BaseStrategy):
    descriptor = StrategyDescriptor(
        strategy_id=StrategyId.CROSS_ENCODER,
        chunk_profile=ChunkProfile.BASELINE_RECURSIVE,
        title="Cross encoder reranker",
        description="Retrieve vector candidates then rerank them with Qwen reranker.",
    )

    def __init__(self, resources: StrategyResources) -> None:
        super().__init__(resources)
        if resources.baseline_vector_db is None:
            raise ValueError("Baseline vector database is required for cross encoder retrieval")
        self.vector_db = resources.baseline_vector_db
        self.reranker = CrossEncoderReranker(
            model_name=resources.settings.reranker_model,
            top_k=resources.settings.rerank_top_k,
        )

    def retrieve(self, question: str, top_k: int | None = None) -> RetrievedBatchItem:
        retrieve_k = max(top_k or self.settings.rerank_top_k, self.settings.retrieve_k)
        vector_ranked = self.vector_db.similarity_search_with_score(question, k=retrieve_k)
        ranked_docs = [doc for doc, _score in vector_ranked]
        reranked = self.reranker.rerank(question, ranked_docs)
        limit = top_k or self.settings.rerank_top_k
        docs = [doc for doc, _score in reranked[:limit]]
        return RetrievedBatchItem(
            question=question,
            contexts=[doc.page_content for doc in docs],
            formatted_context=self.batch_rag.format_docs(docs),
            debug={
                "strategy": self.descriptor.strategy_id,
                "vector_ranked": [
                    serialize_document(doc, rank=index, source="vector", score=float(score))
                    for index, (doc, score) in enumerate(vector_ranked, start=1)
                ],
                "reranked": [
                    serialize_document(doc, rank=index, source="cross_encoder", score=float(score))
                    for index, (doc, score) in enumerate(reranked[:limit], start=1)
                ],
            },
        )
