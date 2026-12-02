import { useEffect, useState } from "react";

import {
  useLocation,
  useNavigate,
} from "react-router-dom";

import {
  Sparkles,
  WandSparkles,
  Workflow,
  History,
  CheckCircle2,
  XCircle,
  AlertCircle,
  Loader2,
  Clock3,
  ArrowRight,
  BrainCircuit,
  GitBranch,
  Zap,
  Database,
  ChevronRight,
  RefreshCw,
  FileJson,
  ShieldCheck,
  Layers3,
  Network,
  List,
} from "lucide-react";

import axios from "axios";

import WorkflowPreview from "../components/WorkflowPreview";

import {
  formatDateTime,
  formatDuration,
  useDateTimePreferences,
} from "../utils/dateTime.utils";

import {
  generationService,
} from "../services/generation.service";

import type {
  Generation,
  GenerationSummary,
  GenerationStatus,
} from "../types/generation.types";

// Example automation prompts.

const examplePrompts = [
  {
    title: "Customer Support",
    description:
      "Analyze complaints and classify their priority.",
    prompt:
      "Create a workflow that receives a customer complaint. Use an AI agent to classify its priority as high, medium, or low, determine sentiment, and generate a short summary. If priority is high, add action escalate. Otherwise add action standard_support. Return the complete result. Do not send external notifications.",
    icon: BrainCircuit,
  },
  {
    title: "Order Classification",
    description:
      "Automatically categorize customer orders.",
    prompt:
      "Create a workflow that receives an order with customer and amount fields. If amount is greater than or equal to 5000, add category premium. Otherwise add category standard. Return the complete processed order.",
    icon: GitBranch,
  },
  {
    title: "Text Summarization",
    description:
      "Generate concise summaries using AI.",
    prompt:
      "Create a workflow that receives a text field. Use an AI agent to generate a concise summary and extract important keywords. Return a JSON object containing summary and keywords.",
    icon: FileJson,
  },
];

// Generation status styling.

const statusStyles: Record<
  GenerationStatus,
  string
> = {
  generating:
    "border-blue-500/20 bg-blue-500/10 text-blue-400",

  pending_approval:
    "border-amber-500/20 bg-amber-500/10 text-amber-400",

  approving:
    "border-violet-500/20 bg-violet-500/10 text-violet-400",

  approved:
    "border-emerald-500/20 bg-emerald-500/10 text-emerald-400",

  rejected:
    "border-red-500/20 bg-red-500/10 text-red-400",

  unsupported:
    "border-orange-500/20 bg-orange-500/10 text-orange-400",

  failed:
    "border-red-500/20 bg-red-500/10 text-red-400",
};

const statusLabels: Record<
  GenerationStatus,
  string
> = {
  generating: "Generating",
  pending_approval: "Pending Approval",
  approving: "Approving",
  approved: "Approved",
  rejected: "Rejected",
  unsupported: "Unsupported",
  failed: "Failed",
};

// Error handling.

const getErrorMessage = (
  error: unknown
): string => {
  if (axios.isAxiosError(error)) {
    return (
      error.response?.data?.message ||
      error.message ||
      "Something went wrong."
    );
  }

  if (error instanceof Error) {
    return error.message;
  }

  return "Something went wrong.";
};

// Formatting utilities.



const getNodeIcon = (type: string) => {
  switch (type) {
    case "manual_trigger":
      return Zap;

    case "ai_agent":
      return BrainCircuit;

    case "condition":
      return GitBranch;

    case "transform":
      return Layers3;

    case "delay":
      return Clock3;

    case "output":
      return Database;

    default:
      return Workflow;
  }
};

const getNodeColor = (type: string): string => {
  switch (type) {
    case "manual_trigger":
      return "text-blue-400 bg-blue-500/10";

    case "ai_agent":
      return "text-violet-400 bg-violet-500/10";

    case "condition":
      return "text-amber-400 bg-amber-500/10";

    case "transform":
      return "text-cyan-400 bg-cyan-500/10";

    case "delay":
      return "text-orange-400 bg-orange-500/10";

    case "output":
      return "text-emerald-400 bg-emerald-500/10";

    default:
      return "text-zinc-400 bg-zinc-800";
  }
};

// Main AI Generator page.

