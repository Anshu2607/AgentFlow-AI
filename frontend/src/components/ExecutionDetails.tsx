import { useEffect, useState } from "react";

import axios from "axios";

import {
  X,
  Loader2,
  CheckCircle2,
  AlertCircle,
  Clock,
  SkipForward,
  Activity,
  ChevronDown,
  ChevronRight,
  Workflow,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  AlertTriangle,
} from "lucide-react";

import {
  executionService,
} from "../services/execution.service";

import RetryAttemptHistory from "../features/executions/components/RetryAttemptHistory";

import type {
  Execution,
  NodeExecutionResult,
} from "../types/execution.types";

// ==========================================
// COMPONENT PROPS
// ==========================================

interface ExecutionDetailsProps {
  executionId: string;
  onClose: () => void;
}

// ==========================================
// STATUS STYLES
// ==========================================

const statusStyles: Record<string, string> = {
  completed: "text-emerald-400 bg-emerald-500/10",
  failed: "text-red-400 bg-red-500/10",
  running: "text-blue-400 bg-blue-500/10",
  pending: "text-amber-400 bg-amber-500/10",
  skipped: "text-zinc-400 bg-zinc-800",
  cancelled: "text-zinc-400 bg-zinc-800",
};

// ==========================================
// FORMATTING UTILITIES
// ==========================================

const formatDate = (
  value?: string
): string => {
  if (!value) {
    return "—";
  }

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "—";
  }

  return date.toLocaleString();
};

const formatDuration = (
  value?: number
): string => {
  if (
    value === undefined ||
    !Number.isFinite(value) ||
    value < 0
  ) {
    return "—";
  }

  if (value < 1000) {
    return `${Math.round(value)} ms`;
  }

  if (value < 60000) {
    return `${(value / 1000).toFixed(2)} s`;
  }

  const totalSeconds =
    Math.round(value / 1000);

  const minutes =
    Math.floor(totalSeconds / 60);

  const seconds =
    totalSeconds % 60;

  return `${minutes}m ${seconds}s`;
};

// ==========================================
// RETRY STATISTICS UTILITIES
// ==========================================

const getAttemptCount = (
  node: NodeExecutionResult
): number => {
  return (
    node.retrySummary?.totalAttempts ??
    node.attempts?.length ??
    0
  );
};

const getRetryCount = (
  node: NodeExecutionResult
): number => {
  return (
    node.retrySummary?.retryCount ??
    Math.max(
      0,
      getAttemptCount(node) - 1
    )
  );
};

const hasRetryMetadata = (
  node: NodeExecutionResult
): boolean => {
  return (
    node.retrySummary !== undefined ||
    node.errorDetails !== undefined ||
    (node.attempts?.length ?? 0) > 0
  );
};

const hasRecovered = (
  node: NodeExecutionResult
): boolean => {
  return (
    node.status === "completed" &&
    getRetryCount(node) > 0
  );
};

// ==========================================
// JSON DATA PANEL
// ==========================================

function JsonPanel({
  title,
  value,
}: {
  title: string;
  value: unknown;
}) {
  return (
    <div className="min-w-0">
      <h4 className="mb-2 text-xs font-medium text-zinc-400">
        {title}
      </h4>

      <pre className="max-h-64 overflow-auto whitespace-pre-wrap break-all rounded-lg border border-zinc-800 bg-[#09090b] p-4 text-xs text-violet-300">
        {JSON.stringify(
          value ?? null,
          null,
          2
        )}
      </pre>
    </div>
  );
}

// ==========================================
// NODE RETRY INDICATORS
// ==========================================

