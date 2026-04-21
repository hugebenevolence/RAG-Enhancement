import { expect, test, type Page } from "@playwright/test";

async function installApiMocks(page: Page) {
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

  await page.route("http://127.0.0.1:8000/api/v1/**", async (route) => {
    const url = route.request().url();
    const method = route.request().method();

    if (url.endsWith("/api/v1/strategies")) {
      await route.fulfill({
        json: [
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
        ],
      });
      return;
    }

    if (url.endsWith("/api/v1/datasets/status")) {
      await route.fulfill({
        json: [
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
        ],
      });
      return;
    }

    if (url.endsWith("/api/v1/jobs") && method === "GET") {
      await route.fulfill({ json: jobs });
      return;
    }

    if (url.endsWith("/api/v1/evaluations")) {
      await route.fulfill({
        json: [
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
        ],
      });
      return;
    }

    if (url.endsWith("/api/v1/query")) {
      await route.fulfill({
        json: {
          question: "Điều kiện có hiệu lực là gì",
          strategy: "hybrid_rrf",
          answer: "Đây là câu trả lời smoke test cho Hybrid RRF.",
          contexts: ["Ngữ cảnh smoke test 1", "Ngữ cảnh smoke test 2"],
          debug: {
            fused_ranked: [{ rank: 1, source: "rrf" }],
          },
        },
      });
      return;
    }

    if (url.endsWith("/api/v1/compare")) {
      await route.fulfill({
        json: {
          question: "Điều kiện có hiệu lực là gì",
          items: [
            {
              question: "Điều kiện có hiệu lực là gì",
              strategy: "hybrid_rrf",
              answer: "Desktop compare answer from hybrid",
              contexts: ["Hybrid context"],
              debug: { fused_ranked: [{ rank: 1, source: "rrf" }] },
            },
            {
              question: "Điều kiện có hiệu lực là gì",
              strategy: "semantic",
              answer: "Desktop compare answer from semantic",
              contexts: ["Semantic context"],
              debug: { vector_ranked: [{ rank: 1, source: "vector" }] },
            },
          ],
        },
      });
      return;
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
      await route.fulfill({ json: jobs[0] });
      return;
    }

    await route.fulfill({
      status: 404,
      json: {
        detail: `Unhandled route ${url}`,
      },
    });
  });
}

test.beforeEach(async ({ page }) => {
  await installApiMocks(page);
});

test("desktop smoke covers query compare and evaluations", async ({ page }) => {
  await page.goto("/");

  await expect(page.getByText("Research workspace for Vietnamese RAG strategy testing")).toBeVisible();
  await page.getByRole("button", { name: "Run selected strategy" }).click();
  await expect(page.getByText("Đây là câu trả lời smoke test cho Hybrid RRF.")).toBeVisible();

  await page.getByRole("button", { name: "Compare", exact: true }).click();
  await page.getByRole("button", { name: "Compare selected set" }).click();
  await expect(page.getByText("Desktop compare answer from semantic")).toBeVisible();

  await page.getByRole("button", { name: "Evaluations" }).click();
  await expect(page.getByText("testset.json")).toBeVisible();
});

test("mobile smoke keeps actions accessible", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");

  await expect(page.getByRole("button", { name: "Run selected strategy" })).toBeVisible();
  await page.getByRole("button", { name: "Jobs" }).click();
  await expect(page.getByRole("button", { name: "Build all" })).toBeVisible();
});
