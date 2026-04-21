from __future__ import annotations

from raglab.strategies.hyde import HyDEQueryTransformer


class FakeResponse:
    def __init__(self, content: str) -> None:
        self.content = content


class FakeLLM:
    def __init__(self) -> None:
        self.prompts: list[str] = []

    def invoke(self, prompt: str) -> FakeResponse:
        self.prompts.append(prompt)
        return FakeResponse("  Một đoạn giả định để kéo context tốt hơn.  ")


def test_hyde_query_transformer_returns_trimmed_hypothetical_document() -> None:
    llm = FakeLLM()
    transformer = HyDEQueryTransformer(llm)

    hypothetical_doc = transformer.generate_hypothetical_doc("Điều kiện có hiệu lực là gì")

    assert hypothetical_doc == "Một đoạn giả định để kéo context tốt hơn."
    assert "Điều kiện có hiệu lực là gì" in llm.prompts[0]
