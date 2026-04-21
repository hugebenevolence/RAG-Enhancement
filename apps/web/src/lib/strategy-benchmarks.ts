import type { StrategyId } from "@/lib/rag-api";

export const defaultCompareSelection: StrategyId[] = ["hybrid_rrf", "semantic", "cross_encoder"];

export const strategyLabels: Record<StrategyId, string> = {
  bm25: "BM25",
  hybrid: "Hybrid",
  hybrid_rrf: "Hybrid RRF",
  hyde: "HyDE",
  cross_encoder: "Cross Encoder",
  mmr: "MMR",
  semantic: "Semantic",
};

export const notebookBenchmarks: Record<
  StrategyId,
  {
    faithfulness: number;
    answerRelevancy: number;
    contextPrecision: number;
    contextRecall: number;
  }
> = {
  bm25: {
    faithfulness: 0.4414,
    answerRelevancy: 0.293,
    contextPrecision: 0.3601,
    contextRecall: 0.5064,
  },
  hybrid: {
    faithfulness: 0.7878,
    answerRelevancy: 0.5514,
    contextPrecision: 0.5729,
    contextRecall: 0.7311,
  },
  hybrid_rrf: {
    faithfulness: 0.8558,
    answerRelevancy: 0.5746,
    contextPrecision: 0.7957,
    contextRecall: 0.7965,
  },
  hyde: {
    faithfulness: 0.8071,
    answerRelevancy: 0.4967,
    contextPrecision: 0.8045,
    contextRecall: 0.6321,
  },
  cross_encoder: {
    faithfulness: 0.7646,
    answerRelevancy: 0.6121,
    contextPrecision: 0.8237,
    contextRecall: 0.7061,
  },
  mmr: {
    faithfulness: 0.7711,
    answerRelevancy: 0.4924,
    contextPrecision: 0.8029,
    contextRecall: 0.5951,
  },
  semantic: {
    faithfulness: 0.809,
    answerRelevancy: 0.611,
    contextPrecision: 0.8301,
    contextRecall: 0.6285,
  },
};
