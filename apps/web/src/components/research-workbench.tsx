"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useDeferredValue, useState, useTransition } from "react";
import {
  ArrowRight,
  Bot,
  Braces,
  Clock3,
  Database,
  FileSearch,
  Files,
  Gauge,
  Layers2,
  SearchCode,
  Sparkles,
} from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import {
  Field,
  FieldDescription,
  FieldGroup,
  FieldLabel,
  FieldSet,
  FieldTitle,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import {
  createEvaluationJob,
  createIndexJob,
  fetchDatasetStatus,
  fetchEvaluations,
  fetchJobs,
  fetchStrategies,
  resolveApiUrl,
  runCompareQuery,
  runStrategyQuery,
  type ChunkProfile,
  type EvaluationRecord,
  type JobRecord,
  type QueryResponse,
  type StrategyDescriptor,
  type StrategyId,
} from "@/lib/rag-api";
import { defaultCompareSelection, notebookBenchmarks, strategyLabels } from "@/lib/strategy-benchmarks";
import { cn } from "@/lib/utils";

const modeOptions = [
  { id: "query", label: "Query", icon: SearchCode },
  { id: "compare", label: "Compare", icon: Layers2 },
  { id: "jobs", label: "Jobs", icon: Database },
  { id: "evaluations", label: "Evaluations", icon: FileSearch },
] as const;

const initialQuestion =
  "Điều kiện để một hợp đồng dân sự có hiệu lực là gì và khi nào yếu tố hình thức trở thành điều kiện bắt buộc?";

type ModeId = (typeof modeOptions)[number]["id"];

type MetricSet = {
  faithfulness: number;
  answerRelevancy: number;
  contextPrecision: number;
  contextRecall: number;
};

export function ResearchWorkbench() {
  const queryClient = useQueryClient();
  const [mode, setMode] = useState<ModeId>("query");
  const [selectedStrategy, setSelectedStrategy] = useState<StrategyId>("hybrid_rrf");
  const [question, setQuestion] = useState(initialQuestion);
  const [searchTerm, setSearchTerm] = useState("");
  const [activeContextIndex, setActiveContextIndex] = useState(0);
  const [selectedJobId, setSelectedJobId] = useState<number | null>(null);
  const [selectedEvaluationId, setSelectedEvaluationId] = useState<number | null>(null);
  const [compareSelection, setCompareSelection] = useState<StrategyId[]>(defaultCompareSelection);
  const [lastQueryResult, setLastQueryResult] = useState<QueryResponse | null>(null);
  const [lastCompareItems, setLastCompareItems] = useState<QueryResponse[]>([]);
  const [surfaceError, setSurfaceError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const deferredQuestion = useDeferredValue(question);
  const deferredSearch = useDeferredValue(searchTerm);

  const strategiesQuery = useQuery({
    queryKey: ["strategies"],
    queryFn: fetchStrategies,
  });
  const datasetStatusQuery = useQuery({
    queryKey: ["datasets", "status"],
    queryFn: fetchDatasetStatus,
    refetchInterval: 15_000,
  });
  const jobsQuery = useQuery({
    queryKey: ["jobs"],
    queryFn: fetchJobs,
    refetchInterval: 4_000,
  });
  const evaluationsQuery = useQuery({
    queryKey: ["evaluations"],
    queryFn: fetchEvaluations,
    refetchInterval: 8_000,
  });

  const queryMutation = useMutation({
    mutationFn: runStrategyQuery,
    onSuccess: (data) => {
      setLastQueryResult(data);
      setSurfaceError(null);
      setActiveContextIndex(0);
    },
    onError: (error: Error) => {
      setSurfaceError(error.message);
    },
  });

  const compareMutation = useMutation({
    mutationFn: runCompareQuery,
    onSuccess: (data) => {
      setLastCompareItems(data.items);
      setSurfaceError(null);
      setActiveContextIndex(0);
    },
    onError: (error: Error) => {
      setSurfaceError(error.message);
    },
  });

  const indexJobMutation = useMutation({
    mutationFn: createIndexJob,
    onSuccess: async (job) => {
      setSelectedJobId(job.id);
      setMode("jobs");
      setSurfaceError(null);
      await queryClient.invalidateQueries({ queryKey: ["jobs"] });
      await queryClient.invalidateQueries({ queryKey: ["datasets", "status"] });
    },
    onError: (error: Error) => {
      setSurfaceError(error.message);
    },
  });

  const evaluationJobMutation = useMutation({
    mutationFn: createEvaluationJob,
    onSuccess: async (job) => {
      setSelectedJobId(job.id);
      setMode("jobs");
      setSurfaceError(null);
      await queryClient.invalidateQueries({ queryKey: ["jobs"] });
      await queryClient.invalidateQueries({ queryKey: ["evaluations"] });
    },
    onError: (error: Error) => {
      setSurfaceError(error.message);
    },
  });

  const strategies = strategiesQuery.data ?? [];
  const jobs = jobsQuery.data ?? [];
  const evaluations = evaluationsQuery.data ?? [];
  const datasetStatus = datasetStatusQuery.data ?? [];

  const effectiveSelectedStrategy =
    strategies.find((item) => item.id === selectedStrategy)?.id ?? strategies[0]?.id ?? selectedStrategy;
  const effectiveCompareSelection = normalizeCompareSelection(compareSelection, strategies);
  const selectedDescriptor =
    strategies.find((item) => item.id === effectiveSelectedStrategy) ?? strategies[0] ?? null;
  const selectedJob = jobs.find((item) => item.id === selectedJobId) ?? jobs[0] ?? null;
  const selectedEvaluation =
    evaluations.find((item) => item.id === selectedEvaluationId) ?? evaluations[0] ?? null;
  const activeJobId = selectedJob?.id ?? null;
  const activeEvaluationId = selectedEvaluation?.id ?? null;
  const activeQueryResult = getActiveQueryResult(lastQueryResult, effectiveSelectedStrategy);
  const activeCompareResult = getActiveCompareResult(lastCompareItems, effectiveSelectedStrategy);

  const activeContexts =
    mode === "compare" ? activeCompareResult?.contexts ?? [] : activeQueryResult?.contexts ?? [];
  const debugEntries = summarizeDebugEntries(
    mode === "compare" ? activeCompareResult?.debug ?? {} : activeQueryResult?.debug ?? {},
  );

  const activeContextSlot = Math.min(activeContextIndex, Math.max(activeContexts.length - 1, 0));

  const filteredJobs = jobs.filter((item) =>
    `${item.kind} ${item.status} ${describeJob(item)}`.toLowerCase().includes(deferredSearch.toLowerCase()),
  );
  const filteredEvaluations = evaluations.filter((item) =>
    `${item.strategy} ${item.dataset_name} ${item.created_at}`.toLowerCase().includes(deferredSearch.toLowerCase()),
  );
  const compareDescriptors = effectiveCompareSelection
    .map((strategyId) => strategies.find((item) => item.id === strategyId))
    .filter((item): item is StrategyDescriptor => item !== undefined);

  const pageError =
    surfaceError ??
    strategiesQuery.error?.message ??
    datasetStatusQuery.error?.message ??
    jobsQuery.error?.message ??
    evaluationsQuery.error?.message ??
    null;
  const selectedMetrics = resolveMetrics(effectiveSelectedStrategy, evaluations);
  const hasUsableIndexes = datasetStatus.some(
    (item) => item.name.endsWith("_manifest") && item.exists,
  );
  const busy =
    isPending ||
    queryMutation.isPending ||
    compareMutation.isPending ||
    indexJobMutation.isPending ||
    evaluationJobMutation.isPending;

  return (
    <div className="min-h-screen bg-background text-foreground">
      <div className="relative overflow-hidden">
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top_left,rgba(14,116,144,0.12),transparent_32%),radial-gradient(circle_at_bottom_right,rgba(245,158,11,0.12),transparent_28%)]" />
        <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-primary/35 to-transparent" />

        <main className="relative mx-auto flex min-h-screen w-full max-w-[1700px] flex-col px-4 py-4 sm:px-6 lg:px-8">
          <header className="flex flex-col gap-4 border border-border/70 bg-background/80 px-4 py-4 backdrop-blur md:flex-row md:items-end md:justify-between">
            <div className="max-w-3xl flex-col gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="secondary">RAG Lab</Badge>
                <Badge variant="outline">FastAPI and Next.js on one workspace</Badge>
                <Badge variant="outline">Redis worker for indexing and evaluation</Badge>
              </div>
              <h1 className="mt-2 font-heading text-3xl font-semibold tracking-tight text-foreground md:text-4xl">
                Research workspace for Vietnamese RAG strategy testing
              </h1>
              <p className="mt-2 max-w-2xl text-sm leading-6 text-muted-foreground md:text-base">
                Tổ chức query, compare, jobs và evaluation history trong cùng một nơi thay cho bảy
                notebook tách rời.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3 text-sm text-muted-foreground">
              <div className="flex items-center gap-2">
                <Gauge className="size-4 text-primary" />
                <span>Historical best overall</span>
                <span className="font-medium text-foreground">Hybrid RRF</span>
              </div>
              <div className="flex items-center gap-2">
                <Clock3 className="size-4 text-primary" />
                <span>Evaluation records</span>
                <span className="font-medium text-foreground">{evaluations.length}</span>
              </div>
            </div>
          </header>

          <div className="mt-4 grid flex-1 gap-4 lg:grid-cols-[280px,minmax(0,1fr),320px]">
            <aside className="flex flex-col border border-border/70 bg-background/80 backdrop-blur">
              <section className="px-4 py-4">
                <p className="text-xs font-medium uppercase tracking-[0.28em] text-muted-foreground">
                  View
                </p>
                <div className="mt-3 flex flex-col gap-2">
                  {modeOptions.map((option) => {
                    const Icon = option.icon;
                    const active = mode === option.id;
                    return (
                      <Button
                        key={option.id}
                        variant={active ? "default" : "outline"}
                        className="justify-between"
                        onClick={() =>
                          startTransition(() => {
                            setMode(option.id);
                            setActiveContextIndex(0);
                            setSurfaceError(null);
                          })
                        }
                      >
                        <span className="inline-flex items-center gap-2">
                          <Icon data-icon="inline-start" />
                          {option.label}
                        </span>
                        <ArrowRight className={cn("size-4 transition-transform", active && "translate-x-0.5")} />
                      </Button>
                    );
                  })}
                </div>
              </section>

              <Separator />

              <section className="flex-1 px-4 py-4">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-medium uppercase tracking-[0.28em] text-muted-foreground">
                    Strategies
                  </p>
                  <span className="font-mono text-xs text-muted-foreground">{strategies.length || 7} total</span>
                </div>
                <div className="mt-3 flex flex-col gap-2">
                  {strategiesQuery.isLoading && !strategies.length ? (
                    <>
                      <Skeleton className="h-28 w-full" />
                      <Skeleton className="h-28 w-full" />
                      <Skeleton className="h-28 w-full" />
                    </>
                  ) : strategies.length ? (
                    strategies.map((strategy) => {
                      const active = effectiveSelectedStrategy === strategy.id;
                      const metrics = resolveMetrics(strategy.id, evaluations);
                      return (
                        <button
                          key={strategy.id}
                          className={cn(
                            "flex flex-col gap-2 border px-3 py-3 text-left transition-colors",
                            active
                              ? "border-primary bg-primary/8"
                              : "border-border/70 bg-transparent hover:border-primary/50 hover:bg-muted/70",
                          )}
                          onClick={() =>
                            startTransition(() => {
                              setSelectedStrategy(strategy.id);
                              setActiveContextIndex(0);
                              setSurfaceError(null);
                            })
                          }
                          type="button"
                        >
                          <div className="flex items-start justify-between gap-3">
                            <div>
                              <p className="font-medium text-foreground">{strategy.title}</p>
                              <p className="mt-1 text-xs leading-5 text-muted-foreground">
                                {strategy.description}
                              </p>
                            </div>
                            <Badge variant={active ? "default" : "secondary"}>{strategy.chunk_profile}</Badge>
                          </div>
                          <div className="grid grid-cols-2 gap-2 font-mono text-[11px] text-muted-foreground">
                            <span>F {metrics.faithfulness.toFixed(3)}</span>
                            <span>A {metrics.answerRelevancy.toFixed(3)}</span>
                            <span>P {metrics.contextPrecision.toFixed(3)}</span>
                            <span>R {metrics.contextRecall.toFixed(3)}</span>
                          </div>
                        </button>
                      );
                    })
                  ) : (
                    <Empty className="border border-border/70 bg-muted/20">
                      <EmptyHeader>
                        <EmptyMedia variant="icon">
                          <Database className="size-5" />
                        </EmptyMedia>
                        <EmptyTitle>No API strategy list</EmptyTitle>
                        <EmptyDescription>
                          Kiểm tra backend ở `NEXT_PUBLIC_API_BASE_URL` rồi refresh lại workspace.
                        </EmptyDescription>
                      </EmptyHeader>
                    </Empty>
                  )}
                </div>
              </section>

              <Separator />

              <section className="px-4 py-4">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-medium uppercase tracking-[0.28em] text-muted-foreground">
                    Dataset status
                  </p>
                  <span className="font-mono text-xs text-muted-foreground">{datasetStatus.length}</span>
                </div>
                <div className="mt-3 flex flex-col gap-2">
                  {datasetStatusQuery.isLoading && !datasetStatus.length ? (
                    <>
                      <Skeleton className="h-12 w-full" />
                      <Skeleton className="h-12 w-full" />
                    </>
                  ) : (
                    datasetStatus.map((item) => (
                      <div key={item.name} className="border border-border/70 px-3 py-3">
                        <div className="flex items-center justify-between gap-3">
                          <p className="font-mono text-xs text-foreground">{item.name}</p>
                          <Badge variant={item.exists ? "secondary" : "outline"}>
                            {item.exists ? "ready" : "missing"}
                          </Badge>
                        </div>
                        <p className="mt-2 text-xs leading-5 text-muted-foreground">{item.path}</p>
                      </div>
                    ))
                  )}
                </div>
              </section>
            </aside>

            <section className="flex min-h-[70vh] flex-col border border-border/70 bg-background/86 backdrop-blur">
              <div className="border-b border-border/70 px-4 py-4">
                <FieldSet>
                  <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
                    <div>
                      <FieldTitle className="font-heading text-xl tracking-tight text-foreground">
                        Active prompt
                      </FieldTitle>
                      <FieldDescription>
                        Query đơn gọi một strategy. Compare gọi đồng thời nhiều strategy trên cùng một
                        câu hỏi.
                      </FieldDescription>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant="outline">{selectedDescriptor?.chunk_profile ?? "awaiting api"}</Badge>
                      <Badge variant="outline">
                        {hasUsableIndexes ? "Indexes available" : "Indexes not built yet"}
                      </Badge>
                    </div>
                  </div>
                  <FieldGroup className="mt-4">
                    <Field>
                      <FieldLabel htmlFor="research-question">Question</FieldLabel>
                      <Textarea
                        id="research-question"
                        value={question}
                        onChange={(event) => setQuestion(event.target.value)}
                        className="min-h-28 resize-none"
                      />
                      <FieldDescription>
                        Prompt preview follows the deferred value so rapid edits do not reflow the main
                        stage.
                      </FieldDescription>
                    </Field>
                  </FieldGroup>
                  <div className="mt-4 flex flex-wrap items-center gap-2">
                    <Button
                      onClick={() => {
                        startTransition(() => {
                          setMode("query");
                          setSurfaceError(null);
                        });
                        queryMutation.mutate({
                          question,
                          strategy: effectiveSelectedStrategy,
                          include_contexts: true,
                        });
                      }}
                      disabled={!question.trim() || !selectedDescriptor || queryMutation.isPending}
                    >
                      Run selected strategy
                    </Button>
                    <Button
                      variant="outline"
                      onClick={() => {
                        startTransition(() => {
                          setMode("compare");
                          setSurfaceError(null);
                        });
                        compareMutation.mutate({
                          question,
                          strategies: effectiveCompareSelection,
                        });
                      }}
                      disabled={
                        !question.trim() || effectiveCompareSelection.length < 2 || compareMutation.isPending
                      }
                    >
                      Compare selected set
                    </Button>
                    <Button
                      variant="outline"
                      onClick={() =>
                        indexJobMutation.mutate({
                          profile: "all",
                          force: false,
                        })
                      }
                      disabled={indexJobMutation.isPending}
                    >
                      Build both indexes
                    </Button>
                    <Button
                      variant="outline"
                      onClick={() =>
                        evaluationJobMutation.mutate({
                          strategy: effectiveSelectedStrategy,
                          sample_size: null,
                        })
                      }
                      disabled={!selectedDescriptor || evaluationJobMutation.isPending}
                    >
                      Evaluate current strategy
                    </Button>
                  </div>
                </FieldSet>
              </div>

              <div className="flex-1 overflow-hidden px-4 py-4">
                {pageError ? (
                  <div className="mb-4 border border-destructive/40 bg-destructive/8 px-4 py-3 text-sm text-foreground">
                    {pageError}
                  </div>
                ) : null}

                {busy && (mode === "query" || mode === "compare") ? (
                  <div className="flex flex-col gap-3">
                    <Skeleton className="h-16 w-full" />
                    <Skeleton className="h-32 w-full" />
                    <Skeleton className="h-24 w-3/4" />
                  </div>
                ) : mode === "query" ? (
                  activeQueryResult ? (
                    <div className="flex h-full flex-col gap-6">
                      <section className="flex flex-wrap items-center gap-2">
                        <Badge>{selectedDescriptor?.title ?? strategyLabels[effectiveSelectedStrategy]}</Badge>
                        <Badge variant="outline">Faithfulness {selectedMetrics.faithfulness.toFixed(3)}</Badge>
                        <Badge variant="outline">
                          Context precision {selectedMetrics.contextPrecision.toFixed(3)}
                        </Badge>
                      </section>

                      <section className="space-y-3">
                        <p className="text-xs font-medium uppercase tracking-[0.28em] text-muted-foreground">
                          Deferred prompt preview
                        </p>
                        <div className="border border-border/70 bg-muted/30 px-4 py-4">
                          <p className="text-sm leading-7 text-foreground">{deferredQuestion}</p>
                        </div>
                      </section>

                      <section className="grid flex-1 gap-6 xl:grid-cols-[minmax(0,1fr),220px]">
                        <article className="space-y-4">
                          <div className="space-y-2">
                            <p className="text-xs font-medium uppercase tracking-[0.28em] text-muted-foreground">
                              Answer
                            </p>
                            <div className="border border-border/70 bg-muted/40 px-4 py-4">
                              <p className="text-base leading-8 text-foreground">{activeQueryResult.answer}</p>
                            </div>
                          </div>
                          <div className="space-y-2">
                            <p className="text-xs font-medium uppercase tracking-[0.28em] text-muted-foreground">
                              Retrieval notes
                            </p>
                            <div className="flex flex-col gap-2">
                              {debugEntries.length ? (
                                debugEntries.map((note) => (
                                  <div
                                    key={note}
                                    className="border border-border/70 px-3 py-3 text-sm leading-6 text-muted-foreground"
                                  >
                                    {note}
                                  </div>
                                ))
                              ) : (
                                <div className="border border-border/70 px-3 py-3 text-sm leading-6 text-muted-foreground">
                                  No debug payload returned for this run.
                                </div>
                              )}
                            </div>
                          </div>
                        </article>

                        <aside className="border border-border/70 bg-background">
                          <div className="px-4 py-4">
                            <p className="text-xs font-medium uppercase tracking-[0.28em] text-muted-foreground">
                              Scoreboard
                            </p>
                          </div>
                          <Separator />
                          <div className="flex flex-col gap-3 px-4 py-4 font-mono text-sm">
                            <MetricLine label="Faithfulness" value={selectedMetrics.faithfulness} />
                            <MetricLine label="Answer" value={selectedMetrics.answerRelevancy} />
                            <MetricLine label="Precision" value={selectedMetrics.contextPrecision} />
                            <MetricLine label="Recall" value={selectedMetrics.contextRecall} />
                          </div>
                        </aside>
                      </section>
                    </div>
                  ) : (
                    <Empty className="border border-border/70 bg-muted/20">
                      <EmptyHeader>
                        <EmptyMedia variant="icon">
                          <Bot className="size-5" />
                        </EmptyMedia>
                        <EmptyTitle>No query run yet</EmptyTitle>
                        <EmptyDescription>
                          Chọn strategy rồi chạy query để lấy answer và context thật từ backend.
                        </EmptyDescription>
                      </EmptyHeader>
                      <EmptyContent>
                        <Button
                          onClick={() =>
                            queryMutation.mutate({
                              question,
                              strategy: effectiveSelectedStrategy,
                              include_contexts: true,
                            })
                          }
                          disabled={!selectedDescriptor || queryMutation.isPending}
                        >
                          Run query now
                        </Button>
                      </EmptyContent>
                    </Empty>
                  )
                ) : mode === "compare" ? (
                  lastCompareItems.length ? (
                    <div className="flex h-full flex-col gap-6">
                      <div className="flex flex-wrap items-center gap-2">
                        {strategies.map((strategy) => {
                          const active = effectiveCompareSelection.includes(strategy.id);
                          return (
                            <Button
                              key={strategy.id}
                              variant={active ? "default" : "outline"}
                              size="sm"
                              onClick={() =>
                                startTransition(() => {
                                  if (active && effectiveCompareSelection.length > 2) {
                                    setCompareSelection(
                                      effectiveCompareSelection.filter((item) => item !== strategy.id),
                                    );
                                    return;
                                  }
                                  if (!active) {
                                    setCompareSelection([...effectiveCompareSelection, strategy.id]);
                                  }
                                })
                              }
                            >
                              {strategy.title}
                            </Button>
                          );
                        })}
                      </div>
                      <div className="grid gap-3">
                        {compareDescriptors.map((strategy) => {
                          const result = lastCompareItems.find((item) => item.strategy === strategy.id);
                          if (!result) {
                            return null;
                          }

                          const metrics = resolveMetrics(strategy.id, evaluations);
                          const firstDebug = summarizeDebugEntries(result.debug)[0] ?? "No debug payload returned.";
                          return (
                            <button
                              key={strategy.id}
                              type="button"
                              className={cn(
                                "flex flex-col gap-3 border px-4 py-4 text-left transition-colors hover:border-primary/50 hover:bg-muted/40",
                                effectiveSelectedStrategy === strategy.id && "border-primary bg-primary/8",
                              )}
                              onClick={() => {
                                setSelectedStrategy(strategy.id);
                                setActiveContextIndex(0);
                              }}
                            >
                              <div className="flex flex-wrap items-center gap-2">
                                <Badge>{strategy.title}</Badge>
                                <Badge variant="outline">Answer {metrics.answerRelevancy.toFixed(3)}</Badge>
                                <Badge variant="outline">Recall {metrics.contextRecall.toFixed(3)}</Badge>
                              </div>
                              <p className="text-sm leading-7 text-foreground">{result.answer}</p>
                              <p className="text-xs leading-6 text-muted-foreground">{firstDebug}</p>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  ) : (
                    <Empty className="border border-border/70 bg-muted/20">
                      <EmptyHeader>
                        <EmptyMedia variant="icon">
                          <Layers2 className="size-5" />
                        </EmptyMedia>
                        <EmptyTitle>No comparison yet</EmptyTitle>
                        <EmptyDescription>
                          Chọn ít nhất hai strategy rồi chạy compare để xem answer side by side.
                        </EmptyDescription>
                      </EmptyHeader>
                      <EmptyContent>
                        <Button
                          variant="outline"
                          onClick={() =>
                            compareMutation.mutate({
                              question,
                              strategies: effectiveCompareSelection,
                            })
                          }
                          disabled={effectiveCompareSelection.length < 2 || compareMutation.isPending}
                        >
                          Run comparison
                        </Button>
                      </EmptyContent>
                    </Empty>
                  )
                ) : mode === "jobs" ? (
                  <div className="grid h-full gap-4 xl:grid-cols-[minmax(0,1fr),260px]">
                    <div className="space-y-4">
                      <FieldGroup>
                        <Field>
                          <FieldLabel htmlFor="job-filter">Filter jobs</FieldLabel>
                          <Input
                            id="job-filter"
                            placeholder="Search kind, status, or payload"
                            value={searchTerm}
                            onChange={(event) => setSearchTerm(event.target.value)}
                          />
                        </Field>
                      </FieldGroup>
                      <div className="flex flex-wrap gap-2">
                        <Button
                          variant="outline"
                          onClick={() => triggerIndexBuild(indexJobMutation.mutate, "baseline_recursive")}
                          disabled={indexJobMutation.isPending}
                        >
                          Build baseline
                        </Button>
                        <Button
                          variant="outline"
                          onClick={() => triggerIndexBuild(indexJobMutation.mutate, "semantic")}
                          disabled={indexJobMutation.isPending}
                        >
                          Build semantic
                        </Button>
                        <Button
                          variant="outline"
                          onClick={() => triggerIndexBuild(indexJobMutation.mutate, "all")}
                          disabled={indexJobMutation.isPending}
                        >
                          Build all
                        </Button>
                        <Button
                          onClick={() =>
                            evaluationJobMutation.mutate({
                              strategy: effectiveSelectedStrategy,
                              sample_size: null,
                            })
                          }
                          disabled={evaluationJobMutation.isPending || !selectedDescriptor}
                        >
                          Evaluate {selectedDescriptor?.title ?? strategyLabels[effectiveSelectedStrategy]}
                        </Button>
                      </div>
                      <div className="flex flex-col gap-2">
                        {jobsQuery.isLoading && !jobs.length ? (
                          <>
                            <Skeleton className="h-28 w-full" />
                            <Skeleton className="h-28 w-full" />
                          </>
                        ) : filteredJobs.length ? (
                          filteredJobs.map((job) => (
                            <button
                              key={job.id}
                              className={cn(
                                "border px-4 py-4 text-left transition-colors",
                                activeJobId === job.id
                                  ? "border-primary bg-primary/8"
                                  : "border-border/70 hover:border-primary/50 hover:bg-muted/40",
                              )}
                              onClick={() => setSelectedJobId(job.id)}
                              type="button"
                            >
                              <div className="flex items-start justify-between gap-3">
                                <div>
                                  <p className="font-medium text-foreground">{describeJob(job)}</p>
                                  <p className="mt-1 text-sm text-muted-foreground">
                                    {job.progress.message ? String(job.progress.message) : "Queued"}
                                  </p>
                                </div>
                                <Badge variant={job.status === "succeeded" ? "secondary" : "outline"}>
                                  {job.status}
                                </Badge>
                              </div>
                              <div className="mt-3 h-1.5 bg-muted">
                                <div
                                  className={cn(
                                    "h-full bg-primary transition-all",
                                    job.status === "pending" && "w-1/4",
                                    job.status === "running" && "w-3/4",
                                    job.status === "succeeded" && "w-full",
                                    job.status === "failed" && "w-full bg-destructive",
                                  )}
                                />
                              </div>
                              <p className="mt-2 font-mono text-xs text-muted-foreground">
                                {formatDateTime(job.updated_at)}
                              </p>
                            </button>
                          ))
                        ) : (
                          <Empty className="border border-border/70 bg-muted/20">
                            <EmptyHeader>
                              <EmptyMedia variant="icon">
                                <Database className="size-5" />
                              </EmptyMedia>
                              <EmptyTitle>No jobs yet</EmptyTitle>
                              <EmptyDescription>
                                Queue một job build index hoặc evaluation để bắt đầu theo dõi trạng thái.
                              </EmptyDescription>
                            </EmptyHeader>
                          </Empty>
                        )}
                      </div>
                    </div>
                    <div className="border border-border/70 bg-muted/20 px-4 py-4">
                      <p className="text-xs font-medium uppercase tracking-[0.28em] text-muted-foreground">
                        Queue snapshot
                      </p>
                      {selectedJob ? (
                        <div className="mt-4 flex flex-col gap-3">
                          <MetricText label="Selected job" value={`#${selectedJob.id}`} />
                          <MetricText label="Kind" value={selectedJob.kind} />
                          <MetricText label="Status" value={selectedJob.status} />
                          <MetricText label="Updated" value={formatDateTime(selectedJob.updated_at)} />
                          {selectedJob.error ? <MetricText label="Error" value={selectedJob.error} /> : null}
                        </div>
                      ) : (
                        <div className="mt-4 text-sm text-muted-foreground">No job selected.</div>
                      )}
                    </div>
                  </div>
                ) : filteredEvaluations.length ? (
                  <div className="grid h-full gap-4 xl:grid-cols-[minmax(0,1fr),260px]">
                    <div className="space-y-4">
                      <FieldGroup>
                        <Field>
                          <FieldLabel htmlFor="evaluation-filter">Filter evaluations</FieldLabel>
                          <Input
                            id="evaluation-filter"
                            placeholder="Search strategy or dataset"
                            value={searchTerm}
                            onChange={(event) => setSearchTerm(event.target.value)}
                          />
                        </Field>
                      </FieldGroup>
                      <div className="grid gap-3">
                        {filteredEvaluations.map((evaluation) => {
                          const metrics = normalizeMetrics(evaluation.metrics);
                          return (
                            <button
                              key={evaluation.id}
                              type="button"
                              className={cn(
                                "border px-4 py-4 text-left transition-colors",
                                activeEvaluationId === evaluation.id
                                  ? "border-primary bg-primary/8"
                                  : "border-border/70 hover:border-primary/50 hover:bg-muted/40",
                              )}
                              onClick={() => setSelectedEvaluationId(evaluation.id)}
                            >
                              <div className="flex items-center justify-between gap-3">
                                <div>
                                  <p className="font-medium text-foreground">
                                    {strategyLabels[evaluation.strategy] ?? evaluation.strategy}
                                  </p>
                                  <p className="mt-1 text-sm text-muted-foreground">
                                    {evaluation.sample_size ?? "?"} samples • {formatDateTime(evaluation.created_at)}
                                  </p>
                                </div>
                                <Badge variant="outline">{evaluation.dataset_name}</Badge>
                              </div>
                              <div className="mt-4 grid gap-2 font-mono text-xs text-muted-foreground sm:grid-cols-2">
                                <span>F {metrics.faithfulness.toFixed(3)}</span>
                                <span>A {metrics.answerRelevancy.toFixed(3)}</span>
                                <span>P {metrics.contextPrecision.toFixed(3)}</span>
                                <span>R {metrics.contextRecall.toFixed(3)}</span>
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                    <div className="border border-border/70 bg-muted/20 px-4 py-4">
                      <p className="text-xs font-medium uppercase tracking-[0.28em] text-muted-foreground">
                        Artifact set
                      </p>
                      {selectedEvaluation ? (
                        <div className="mt-4 flex flex-col gap-2">
                          {Object.entries(selectedEvaluation.artifact_urls).map(([key, url]) => (
                            <a
                              key={key}
                              className="border border-border/70 px-3 py-3 text-sm text-foreground transition-colors hover:border-primary/50 hover:bg-background"
                              href={resolveApiUrl(url)}
                              rel="noreferrer"
                              target="_blank"
                            >
                              {key}
                            </a>
                          ))}
                        </div>
                      ) : (
                        <div className="mt-4 text-sm text-muted-foreground">No evaluation selected.</div>
                      )}
                    </div>
                  </div>
                ) : (
                  <Empty className="border border-border/70 bg-muted/20">
                    <EmptyHeader>
                      <EmptyMedia variant="icon">
                        <Files className="size-5" />
                      </EmptyMedia>
                      <EmptyTitle>No evaluation history</EmptyTitle>
                      <EmptyDescription>
                        Trigger an evaluation job and this view will fill with persisted metrics and
                        artifact links.
                      </EmptyDescription>
                    </EmptyHeader>
                    <EmptyContent>
                      <Button variant="outline" onClick={() => setMode("jobs")}>
                        Open jobs
                      </Button>
                    </EmptyContent>
                  </Empty>
                )}
              </div>
            </section>

            <aside className="flex flex-col border border-border/70 bg-background/88 backdrop-blur">
              <div className="px-4 py-4">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <p className="text-xs font-medium uppercase tracking-[0.28em] text-muted-foreground">
                      Inspector
                    </p>
                    <h2 className="mt-2 font-heading text-xl font-semibold text-foreground">
                      {mode === "jobs"
                        ? "Selected job"
                        : mode === "evaluations"
                          ? "Evaluation details"
                          : "Retrieved context"}
                    </h2>
                  </div>
                  <Badge variant="secondary">
                    {mode === "jobs"
                      ? "Redis queue"
                      : mode === "evaluations"
                        ? "Artifact set"
                        : selectedDescriptor?.title ?? strategyLabels[effectiveSelectedStrategy]}
                  </Badge>
                </div>
              </div>
              <Separator />

              <div className="flex-1 overflow-y-auto px-4 py-4">
                {mode === "jobs" ? (
                  selectedJob ? (
                    <div className="space-y-4">
                      <InspectorBlock
                        label="Progress"
                        value={selectedJob.progress.message ? String(selectedJob.progress.message) : "Queued"}
                        icon={Braces}
                      />
                      <InspectorBlock label="Updated" value={formatDateTime(selectedJob.updated_at)} icon={Clock3} />
                      <InspectorBlock label="Kind" value={selectedJob.kind} icon={Database} />
                      {selectedJob.artifact_url ? (
                        <a
                          className="block border border-border/70 px-3 py-3 text-sm text-foreground transition-colors hover:border-primary/50 hover:bg-background"
                          href={resolveApiUrl(selectedJob.artifact_url)}
                          rel="noreferrer"
                          target="_blank"
                        >
                          Open artifact
                        </a>
                      ) : selectedJob.artifact_path ? (
                        <MetricText label="Artifact path" value={selectedJob.artifact_path} />
                      ) : null}
                    </div>
                  ) : (
                    <Empty className="border border-border/70 bg-muted/20">
                      <EmptyHeader>
                        <EmptyMedia variant="icon">
                          <Database className="size-5" />
                        </EmptyMedia>
                        <EmptyTitle>No job selected</EmptyTitle>
                        <EmptyDescription>
                          Chọn một job trong danh sách để xem chi tiết progress và artifact.
                        </EmptyDescription>
                      </EmptyHeader>
                    </Empty>
                  )
                ) : mode === "evaluations" ? (
                  selectedEvaluation ? (
                    <div className="space-y-4">
                      <InspectorBlock
                        label="Strategy"
                        value={strategyLabels[selectedEvaluation.strategy] ?? selectedEvaluation.strategy}
                        icon={Sparkles}
                      />
                      <InspectorBlock
                        label="Created"
                        value={formatDateTime(selectedEvaluation.created_at)}
                        icon={Clock3}
                      />
                      <InspectorBlock
                        label="Sample size"
                        value={String(selectedEvaluation.sample_size ?? "Unknown")}
                        icon={Files}
                      />
                      <div className="border border-border/70 px-3 py-3">
                        <p className="text-xs font-medium uppercase tracking-[0.24em] text-muted-foreground">
                          Metrics
                        </p>
                        <div className="mt-3 flex flex-col gap-2 font-mono text-xs text-muted-foreground">
                          <MetricLine
                            label="Faithfulness"
                            value={normalizeMetrics(selectedEvaluation.metrics).faithfulness}
                          />
                          <MetricLine
                            label="Answer"
                            value={normalizeMetrics(selectedEvaluation.metrics).answerRelevancy}
                          />
                          <MetricLine
                            label="Precision"
                            value={normalizeMetrics(selectedEvaluation.metrics).contextPrecision}
                          />
                          <MetricLine
                            label="Recall"
                            value={normalizeMetrics(selectedEvaluation.metrics).contextRecall}
                          />
                        </div>
                      </div>
                    </div>
                  ) : (
                    <Empty className="border border-border/70 bg-muted/20">
                      <EmptyHeader>
                        <EmptyMedia variant="icon">
                          <FileSearch className="size-5" />
                        </EmptyMedia>
                        <EmptyTitle>No evaluation selected</EmptyTitle>
                        <EmptyDescription>
                          Chọn một record bên trái để xem metrics và artifact liên quan.
                        </EmptyDescription>
                      </EmptyHeader>
                    </Empty>
                  )
                ) : activeContexts.length ? (
                  <div className="space-y-4">
                    <div className="flex flex-wrap gap-2">
                      {activeContexts.map((_, index) => (
                        <Button
                          key={`context-${index}`}
                          variant={activeContextSlot === index ? "default" : "outline"}
                          size="sm"
                          onClick={() => setActiveContextIndex(index)}
                        >
                          Chunk {index + 1}
                        </Button>
                      ))}
                    </div>
                    <div className="border border-border/70 px-4 py-4">
                      <p className="text-sm leading-7 text-foreground">
                        {activeContexts[activeContextSlot]}
                      </p>
                    </div>
                    <div className="space-y-2">
                      <p className="text-xs font-medium uppercase tracking-[0.24em] text-muted-foreground">
                        Debug summary
                      </p>
                      <div className="flex flex-col gap-2">
                        {debugEntries.length ? (
                          debugEntries.map((note) => (
                            <div
                              key={note}
                              className="border border-border/70 px-3 py-3 text-sm leading-6 text-muted-foreground"
                            >
                              {note}
                            </div>
                          ))
                        ) : (
                          <div className="border border-border/70 px-3 py-3 text-sm leading-6 text-muted-foreground">
                            No debug payload returned for this run.
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                ) : (
                  <Empty className="border border-border/70 bg-muted/20">
                    <EmptyHeader>
                      <EmptyMedia variant="icon">
                        <Bot className="size-5" />
                      </EmptyMedia>
                      <EmptyTitle>No context selected</EmptyTitle>
                      <EmptyDescription>
                        Chạy query hoặc compare để xem retrieved chunks và debug payload thật từ API.
                      </EmptyDescription>
                    </EmptyHeader>
                    <EmptyContent>
                      <Button
                        variant="outline"
                        onClick={() =>
                          queryMutation.mutate({
                            question,
                            strategy: effectiveSelectedStrategy,
                            include_contexts: true,
                          })
                        }
                        disabled={!selectedDescriptor || queryMutation.isPending}
                      >
                        Use {selectedDescriptor?.title ?? strategyLabels[effectiveSelectedStrategy]}
                      </Button>
                    </EmptyContent>
                  </Empty>
                )}
              </div>
            </aside>
          </div>
        </main>
      </div>
    </div>
  );
}

function resolveMetrics(strategyId: StrategyId, evaluations: EvaluationRecord[]): MetricSet {
  const latestEvaluation = evaluations.find((item) => item.strategy === strategyId);
  if (latestEvaluation) {
    return normalizeMetrics(latestEvaluation.metrics);
  }
  return notebookBenchmarks[strategyId];
}

function normalizeMetrics(metrics: Record<string, number>): MetricSet {
  return {
    faithfulness: metrics.faithfulness ?? 0,
    answerRelevancy: metrics.answer_relevancy ?? metrics.answerRelevancy ?? 0,
    contextPrecision: metrics.context_precision ?? metrics.contextPrecision ?? 0,
    contextRecall: metrics.context_recall ?? metrics.contextRecall ?? 0,
  };
}

function getActiveQueryResult(result: QueryResponse | null, strategyId: StrategyId) {
  if (!result || result.strategy !== strategyId) {
    return null;
  }
  return result;
}

function getActiveCompareResult(results: QueryResponse[], strategyId: StrategyId) {
  return results.find((item) => item.strategy === strategyId) ?? results[0] ?? null;
}

function normalizeCompareSelection(selection: StrategyId[], strategies: StrategyDescriptor[]) {
  if (!strategies.length) {
    return selection;
  }

  const validIds = new Set(strategies.map((item) => item.id));
  const filtered = selection.filter((item) => validIds.has(item));
  if (filtered.length) {
    return filtered;
  }

  const defaults = defaultCompareSelection.filter((item) => validIds.has(item));
  return defaults.length ? defaults : [strategies[0].id];
}

function summarizeDebugEntries(debug: Record<string, unknown>) {
  return Object.entries(debug).map(([key, value]) => {
    const label = key.replaceAll("_", " ");
    if (typeof value === "string") {
      return `${label}: ${value}`;
    }
    if (Array.isArray(value)) {
      if (!value.length) {
        return `${label}: empty`;
      }
      const firstItem = value[0];
      if (typeof firstItem === "string") {
        return `${label}: ${value.length} entries`;
      }
      if (typeof firstItem === "object" && firstItem !== null) {
        const sample = firstItem as Record<string, unknown>;
        const source = typeof sample.source === "string" ? ` from ${sample.source}` : "";
        const rank = typeof sample.rank === "number" ? ` starting at rank ${sample.rank}` : "";
        return `${label}: ${value.length} entries${source}${rank}`;
      }
      return `${label}: ${value.length} entries`;
    }
    if (typeof value === "object" && value !== null) {
      return `${label}: ${Object.keys(value).length} fields`;
    }
    return `${label}: ${String(value)}`;
  });
}

function describeJob(job: JobRecord) {
  if (job.kind === "index") {
    const profile = typeof job.params.profile === "string" ? job.params.profile : "baseline_recursive";
    return `Index build for ${profile}`;
  }
  if (job.kind === "evaluate") {
    const strategy = typeof job.params.strategy === "string" ? job.params.strategy : "hybrid_rrf";
    return `Evaluation for ${strategy}`;
  }
  return `Job ${job.id}`;
}

function triggerIndexBuild(
  mutate: (payload: { profile: ChunkProfile | "all"; force?: boolean }) => void,
  profile: ChunkProfile | "all",
) {
  mutate({ profile, force: false });
}

function formatDateTime(value: string) {
  return new Intl.DateTimeFormat("vi-VN", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
}

function MetricLine({ label, value }: { label: string; value: number }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <span className="text-muted-foreground">{label}</span>
      <span className="text-foreground">{value.toFixed(3)}</span>
    </div>
  );
}

function MetricText({ label, value }: { label: string; value: string }) {
  return (
    <div className="border border-border/70 px-3 py-3">
      <p className="text-xs font-medium uppercase tracking-[0.24em] text-muted-foreground">{label}</p>
      <p className="mt-2 text-sm text-foreground">{value}</p>
    </div>
  );
}

function InspectorBlock({
  label,
  value,
  icon: Icon,
}: {
  label: string;
  value: string;
  icon: typeof Sparkles;
}) {
  return (
    <div className="border border-border/70 px-3 py-3">
      <p className="inline-flex items-center gap-2 text-xs font-medium uppercase tracking-[0.24em] text-muted-foreground">
        <Icon className="size-3.5 text-primary" />
        {label}
      </p>
      <p className="mt-2 text-sm leading-6 text-foreground">{value}</p>
    </div>
  );
}
