"use client";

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
import { cn } from "@/lib/utils";
import { mockEvaluations, mockJobs, mockResults, strategyCatalog } from "@/lib/mock-rag";

const modeOptions = [
  { id: "query", label: "Query", icon: SearchCode },
  { id: "compare", label: "Compare", icon: Layers2 },
  { id: "jobs", label: "Jobs", icon: Database },
  { id: "evaluations", label: "Evaluations", icon: FileSearch },
] as const;

type ModeId = (typeof modeOptions)[number]["id"];

const compareDefaults = ["hybrid_rrf", "semantic", "cross_encoder"] as const;

export function ResearchWorkbench() {
  const [mode, setMode] = useState<ModeId>("query");
  const [selectedStrategy, setSelectedStrategy] =
    useState<(typeof strategyCatalog)[number]["id"]>("hybrid_rrf");
  const [searchTerm, setSearchTerm] = useState("");
  const [question, setQuestion] = useState(
    "Điều kiện để một hợp đồng dân sự có hiệu lực là gì và khi nào yếu tố hình thức trở thành điều kiện bắt buộc?",
  );
  const [activeContextIndex, setActiveContextIndex] = useState(0);
  const [selectedJobId, setSelectedJobId] = useState(mockJobs[0]?.id ?? 0);
  const [selectedEvaluationId, setSelectedEvaluationId] = useState(mockEvaluations[0]?.id ?? 0);
  const [compareSelection, setCompareSelection] = useState<string[]>([...compareDefaults]);
  const [isPending, startTransition] = useTransition();

  const deferredQuestion = useDeferredValue(question);
  const deferredSearch = useDeferredValue(searchTerm);

  const selectedMetric = strategyCatalog.find((item) => item.id === selectedStrategy) ?? strategyCatalog[0];
  const selectedResult = mockResults[selectedStrategy];
  const selectedJob = mockJobs.find((item) => item.id === selectedJobId) ?? mockJobs[0];
  const selectedEvaluation =
    mockEvaluations.find((item) => item.id === selectedEvaluationId) ?? mockEvaluations[0];

  const filteredJobs = mockJobs.filter((item) =>
    `${item.kind} ${item.label} ${item.status}`.toLowerCase().includes(deferredSearch.toLowerCase()),
  );
  const filteredEvaluations = mockEvaluations.filter((item) =>
    `${item.strategy} ${item.createdAt}`.toLowerCase().includes(deferredSearch.toLowerCase()),
  );
  const compareResults = compareSelection
    .map((id) => strategyCatalog.find((item) => item.id === id))
    .filter((item) => item !== undefined);

  const activeContexts =
    mode === "compare"
      ? mockResults[(compareResults[0]?.id ?? selectedStrategy) as keyof typeof mockResults].contexts
      : mode === "query"
        ? selectedResult.contexts
        : [];

  return (
    <div className="min-h-screen bg-background text-foreground">
      <div className="relative overflow-hidden">
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top_left,rgba(14,116,144,0.12),transparent_32%),radial-gradient(circle_at_bottom_right,rgba(245,158,11,0.12),transparent_28%)]" />
        <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-primary/35 to-transparent" />

        <main className="relative mx-auto flex min-h-screen w-full max-w-[1700px] flex-col px-4 py-4 sm:px-6 lg:px-8">
          <header className="flex flex-col gap-4 border border-border/70 bg-background/80 px-4 py-4 backdrop-blur md:flex-row md:items-end md:justify-between">
            <div className="max-w-3xl space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="secondary">RAG Lab</Badge>
                <Badge variant="outline">Seven strategies live side by side</Badge>
                <Badge variant="outline">FastAPI, Next.js, Redis worker</Badge>
              </div>
              <h1 className="font-heading text-3xl font-semibold tracking-tight text-foreground md:text-4xl">
                Research workspace for Vietnamese RAG strategy testing
              </h1>
              <p className="max-w-2xl text-sm leading-6 text-muted-foreground md:text-base">
                Tổ chức một câu hỏi, xem câu trả lời, theo dõi context retrieval và đối chiếu các
                lần đánh giá mà không phải quay lại notebook.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3 text-sm text-muted-foreground">
              <div className="flex items-center gap-2">
                <Gauge className="size-4 text-primary" />
                <span>Best overall currently</span>
                <span className="font-medium text-foreground">Hybrid RRF</span>
              </div>
              <div className="flex items-center gap-2">
                <Clock3 className="size-4 text-primary" />
                <span>Last benchmark</span>
                <span className="font-medium text-foreground">52 samples</span>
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
                  <span className="font-mono text-xs text-muted-foreground">7 total</span>
                </div>
                <div className="mt-3 flex flex-col gap-2">
                  {strategyCatalog.map((strategy) => {
                    const active = selectedStrategy === strategy.id;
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
                          })
                        }
                        type="button"
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div>
                            <p className="font-medium text-foreground">{strategy.label}</p>
                            <p className="mt-1 text-xs leading-5 text-muted-foreground">
                              {strategy.description}
                            </p>
                          </div>
                          <Badge variant={active ? "default" : "secondary"}>{strategy.profile}</Badge>
                        </div>
                        <div className="grid grid-cols-2 gap-2 font-mono text-[11px] text-muted-foreground">
                          <span>F {strategy.metrics.faithfulness.toFixed(3)}</span>
                          <span>A {strategy.metrics.answerRelevancy.toFixed(3)}</span>
                          <span>P {strategy.metrics.contextPrecision.toFixed(3)}</span>
                          <span>R {strategy.metrics.contextRecall.toFixed(3)}</span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </section>
            </aside>

            <section className="flex min-h-[70vh] flex-col border border-border/70 bg-background/86 backdrop-blur">
              <div className="border-b border-border/70 px-4 py-4">
                <FieldSet>
                  <div className="flex flex-col gap-2 md:flex-row md:items-end md:justify-between">
                    <div>
                      <FieldTitle className="font-heading text-xl tracking-tight text-foreground">
                        Active prompt
                      </FieldTitle>
                      <FieldDescription>
                        Nhập câu hỏi pháp lý hoặc nghiệp vụ và giữ nguyên context inspector ở bên phải để
                        truy vết retrieval.
                      </FieldDescription>
                    </div>
                    <Badge variant="outline">Deferred preview active</Badge>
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
                        Preview text follows the deferred value so rapid edits do not reflow the main stage.
                      </FieldDescription>
                    </Field>
                  </FieldGroup>
                </FieldSet>
              </div>

              <div className="flex-1 overflow-hidden px-4 py-4">
                {isPending ? (
                  <div className="flex flex-col gap-3">
                    <Skeleton className="h-16 w-full" />
                    <Skeleton className="h-32 w-full" />
                    <Skeleton className="h-24 w-3/4" />
                  </div>
                ) : mode === "query" ? (
                  <div className="flex h-full flex-col gap-6">
                    <section className="space-y-3">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge>{selectedMetric.label}</Badge>
                        <Badge variant="outline">Faithfulness {selectedMetric.metrics.faithfulness.toFixed(3)}</Badge>
                        <Badge variant="outline">
                          Context precision {selectedMetric.metrics.contextPrecision.toFixed(3)}
                        </Badge>
                      </div>
                      <p className="max-w-4xl text-sm leading-7 text-muted-foreground">
                        Deferred prompt preview: <span className="text-foreground">{deferredQuestion}</span>
                      </p>
                    </section>

                    <section className="flex-1">
                      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr),220px]">
                        <article className="space-y-4">
                          <div className="space-y-2">
                            <p className="text-xs font-medium uppercase tracking-[0.28em] text-muted-foreground">
                              Answer
                            </p>
                            <div className="border border-border/70 bg-muted/40 px-4 py-4">
                              <p className="text-base leading-8 text-foreground">{selectedResult.answer}</p>
                            </div>
                          </div>
                          <div className="space-y-2">
                            <p className="text-xs font-medium uppercase tracking-[0.28em] text-muted-foreground">
                              Retrieval notes
                            </p>
                            <div className="flex flex-col gap-2">
                              {selectedResult.debug.map((note) => (
                                <div key={note} className="border border-border/70 px-3 py-3 text-sm leading-6 text-muted-foreground">
                                  {note}
                                </div>
                              ))}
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
                            <MetricLine label="Faithfulness" value={selectedMetric.metrics.faithfulness} />
                            <MetricLine label="Answer" value={selectedMetric.metrics.answerRelevancy} />
                            <MetricLine label="Precision" value={selectedMetric.metrics.contextPrecision} />
                            <MetricLine label="Recall" value={selectedMetric.metrics.contextRecall} />
                          </div>
                        </aside>
                      </div>
                    </section>
                  </div>
                ) : mode === "compare" ? (
                  <div className="flex h-full flex-col gap-6">
                    <div className="flex flex-wrap items-center gap-2">
                      {strategyCatalog.map((strategy) => {
                        const active = compareSelection.includes(strategy.id);
                        return (
                          <Button
                            key={strategy.id}
                            variant={active ? "default" : "outline"}
                            size="sm"
                            onClick={() =>
                              startTransition(() => {
                                if (active && compareSelection.length > 1) {
                                  setCompareSelection(compareSelection.filter((item) => item !== strategy.id));
                                  return;
                                }
                                if (!active) {
                                  setCompareSelection([...compareSelection, strategy.id]);
                                }
                              })
                            }
                          >
                            {strategy.label}
                          </Button>
                        );
                      })}
                    </div>
                    <div className="grid gap-3">
                      {compareResults.map((strategy) => {
                        const result = mockResults[strategy.id];
                        return (
                          <button
                            key={strategy.id}
                            type="button"
                            className="flex flex-col gap-3 border border-border/70 px-4 py-4 text-left transition-colors hover:border-primary/50 hover:bg-muted/40"
                            onClick={() => {
                              setSelectedStrategy(strategy.id);
                              setActiveContextIndex(0);
                            }}
                          >
                            <div className="flex flex-wrap items-center gap-2">
                              <Badge>{strategy.label}</Badge>
                              <Badge variant="outline">Answer {strategy.metrics.answerRelevancy.toFixed(3)}</Badge>
                              <Badge variant="outline">Recall {strategy.metrics.contextRecall.toFixed(3)}</Badge>
                            </div>
                            <p className="text-sm leading-7 text-foreground">{result.answer}</p>
                            <p className="text-xs leading-6 text-muted-foreground">
                              {result.debug[0]}
                            </p>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ) : mode === "jobs" ? (
                  <div className="grid h-full gap-4 xl:grid-cols-[minmax(0,1fr),260px]">
                    <div className="space-y-4">
                      <FieldGroup>
                        <Field>
                          <FieldLabel htmlFor="job-filter">Filter jobs</FieldLabel>
                          <Input
                            id="job-filter"
                            placeholder="Search kind, label, or status"
                            value={searchTerm}
                            onChange={(event) => setSearchTerm(event.target.value)}
                          />
                        </Field>
                      </FieldGroup>
                      <div className="flex flex-col gap-2">
                        {filteredJobs.map((job) => (
                          <button
                            key={job.id}
                            className={cn(
                              "border px-4 py-4 text-left transition-colors",
                              selectedJobId === job.id
                                ? "border-primary bg-primary/8"
                                : "border-border/70 hover:border-primary/50 hover:bg-muted/40",
                            )}
                            onClick={() => setSelectedJobId(job.id)}
                            type="button"
                          >
                            <div className="flex items-start justify-between gap-3">
                              <div>
                                <p className="font-medium text-foreground">{job.label}</p>
                                <p className="mt-1 text-sm text-muted-foreground">{job.progress}</p>
                              </div>
                              <Badge variant={job.status === "succeeded" ? "secondary" : "outline"}>
                                {job.status}
                              </Badge>
                            </div>
                            <div className="mt-3 h-1.5 bg-muted">
                              <div
                                className={cn(
                                  "h-full bg-primary transition-all",
                                  job.status === "queued" && "w-1/4",
                                  job.status === "running" && "w-3/4",
                                  job.status === "succeeded" && "w-full",
                                )}
                              />
                            </div>
                            <p className="mt-2 font-mono text-xs text-muted-foreground">{job.updatedAt}</p>
                          </button>
                        ))}
                      </div>
                    </div>
                    <div className="border border-border/70 bg-muted/20 px-4 py-4">
                      <p className="text-xs font-medium uppercase tracking-[0.28em] text-muted-foreground">
                        Queue snapshot
                      </p>
                      <div className="mt-4 space-y-3">
                        <MetricText label="Selected job" value={`#${selectedJob.id}`} />
                        <MetricText label="Kind" value={selectedJob.kind} />
                        <MetricText label="Status" value={selectedJob.status} />
                        <MetricText label="Updated" value={selectedJob.updatedAt} />
                      </div>
                    </div>
                  </div>
                ) : filteredEvaluations.length > 0 ? (
                  <div className="grid h-full gap-4 xl:grid-cols-[minmax(0,1fr),260px]">
                    <div className="space-y-4">
                      <FieldGroup>
                        <Field>
                          <FieldLabel htmlFor="evaluation-filter">Filter evaluations</FieldLabel>
                          <Input
                            id="evaluation-filter"
                            placeholder="Search strategy or date"
                            value={searchTerm}
                            onChange={(event) => setSearchTerm(event.target.value)}
                          />
                        </Field>
                      </FieldGroup>
                      <div className="grid gap-3">
                        {filteredEvaluations.map((evaluation) => (
                          <button
                            key={evaluation.id}
                            type="button"
                            className={cn(
                              "border px-4 py-4 text-left transition-colors",
                              selectedEvaluationId === evaluation.id
                                ? "border-primary bg-primary/8"
                                : "border-border/70 hover:border-primary/50 hover:bg-muted/40",
                            )}
                            onClick={() => setSelectedEvaluationId(evaluation.id)}
                          >
                            <div className="flex items-center justify-between gap-3">
                              <div>
                                <p className="font-medium text-foreground">{evaluation.strategy}</p>
                                <p className="mt-1 text-sm text-muted-foreground">
                                  {evaluation.sampleSize} samples • {evaluation.createdAt}
                                </p>
                              </div>
                              <Badge variant="outline">report.pdf</Badge>
                            </div>
                            <div className="mt-4 grid gap-2 font-mono text-xs text-muted-foreground sm:grid-cols-2">
                              <span>F {evaluation.metrics.faithfulness.toFixed(3)}</span>
                              <span>A {evaluation.metrics.answerRelevancy.toFixed(3)}</span>
                              <span>P {evaluation.metrics.contextPrecision.toFixed(3)}</span>
                              <span>R {evaluation.metrics.contextRecall.toFixed(3)}</span>
                            </div>
                          </button>
                        ))}
                      </div>
                    </div>
                    <div className="border border-border/70 bg-muted/20 px-4 py-4">
                      <p className="text-xs font-medium uppercase tracking-[0.28em] text-muted-foreground">
                        Artifact set
                      </p>
                      <div className="mt-4 flex flex-col gap-2">
                        {selectedEvaluation.artifacts.map((artifact) => (
                          <div key={artifact} className="border border-border/70 px-3 py-3 text-sm text-foreground">
                            {artifact}
                          </div>
                        ))}
                      </div>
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
                        Trigger a job from the queue view or bootstrap an artifact set from the backend.
                      </EmptyDescription>
                    </EmptyHeader>
                    <EmptyContent>
                      <Button variant="outline">Open jobs</Button>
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
                    {mode === "jobs" ? "Redis queue" : mode === "evaluations" ? "Artifact set" : selectedMetric.label}
                  </Badge>
                </div>
              </div>
              <Separator />

              <div className="flex-1 overflow-y-auto px-4 py-4">
                {mode === "jobs" ? (
                  <div className="space-y-4">
                    <InspectorBlock
                      label="Progress"
                      value={selectedJob.progress}
                      icon={Braces}
                    />
                    <InspectorBlock label="Updated" value={selectedJob.updatedAt} icon={Clock3} />
                    <InspectorBlock label="Kind" value={selectedJob.kind} icon={Database} />
                  </div>
                ) : mode === "evaluations" ? (
                  <div className="space-y-4">
                    <InspectorBlock label="Strategy" value={selectedEvaluation.strategy} icon={Sparkles} />
                    <InspectorBlock label="Created" value={selectedEvaluation.createdAt} icon={Clock3} />
                    <InspectorBlock
                      label="Sample size"
                      value={String(selectedEvaluation.sampleSize)}
                      icon={Files}
                    />
                    <div className="border border-border/70 px-3 py-3">
                      <p className="text-xs font-medium uppercase tracking-[0.24em] text-muted-foreground">
                        Metrics
                      </p>
                      <div className="mt-3 flex flex-col gap-2 font-mono text-xs text-muted-foreground">
                        <MetricLine label="Faithfulness" value={selectedEvaluation.metrics.faithfulness} />
                        <MetricLine label="Answer" value={selectedEvaluation.metrics.answerRelevancy} />
                        <MetricLine label="Precision" value={selectedEvaluation.metrics.contextPrecision} />
                        <MetricLine label="Recall" value={selectedEvaluation.metrics.contextRecall} />
                      </div>
                    </div>
                  </div>
                ) : activeContexts.length > 0 ? (
                  <div className="space-y-4">
                    <div className="flex flex-wrap gap-2">
                      {activeContexts.map((_, index) => (
                        <Button
                          key={`context-${index}`}
                          variant={activeContextIndex === index ? "default" : "outline"}
                          size="sm"
                          onClick={() => setActiveContextIndex(index)}
                        >
                          Chunk {index + 1}
                        </Button>
                      ))}
                    </div>
                    <div className="border border-border/70 px-4 py-4">
                      <p className="text-sm leading-7 text-foreground">
                        {activeContexts[Math.min(activeContextIndex, activeContexts.length - 1)]}
                      </p>
                    </div>
                    <div className="space-y-2">
                      <p className="text-xs font-medium uppercase tracking-[0.24em] text-muted-foreground">
                        Why this matters
                      </p>
                      <div className="flex flex-col gap-2">
                        {selectedResult.debug.map((note) => (
                          <div key={note} className="border border-border/70 px-3 py-3 text-sm leading-6 text-muted-foreground">
                            {note}
                          </div>
                        ))}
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
                        Pick a strategy or switch to compare mode to inspect retrieved text chunks.
                      </EmptyDescription>
                    </EmptyHeader>
                    <EmptyContent>
                      <Button variant="outline">Use Hybrid RRF</Button>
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