function NodeRetryIndicators({
  node,
}: {
  node: NodeExecutionResult;
}) {
  const retryCount =
    getRetryCount(node);

  const attemptCount =
    getAttemptCount(node);

  const recovered =
    hasRecovered(node);

  const exhausted =
    node.retrySummary?.retriesExhausted === true;

  if (!hasRetryMetadata(node)) {
    return null;
  }

  return (
    <div className="mt-2 flex flex-wrap items-center gap-1.5">

      {/* Total attempts */}

      {attemptCount > 0 && (
        <span className="inline-flex items-center gap-1 rounded-md bg-zinc-800 px-2 py-1 text-[10px] text-zinc-400">

          <Activity size={11} />

          {attemptCount}{" "}

          {attemptCount === 1
            ? "attempt"
            : "attempts"}

        </span>
      )}

      {/* Retry count */}

      {retryCount > 0 && (
        <span className="inline-flex items-center gap-1 rounded-md bg-violet-500/10 px-2 py-1 text-[10px] text-violet-400">

          <RefreshCw size={11} />

          {retryCount}{" "}

          {retryCount === 1
            ? "retry"
            : "retries"}

        </span>
      )}

      {/* Successful recovery */}

      {recovered && (
        <span className="inline-flex items-center gap-1 rounded-md bg-emerald-500/10 px-2 py-1 text-[10px] text-emerald-400">

          <ShieldCheck size={11} />

          Recovered

        </span>
      )}

      {/* Retry exhaustion */}

      {exhausted && !recovered && (
        <span className="inline-flex items-center gap-1 rounded-md bg-red-500/10 px-2 py-1 text-[10px] text-red-400">

          <AlertTriangle size={11} />

          Retries exhausted

        </span>
      )}

      {/* Retry enabled */}

      {node.retrySummary?.enabled &&
        retryCount === 0 &&
        !exhausted && (
          <span className="inline-flex items-center gap-1 rounded-md bg-violet-500/5 px-2 py-1 text-[10px] text-violet-400">

            <RotateCcw size={11} />

            Retry enabled

          </span>
        )}

    </div>
  );
}

// ==========================================
// EXECUTION RETRY OVERVIEW
// ==========================================

function ExecutionRetryOverview({
  nodes,
}: {
  nodes: NodeExecutionResult[];
}) {
  const nodesWithRetryMetadata =
    nodes.filter(hasRetryMetadata);

  if (nodesWithRetryMetadata.length === 0) {
    return null;
  }

  const totalRetries =
    nodes.reduce(
      (total, node) =>
        total + getRetryCount(node),
      0
    );

  const retriedNodes =
    nodes.filter(
      (node) => getRetryCount(node) > 0
    ).length;

  const recoveredNodes =
    nodes.filter(hasRecovered).length;

  const exhaustedNodes =
    nodes.filter(
      (node) =>
        node.retrySummary?.retriesExhausted === true
    ).length;

  const statistics = [
    {
      label: "Total retries",
      value: totalRetries,
      icon: RefreshCw,
      color: "text-violet-400",
    },
    {
      label: "Retried nodes",
      value: retriedNodes,
      icon: RotateCcw,
      color: "text-blue-400",
    },
    {
      label: "Recovered nodes",
      value: recoveredNodes,
      icon: ShieldCheck,
      color: "text-emerald-400",
    },
    {
      label: "Exhausted nodes",
      value: exhaustedNodes,
      icon: AlertTriangle,
      color: "text-red-400",
    },
  ];

  return (
    <section className="space-y-4 rounded-xl border border-zinc-800 bg-zinc-900/30 p-4">

      <div className="flex items-center gap-3">

        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-violet-500/10">

          <RefreshCw
            size={19}
            className="text-violet-400"
          />

        </div>

        <div>
          <h3 className="text-sm font-semibold text-zinc-100">
            Retry and Recovery Overview
          </h3>

          <p className="mt-1 text-xs text-zinc-500">
            Automatic retry activity across
            workflow nodes.
          </p>
        </div>

      </div>

      {/* Retry statistics */}

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">

        {statistics.map((item) => {
          const Icon = item.icon;

          return (
            <div
              key={item.label}
              className="rounded-lg border border-zinc-800 bg-[#09090b] p-3"
            >

              <div className="flex items-center gap-2 text-xs text-zinc-500">

                <Icon
                  size={14}
                  className={`shrink-0 ${item.color}`}
                />

                {item.label}

              </div>

              <p
                className={`mt-3 text-2xl font-semibold ${item.color}`}
              >
                {item.value}
              </p>

            </div>
          );
        })}

      </div>

      {/* Recovery information */}

      {recoveredNodes > 0 && (
        <div className="flex items-start gap-2 rounded-lg border border-emerald-500/15 bg-emerald-500/5 p-3">

          <ShieldCheck
            size={16}
            className="mt-0.5 shrink-0 text-emerald-400"
          />

          <p className="text-xs leading-relaxed text-emerald-400">

            {recoveredNodes}{" "}

            {recoveredNodes === 1
              ? "node recovered"
              : "nodes recovered"}{" "}

            successfully through automatic
            retry handling.

          </p>

        </div>
      )}

      {/* Exhaustion information */}

      {exhaustedNodes > 0 && (
        <div className="flex items-start gap-2 rounded-lg border border-red-500/15 bg-red-500/5 p-3">

          <AlertTriangle
            size={16}
            className="mt-0.5 shrink-0 text-red-400"
          />

          <p className="text-xs leading-relaxed text-red-400">

            {exhaustedNodes}{" "}

            {exhaustedNodes === 1
              ? "node exhausted"
              : "nodes exhausted"}{" "}

            the configured retry attempts.
            Expand the affected nodes to
            inspect their failure details.

          </p>

        </div>
      )}

      {/* No retries needed */}

      {totalRetries === 0 &&
        exhaustedNodes === 0 && (
          <div className="rounded-lg bg-zinc-950/60 p-3 text-xs text-zinc-500">

            No additional retry attempts
            were recorded for this execution.

          </div>
        )}

    </section>
  );
}

