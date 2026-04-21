from __future__ import annotations


class RagLabError(Exception):
    """Base application error."""


class IndexNotBuiltError(RagLabError):
    pass


class JobNotFoundError(RagLabError):
    pass


class EvaluationNotFoundError(RagLabError):
    pass
