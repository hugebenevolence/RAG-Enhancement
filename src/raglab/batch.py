from __future__ import annotations

from typing import Any

from langchain_core.messages import HumanMessage
from langchain_core.prompts import PromptTemplate
from langchain_core.runnables import RunnablePassthrough
from tqdm import tqdm

from raglab.domain import BatchAnswer, RetrievedBatchItem
from raglab.parsers import FocusedAnswerParser
from raglab.prompts import ANSWER_TEMPLATE
from raglab.settings import AppSettings, get_settings


class BatchRAG:
    def __init__(self, llm: Any, batch_size: int | None = None, settings: AppSettings | None = None):
        active_settings = settings or get_settings()
        self.llm = llm
        self.batch_size = batch_size or active_settings.batch_size
        self.prompt = PromptTemplate.from_template(ANSWER_TEMPLATE)
        self.answer_parser = FocusedAnswerParser()

    @staticmethod
    def format_docs(docs: list[Any]) -> str:
        formatted: list[str] = []
        seen: set[str] = set()
        for doc in docs:
            content = (doc.page_content or "").strip()
            if content and len(content) > 40 and content not in seen:
                formatted.append(content)
                seen.add(content)
        return "\n\n".join(formatted)

    def get_chain(self, retriever: Any) -> Any:
        rag_chain = (
            {"context": retriever | self.format_docs, "question": RunnablePassthrough()}
            | self.prompt
            | self.llm
            | self.answer_parser
        )
        return rag_chain

    def batch_retrieve(self, questions: list[str], retriever: Any, desc: str = "Retrieving documents") -> list[RetrievedBatchItem]:
        items: list[RetrievedBatchItem] = []
        for question in tqdm(questions, desc=desc):
            docs = retriever.invoke(question)
            contexts = [(doc.page_content or "") for doc in docs]
            items.append(
                RetrievedBatchItem(
                    question=question,
                    contexts=contexts,
                    formatted_context=self.format_docs(docs),
                )
            )
        return items

    def batch_generate(self, prompts: list[str]) -> list[str]:
        answers: list[str] = []
        for index in tqdm(range(0, len(prompts), self.batch_size), desc="Generating answers"):
            batch = prompts[index : index + self.batch_size]
            messages_batch = [[HumanMessage(content=prompt)] for prompt in batch]
            batch_results = self.llm.batch(messages_batch)
            for result in batch_results:
                answers.append(self.answer_parser.parse(result.content))
        return answers

    def answer_with_contexts_batch(self, questions: list[str], retriever: Any) -> list[BatchAnswer]:
        retrieved_data = self.batch_retrieve(questions, retriever)
        prompts = [
            self.prompt.format(context=item.formatted_context, question=item.question)
            for item in retrieved_data
        ]
        answers = self.batch_generate(prompts)
        return [
            BatchAnswer(answer=answer, contexts=item.contexts, debug=item.debug)
            for item, answer in zip(retrieved_data, answers)
        ]