// ==========================================
// EXECUTION DETAILS MODAL
// ==========================================

export default function ExecutionDetails({
  executionId,
  onClose,
}: ExecutionDetailsProps) {

  const [execution, setExecution] =
    useState<Execution | null>(null);

  const [isLoading, setIsLoading] =
    useState(true);

  const [error, setError] =
    useState("");

  const [expandedNodes, setExpandedNodes] =
    useState<string[]>([]);

  // ========================================
  // LOAD EXECUTION DETAILS
  // ========================================

  useEffect(() => {
    let cancelled = false;

    const loadExecution = async () => {
      setIsLoading(true);
      setError("");
      setExecution(null);
      setExpandedNodes([]);

      try {
        const result =
          await executionService.getById(
            executionId
          );

        if (!cancelled) {
          setExecution(result);
        }

      } catch (error) {
        if (!cancelled) {
          setError(
            axios.isAxiosError(error)
              ? error.response?.data?.message ??
                "Unable to retrieve execution."
              : "Something went wrong."
          );
        }

      } finally {
        if (!cancelled) {
          setIsLoading(false);
        }
      }
    };

    void loadExecution();

    return () => {
      cancelled = true;
    };

  }, [executionId]);

  // ========================================
  // NODE EXPANSION
  // ========================================

  const toggleNode = (
    nodeId: string
  ) => {
    setExpandedNodes((previous) =>
      previous.includes(nodeId)
        ? previous.filter(
            (id) => id !== nodeId
          )
        : [...previous, nodeId]
    );
  };

  const expandAllNodes = () => {
    setExpandedNodes(
      execution?.nodeResults.map(
        (node) => node.nodeId
      ) ?? []
    );
  };

  const collapseAllNodes = () => {
    setExpandedNodes([]);
  };

  const expandRetriedNodes = () => {
    setExpandedNodes(
      execution?.nodeResults
        .filter(
          (node) =>
            getRetryCount(node) > 0 ||
            node.retrySummary?.retriesExhausted === true
        )
        .map(
          (node) => node.nodeId
        ) ?? []
    );
  };

  // ========================================
  // EXECUTION STATISTICS
  // ========================================

  const completedNodes =
    execution?.nodeResults.filter(
      (node) => node.status === "completed"
    ).length ?? 0;

  const failedNodes =
    execution?.nodeResults.filter(
      (node) => node.status === "failed"
    ).length ?? 0;

  const skippedNodes =
    execution?.nodeResults.filter(
      (node) => node.status === "skipped"
    ).length ?? 0;

  const retriedNodes =
    execution?.nodeResults.filter(
      (node) =>
        getRetryCount(node) > 0 ||
        node.retrySummary?.retriesExhausted === true
    ).length ?? 0;

  const totalNodes =
    execution?.nodeResults.length ?? 0;

  const allExpanded =
    totalNodes > 0 &&
    expandedNodes.length === totalNodes;

  const hasExpandedNodes =
    expandedNodes.length > 0;

  // ========================================
  // RENDER EXECUTION MODAL
  // ========================================

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">

      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="execution-details-title"
        className="max-h-[92vh] w-full max-w-4xl overflow-y-auto rounded-2xl border border-zinc-800 bg-[#111113]"
      >

        {/* ===================================
            MODAL HEADER
        ==================================== */}

        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-zinc-800 bg-[#111113] p-6">

          <div className="flex items-center gap-3">

            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-violet-500/10">

              <Activity
                size={22}
                className="text-violet-400"
              />

            </div>

            <div>
              <h2
                id="execution-details-title"
                className="text-lg font-semibold"
              >
                Execution details
              </h2>

              <p className="mt-1 text-xs text-zinc-500">
                Inspect execution results,
                node logs and retry attempts.
              </p>
            </div>

          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close execution details"
            className="rounded-lg p-2 text-zinc-500 transition hover:bg-zinc-800 hover:text-white"
          >
            <X size={22} />
          </button>

        </div>

        {/* ===================================
            LOADING AND ERROR STATES
        ==================================== */}

        {isLoading ? (

          <div className="flex min-h-72 items-center justify-center">

            <Loader2
              size={30}
              className="animate-spin text-violet-400"
            />

          </div>

        ) : error ? (

          <div
            role="alert"
            className="m-6 flex items-start gap-3 rounded-lg border border-red-500/20 bg-red-500/10 p-4 text-sm text-red-400"
          >

            <AlertCircle
              size={18}
              className="shrink-0"
            />

            <span className="break-words">
              {error}
            </span>

          </div>

        ) : execution && (

          <div className="space-y-7 p-6">

            {/* =================================
                EXECUTION OVERVIEW
            ================================== */}

            <div className="flex flex-wrap items-center justify-between gap-4">

              <div>

                <h3 className="text-xl font-semibold">
                  {execution.workflowName}
                </h3>

                <p className="mt-2 text-xs text-zinc-500">
                  Workflow version{" "}
                  {execution.workflowVersion}
                </p>

              </div>

              <span
                className={`rounded-full px-3 py-1.5 text-xs font-medium capitalize ${
                  statusStyles[execution.status] ??
                  "bg-zinc-800 text-zinc-400"
                }`}
              >
                {execution.status}
              </span>

            </div>

            {/* =================================
                EXECUTION METADATA
            ================================== */}

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">

              {[
                {
                  label: "Duration",
                  value: formatDuration(
                    execution.durationMs
                  ),
                },
                {
                  label: "Trigger",
                  value: execution.trigger,
                },
                {
                  label: "Started",
                  value: formatDate(
                    execution.startedAt
                  ),
                },
                {
                  label: "Completed",
                  value: formatDate(
                    execution.completedAt
                  ),
                },
              ].map((item) => (

                <div
                  key={item.label}
                  className="min-w-0 rounded-lg border border-zinc-800 bg-[#09090b] p-4"
                >

                  <p className="text-xs text-zinc-500">
                    {item.label}
                  </p>

                  <p className="mt-2 break-words text-sm font-medium capitalize">
                    {item.value}
                  </p>

                </div>

              ))}

            </div>

            {/* =================================
                NODE STATISTICS
            ================================== */}

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">

              {[
                {
                  label: "Total nodes",
                  value: execution.nodeResults.length,
                  color: "text-white",
                  icon: Workflow,
                },
                {
                  label: "Completed",
                  value: completedNodes,
                  color: "text-emerald-400",
                  icon: CheckCircle2,
                },
                {
                  label: "Failed",
                  value: failedNodes,
                  color: "text-red-400",
                  icon: AlertCircle,
                },
                {
                  label: "Skipped",
                  value: skippedNodes,
                  color: "text-zinc-400",
                  icon: SkipForward,
                },
              ].map((item) => {
                const Icon = item.icon;

                return (
                  <div
                    key={item.label}
                    className="rounded-lg border border-zinc-800 p-4"
                  >

                    <div className="flex items-center gap-2 text-xs text-zinc-500">

                      <Icon
                        size={15}
                        className={item.color}
                      />

                      {item.label}

                    </div>

                    <p
                      className={`mt-3 text-2xl font-semibold ${item.color}`}
                    >
                      {item.value}
                    </p>

                  </div>
                );
              })}

            </div>

            {/* =================================
                RETRY AND RECOVERY OVERVIEW
            ================================== */}

            <ExecutionRetryOverview
              nodes={execution.nodeResults}
            />

            {/* =================================
                EXECUTION ERROR INFORMATION
            ================================== */}

            {execution.error && (

              <div className="rounded-lg border border-red-500/20 bg-red-500/5 p-4">

                <div className="flex items-center gap-2 text-sm font-medium text-red-400">

                  <AlertCircle size={18} />

                  Execution error

                </div>

                <p className="mt-2 break-words text-sm text-red-300">
                  {execution.error}
                </p>

              </div>

            )}

            {/* =================================
                WORKFLOW INPUT AND OUTPUT
            ================================== */}

            <section>

              <h3 className="mb-4 font-semibold">
                Execution data
              </h3>

              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">

                <JsonPanel
                  title="Workflow input"
                  value={execution.input}
                />

                <JsonPanel
                  title="Workflow output"
                  value={execution.output}
                />

              </div>

            </section>

            {/* =================================
                NODE EXECUTION LOGS
            ================================== */}

            <section className="space-y-4">

              <div className="flex flex-wrap items-center justify-between gap-3">

                <div>

                  <h3 className="font-semibold">
                    Node execution logs
                  </h3>

                  <p className="mt-1 text-xs text-zinc-500">
                    Expand a node to inspect
                    its execution details.
                  </p>

                </div>

                {/* Node expansion controls */}

                {totalNodes > 0 && (
                  <div className="flex flex-wrap items-center gap-2">

                    {retriedNodes > 0 && (
                      <button
                        type="button"
                        onClick={expandRetriedNodes}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-violet-500/20 bg-violet-500/5 px-3 py-2 text-[11px] text-violet-400 transition hover:bg-violet-500/10"
                      >

                        <RefreshCw size={13} />

                        Show retried nodes

                      </button>
                    )}

                    <button
                      type="button"
                      onClick={expandAllNodes}
                      disabled={allExpanded}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-800 px-3 py-2 text-[11px] text-zinc-400 transition hover:bg-zinc-800 hover:text-white disabled:cursor-not-allowed disabled:opacity-40"
                    >

                      <ChevronDown size={13} />

                      Expand all

                    </button>

                    <button
                      type="button"
                      onClick={collapseAllNodes}
                      disabled={!hasExpandedNodes}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-800 px-3 py-2 text-[11px] text-zinc-400 transition hover:bg-zinc-800 hover:text-white disabled:cursor-not-allowed disabled:opacity-40"
                    >

                      <ChevronRight size={13} />

                      Collapse all

                    </button>

                  </div>
                )}

              </div>

              {/* No node results */}

              {execution.nodeResults.length === 0 ? (

                <div className="rounded-xl border border-dashed border-zinc-800 p-8 text-center">

                  <Activity
                    size={25}
                    className="mx-auto text-zinc-600"
                  />

                  <p className="mt-3 text-sm text-zinc-400">
                    No node execution logs available.
                  </p>

                </div>

              ) : (

                <div className="divide-y divide-zinc-800 overflow-hidden rounded-xl border border-zinc-800">

                  {execution.nodeResults.map((node) => {

                    const expanded =
                      expandedNodes.includes(
                        node.nodeId
                      );

                    const nodeHasRetryMetadata =
                      hasRetryMetadata(node);

                    return (

                      <div key={node.nodeId}>

                        {/* =====================
                            NODE LOG HEADER
                        ====================== */}

                        <button
                          type="button"
                          onClick={() =>
                            toggleNode(node.nodeId)
                          }
                          aria-expanded={expanded}
                          className="flex w-full items-center gap-3 p-4 text-left transition hover:bg-zinc-800/30"
                        >

                          {/* Node status icon */}

                          {node.status === "completed" ? (

                            <CheckCircle2
                              size={19}
                              className="shrink-0 text-emerald-400"
                            />

                          ) : node.status === "failed" ? (

                            <AlertCircle
                              size={19}
                              className="shrink-0 text-red-400"
                            />

                          ) : node.status === "skipped" ? (

                            <SkipForward
                              size={19}
                              className="shrink-0 text-zinc-500"
                            />

                          ) : node.status === "running" ? (

                            <Loader2
                              size={19}
                              className="shrink-0 animate-spin text-blue-400"
                            />

                          ) : (

                            <Clock
                              size={19}
                              className="shrink-0 text-amber-400"
                            />

                          )}

                          {/* Node identification */}

                          <div className="min-w-0 flex-1">

                            <p className="break-words text-sm font-medium">
                              {node.nodeLabel}
                            </p>

                            <p className="mt-1 break-all text-xs text-zinc-600">
                              {node.nodeId}
                            </p>

                            {/* Inline retry indicators */}

                            <NodeRetryIndicators
                              node={node}
                            />

                          </div>

                          {/* Status badge */}

                          <span
                            className={`shrink-0 rounded px-2 py-1 text-[11px] capitalize ${
                              statusStyles[node.status] ??
                              "bg-zinc-800 text-zinc-400"
                            }`}
                          >
                            {node.status}
                          </span>

                          {/* Duration */}

                          <span className="hidden shrink-0 text-xs text-zinc-500 sm:block">
                            {formatDuration(
                              node.durationMs
                            )}
                          </span>

                          {/* Expand indicator */}

                          {expanded ? (

                            <ChevronDown
                              size={16}
                              className="shrink-0 text-zinc-500"
                            />

                          ) : (

                            <ChevronRight
                              size={16}
                              className="shrink-0 text-zinc-500"
                            />

                          )}

                        </button>

                        {/* =====================
                            EXPANDED NODE DETAILS
                        ====================== */}

                        {expanded && (

                          <div className="space-y-4 border-t border-zinc-800 bg-black/10 p-4">

                            {/* Node timestamps */}

                            <div className="flex flex-wrap gap-5 text-xs text-zinc-500">

                              <span>
                                Started:{" "}
                                {formatDate(
                                  node.startedAt
                                )}
                              </span>

                              <span>
                                Completed:{" "}
                                {formatDate(
                                  node.completedAt
                                )}
                              </span>

                              <span>
                                Duration:{" "}
                                {formatDuration(
                                  node.durationMs
                                )}
                              </span>

                            </div>

                            {/* Legacy node errors */}

                            {node.error &&
                              (
                                !node.errorDetails ||
                                node.error !== node.errorDetails.message
                              ) && (

                                <div className="break-words rounded-lg bg-red-500/10 p-3 text-xs text-red-400">

                                  {node.error}

                                </div>

                              )}

                            {/* =================
                                RETRY HISTORY
                            ================== */}

                            {nodeHasRetryMetadata && (

                              <RetryAttemptHistory

                                {...(
                                  node.attempts !== undefined
                                    ? {
                                        attempts:
                                          node.attempts,
                                      }
                                    : {}
                                )}

                                {...(
                                  node.retrySummary !== undefined
                                    ? {
                                        summary:
                                          node.retrySummary,
                                      }
                                    : {}
                                )}

                                {...(
                                  node.errorDetails !== undefined
                                    ? {
                                        errorDetails:
                                          node.errorDetails,
                                      }
                                    : {}
                                )}

                              />

                            )}

                            {/* =================
                                NODE INPUT/OUTPUT
                            ================== */}

                            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">

                              <JsonPanel
                                title="Node input"
                                value={node.input}
                              />

                              <JsonPanel
                                title="Node output"
                                value={node.output}
                              />

                            </div>

                          </div>

                        )}

                      </div>

                    );

                  })}

                </div>

              )}

            </section>

            {/* =================================
                EXECUTION IDENTIFIER
            ================================== */}

            <div className="break-all rounded-lg border border-zinc-800 p-4 text-xs text-zinc-500">

              Execution ID: {execution._id}

            </div>

          </div>

        )}

      </div>

    </div>
  );
}