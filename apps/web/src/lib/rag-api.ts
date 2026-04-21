const apiBaseUrl = (process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:8000").replace(/\/$/, "");

export type StrategyId =
  | "bm25"
  | "hybrid"
  | "hybrid_rrf"
  | "hyde"
  | "cross_encoder"
  | "mmr"
  | "semantic";

export type ChunkProfile = "baseline_recursive" | "semantic";
export type JobStatus = "pending" | "running" | "succeeded" | "failed";
export type JobKind = "index" | "evaluate";

export interface StrategyDescriptor {
  id: StrategyId;
  chunk_profile: ChunkProfile;
  title: string;
  description: string;
}

export interface DatasetStatus {
  name: string;
  path: string;
  exists: boolean;
  details: Record<string, unknown>;
  updated_at: string;
}

export interface QueryResponse {
  question: string;
  strategy: StrategyId;
  answer: string;
  contexts: string[];
  debug: Record<string, unknown>;
}

export interface CompareResponse {
  question: string;
  items: QueryResponse[];
}

export interface JobRecord {
  id: number;
  kind: JobKind;
  status: JobStatus;
  params: Record<string, unknown>;
  progress: Record<string, unknown>;
  artifact_path: string | null;
  artifact_url: string | null;
  error: string | null;
  started_at: string;
  finished_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface EvaluationRecord {
  id: number;
  strategy: StrategyId;
  dataset_name: string;
  sample_size: number | null;
  metrics: Record<string, number>;
  artifact_paths: Record<string, string>;
  artifact_urls: Record<string, string>;
  created_at: string;
}

export function resolveApiUrl(path: string) {
  if (path.startsWith("http://") || path.startsWith("https://")) {
    return path;
  }

  return `${apiBaseUrl}${path.startsWith("/") ? path : `/${path}`}`;
}

interface ApiErrorPayload {
  detail?: string;
  message?: string;
}

async function apiFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${apiBaseUrl}${path}`, {
    cache: "no-store",
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...(init?.headers ?? {}),
    },
  });

  if (!response.ok) {
    const payload = (await response.json().catch(() => null)) as ApiErrorPayload | null;
    throw new Error(payload?.detail ?? payload?.message ?? `Request failed with status ${response.status}`);
  }

  if (response.status === 204) {
    return undefined as T;
  }

  return (await response.json()) as T;
}

export function fetchStrategies() {
  return apiFetch<StrategyDescriptor[]>("/api/v1/strategies");
}

export function fetchDatasetStatus() {
  return apiFetch<DatasetStatus[]>("/api/v1/datasets/status");
}

export function runStrategyQuery(payload: {
  question: string;
  strategy: StrategyId;
  top_k?: number;
  include_contexts?: boolean;
}) {
  return apiFetch<QueryResponse>("/api/v1/query", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function runCompareQuery(payload: {
  question: string;
  strategies: StrategyId[];
  top_k?: number;
}) {
  return apiFetch<CompareResponse>("/api/v1/compare", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function fetchJobs() {
  return apiFetch<JobRecord[]>("/api/v1/jobs");
}

export function createIndexJob(payload: { profile: ChunkProfile | "all"; force?: boolean }) {
  return apiFetch<JobRecord>("/api/v1/jobs/index", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function createEvaluationJob(payload: { strategy: StrategyId; sample_size?: number | null }) {
  return apiFetch<JobRecord>("/api/v1/jobs/evaluate", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function fetchEvaluations() {
  return apiFetch<EvaluationRecord[]>("/api/v1/evaluations");
}
