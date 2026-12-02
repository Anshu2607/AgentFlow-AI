import {
  useEffect,
  useRef,
  useState,
} from "react";

import axios from "axios";

import {
  X,
  Play,
  Loader2,
  CheckCircle2,
  AlertCircle,
  SkipForward,
  Clock,
  Eye,
  EyeOff,
  ShieldCheck,
  AlertTriangle,
  ExternalLink,
} from "lucide-react";

import { executionService } from "../services/execution.service";

import { useAuthStore } from "../store/auth.store";
import { useSettingsStore } from "../store/settings.store";

import {
  DEFAULT_EXECUTION_PREFERENCES,
} from "../types/settings.types";

import {
  formatDuration,
  formatDateTime,
  useDateTimePreferences,
} from "../utils/dateTime.utils";

import ExecutionDetails from "./ExecutionDetails";

import type {
  Workflow,
} from "../types/workflow.types";

import type {
  Execution,
} from "../types/execution.types";

// ==========================================
// COMPONENT PROPS
// ==========================================

interface RunWorkflowModalProps {
  workflow: Workflow;
  onClose: () => void;
}

// ==========================================
// STATUS CONFIGURATION
// ==========================================

const statusStyles: Record<string, string> = {
  completed:
    "border-emerald-500/20 bg-emerald-500/5 text-emerald-400",

  failed:
    "border-red-500/20 bg-red-500/5 text-red-400",

  running:
    "border-blue-500/20 bg-blue-500/5 text-blue-400",

  pending:
    "border-amber-500/20 bg-amber-500/5 text-amber-400",

  cancelled:
    "border-zinc-800 bg-zinc-900 text-zinc-400",
};

const secondaryButton =
  "inline-flex items-center justify-center gap-2 rounded-lg border border-zinc-800 px-4 py-2.5 text-sm text-zinc-400 transition hover:bg-zinc-800 hover:text-white disabled:cursor-not-allowed disabled:opacity-40";

// ==========================================
// EXECUTION STATUS ICON
// ==========================================