export default function AIGenerator() {
  const dateTimePreferences = useDateTimePreferences();

  const formatDate = (value: string): string =>
    formatDateTime(value, dateTimePreferences);
  const navigate = useNavigate();

  const location = useLocation();

  const [instruction, setInstruction] =
    useState<string>(
      typeof location.state?.prompt === "string"
        ? location.state.prompt.slice(0, 2000)
        : ""
    );

  const [generation, setGeneration] =
    useState<Generation | null>(null);

  const [history, setHistory] =
    useState<GenerationSummary[]>([]);

  const [generating, setGenerating] =
    useState(false);

  const [loadingHistory, setLoadingHistory] =
    useState(false);

  const [loadingDetails, setLoadingDetails] =
    useState(false);

  const [actionLoading, setActionLoading] =
    useState<"approve" | "reject" | null>(null);

  const [error, setError] = useState("");

  const [historyError, setHistoryError] =
    useState("");

  const [success, setSuccess] = useState("");

  const [showConfiguration, setShowConfiguration] =
    useState<string | null>(null);

  // Switch between visual graph and list preview.

  const [previewMode, setPreviewMode] =
    useState<"graph" | "list">("graph");

  const busy =
    generating ||
    loadingDetails ||
    actionLoading !== null;

  // Retrieve generation history.

  const loadHistory = async () => {
    try {
      setLoadingHistory(true);
      setHistoryError("");

      const result =
        await generationService.getAll({
          page: 1,
          limit: 20,
        });

      setHistory(result.generations);
    } catch (err) {
      setHistoryError(getErrorMessage(err));
    } finally {
      setLoadingHistory(false);
    }
  };

  useEffect(() => {
    void loadHistory();
  }, []);

  // Accept prompts from the dashboard.

  useEffect(() => {
    const prompt = location.state?.prompt;

    if (typeof prompt === "string") {
      setInstruction(prompt.slice(0, 2000));
    }
  }, [location.state]);

  // Generate workflow proposal.

  const handleGenerate = async () => {
    if (busy) {
      return;
    }

    if (instruction.trim().length < 10) {
      setError(
        "Please enter at least 10 characters."
      );
      return;
    }

    if (instruction.length > 2000) {
      setError(
        "Instruction must not exceed 2000 characters."
      );
      return;
    }

    try {
      setGenerating(true);
      setError("");
      setSuccess("");
      setGeneration(null);
      setShowConfiguration(null);

      const result =
        await generationService.generate({
          instruction: instruction.trim(),
        });

      setGeneration(result);

      setPreviewMode("graph");

      if (result.status === "pending_approval") {
        setSuccess(
          "Workflow generated and validated successfully."
        );
      } else if (result.status === "failed") {
        setError(
          result.errors.join("; ") ||
            "Workflow generation failed."
        );
      } else if (result.status === "unsupported") {
        setError(
          "This automation requires capabilities that are not supported yet."
        );
      }
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      await loadHistory();
      setGenerating(false);
    }
  };

  // Retrieve a previous generation.

  const handleSelectGeneration = async (
    generationId: string
  ) => {
    if (busy) {
      return;
    }

    try {
      setLoadingDetails(true);
      setError("");
      setSuccess("");
      setShowConfiguration(null);

      const result =
        await generationService.getById(
          generationId
        );

      setGeneration(result);
      setInstruction(result.instruction);
      setPreviewMode("graph");
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoadingDetails(false);
    }
  };

  // Approve workflow.

  const handleApprove = async () => {
    if (!generation || busy) {
      return;
    }

    if (
      generation.status !== "pending_approval" &&
      generation.status !== "approving"
    ) {
      return;
    }

    try {
      setActionLoading("approve");
      setError("");
      setSuccess("");

      const result =
        await generationService.approve(
          generation._id
        );

      setGeneration(result);

      if (result.status === "approved") {
        setSuccess(
          "Workflow approved and saved as a draft."
        );
      }
    } catch (err) {
      setError(getErrorMessage(err));

      // Recover the latest persisted approval state.

      try {
        const latest =
          await generationService.getById(
            generation._id
          );

        setGeneration(latest);
      } catch {
        // Preserve the original error message.
      }
    } finally {
      await loadHistory();
      setActionLoading(null);
    }
  };

  // Reject workflow.

  const handleReject = async () => {
    if (
      !generation ||
      busy ||
      generation.status !== "pending_approval"
    ) {
      return;
    }

    const confirmed = window.confirm(
      "Are you sure you want to reject this workflow proposal?"
    );

    if (!confirmed) {
      return;
    }

    try {
      setActionLoading("reject");
      setError("");
      setSuccess("");

      const result =
        await generationService.reject(
          generation._id
        );

      setGeneration(result);

      if (result.status === "rejected") {
        setSuccess(
          "Workflow proposal rejected successfully."
        );
      }
    } catch (err) {
      setError(getErrorMessage(err));

      try {
        const latest =
          await generationService.getById(
            generation._id
          );

        setGeneration(latest);
      } catch {
        // Preserve original error.
      }
    } finally {
      await loadHistory();
      setActionLoading(null);
    }
  };

  const proposal = generation?.proposal;

  const generatedWorkflow = proposal?.workflow;

  const nodes = generatedWorkflow?.nodes ?? [];

  const edges = generatedWorkflow?.edges ?? [];

  return (
    <div className="min-h-full space-y-8">

      {/* Page Header */}

      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">

        <div className="flex items-center gap-4">

          <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl border border-violet-500/20 bg-violet-500/10">
            <Sparkles
              size={26}
              className="text-violet-400"
            />
          </div>

          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-white">
              AI Workflow Generator
            </h1>

            <p className="mt-1 text-sm text-zinc-400">
              Turn natural-language instructions into
              intelligent automations.
            </p>
          </div>

        </div>

        <div className="flex w-fit items-center gap-2 rounded-full border border-violet-500/20 bg-violet-500/10 px-3 py-2 text-xs font-medium text-violet-300">
          <BrainCircuit size={14} />
          Agentic AI Powered
        </div>

      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1fr)_340px]">

        {/* Main Content */}

        <main className="min-w-0 space-y-6">

          {/* Prompt Input */}

          <section className="rounded-2xl border border-zinc-800 bg-zinc-900/50 p-6">

            <div className="mb-5 flex items-center gap-3">

              <WandSparkles
                size={21}
                className="text-violet-400"
              />

              <div>
                <h2 className="font-semibold text-white">
                  Describe your automation
                </h2>

                <p className="mt-1 text-sm text-zinc-500">
                  Explain what you want your workflow
                  to do.
                </p>
              </div>

            </div>

            <textarea
              value={instruction}
              onChange={(event) =>
                setInstruction(event.target.value)
              }
              disabled={busy}
              maxLength={2000}
              aria-label="Automation instruction"
              placeholder="Create a workflow that analyzes customer feedback, classifies sentiment and returns a structured report..."
              className="min-h-[170px] w-full resize-y rounded-xl border border-zinc-800 bg-zinc-950 p-4 text-sm leading-relaxed text-zinc-200 outline-none transition placeholder:text-zinc-600 focus:border-violet-500/60 disabled:opacity-60"
            />

            <div className="mt-3 flex flex-wrap items-center justify-between gap-3">

              <span className="text-xs text-zinc-500">
                {instruction.length} / 2000 characters
              </span>

              <button
                type="button"
                onClick={() => void handleGenerate()}
                disabled={
                  busy ||
                  instruction.trim().length < 10
                }
                className="flex items-center gap-2 rounded-xl bg-violet-600 px-5 py-3 text-sm font-medium text-white transition hover:bg-violet-500 disabled:cursor-not-allowed disabled:opacity-50"
              >

                {generating ? (
                  <Loader2
                    size={17}
                    className="animate-spin"
                  />
                ) : (
                  <Sparkles size={17} />
                )}

                {generating
                  ? "Generating Workflow..."
                  : "Generate Workflow"}

              </button>

            </div>

          </section>

          {/* Example Prompts */}

          <section>

            <h2 className="mb-3 text-sm font-medium text-zinc-300">
              Try an example
            </h2>

            <div className="grid gap-3 md:grid-cols-3">

              {examplePrompts.map((example) => {
                const Icon = example.icon;

                return (
                  <button
                    key={example.title}
                    type="button"
                    disabled={busy}
                    onClick={() => {
                      setInstruction(example.prompt);
                      setError("");
                      setSuccess("");
                    }}
                    className="group rounded-xl border border-zinc-800 bg-zinc-900/40 p-4 text-left transition hover:border-violet-500/40 hover:bg-violet-500/5 disabled:opacity-50"
                  >

                    <Icon
                      size={20}
                      className="mb-3 text-violet-400"
                    />

                    <div className="text-sm font-medium text-zinc-200">
                      {example.title}
                    </div>

                    <p className="mt-2 text-xs leading-relaxed text-zinc-500">
                      {example.description}
                    </p>

                  </button>
                );
              })}

            </div>

          </section>

          {/* Error Message */}

          {error && (
            <div
              role="alert"
              className="flex items-start gap-3 rounded-xl border border-red-500/20 bg-red-500/10 p-4 text-sm text-red-300"
            >
              <AlertCircle
                size={19}
                className="shrink-0"
              />

              <span className="break-words">
                {error}
              </span>
            </div>
          )}

          {/* Success Message */}

          {success && (
            <div
              role="status"
              className="flex items-start gap-3 rounded-xl border border-emerald-500/20 bg-emerald-500/10 p-4 text-sm text-emerald-300"
            >
              <CheckCircle2
                size={19}
                className="shrink-0"
              />

              {success}
            </div>
          )}

          {/* Generation Loading */}

          {generating && (
            <section className="rounded-2xl border border-violet-500/20 bg-zinc-900/50 p-10 text-center">

              <div className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-2xl bg-violet-500/10">

                <BrainCircuit
                  size={30}
                  className="animate-pulse text-violet-400"
                />

              </div>

              <h3 className="font-semibold text-white">
                AgentFlow AI is designing your workflow
              </h3>

              <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-zinc-400">
                The AI agent is planning and validating
                your automation. Invalid proposals may
                be repaired automatically.
              </p>

              <Loader2
                size={22}
                className="mx-auto mt-6 animate-spin text-violet-400"
              />

            </section>
          )}

          {/* Loading Details */}

          {loadingDetails && (
            <div className="flex items-center justify-center gap-3 rounded-xl border border-zinc-800 p-8 text-sm text-zinc-400">

              <Loader2
                size={20}
                className="animate-spin text-violet-400"
              />

              Loading workflow proposal...

            </div>
          )}

          {/* Generation Result */}

          {generation &&
            !generating &&
            !loadingDetails && (

            <section className="space-y-6 rounded-2xl border border-zinc-800 bg-zinc-900/50 p-6">

              {/* Result Header */}

              <div className="flex flex-wrap items-start justify-between gap-4">

                <div>

                  <div className="mb-2 flex items-center gap-2 text-xs font-medium uppercase tracking-wider text-violet-400">

                    <Sparkles size={14} />
                    AI Generation Result

                  </div>

                  <h2 className="text-xl font-semibold text-white">
                    {generatedWorkflow?.name ||
                      "Generation Details"}
                  </h2>

                  {generatedWorkflow?.description && (
                    <p className="mt-2 text-sm leading-relaxed text-zinc-400">
                      {generatedWorkflow.description}
                    </p>
                  )}

                </div>

                <span
                  className={`rounded-full border px-3 py-1.5 text-xs font-medium ${
                    statusStyles[generation.status]
                  }`}
                >
                  {statusLabels[generation.status]}
                </span>

              </div>

              {/* Generation Statistics */}

              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">

                {[
                  {
                    label: "Nodes",
                    value: nodes.length,
                  },
                  {
                    label: "Connections",
                    value: edges.length,
                  },
                  {
                    label: "Attempts",
                    value: generation.attempts,
                  },
                  {
                    label: "Duration",
                    value: formatDuration(
                      generation.durationMs
                    ),
                  },
                ].map((item) => (
                  <div
                    key={item.label}
                    className="rounded-xl border border-zinc-800 bg-zinc-950/70 p-4"
                  >

                    <div className="text-xs text-zinc-500">
                      {item.label}
                    </div>

                    <div className="mt-2 text-xl font-semibold text-zinc-100">
                      {item.value}
                    </div>

                  </div>
                ))}

              </div>

              {generation.model && (
                <div className="flex flex-wrap items-center gap-2 text-xs text-zinc-500">

                  <BrainCircuit size={15} />

                  AI Model:

                  <span className="break-all font-medium text-zinc-300">
                    {generation.model}
                  </span>

                </div>
              )}

              {/* AI Explanation */}

              {proposal?.explanation && (
                <div className="rounded-xl border border-violet-500/15 bg-violet-500/5 p-4">

                  <div className="mb-2 flex items-center gap-2 text-sm font-medium text-violet-300">
                    <BrainCircuit size={17} />
                    AI Explanation
                  </div>

                  <p className="whitespace-pre-wrap break-words text-sm leading-relaxed text-zinc-400">
                    {proposal.explanation}
                  </p>

                </div>
              )}

              {/* Interactive Workflow Preview */}

              {nodes.length > 0 && (
                <div className="space-y-4">

                  {/* Preview Mode Selector */}

                  <div className="flex flex-wrap items-center justify-between gap-3">

                    <h3 className="font-medium text-white">
                      Workflow Structure
                    </h3>

                    <div className="flex items-center rounded-lg border border-zinc-800 bg-zinc-950 p-1">

                      <button
                        type="button"
                        aria-pressed={
                          previewMode === "graph"
                        }
                        onClick={() =>
                          setPreviewMode("graph")
                        }
                        className={`flex items-center gap-2 rounded-md px-3 py-2 text-xs font-medium transition ${
                          previewMode === "graph"
                            ? "bg-violet-500/15 text-violet-300"
                            : "text-zinc-500 hover:text-zinc-200"
                        }`}
                      >
                        <Network size={15} />
                        Graph View
                      </button>

                      <button
                        type="button"
                        aria-pressed={
                          previewMode === "list"
                        }
                        onClick={() =>
                          setPreviewMode("list")
                        }
                        className={`flex items-center gap-2 rounded-md px-3 py-2 text-xs font-medium transition ${
                          previewMode === "list"
                            ? "bg-violet-500/15 text-violet-300"
                            : "text-zinc-500 hover:text-zinc-200"
                        }`}
                      >
                        <List size={15} />
                        List View
                      </button>

                    </div>

                  </div>

                  {/* React Flow Graph */}

                  {previewMode === "graph" && (

                    <WorkflowPreview
                      key={generation._id}
                      nodes={nodes}
                      edges={edges}
                      title="Visual Workflow Preview"
                    />

                  )}

                  {/* Detailed List Preview */}

                  {previewMode === "list" && (
                    <div className="space-y-6">

                      <div>

                        <div className="mb-4 flex items-center gap-2">

                          <Workflow
                            size={19}
                            className="text-violet-400"
                          />

                          <h3 className="font-medium text-white">
                            Workflow Nodes
                          </h3>

                        </div>

                        <div className="space-y-3">

                          {nodes.map((node, index) => {
                            const Icon =
                              getNodeIcon(node.type);

                            return (
                              <div
                                key={node.id}
                                className="rounded-xl border border-zinc-800 bg-zinc-950/60"
                              >

                                <button
                                  type="button"
                                  aria-expanded={
                                    showConfiguration ===
                                    node.id
                                  }
                                  onClick={() =>
                                    setShowConfiguration(
                                      showConfiguration ===
                                        node.id
                                        ? null
                                        : node.id
                                    )
                                  }
                                  className="flex w-full items-center gap-3 p-4 text-left"
                                >

                                  <div className="text-xs text-zinc-500">

                                    {String(
                                      index + 1
                                    ).padStart(2, "0")}

                                  </div>

                                  <div
                                    className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg ${
                                      getNodeColor(node.type)
                                    }`}
                                  >
                                    <Icon size={19} />
                                  </div>

                                  <div className="min-w-0 flex-1">

                                    <div className="break-words text-sm font-medium text-zinc-200">
                                      {node.label}
                                    </div>

                                    <div className="mt-1 text-xs text-zinc-500">
                                      {node.type.replaceAll(
                                        "_",
                                        " "
                                      )}
                                    </div>

                                  </div>

                                  <ChevronRight
                                    size={17}
                                    className={`shrink-0 text-zinc-500 transition-transform ${
                                      showConfiguration ===
                                      node.id
                                        ? "rotate-90"
                                        : ""
                                    }`}
                                  />

                                </button>

                                {showConfiguration ===
                                  node.id && (

                                  <div className="space-y-3 border-t border-zinc-800 p-4">

                                    {node.description && (
                                      <p className="text-sm text-zinc-400">
                                        {node.description}
                                      </p>
                                    )}

                                    <div className="text-xs font-medium text-zinc-500">
                                      NODE CONFIGURATION
                                    </div>

                                    <pre className="overflow-auto rounded-lg bg-black/30 p-3 text-xs leading-relaxed text-zinc-300">
                                      {JSON.stringify(
                                        node.config,
                                        null,
                                        2
                                      )}
                                    </pre>

                                  </div>
                                )}

                              </div>
                            );
                          })}

                        </div>

                      </div>

                      {/* Workflow Connections */}

                      {edges.length > 0 && (
                        <div>

                          <h3 className="mb-3 font-medium text-white">
                            Workflow Connections
                          </h3>

                          <div className="space-y-2">

                            {edges.map((edge) => {
                              const source = nodes.find(
                                (node) =>
                                  node.id === edge.source
                              );

                              const target = nodes.find(
                                (node) =>
                                  node.id === edge.target
                              );

                              return (
                                <div
                                  key={edge.id}
                                  className="flex flex-wrap items-center gap-2 rounded-lg border border-zinc-800 bg-zinc-950/50 p-3 text-xs"
                                >

                                  <span className="break-words text-zinc-300">
                                    {source?.label ||
                                      edge.source}
                                  </span>

                                  <ArrowRight
                                    size={15}
                                    className="shrink-0 text-zinc-500"
                                  />

                                  {edge.sourceHandle && (
                                    <span
                                      className={`rounded-md px-2 py-1 ${
                                        edge.sourceHandle ===
                                        "true"
                                          ? "bg-emerald-500/10 text-emerald-400"
                                          : edge.sourceHandle ===
                                              "false"
                                            ? "bg-red-500/10 text-red-400"
                                            : "bg-zinc-800 text-zinc-400"
                                      }`}
                                    >
                                      {edge.sourceHandle}
                                    </span>
                                  )}

                                  <span className="break-words text-zinc-300">
                                    {target?.label ||
                                      edge.target}
                                  </span>

                                </div>
                              );
                            })}

                          </div>

                        </div>
                      )}

                    </div>
                  )}

                </div>
              )}

              {/* Assumptions */}

              {!!proposal?.assumptions?.length && (
                <div className="rounded-xl border border-blue-500/15 bg-blue-500/5 p-4">

                  <h3 className="mb-3 text-sm font-medium text-blue-300">
                    Assumptions
                  </h3>

                  <ul className="list-disc space-y-2 pl-4 text-sm text-zinc-400">
                    {proposal.assumptions.map(
                      (assumption, index) => (
                        <li key={index}>
                          {assumption}
                        </li>
                      )
                    )}
                  </ul>

                </div>
              )}

              {/* Limitations */}

              {!!proposal?.limitations?.length && (
                <div className="rounded-xl border border-amber-500/15 bg-amber-500/5 p-4">

                  <h3 className="mb-3 flex items-center gap-2 text-sm font-medium text-amber-300">
                    <AlertCircle size={16} />
                    Limitations
                  </h3>

                  <ul className="list-disc space-y-2 pl-4 text-sm text-zinc-400">
                    {proposal.limitations.map(
                      (limitation, index) => (
                        <li key={index}>
                          {limitation}
                        </li>
                      )
                    )}
                  </ul>

                </div>
              )}

              {/* Example Input */}

              {generatedWorkflow && (
                <div>

                  <h3 className="mb-3 flex items-center gap-2 font-medium text-white">

                    <FileJson
                      size={18}
                      className="text-violet-400"
                    />

                    Example Input

                  </h3>

                  <pre className="max-h-64 overflow-auto rounded-xl border border-zinc-800 bg-zinc-950 p-4 text-xs leading-relaxed text-emerald-300">
                    {JSON.stringify(
                      proposal?.exampleInput ?? {},
                      null,
                      2
                    )}
                  </pre>

                </div>
              )}

              {/* Validation Errors */}

              {!!generation.errors?.length && (
                <div className="rounded-xl border border-red-500/20 bg-red-500/5 p-4">

                  <h3 className="mb-3 text-sm font-medium text-red-400">
                    Validation Feedback
                  </h3>

                  <ul className="list-disc space-y-2 pl-4 text-sm text-zinc-400">
                    {generation.errors.map(
                      (message, index) => (
                        <li key={index}>
                          {message}
                        </li>
                      )
                    )}
                  </ul>

                </div>
              )}

              {/* Agent Planning History */}

              {!!generation.history?.length && (
                <div>

                  <h3 className="mb-4 flex items-center gap-2 font-medium text-white">

                    <History
                      size={18}
                      className="text-violet-400"
                    />

                    Agent Planning History

                  </h3>

                  <div className="space-y-4">

                    {generation.history.map(
                      (event, index) => (
                        <div
                          key={`${event.timestamp}-${index}`}
                          className="flex items-start gap-3"
                        >

                          <div
                            className={`mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full ${
                              event.stage === "failed"
                                ? "bg-red-500"
                                : event.stage === "completed"
                                  ? "bg-emerald-500"
                                  : event.stage === "repairing"
                                    ? "bg-amber-500"
                                    : "bg-violet-500"
                            }`}
                          />

                          <div className="min-w-0">

                            <div className="flex flex-wrap items-center gap-2">

                              <span className="text-xs font-medium capitalize text-zinc-300">
                                {event.stage}
                              </span>

                              <span className="text-xs text-zinc-600">
                                Attempt {event.attempt}
                              </span>

                            </div>

                            <p className="mt-1 break-words text-sm text-zinc-400">
                              {event.message}
                            </p>

                            <p className="mt-1 text-xs text-zinc-600">
                              {formatDate(
                                event.timestamp
                              )}
                            </p>

                          </div>

                        </div>
                      )
                    )}

                  </div>

                </div>
              )}

              {/* Human Approval */}

              {(generation.status === "pending_approval" ||
                generation.status === "approving") && (

                <div className="space-y-4 border-t border-zinc-800 pt-6">

                  <div className="flex items-start gap-3 rounded-xl border border-amber-500/15 bg-amber-500/5 p-4">

                    <ShieldCheck
                      size={22}
                      className="shrink-0 text-amber-400"
                    />

                    <div>

                      <h3 className="text-sm font-medium text-amber-300">
                        Human Approval Required
                      </h3>

                      <p className="mt-1 text-sm leading-relaxed text-zinc-400">
                        Review the generated workflow
                        before approving it. Approval
                        saves it as a draft and does not
                        automatically activate or
                        execute it.
                      </p>

                    </div>

                  </div>

                  <div className="flex flex-col gap-3 sm:flex-row">

                    {generation.status ===
                      "pending_approval" && (

                      <button
                        type="button"
                        onClick={() =>
                          void handleReject()
                        }
                        disabled={busy}
                        className="flex flex-1 items-center justify-center gap-2 rounded-xl border border-red-500/30 bg-red-500/5 px-5 py-3 text-sm font-medium text-red-400 transition hover:bg-red-500/10 disabled:opacity-50"
                      >

                        {actionLoading === "reject" ? (
                          <Loader2
                            size={17}
                            className="animate-spin"
                          />
                        ) : (
                          <XCircle size={17} />
                        )}

                        Reject Proposal

                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() =>
                        void handleApprove()
                      }
                      disabled={busy}
                      className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-violet-600 px-5 py-3 text-sm font-medium text-white transition hover:bg-violet-500 disabled:opacity-50"
                    >

                      {actionLoading === "approve" ? (
                        <Loader2
                          size={17}
                          className="animate-spin"
                        />
                      ) : (
                        <CheckCircle2 size={17} />
                      )}

                      {actionLoading === "approve"
                        ? "Approving..."
                        : generation.status === "approving"
                          ? "Retry Approval"
                          : "Approve & Save Workflow"}

                    </button>

                  </div>

                </div>
              )}

              {/* Approved Workflow */}

              {generation.status === "approved" && (
                <div className="rounded-xl border border-emerald-500/20 bg-emerald-500/5 p-5">

                  <div className="flex items-center gap-2 font-medium text-emerald-400">
                    <CheckCircle2 size={20} />
                    Workflow Approved
                  </div>

                  <p className="mt-2 text-sm text-zinc-400">
                    This proposal has been saved to
                    your workflow workspace.
                  </p>

                  {generation.workflowId && (
                    <button
                      type="button"
                      onClick={() =>
                        navigate("/workflows")
                      }
                      className="mt-4 flex items-center gap-2 rounded-lg bg-emerald-500/10 px-4 py-2.5 text-sm font-medium text-emerald-300 transition hover:bg-emerald-500/20"
                    >

                      View My Workflows

                      <ArrowRight size={16} />

                    </button>
                  )}

                </div>
              )}

              {/* Rejected Workflow */}

              {generation.status === "rejected" && (
                <div className="rounded-xl border border-red-500/20 bg-red-500/5 p-5">

                  <div className="flex items-center gap-2 font-medium text-red-400">
                    <XCircle size={20} />
                    Workflow Rejected
                  </div>

                  <p className="mt-2 text-sm text-zinc-400">
                    This proposal was rejected.
                    No workflow has been created.
                  </p>

                </div>
              )}

              {/* Interrupted Generation */}

              {generation.status === "generating" && (
                <div className="rounded-xl border border-blue-500/20 bg-blue-500/5 p-5">

                  <div className="flex items-center gap-2 text-sm font-medium text-blue-400">
                    <Clock3 size={18} />
                    Generation In Progress
                  </div>

                  <p className="mt-2 text-sm text-zinc-400">
                    This generation has not reached a
                    final state. Refresh its details to
                    check whether it has completed.
                  </p>

                  <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      void handleSelectGeneration(
                        generation._id
                      )
                    }
                    className="mt-4 flex items-center gap-2 rounded-lg border border-zinc-700 px-4 py-2 text-sm text-zinc-300 hover:bg-zinc-800"
                  >
                    <RefreshCw size={15} />
                    Refresh Status
                  </button>

                </div>
              )}

            </section>
          )}

          {/* Empty State */}

          {!generation &&
            !generating &&
            !loadingDetails && (

            <section className="rounded-2xl border border-dashed border-zinc-800 p-12 text-center">

              <Workflow
                size={38}
                className="mx-auto text-zinc-600"
              />

              <h3 className="mt-5 font-medium text-zinc-300">
                Your generated workflow will appear here
              </h3>

              <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-zinc-500">
                Enter an automation instruction or
                select an example to start generating
                intelligent workflows.
              </p>

            </section>
          )}

        </main>

        {/* Generation History Sidebar */}

        <aside className="min-w-0">

          <div className="rounded-2xl border border-zinc-800 bg-zinc-900/50 p-5 xl:sticky xl:top-6">

            <div className="mb-5 flex items-center justify-between">

              <div className="flex items-center gap-2">

                <History
                  size={19}
                  className="text-violet-400"
                />

                <h2 className="font-semibold text-white">
                  Generation History
                </h2>

              </div>

              <button
                type="button"
                aria-label="Refresh generation history"
                onClick={() => void loadHistory()}
                disabled={loadingHistory || busy}
                className="rounded-lg p-2 text-zinc-500 transition hover:bg-zinc-800 hover:text-zinc-200 disabled:opacity-50"
              >

                <RefreshCw
                  size={16}
                  className={
                    loadingHistory
                      ? "animate-spin"
                      : ""
                  }
                />

              </button>

            </div>

            <p className="mb-4 text-xs text-zinc-500">
              Your latest 20 AI generation requests.
            </p>

            {historyError && (
              <p className="mb-4 text-xs text-red-400">
                {historyError}
              </p>
            )}

            {loadingHistory &&
              history.length === 0 && (

              <div className="flex justify-center py-10">
                <Loader2
                  size={22}
                  className="animate-spin text-violet-400"
                />
              </div>
            )}

            {!loadingHistory &&
              history.length === 0 &&
              !historyError && (

              <div className="py-10 text-center text-sm text-zinc-500">
                No generation history yet.
              </div>
            )}

            <div className="max-h-[650px] space-y-3 overflow-y-auto">

              {history.map((item) => (
                <button
                  key={item._id}
                  type="button"
                  disabled={busy}
                  onClick={() =>
                    void handleSelectGeneration(
                      item._id
                    )
                  }
                  className={`w-full rounded-xl border p-3 text-left transition disabled:opacity-50 ${
                    generation?._id === item._id
                      ? "border-violet-500/40 bg-violet-500/10"
                      : "border-zinc-800 bg-zinc-950/50 hover:border-zinc-700"
                  }`}
                >

                  <p className="line-clamp-3 text-sm leading-relaxed text-zinc-300">
                    {item.instruction}
                  </p>

                  <div className="mt-3 flex flex-wrap items-center gap-2">

                    <span
                      className={`rounded-full border px-2 py-1 text-[10px] font-medium ${
                        statusStyles[item.status]
                      }`}
                    >
                      {statusLabels[item.status]}
                    </span>

                    <span className="text-xs text-zinc-500">
                      {formatDuration(item.durationMs)}
                    </span>

                  </div>

                  <p className="mt-2 text-[11px] text-zinc-600">
                    {formatDate(item.createdAt)}
                  </p>

                </button>
              ))}

            </div>

          </div>

        </aside>

      </div>

    </div>
  );
}