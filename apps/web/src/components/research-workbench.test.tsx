import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { QueryProvider } from "@/components/providers/query-provider";
import { ResearchWorkbench } from "@/components/research-workbench";

const strategies = [
  {
    id: "hybrid_rrf",
    chunk_profile: "baseline_recursive",
    title: "Hybrid RRF",
    description: "Fuse vector and BM25 ranks with reciprocal rank fusion.",
  },
  {
    id: "semantic",
    chunk_profile: "semantic",
    title: "Semantic",
    description: "Semantic chunked corpus with vector retrieval.",
  },
  {
    id: "cross_encoder",
    chunk_profile: "baseline_recursive",
    title: "Cross encoder reranker",
    description: "Retrieve vector candidates then rerank them with Qwen reranker.",
  },
] as const;

const datasetStatus = [
  {
    name: "baseline_manifest",
    path: "data/indexes/baseline_recursive/manifest.json",
    exists: true,
    details: {},
    updated_at: "2026-04-21T10:00:00Z",
  },
  {
    name: "semantic_manifest",
    path: "data/indexes/semantic/manifest.json",
    exists: true,
    details: {},
    updated_at: "2026-04-21T10:05:00Z",
  },
];

const evaluations = [
  {
    id: 91,
    strategy: "hybrid_rrf",
    dataset_name: "testset.json",
    sample_size: 52,
    metrics: {
      faithfulness: 0.8558,
      answer_relevancy: 0.5746,
      context_precision: 0.7957,
      context_recall: 0.7965,
    },
    artifact_paths: {
      report_pdf: "artifacts/evaluations/report.pdf",
    },
    artifact_urls: {
      report_pdf: "/artifacts/evaluations/report.pdf",
    },
    created_at: "2026-04-21T12:00:00Z",
  },
];

function createJsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json",
    },
  });
}

function createFetchMock(options?: { queryError?: string }) {
  let jobs = [
    {
      id: 202,
      kind: "evaluate",
      status: "running",
      params: {
        strategy: "semantic",
      },
      progress: {
        message: "Scoring 32 of 52 prompts",
      },
      artifact_path: null,
      artifact_url: null,
      error: null,
      started_at: "2026-04-21T11:00:00Z",
      finished_at: null,
      created_at: "2026-04-21T11:00:00Z",
      updated_at: "2026-04-21T11:04:00Z",
    },
  ];

  return vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;

    if (url.endsWith("/api/v1/strategies")) {
      return createJsonResponse(strategies);
    }
    if (url.endsWith("/api/v1/datasets/status")) {
      return createJsonResponse(datasetStatus);
    }
    if (url.endsWith("/api/v1/jobs") && (!init?.method || init.method === "GET")) {
      return createJsonResponse(jobs);
    }
    if (url.endsWith("/api/v1/evaluations")) {
      return createJsonResponse(evaluations);
    }
    if (url.endsWith("/api/v1/query")) {
      if (options?.queryError) {
        return createJsonResponse({ detail: options.queryError }, 409);
      }
      return createJsonResponse({
        question: "Điều kiện có hiệu lực là gì",
        strategy: "hybrid_rrf",
        answer: "Đây là câu trả lời từ API cho strategy Hybrid RRF.",
        contexts: [
          "Ngữ cảnh đầu tiên về năng lực và sự tự nguyện.",
          "Ngữ cảnh thứ hai về hình thức bắt buộc.",
        ],
        debug: {
          fused_ranked: [
            {
              rank: 1,
              source: "rrf",
            },
          ],
        },
      });
    }
    if (url.endsWith("/api/v1/compare")) {
      return createJsonResponse({
        question: "Điều kiện có hiệu lực là gì",
        items: [
          {
            question: "Điều kiện có hiệu lực là gì",
            strategy: "hybrid_rrf",
            answer: "Answer from hybrid rr f",
            contexts: ["Hybrid context"],
            debug: { fused_ranked: [{ rank: 1, source: "rrf" }] },
          },
          {
            question: "Điều kiện có hiệu lực là gì",
            strategy: "semantic",
            answer: "Answer from semantic",
            contexts: ["Semantic context"],
            debug: { vector_ranked: [{ rank: 1, source: "vector" }] },
          },
        ],
      });
    }
    if (url.endsWith("/api/v1/jobs/evaluate")) {
      jobs = [
        {
          id: 203,
          kind: "evaluate",
          status: "pending",
          params: {
            strategy: "hybrid_rrf",
          },
          progress: {
            message: "Queued",
          },
          artifact_path: null,
          artifact_url: null,
          error: null,
          started_at: "2026-04-21T12:05:00Z",
          finished_at: null,
          created_at: "2026-04-21T12:05:00Z",
          updated_at: "2026-04-21T12:05:00Z",
        },
        ...jobs,
      ];
      return createJsonResponse(jobs[0]);
    }

    return createJsonResponse({ detail: `Unhandled request for ${url}` }, 404);
  });
}

describe("ResearchWorkbench", () => {
  beforeEach(() => {
    vi.stubGlobal("fetch", createFetchMock());
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("loads API data and runs query and compare flows", async () => {
    render(
      <QueryProvider>
        <ResearchWorkbench />
      </QueryProvider>,
    );

    await screen.findByText("Fuse vector and BM25 ranks with reciprocal rank fusion.");

    await userEvent.click(screen.getByRole("button", { name: "Run selected strategy" }));

    expect(await screen.findByText("Đây là câu trả lời từ API cho strategy Hybrid RRF.")).toBeInTheDocument();
    expect(screen.getByText("Ngữ cảnh đầu tiên về năng lực và sự tự nguyện.")).toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "Compare" }));
    await userEvent.click(screen.getByRole("button", { name: "Compare selected set" }));

    expect(await screen.findByText("Answer from semantic")).toBeInTheDocument();
    expect(screen.getByText("Answer from hybrid rr f")).toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "Evaluations" }));
    expect(await screen.findByText("testset.json")).toBeInTheDocument();
  });

  it("creates a new evaluation job from the jobs view", async () => {
    render(
      <QueryProvider>
        <ResearchWorkbench />
      </QueryProvider>,
    );

    await screen.findByText("Fuse vector and BM25 ranks with reciprocal rank fusion.");
    await userEvent.click(screen.getByRole("button", { name: "Jobs" }));
    await userEvent.click(screen.getByRole("button", { name: "Evaluate Hybrid RRF" }));

    expect(await screen.findByText("Evaluation for semantic")).toBeInTheDocument();
    expect(await screen.findByText("Evaluation for hybrid_rrf")).toBeInTheDocument();
  });

  it("surfaces API errors from the query endpoint", async () => {
    vi.stubGlobal("fetch", createFetchMock({ queryError: "Index for profile baseline_recursive has not been built" }));

    render(
      <QueryProvider>
        <ResearchWorkbench />
      </QueryProvider>,
    );

    await screen.findByText("Fuse vector and BM25 ranks with reciprocal rank fusion.");
    await userEvent.click(screen.getByRole("button", { name: "Run selected strategy" }));

    await waitFor(() => {
      expect(
        screen.getByText("Index for profile baseline_recursive has not been built"),
      ).toBeInTheDocument();
    });
  });
});
