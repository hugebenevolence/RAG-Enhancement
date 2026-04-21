from __future__ import annotations

import raglab.strategies.cross_encoder as cross_encoder


def test_cross_encoder_reranker_requires_transformers_dependencies(monkeypatch) -> None:
    monkeypatch.setattr(cross_encoder, "torch", None)
    monkeypatch.setattr(cross_encoder, "AutoModelForCausalLM", None)
    monkeypatch.setattr(cross_encoder, "AutoTokenizer", None)

    try:
        cross_encoder.CrossEncoderReranker(model_name="Qwen/Qwen3-Reranker-0.6B", top_k=3)
    except ImportError as exc:
        assert "transformers and torch" in str(exc)
    else:  # pragma: no cover
        raise AssertionError("CrossEncoderReranker should reject missing dependencies")
