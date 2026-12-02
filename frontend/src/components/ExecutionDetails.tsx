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
  Eye,
  EyeOff,
} from "lucide-react";

import { executionService } from "../services/execution.service";

import { useAuthStore } from "../store/auth.store";
import { useSettingsStore } from "../store/settings.store";

import {
  DEFAULT_EXECUTION_PREFERENCES,
} from "../types/settings.types";

import {
  formatDateTime,
  formatDuration,
  useDateTimePreferences,
} from "../utils/dateTime.utils";

import RetryAttemptHistory from "../features/executions/components/RetryAttemptHistory";

import type {
  Execution,
  NodeExecutionResult,
} from "../types/execution.types";

// ==========================================
// TYPES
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

const controlButton =
  "inline-flex items-center gap-1.5 rounded-lg border border-zinc-800 px-3 py-2 text-[11px] text-zinc-400 transition hover:bg-zinc-800 hover:text-white disabled:cursor-not-allowed disabled:opacity-40";

// ==========================================
// RETRY UTILITIES
// ==========================================

function getAttemptCount(
  node: NodeExecutionResult
): number {
  return (
    node.retrySummary?.totalAttempts ??
    node.attempts?.length ??
    0
  );
}

function getRetryCount(
  node: NodeExecutionResult
): number {
  return (
    node.retrySummary?.retryCount ??
    Math.max(0, getAttemptCount(node) - 1)
  );
}

function hasRetryMetadata(
  node: NodeExecutionResult
): boolean {
  return (
    node.retrySummary !== undefined ||
    node.errorDetails !== undefined ||
    (node.attempts?.length ?? 0) > 0
  );
}

function hasRecovered(
  node: NodeExecutionResult
): boolean {
  return (
    node.status === "completed" &&
    getRetryCount(node) > 0
  );
}

function hasExhausted(
  node: NodeExecutionResult
): boolean {
  return (
    node.retrySummary?.retriesExhausted === true
  );
}

function wasRetried(
  node: NodeExecutionResult
): boolean {
  return (
    getRetryCount(node) > 0 ||
    hasExhausted(node)
  );
}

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
        {JSON.stringify(value ?? null, null, 2)}
      </pre>

    </div>
  );
}

// ==========================================
// STATUS BADGE
// ==========================================

