# RAG Lab

RAG Lab is a fullstack research workspace for the Vietnamese RAG ablation project that originally lived in seven notebooks. The backend is a Python package with a `src/` layout, the API is built with FastAPI, long jobs run through Redis and RQ, and the UI is a Next.js workspace for query, compare, job tracking, and evaluation history.

## What is included

- `src/raglab` contains the reusable backend package
- `apps/api` exposes the FastAPI app
- `apps/web` contains the Next.js App Router interface
- `apps/worker` starts the Redis worker process
- `data` stores raw files, testsets, and built indexes
- `artifacts` stores evaluation outputs and logs
- `notebooks_legacy` preserves the original notebooks as reference

## Supported strategies

- `bm25`
- `hybrid`
- `hybrid_rrf`
- `hyde`
- `cross_encoder`
- `mmr`
- `semantic`

`hybrid_rrf` is the default strategy in the API and the UI.

## Repository layout

```text
.
├── alembic
├── apps
│   ├── api
│   ├── web
│   └── worker
├── artifacts
├── data
├── infra
│   └── docker
├── notebooks_legacy
├── src
│   └── raglab
└── tests
```

## Environment

1. Copy `.env.example` to `.env`
2. Fill `OPENAI_API_KEY`
3. Adjust `NEXT_PUBLIC_API_BASE_URL` if the web app will talk to a non default API host

Important variables:

- `OPENAI_MODEL`
- `OPENAI_EMBEDDING_MODEL`
- `RERANKER_MODEL`
- `REDIS_URL`
- `DATABASE_URL`
- `DATA_ROOT`
- `ARTIFACT_ROOT`
- `CORS_ORIGINS`

## Local development

### Backend setup

Create a Python 3.11 environment and install the package in editable mode.

```bash
pip install -e ".[dev]"
```

Start the API:

```bash
npm run api:dev
```

Start the worker:

```bash
npm run worker:dev
```

You can also start the worker through the CLI:

```bash
python -m raglab.cli jobs worker
```

### Frontend setup

Install web dependencies:

```bash
cd apps/web
npm install
```

Run the web app:

```bash
npm run dev
```

### Docker Compose

Build and run everything together:

```bash
npm run compose:up
```

Shut it down:

```bash
npm run compose:down
```

Services:

- Web UI at `http://localhost:3000`
- API at `http://localhost:8000`
- Redis at `localhost:6379`

## Data bootstrap and indexing

Bootstrap the original corpus zip and testset from Google Drive:

```bash
python -m raglab.cli data bootstrap
```

Or use the root helper:

```bash
npm run rag:data
```

Build indexes:

```bash
python -m raglab.cli index build baseline_recursive
python -m raglab.cli index build semantic
python -m raglab.cli index build all
```

Root helper:

```bash
npm run rag:index
```

Generated layout:

- `data/raw/RAG_DATA`
- `data/testsets/testset.json`
- `data/indexes/baseline_recursive`
- `data/indexes/semantic`
- `artifacts/evaluations`
- `artifacts/logs`

## Evaluation

Run an evaluation directly from the CLI:

```bash
python -m raglab.cli evaluate hybrid_rrf
python -m raglab.cli evaluate semantic --sample-size 20
```

Root helper:

```bash
npm run rag:evaluate
```

Evaluation outputs are written to timestamped folders under `artifacts/evaluations`. Each run writes:

- `summary.json`
- `rows.csv`
- `predictions.json`
- `report.pdf`

The API also serves these files under `/artifacts/...`, which lets the web UI open report links directly.

## API surface

Current routes:

- `GET /health`
- `GET /api/v1/strategies`
- `GET /api/v1/datasets/status`
- `POST /api/v1/query`
- `POST /api/v1/compare`
- `GET /api/v1/jobs`
- `POST /api/v1/jobs/index`
- `POST /api/v1/jobs/evaluate`
- `GET /api/v1/jobs/{id}`
- `GET /api/v1/evaluations`
- `GET /api/v1/evaluations/{id}`

## Web workspace

The Next.js interface exposes four views:

- Query one strategy
- Compare multiple strategies on the same prompt
- Track indexing and evaluation jobs
- Browse saved evaluations and open artifact links

The left rail shows strategy selection and dataset readiness, the center panel runs query and compare actions, and the right inspector shows contexts, debug payload summaries, job detail, or evaluation metrics depending on the current mode.

## Checks and tests

Python checks:

```bash
npm run py:lint
npm run py:typecheck
npm run py:test
```

Web checks:

```bash
npm run web:lint
npm run web:typecheck
npm run web:test
npm run web:e2e
```

## Notes

- `cross_encoder` downloads a reranker model and is heavier than the other strategies
- `semantic` uses a separate corpus profile and must have its own index built
- Query and compare are single turn in this version
- Jobs use polling rather than streaming
- The legacy notebooks are preserved for reproducibility and reference only