function ExecutionStatusIcon({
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
// RUN WORKFLOW MODAL
// ==========================================

export default function RunWorkflowModal({
  workflow,
  onClose,
}: RunWorkflowModalProps) {

  // ========================================
  // AUTHENTICATION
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

  // ========================================
  // ACCOUNT SETTINGS
  // ========================================

  const ownerId = useSettingsStore(
    (state) => state.ownerId
  );

  const settings = useSettingsStore(
    (state) => state.settings
  );

  const requiresReauthentication =
    useSettingsStore(
      (state) =>
        state.requiresReauthentication
    );

  const dateTimePreferences =
    useDateTimePreferences();

  const identity = user as
    | {
        id?: string;
        _id?: string;
      }
    | null;

  const userId =
    identity?.id ??
    identity?._id ??
    null;

  const ownsSettings =
    isAuthenticated &&
    Boolean(userId) &&
    userId === ownerId;

  const preferences =
    ownsSettings && settings
      ? settings.executionPreferences
      : DEFAULT_EXECUTION_PREFERENCES;

  const confirmManualExecution =
    preferences.confirmManualExecution;

  const openExecutionDetails =
    preferences.openExecutionDetails;

  // ========================================
  // EXECUTION STATE
  // ========================================

  const [input, setInput] = useState(
    JSON.stringify(
      {
        message: "Hello AgentFlow",
      },
      null,
      2
    )
  );

  const [isRunning, setIsRunning] =
    useState(false);

  const [error, setError] =
    useState("");

  const [execution, setExecution] =
    useState<Execution | null>(null);

  const [
    executionGeneration,
    setExecutionGeneration,
  ] = useState<number | null>(null);

  const [
    detailsExecutionId,
    setDetailsExecutionId,
  ] = useState<string | null>(null);

  const [
    pendingInput,
    setPendingInput,
  ] = useState<Record<string, unknown> | null>(
    null
  );

  const [
    showSkippedOverride,
    setShowSkippedOverride,
  ] = useState<boolean | null>(null);

  // Prevent duplicate execution requests
  // before React finishes updating state.

  const executionInProgress =
    useRef(false);

  const mountedRef =
    useRef(false);

  const initialGeneration =
    useRef(authGeneration);

  // ========================================
  // COMPONENT LIFECYCLE
  // ========================================

  useEffect(() => {
    mountedRef.current = true;

    return () => {
      mountedRef.current = false;
    };
  }, []);

  // ========================================
  // ACCOUNT CHANGE PROTECTION
  // ========================================

  useEffect(() => {
    if (
      initialGeneration.current !==
      authGeneration
    ) {
      onClose();
    }
  }, [
    authGeneration,
    onClose,
  ]);

  // ========================================
  // DERIVED STATE
  // ========================================

  const visibleExecution =
    isAuthenticated &&
    executionGeneration === authGeneration
      ? execution
      : null;

  const showSkippedNodes =
    showSkippedOverride ??
    preferences.showSkippedNodes;

  const allNodes =
    visibleExecution?.nodeResults ?? [];

  const visibleNodes =
    showSkippedNodes
      ? allNodes
      : allNodes.filter(
          (node) =>
            node.status !== "skipped"
        );

  const hiddenNodes =
    allNodes.length -
    visibleNodes.length;

  const isManualWorkflow =
    workflow.nodes.filter(
      (node) =>
        String(node.type)
          .endsWith("_trigger")
    ).length === 1 &&
    workflow.nodes.some(
      (node) =>
        node.type === "manual_trigger"
    );

  const canRun =
    isAuthenticated &&
    !requiresReauthentication &&
    workflow.status === "active" &&
    isManualWorkflow &&
    initialGeneration.current ===
      authGeneration;

  // ========================================
  // VALIDATE EXECUTION INPUT
  // ========================================

  const parseInput = ():
    Record<string, unknown> => {

    let parsed: unknown;

    try {
      parsed = JSON.parse(input);
    } catch {
      throw new Error(
        "Invalid JSON. Please check your execution input."
      );
    }

    if (
      typeof parsed !== "object" ||
      parsed === null ||
      Array.isArray(parsed)
    ) {
      throw new Error(
        "Input must be a valid JSON object."
      );
    }

    return parsed as Record<
      string,
      unknown
    >;
  };

  // ========================================
  // EXECUTE WORKFLOW
  // ========================================

  const executeWorkflow = async (
    parsedInput: Record<string, unknown>
  ) => {

    if (
      executionInProgress.current ||
      !canRun
    ) {
      return;
    }

    const currentAuth =
      useAuthStore.getState();

    if (
      !currentAuth.isAuthenticated ||
      currentAuth.authGeneration !==
        authGeneration
    ) {
      return;
    }

    if (
      useSettingsStore.getState()
        .requiresReauthentication
    ) {
      setError(
        "Please sign in again before executing a workflow."
      );

      return;
    }

    // Capture the execution preference
    // at the time the request is submitted.

    const shouldOpenDetails =
      openExecutionDetails;

    const requestGeneration =
      authGeneration;

    const isCurrentRequest = () =>
      mountedRef.current &&
      useAuthStore.getState()
        .authGeneration ===
        requestGeneration;

    // Acquire the request lock.

    executionInProgress.current = true;

    setIsRunning(true);
    setError("");
    setPendingInput(null);
    setExecution(null);
    setExecutionGeneration(null);
    setDetailsExecutionId(null);
    setShowSkippedOverride(null);

    try {

      const result =
        await executionService.execute(
          workflow._id,
          {
            input: parsedInput,
          }
        );

      if (!isCurrentRequest()) {
        return;
      }

      setExecution(result);

      setExecutionGeneration(
        requestGeneration
      );

      if (
        shouldOpenDetails &&
        result._id
      ) {
        setDetailsExecutionId(
          result._id
        );
      }

    } catch (requestError) {

      if (!isCurrentRequest()) {
        return;
      }

      if (axios.isAxiosError(requestError)) {

        const responseMessage =
          requestError.response?.data
            ?.message;

        const message =
          typeof responseMessage === "string"
            ? responseMessage
            : "Execution request failed.";

        setError(
          `${message} Check execution history before retrying, because the workflow may already have started.`
        );

      } else {

        setError(
          "Unable to confirm the execution result. Check execution history before retrying."
        );

      }

    } finally {

      executionInProgress.current =
        false;

      if (isCurrentRequest()) {
        setIsRunning(false);
      }

    }
  };

  // ========================================
  // PREPARE MANUAL EXECUTION
  // ========================================

  const handleRun = () => {

    if (
      executionInProgress.current ||
      isRunning ||
      pendingInput !== null
    ) {
      return;
    }

    setError("");

    if (!canRun) {
      setError(
        "Only active manual-trigger workflows can be executed here."
      );

      return;
    }

    try {

      const parsedInput =
        parseInput();

      if (confirmManualExecution) {

        // Display an explicit confirmation
        // before sending the API request.

        setPendingInput(parsedInput);

        return;
      }

      // Confirmation is disabled.
      // Execute using the validated input.

      void executeWorkflow(parsedInput);

    } catch (validationError) {

      setError(
        validationError instanceof Error
          ? validationError.message
          : "Invalid execution input."
      );

    }
  };

  // ========================================
  // CONFIRM EXECUTION
  // ========================================

  const handleConfirmRun = () => {

    if (
      pendingInput === null ||
      executionInProgress.current
    ) {
      return;
    }

    void executeWorkflow(
      pendingInput
    );
  };

  // ========================================
  // CLOSE MODAL
  // ========================================

  const handleClose = () => {

    if (
      isRunning ||
      executionInProgress.current
    ) {
      return;
    }

    onClose();
  };

  // ========================================
  // OPEN EXECUTION DETAILS
  // ========================================

  if (
    detailsExecutionId &&
    visibleExecution
  ) {
    return (
      <ExecutionDetails
        executionId={detailsExecutionId}
        onClose={() =>
          setDetailsExecutionId(null)
        }
      />
    );
  }

  // ========================================
  // RENDER MODAL
  // ========================================

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">

      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="run-workflow-title"
        className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-zinc-800 bg-[#111113]"
      >

        {/* MODAL HEADER */}

        <header className="sticky top-0 z-10 flex items-center justify-between gap-3 border-b border-zinc-800 bg-[#111113] p-6">

          <div className="flex min-w-0 items-center gap-3">

            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-violet-500/10">

              <Play
                size={22}
                className="text-violet-400"
              />

            </div>

            <div className="min-w-0">

              <h2
                id="run-workflow-title"
                className="text-lg font-semibold"
              >
                Run workflow
              </h2>

              <p className="mt-1 truncate text-sm text-zinc-500">

                {workflow.name}

              </p>

            </div>

          </div>

          <button
            type="button"
            onClick={handleClose}
            disabled={isRunning}
            aria-label="Close execution window"
            className="text-zinc-500 hover:text-white disabled:opacity-40"
          >
            <X size={22} />
          </button>

        </header>

        {/* MODAL CONTENT */}

        <div className="space-y-5 p-6">

          {/* ERROR STATE */}

          {error && (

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

          )}

          {/* EXECUTION AVAILABILITY */}

          {!canRun && (

            <div className="flex items-start gap-3 rounded-lg border border-amber-500/20 bg-amber-500/5 p-4 text-xs text-amber-400">

              <AlertTriangle
                size={17}
                className="shrink-0"
              />

              <p>
                Manual execution is currently unavailable.
                Ensure your account is authenticated and
                this workflow is active with a manual trigger.
              </p>

            </div>

          )}

          {/* SAVED EXECUTION PREFERENCES */}

          <section className="space-y-3 rounded-xl border border-zinc-800 bg-zinc-900/30 p-4">

            <div className="flex items-center gap-2">

              <ShieldCheck
                size={17}
                className="text-violet-400"
              />

              <h3 className="text-sm font-medium">
                Execution preferences
              </h3>

            </div>

            <div className="flex flex-wrap gap-2">

              <span
                className={`rounded-md px-2.5 py-1.5 text-[11px] ${
                  confirmManualExecution
                    ? "bg-emerald-500/10 text-emerald-400"
                    : "bg-amber-500/10 text-amber-400"
                }`}
              >

                Confirmation{" "}

                {confirmManualExecution
                  ? "enabled"
                  : "disabled"}

              </span>

              <span
                className={`rounded-md px-2.5 py-1.5 text-[11px] ${
                  openExecutionDetails
                    ? "bg-violet-500/10 text-violet-400"
                    : "bg-zinc-800 text-zinc-400"
                }`}
              >

                Automatic results{" "}

                {openExecutionDetails
                  ? "enabled"
                  : "disabled"}

              </span>

            </div>

            <p className="text-xs leading-relaxed text-zinc-500">

              These preferences are managed from
              Settings → Execution preferences.

            </p>

          </section>

          {/* EXECUTION INPUT */}

          <section>

            <label
              htmlFor="execution-input"
              className="mb-2 block text-sm font-medium"
            >
              Execution input
            </label>

            <textarea
              id="execution-input"
              value={input}
              onChange={(event) =>
                setInput(event.target.value)
              }
              rows={7}
              spellCheck={false}
              disabled={
                isRunning ||
                pendingInput !== null
              }
              className="w-full resize-y rounded-lg border border-zinc-800 bg-[#09090b] px-4 py-3 font-mono text-sm text-violet-300 outline-none focus:border-violet-500 disabled:opacity-60"
            />

            <div className="mt-2 flex flex-wrap items-center justify-between gap-2">

              <p className="text-xs text-zinc-500">
                Enter a valid JSON object as workflow input.
              </p>

              <button
                type="button"
                disabled={
                  isRunning ||
                  pendingInput !== null
                }
                onClick={() =>
                  setInput(
                    JSON.stringify(
                      {},
                      null,
                      2
                    )
                  )
                }
                className="text-xs text-violet-400 disabled:opacity-40"
              >
                Clear input
              </button>

            </div>

          </section>

          {/* CONFIRMATION PANEL */}

          {pendingInput !== null && (

            <section className="space-y-4 rounded-xl border border-amber-500/20 bg-amber-500/5 p-4">

              <div className="flex items-start gap-3">

                <AlertTriangle
                  size={20}
                  className="mt-0.5 shrink-0 text-amber-400"
                />

                <div>

                  <h3 className="text-sm font-semibold text-amber-400">
                    Confirm workflow execution
                  </h3>

                  <p className="mt-2 text-xs leading-relaxed text-zinc-400">

                    You are about to execute{" "}

                    <strong>
                      {workflow.name}
                    </strong>.

                    This workflow may send emails,
                    call external APIs or perform
                    other automated actions.

                  </p>

                </div>

              </div>

              <div className="grid grid-cols-2 gap-3">

                <div className="rounded-lg border border-zinc-800 p-3">

                  <p className="text-xs text-zinc-500">
                    Workflow nodes
                  </p>

                  <p className="mt-1 text-lg font-semibold">
                    {workflow.nodes.length}
                  </p>

                </div>

                <div className="rounded-lg border border-zinc-800 p-3">

                  <p className="text-xs text-zinc-500">
                    Workflow version
                  </p>

                  <p className="mt-1 text-lg font-semibold">
                    {workflow.version}
                  </p>

                </div>

              </div>

              <div className="flex flex-wrap justify-end gap-2">

                <button
                  type="button"
                  onClick={() =>
                    setPendingInput(null)
                  }
                  className={secondaryButton}
                >
                  Cancel
                </button>

                <button
                  type="button"
                  disabled={!canRun || isRunning}
                  onClick={handleConfirmRun}
                  className="inline-flex items-center gap-2 rounded-lg bg-violet-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-violet-500 disabled:opacity-50"
                >

                  <Play size={15} />

                  Confirm and run

                </button>

              </div>

            </section>

          )}

          {/* RUNNING STATE */}

          {isRunning && (

            <div
              role="status"
              className="flex items-center gap-3 rounded-lg border border-violet-500/20 bg-violet-500/5 p-4"
            >

              <Loader2
                size={23}
                className="shrink-0 animate-spin text-violet-400"
              />

              <div>

                <p className="text-sm font-medium">
                  Executing workflow...
                </p>

                <p className="mt-1 text-xs text-zinc-500">

                  Waiting for the execution engine.
                  Please avoid submitting another request.

                </p>

              </div>

            </div>

          )}

          {/* EXECUTION RESULTS */}

          {visibleExecution && (

            <section className="space-y-5">

              {/* EXECUTION STATUS */}

              <div
                className={`space-y-3 rounded-xl border p-4 ${
                  statusStyles[
                    visibleExecution.status
                  ] ??
                  "border-zinc-800 bg-zinc-900 text-zinc-400"
                }`}
              >

                <div className="flex flex-wrap items-center justify-between gap-3">

                  <div className="flex items-center gap-2">

                    <ExecutionStatusIcon
                      status={visibleExecution.status}
                    />

                    <p className="font-medium capitalize">

                      Execution{" "}
                      {visibleExecution.status}

                    </p>

                  </div>

                  <button
                    type="button"
                    onClick={() =>
                      setDetailsExecutionId(
                        visibleExecution._id
                      )
                    }
                    className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-700 px-3 py-2 text-xs text-violet-400 hover:border-violet-500/40"
                  >

                    <ExternalLink size={14} />

                    View full details

                  </button>

                </div>

                <div className="grid gap-2 text-xs text-zinc-400 sm:grid-cols-2">

                  <p>

                    Duration:{" "}

                    {formatDuration(
                      visibleExecution.durationMs
                    )}

                  </p>

                  <p>

                    Started:{" "}

                    {formatDateTime(
                      visibleExecution.startedAt,
                      dateTimePreferences
                    )}

                  </p>

                </div>

                {visibleExecution.error && (

                  <p className="break-words text-sm text-red-400">

                    {visibleExecution.error}

                  </p>

                )}

              </div>

              {/* NODE EXECUTION RESULTS */}

              <section className="space-y-3">

                <div className="flex flex-wrap items-center justify-between gap-3">

                  <div>

                    <h3 className="text-sm font-medium">

                      Node execution results

                    </h3>

                    <p className="mt-1 text-xs text-zinc-500">

                      Showing {visibleNodes.length} of{" "}
                      {allNodes.length} nodes.

                    </p>

                  </div>

                  <button
                    type="button"
                    aria-pressed={showSkippedNodes}
                    onClick={() =>
                      setShowSkippedOverride(
                        !showSkippedNodes
                      )
                    }
                    className="inline-flex items-center gap-2 rounded-lg border border-zinc-800 px-3 py-2 text-xs text-zinc-400 hover:text-violet-400"
                  >

                    {showSkippedNodes
                      ? <Eye size={14} />
                      : <EyeOff size={14} />}

                    Skipped nodes

                  </button>

                </div>

                {hiddenNodes > 0 && (

                  <p className="text-xs text-zinc-500">

                    {hiddenNodes} skipped{" "}

                    {hiddenNodes === 1
                      ? "node is"
                      : "nodes are"}{" "}

                    hidden by your display preferences.

                  </p>

                )}

                <div className="divide-y divide-zinc-800 overflow-hidden rounded-lg border border-zinc-800">

                  {visibleNodes.length === 0 ? (

                    <p className="p-5 text-center text-xs text-zinc-500">

                      No visible node execution results.

                    </p>

                  ) : (

                    visibleNodes.map((node) => (

                      <div
                        key={node.nodeId}
                        className="flex items-center gap-3 p-3"
                      >

                        <ExecutionStatusIcon
                          status={node.status}
                        />

                        <div className="min-w-0 flex-1">

                          <p className="break-words text-sm">

                            {node.nodeLabel}

                          </p>

                          {preferences.showRetryAttempts &&
                            (node.retrySummary?.retryCount ?? 0) > 0 && (

                              <p className="mt-1 text-[11px] text-violet-400">

                                {node.retrySummary?.retryCount}{" "}
                                retries

                              </p>

                            )}

                        </div>

                        <span className="shrink-0 text-xs capitalize text-zinc-500">

                          {node.status}

                        </span>

                        <span className="hidden shrink-0 text-xs text-zinc-600 sm:inline">

                          {formatDuration(
                            node.durationMs
                          )}

                        </span>

                      </div>

                    ))

                  )}

                </div>

              </section>

              {/* EXECUTION OUTPUT */}

              <section>

                <h3 className="mb-3 text-sm font-medium">

                  Execution output

                </h3>

                <pre className="max-h-64 overflow-auto whitespace-pre-wrap break-all rounded-lg border border-zinc-800 bg-[#09090b] p-4 text-xs text-emerald-400">

                  {JSON.stringify(
                    visibleExecution.output ?? null,
                    null,
                    2
                  )}

                </pre>

              </section>

              {/* EXECUTION ID */}

              <div className="break-all rounded-lg border border-zinc-800 p-3 text-xs text-zinc-500">

                Execution ID:{" "}

                {visibleExecution._id}

              </div>

            </section>

          )}

        </div>

        {/* MODAL FOOTER */}

        <footer className="flex flex-wrap justify-end gap-3 border-t border-zinc-800 p-6">

          <button
            type="button"
            onClick={handleClose}
            disabled={isRunning}
            className={secondaryButton}
          >
            Close
          </button>

          <button
            type="button"
            onClick={handleRun}
            disabled={
              isRunning ||
              !canRun ||
              pendingInput !== null
            }
            className="inline-flex items-center gap-2 rounded-lg bg-violet-600 px-5 py-2.5 text-sm font-medium text-white hover:bg-violet-500 disabled:cursor-not-allowed disabled:opacity-50"
          >

            {isRunning ? (

              <Loader2
                size={16}
                className="animate-spin"
              />

            ) : (

              <Play size={16} />

            )}

            {isRunning
              ? "Running..."
              : visibleExecution
                ? "Run again"
                : "Run workflow"}

          </button>

        </footer>

      </div>

    </div>
  );
}