function StatusBadge({
  status,
}: {
  status: string;
}) {
  return (
    <span
      className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-medium capitalize ${
        statusStyles[status] ??
        "bg-zinc-800 text-zinc-400"
      }`}
    >
      {status}
    </span>
  );
}

// ==========================================
// NODE STATUS ICON
// ==========================================

function NodeStatusIcon({
  status,
}: {
  status: string;
}) {
  switch (status) {
    case "completed":
      return (
        <CheckCircle2
          size={19}
          className="shrink-0 text-emerald-400"
        />
      );

    case "failed":
      return (
        <AlertCircle
          size={19}
          className="shrink-0 text-red-400"
        />
      );

    case "skipped":
      return (
        <SkipForward
          size={19}
          className="shrink-0 text-zinc-500"
        />
      );

    case "running":
      return (
        <Loader2
          size={19}
          className="shrink-0 animate-spin text-blue-400"
        />
      );

    case "cancelled":
      return (
        <X
          size={19}
          className="shrink-0 text-zinc-500"
        />
      );

    default:
      return (
        <Clock
          size={19}
          className="shrink-0 text-amber-400"
        />
      );
  }
}

// ==========================================
// RETRY INDICATORS
// ==========================================

function NodeRetryIndicators({
  node,
}: {
  node: NodeExecutionResult;
}) {
  if (!hasRetryMetadata(node)) {
    return null;
  }

  const attemptCount = getAttemptCount(node);
  const retryCount = getRetryCount(node);
  const recovered = hasRecovered(node);
  const exhausted = hasExhausted(node);

  return (
    <div className="mt-2 flex flex-wrap items-center gap-1.5">

      {attemptCount > 0 && (
        <span className="inline-flex items-center gap-1 rounded-md bg-zinc-800 px-2 py-1 text-[10px] text-zinc-400">

          <Activity size={11} />

          {attemptCount}{" "}
          {attemptCount === 1
            ? "attempt"
            : "attempts"}

        </span>
      )}

      {retryCount > 0 && (
        <span className="inline-flex items-center gap-1 rounded-md bg-violet-500/10 px-2 py-1 text-[10px] text-violet-400">

          <RefreshCw size={11} />

          {retryCount}{" "}
          {retryCount === 1
            ? "retry"
            : "retries"}

        </span>
      )}

      {recovered && (
        <span className="inline-flex items-center gap-1 rounded-md bg-emerald-500/10 px-2 py-1 text-[10px] text-emerald-400">

          <ShieldCheck size={11} />
          Recovered

        </span>
      )}

      {exhausted && !recovered && (
        <span className="inline-flex items-center gap-1 rounded-md bg-red-500/10 px-2 py-1 text-[10px] text-red-400">

          <AlertTriangle size={11} />
          Retries exhausted

        </span>
      )}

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
// RETRY AND RECOVERY OVERVIEW
// ==========================================

function ExecutionRetryOverview({
  nodes,
}: {
  nodes: NodeExecutionResult[];
}) {
  if (!nodes.some(hasRetryMetadata)) {
    return null;
  }

  const totalRetries = nodes.reduce(
    (total, node) =>
      total + getRetryCount(node),
    0
  );

  const retriedNodes = nodes.filter(
    (node) => getRetryCount(node) > 0
  ).length;

  const recoveredNodes =
    nodes.filter(hasRecovered).length;

  const exhaustedNodes =
    nodes.filter(hasExhausted).length;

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
            Automatic retry activity across workflow nodes.
          </p>

        </div>

      </div>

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
                  className={item.color}
                />

                {item.label}

              </div>

              <p className={`mt-3 text-2xl font-semibold ${item.color}`}>
                {item.value}
              </p>

            </div>
          );
        })}

      </div>

      {recoveredNodes > 0 && (
        <div className="flex items-start gap-2 rounded-lg border border-emerald-500/15 bg-emerald-500/5 p-3">

          <ShieldCheck
            size={16}
            className="shrink-0 text-emerald-400"
          />

          <p className="text-xs text-emerald-400">
            {recoveredNodes}{" "}
            {recoveredNodes === 1
              ? "node recovered"
              : "nodes recovered"}{" "}
            successfully through automatic retry handling.
          </p>

        </div>
      )}

      {exhaustedNodes > 0 && (
        <div className="flex items-start gap-2 rounded-lg border border-red-500/15 bg-red-500/5 p-3">

          <AlertTriangle
            size={16}
            className="shrink-0 text-red-400"
          />

          <p className="text-xs text-red-400">
            {exhaustedNodes}{" "}
            {exhaustedNodes === 1
              ? "node exhausted"
              : "nodes exhausted"}{" "}
            the configured retry attempts.
          </p>

        </div>
      )}

      {totalRetries === 0 &&
        exhaustedNodes === 0 && (
          <p className="rounded-lg bg-zinc-950/60 p-3 text-xs text-zinc-500">
            No additional retry attempts were recorded.
          </p>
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

  // ========================================
  // ACCOUNT PREFERENCES
  // ========================================

  const user = useAuthStore(
    (state) => state.user
  );

  const isAuthenticated = useAuthStore(
    (state) => state.isAuthenticated
  );

  const authGeneration = useAuthStore(
    (state) => state.authGeneration
  );

  const settings = useSettingsStore(
    (state) => state.settings
  );

  const ownerId = useSettingsStore(
    (state) => state.ownerId
  );

  const dateTimePreferences =
    useDateTimePreferences();

  const identity = user as
    | { id?: string; _id?: string }
    | null;

  const userId =
    identity?.id ??
    identity?._id ??
    null;

  const preferences =
    isAuthenticated &&
    userId &&
    userId === ownerId &&
    settings
      ? settings.executionPreferences
      : DEFAULT_EXECUTION_PREFERENCES;

  // Local overrides only affect this modal.
  // They do not modify saved preferences.

  const [
    retryVisibilityOverride,
    setRetryVisibilityOverride,
  ] = useState<boolean | null>(null);

  const [
    skippedVisibilityOverride,
    setSkippedVisibilityOverride,
  ] = useState<boolean | null>(null);

  const showRetryAttempts =
    retryVisibilityOverride ??
    preferences.showRetryAttempts;

  const showSkippedNodes =
    skippedVisibilityOverride ??
    preferences.showSkippedNodes;

  // ========================================
  // EXECUTION STATE
  // ========================================

  const [execution, setExecution] =
    useState<Execution | null>(null);

  const [loadedGeneration, setLoadedGeneration] =
    useState<number | null>(null);

  const [isLoading, setIsLoading] =
    useState(true);

  const [error, setError] =
    useState("");

  const [reloadKey, setReloadKey] =
    useState(0);

  const [expandedNodes, setExpandedNodes] =
    useState<string[]>([]);

  const visibleExecution =
    isAuthenticated &&
    loadedGeneration === authGeneration &&
    execution?._id === executionId
      ? execution
      : null;

  // ========================================
  // DATE FORMATTING
  // ========================================

  const formatDate = (
    value?: string | null
  ) =>
    formatDateTime(
      value,
      dateTimePreferences,
      {
        includeTimezone: true,
      }
    );

  // ========================================
  // RESET LOCAL OVERRIDES
  // ========================================

  useEffect(() => {
    setRetryVisibilityOverride(null);
    setSkippedVisibilityOverride(null);
    setExpandedNodes([]);
  }, [
    executionId,
    authGeneration,
  ]);

  // ========================================
  // LOAD EXECUTION
  // ========================================

  useEffect(() => {
    if (!isAuthenticated) {
      return;
    }

    let cancelled = false;

    const isCurrentRequest = () =>
      !cancelled &&
      useAuthStore.getState().authGeneration ===
        authGeneration;

    const loadExecution = async () => {

      setIsLoading(true);
      setError("");
      setExecution(null);
      setLoadedGeneration(null);
      setExpandedNodes([]);

      try {

        const result =
          await executionService.getById(
            executionId
          );

        if (isCurrentRequest()) {
          setExecution(result);
          setLoadedGeneration(authGeneration);
        }

      } catch (requestError) {

        if (
          isCurrentRequest() &&
          !axios.isCancel(requestError)
        ) {
          setError(
            axios.isAxiosError(requestError)
              ? requestError.response?.data?.message ??
                "Unable to retrieve execution."
              : "Something went wrong."
          );
        }

      } finally {

        if (isCurrentRequest()) {
          setIsLoading(false);
        }

      }
    };

    void loadExecution();

    return () => {
      cancelled = true;
    };

  }, [
    executionId,
    reloadKey,
    authGeneration,
    isAuthenticated,
  ]);

  // ========================================
  // NODE VISIBILITY
  // ========================================

  const allNodes =
    visibleExecution?.nodeResults ?? [];

  const visibleNodes = showSkippedNodes
    ? allNodes
    : allNodes.filter(
        (node) => node.status !== "skipped"
      );

  const completedNodes = allNodes.filter(
    (node) => node.status === "completed"
  ).length;

  const failedNodes = allNodes.filter(
    (node) => node.status === "failed"
  ).length;

  const skippedNodes = allNodes.filter(
    (node) => node.status === "skipped"
  ).length;

  const retriedNodes =
    visibleNodes.filter(wasRetried).length;

  const hiddenNodeCount =
    allNodes.length - visibleNodes.length;

  const allExpanded =
    visibleNodes.length > 0 &&
    visibleNodes.every(
      (node) =>
        expandedNodes.includes(node.nodeId)
    );

  const hasExpandedNodes =
    visibleNodes.some(
      (node) =>
        expandedNodes.includes(node.nodeId)
    );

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
      visibleNodes.map(
        (node) => node.nodeId
      )
    );
  };

  const collapseAllNodes = () => {
    setExpandedNodes([]);
  };

  const expandRetriedNodes = () => {
    setExpandedNodes(
      visibleNodes
        .filter(wasRetried)
        .map((node) => node.nodeId)
    );
  };

  // ========================================
  // EXECUTION STATISTICS
  // ========================================

  const nodeStatistics = [
    {
      label: "Total nodes",
      value: allNodes.length,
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
  ];

  // ========================================
  // RENDER MODAL
  // ========================================

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">

      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="execution-details-title"
        className="max-h-[92vh] w-full max-w-4xl overflow-y-auto rounded-2xl border border-zinc-800 bg-[#111113]"
      >

        {/* MODAL HEADER */}

        <header className="sticky top-0 z-10 flex items-center justify-between gap-3 border-b border-zinc-800 bg-[#111113] p-5 sm:p-6">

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
                Inspect execution results and node logs.
              </p>

            </div>

          </div>

          <div className="flex items-center gap-2">

            <button
              type="button"
              disabled={isLoading}
              onClick={() =>
                setReloadKey(
                  (previous) => previous + 1
                )
              }
              aria-label="Refresh execution"
              className="rounded-lg p-2 text-zinc-500 hover:bg-zinc-800 hover:text-white disabled:opacity-40"
            >

              <RefreshCw
                size={18}
                className={
                  isLoading
                    ? "animate-spin"
                    : ""
                }
              />

            </button>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close execution details"
              className="rounded-lg p-2 text-zinc-500 hover:bg-zinc-800 hover:text-white"
            >
              <X size={22} />
            </button>

          </div>

        </header>

        {/* LOADING STATE */}

        {isLoading ? (

          <div className="flex min-h-72 items-center justify-center">

            <Loader2
              size={30}
              className="animate-spin text-violet-400"
            />

          </div>

        ) : error ? (

          <div className="space-y-4 p-6">

            <div
              role="alert"
              className="flex items-start gap-3 rounded-lg border border-red-500/20 bg-red-500/10 p-4 text-sm text-red-400"
            >

              <AlertCircle
                size={18}
                className="shrink-0"
              />

              <span className="break-words">
                {error}
              </span>

            </div>

            <button
              type="button"
              onClick={() =>
                setReloadKey(
                  (value) => value + 1
                )
              }
              className={controlButton}
            >
              <RefreshCw size={14} />
              Try again
            </button>

          </div>

        ) : visibleExecution ? (

          <div className="space-y-6 p-4 sm:p-6">

            {/* EXECUTION OVERVIEW */}

            <div className="flex flex-wrap items-center justify-between gap-4">

              <div className="min-w-0">

                <h3 className="break-words text-xl font-semibold">
                  {visibleExecution.workflowName}
                </h3>

                <p className="mt-2 text-xs text-zinc-500">
                  Workflow version{" "}
                  {visibleExecution.workflowVersion}
                </p>

              </div>

              <StatusBadge
                status={visibleExecution.status}
              />

            </div>

            {/* EXECUTION METADATA */}

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">

              {[
                {
                  label: "Duration",
                  value: formatDuration(
                    visibleExecution.durationMs
                  ),
                },
                {
                  label: "Trigger",
                  value: visibleExecution.trigger,
                },
                {
                  label: "Started",
                  value: formatDate(
                    visibleExecution.startedAt
                  ),
                },
                {
                  label: "Completed",
                  value: formatDate(
                    visibleExecution.completedAt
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

            {/* NODE STATISTICS */}

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">

              {nodeStatistics.map((item) => {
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

                    <p className={`mt-3 text-2xl font-semibold ${item.color}`}>
                      {item.value}
                    </p>

                  </div>
                );
              })}

            </div>

            {/* DISPLAY PREFERENCES */}

            <section className="space-y-3 rounded-xl border border-zinc-800 bg-zinc-900/30 p-4">

              <div>

                <h3 className="text-sm font-medium">
                  Display preferences
                </h3>

                <p className="mt-1 text-xs text-zinc-500">
                  Initially uses your saved account preferences.
                  Changes here apply only to this dialog.
                </p>

              </div>

              <div className="flex flex-wrap gap-2">

                <button
                  type="button"
                  aria-pressed={showRetryAttempts}
                  onClick={() =>
                    setRetryVisibilityOverride(
                      !showRetryAttempts
                    )
                  }
                  className={`inline-flex items-center gap-2 rounded-lg border px-3 py-2 text-xs ${
                    showRetryAttempts
                      ? "border-violet-500/20 bg-violet-500/10 text-violet-400"
                      : "border-zinc-800 text-zinc-500"
                  }`}
                >

                  {showRetryAttempts
                    ? <Eye size={15} />
                    : <EyeOff size={15} />}

                  Retry attempts

                </button>

                <button
                  type="button"
                  aria-pressed={showSkippedNodes}
                  onClick={() =>
                    setSkippedVisibilityOverride(
                      !showSkippedNodes
                    )
                  }
                  className={`inline-flex items-center gap-2 rounded-lg border px-3 py-2 text-xs ${
                    showSkippedNodes
                      ? "border-violet-500/20 bg-violet-500/10 text-violet-400"
                      : "border-zinc-800 text-zinc-500"
                  }`}
                >

                  {showSkippedNodes
                    ? <Eye size={15} />
                    : <EyeOff size={15} />}

                  Skipped nodes

                </button>

                {(retryVisibilityOverride !== null ||
                  skippedVisibilityOverride !== null) && (

                  <button
                    type="button"
                    onClick={() => {
                      setRetryVisibilityOverride(null);
                      setSkippedVisibilityOverride(null);
                    }}
                    className={controlButton}
                  >
                    <RotateCcw size={14} />
                    Use saved preferences
                  </button>

                )}

              </div>

              <p className="text-xs text-zinc-500">

                Timezone: {dateTimePreferences.timezone}

                {" · "}

                {dateTimePreferences.dateFormat}

                {" · "}

                {dateTimePreferences.timeFormat === "12h"
                  ? "12-hour clock"
                  : "24-hour clock"}

              </p>

            </section>

            {/* RETRY OVERVIEW */}

            {showRetryAttempts && (
              <ExecutionRetryOverview
                nodes={allNodes}
              />
            )}

            {/* EXECUTION ERROR */}

            {visibleExecution.error && (

              <div className="rounded-lg border border-red-500/20 bg-red-500/5 p-4">

                <div className="flex items-center gap-2 text-sm font-medium text-red-400">

                  <AlertCircle size={18} />

                  Execution error

                </div>

                <p className="mt-2 break-words text-sm text-red-300">
                  {visibleExecution.error}
                </p>

              </div>

            )}

            {/* WORKFLOW DATA */}

            <section>

              <h3 className="mb-4 font-semibold">
                Execution data
              </h3>

              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">

                <JsonPanel
                  title="Workflow input"
                  value={visibleExecution.input}
                />

                <JsonPanel
                  title="Workflow output"
                  value={visibleExecution.output}
                />

              </div>

            </section>

            {/* NODE EXECUTION LOGS */}

            <section className="space-y-4">

              <div className="flex flex-wrap items-center justify-between gap-3">

                <div>

                  <h3 className="font-semibold">
                    Node execution logs
                  </h3>

                  <p className="mt-1 text-xs text-zinc-500">

                    Showing {visibleNodes.length} of{" "}
                    {allNodes.length} nodes.

                  </p>

                </div>

                {visibleNodes.length > 0 && (

                  <div className="flex flex-wrap gap-2">

                    {showRetryAttempts &&
                      retriedNodes > 0 && (

                        <button
                          type="button"
                          onClick={expandRetriedNodes}
                          className={controlButton}
                        >
                          <RefreshCw size={13} />
                          Show retried nodes
                        </button>

                      )}

                    <button
                      type="button"
                      disabled={allExpanded}
                      onClick={expandAllNodes}
                      className={controlButton}
                    >
                      <ChevronDown size={13} />
                      Expand all
                    </button>

                    <button
                      type="button"
                      disabled={!hasExpandedNodes}
                      onClick={collapseAllNodes}
                      className={controlButton}
                    >
                      <ChevronRight size={13} />
                      Collapse all
                    </button>

                  </div>

                )}

              </div>

              {/* HIDDEN NODE INFORMATION */}

              {hiddenNodeCount > 0 && (

                <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-zinc-800 bg-zinc-900/40 p-3">

                  <div className="flex items-center gap-2 text-xs text-zinc-500">

                    <EyeOff size={15} />

                    {hiddenNodeCount} skipped{" "}
                    {hiddenNodeCount === 1
                      ? "node is"
                      : "nodes are"}{" "}
                    hidden.

                  </div>

                  <button
                    type="button"
                    onClick={() =>
                      setSkippedVisibilityOverride(true)
                    }
                    className="text-xs font-medium text-violet-400"
                  >
                    Show skipped nodes
                  </button>

                </div>

              )}

              {/* EMPTY NODE STATE */}

              {visibleNodes.length === 0 ? (

                <div className="rounded-xl border border-dashed border-zinc-800 p-8 text-center">

                  <Activity
                    size={25}
                    className="mx-auto text-zinc-600"
                  />

                  <p className="mt-3 text-sm text-zinc-400">

                    {allNodes.length === 0
                      ? "No node execution logs available."
                      : "All node logs are currently hidden."}

                  </p>

                </div>

              ) : (

                <div className="divide-y divide-zinc-800 overflow-hidden rounded-xl border border-zinc-800">

                  {visibleNodes.map((node) => {

                    const expanded =
                      expandedNodes.includes(
                        node.nodeId
                      );

                    const errorMessage =
                      node.errorDetails?.message ??
                      node.error;

                    return (
                      <div key={node.nodeId}>

                        {/* NODE HEADER */}

                        <button
                          type="button"
                          onClick={() =>
                            toggleNode(node.nodeId)
                          }
                          aria-expanded={expanded}
                          className="flex w-full items-center gap-3 p-4 text-left hover:bg-zinc-800/30"
                        >

                          <NodeStatusIcon
                            status={node.status}
                          />

                          <div className="min-w-0 flex-1">

                            <p className="break-words text-sm font-medium">
                              {node.nodeLabel}
                            </p>

                            <p className="mt-1 break-all text-xs text-zinc-600">
                              {node.nodeId}
                            </p>

                            {showRetryAttempts && (
                              <NodeRetryIndicators
                                node={node}
                              />
                            )}

                          </div>

                          <StatusBadge
                            status={node.status}
                          />

                          <span className="hidden shrink-0 text-xs text-zinc-500 sm:block">

                            {formatDuration(
                              node.durationMs
                            )}

                          </span>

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

                        {/* EXPANDED NODE DETAILS */}

                        {expanded && (

                          <div className="space-y-4 border-t border-zinc-800 bg-zinc-950/30 p-4">

                            <div className="flex flex-wrap gap-4 text-xs text-zinc-500">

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

                            {/* FINAL NODE ERROR */}

                            {errorMessage && (

                              <div className="space-y-2 rounded-lg border border-red-500/15 bg-red-500/10 p-3">

                                <div className="flex items-center gap-2 text-xs font-medium text-red-400">

                                  <AlertCircle size={15} />

                                  Node error

                                </div>

                                <p className="break-words text-xs text-red-400">
                                  {errorMessage}
                                </p>

                                {node.errorDetails && (

                                  <div className="flex flex-wrap gap-2 text-[11px] text-zinc-400">

                                    <span>
                                      Code:{" "}
                                      {node.errorDetails.code}
                                    </span>

                                    <span>
                                      Category:{" "}
                                      {node.errorDetails.category}
                                    </span>

                                    {node.errorDetails.statusCode !== undefined && (

                                      <span>
                                        HTTP:{" "}
                                        {node.errorDetails.statusCode}
                                      </span>

                                    )}

                                  </div>

                                )}

                                {node.error &&
                                  node.error !== errorMessage && (

                                    <p className="break-words text-xs text-red-400">
                                      {node.error}
                                    </p>

                                  )}

                              </div>

                            )}

                            {/* RETRY HISTORY */}

                            {showRetryAttempts &&
                              hasRetryMetadata(node) && (

                                <RetryAttemptHistory

                                  {...(
                                    node.attempts !== undefined
                                      ? {
                                          attempts: node.attempts,
                                        }
                                      : {}
                                  )}

                                  {...(
                                    node.retrySummary !== undefined
                                      ? {
                                          summary: node.retrySummary,
                                        }
                                      : {}
                                  )}

                                  {...(
                                    node.errorDetails !== undefined
                                      ? {
                                          errorDetails: node.errorDetails,
                                        }
                                      : {}
                                  )}

                                />

                              )}

                            {/* NODE INPUT AND OUTPUT */}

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

            {/* EXECUTION IDENTIFIER */}

            <div className="break-all rounded-lg border border-zinc-800 p-4 text-xs text-zinc-500">

              Execution ID: {visibleExecution._id}

            </div>

          </div>

        ) : (

          <div className="p-8 text-center text-sm text-zinc-500">
            Execution details are unavailable.
          </div>

        )}

      </div>

    </div>
  );
}