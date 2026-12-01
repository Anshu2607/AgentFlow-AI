import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import axios from "axios";

import {
  Plus,
  Search,
  Workflow,
  Play,
  Pencil,
  Eye,
  Trash2,
  History,
  Loader2,
  ChevronLeft,
  ChevronRight,
  GitBranch,
  Power,
  RefreshCw,
  AlertCircle,
  Sparkles,
  LayoutDashboard,
  Webhook,
  Zap,
  Clock3,
} from "lucide-react";

import { workflowService } from "../services/workflow.service";

import RunWorkflowModal from "../components/RunWorkflowModal";

import type {
  Workflow as WorkflowData,
  WorkflowStatus,
  Pagination,
} from "../types/workflow.types";

const getErrorMessage = (error: unknown): string => {
  if (axios.isAxiosError(error)) {
    return (
      error.response?.data?.message ??
      "Unable to connect to the server."
    );
  }

  return error instanceof Error
    ? error.message
    : "Something went wrong.";
};

const secondaryButton =
  "inline-flex items-center justify-center gap-2 rounded-lg border border-zinc-800 px-3 py-2 text-xs text-zinc-400 hover:text-white hover:border-zinc-700 transition-colors disabled:opacity-40 disabled:cursor-not-allowed";

export default function Workflows() {
  const navigate = useNavigate();

  const [workflows, setWorkflows] =
    useState<WorkflowData[]>([]);

  const [pagination, setPagination] =
    useState<Pagination | null>(null);

  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");

  const [status, setStatus] =
    useState<WorkflowStatus | "all">("all");

  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [reloadKey, setReloadKey] = useState(0);

  const [runningWorkflow, setRunningWorkflow] =
    useState<WorkflowData | null>(null);

  const [busyId, setBusyId] =
    useState<string | null>(null);

  // Debounced search.

  useEffect(() => {
    const timer = setTimeout(() => {
      setPage(1);
      setDebouncedSearch(search.trim());
    }, 350);

    return () => clearTimeout(timer);
  }, [search]);

  // Fetch workflows from the backend.

  useEffect(() => {
    let cancelled = false;

    const loadWorkflows = async () => {
      setIsLoading(true);
      setError("");

      try {
        const result = await workflowService.getAll({
          page,
          limit: 9,
          search: debouncedSearch || undefined,
          status: status === "all" ? undefined : status,
        });

        if (cancelled) return;

        if (
          page > 1 &&
          page > Math.max(1, result.pagination.totalPages)
        ) {
          setPage(
            Math.max(1, result.pagination.totalPages)
          );
          return;
        }

        setWorkflows(result.workflows);
        setPagination(result.pagination);

      } catch (error) {
        if (!cancelled) {
          setError(getErrorMessage(error));
        }
      } finally {
        if (!cancelled) {
          setIsLoading(false);
        }
      }
    };

    void loadWorkflows();

    return () => {
      cancelled = true;
    };
  }, [page, debouncedSearch, status, reloadKey]);

  const reload = () => {
    setReloadKey((value) => value + 1);
  };

  // Open a new visual workflow editor.

  const handleCreateWorkflow = () => {
    navigate("/workflow-editor");
  };

  // Open the AI Workflow Generator.

  const handleGenerateWorkflow = () => {
    navigate("/ai-generator");
  };

  // Open an existing workflow in the visual editor.
  // Draft workflows are editable.
  // Active and archived workflows are read-only.

  const handleOpenWorkflow = (
    workflow: WorkflowData
  ) => {
    navigate(
      `/workflow-editor?id=${encodeURIComponent(
        workflow._id
      )}`
    );
  };

  // Activate or deactivate a workflow.

  const handleToggleStatus = async (
    workflow: WorkflowData
  ) => {
    if (busyId !== null) return;

    setBusyId(workflow._id);
    setError("");
    setNotice("");

    try {
      if (workflow.status === "active") {
        await workflowService.deactivate(
          workflow._id
        );

        setNotice(
          "Workflow deactivated successfully."
        );
      } else {
        await workflowService.activate(
          workflow._id
        );

        setNotice(
          "Workflow activated successfully."
        );
      }

      reload();

    } catch (error) {
      setError(getErrorMessage(error));
    } finally {
      setBusyId(null);
    }
  };

  // Delete an existing workflow.

  const handleDelete = async (
    workflow: WorkflowData
  ) => {
    if (busyId !== null) return;

    const confirmed = window.confirm(
      `Delete "${workflow.name}"? This cannot be undone.`
    );

    if (!confirmed) return;

    setBusyId(workflow._id);
    setError("");
    setNotice("");

    try {
      await workflowService.remove(workflow._id);

      setNotice(
        "Workflow deleted successfully."
      );

      reload();

    } catch (error) {
      setError(getErrorMessage(error));
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="min-w-0 space-y-6">

      {/* Page Header */}

      <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">

        <div>
          <h1 className="text-3xl font-semibold tracking-tight">
            Workflows
          </h1>

          <p className="mt-2 text-sm text-zinc-400">
            Create, manage and execute intelligent automations.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">

          <button
            type="button"
            onClick={handleGenerateWorkflow}
            className="flex items-center justify-center gap-2 rounded-lg border border-violet-500/20 bg-violet-500/10 px-4 py-3 text-sm font-medium text-violet-400 transition-colors hover:bg-violet-500/20"
          >
            <Sparkles size={17} />
            Generate with AI
          </button>

          <button
            type="button"
            onClick={handleCreateWorkflow}
            className="flex items-center justify-center gap-2 rounded-lg bg-violet-600 px-4 py-3 text-sm font-medium text-white transition-colors hover:bg-violet-500"
          >
            <Plus size={18} />
            New Workflow
          </button>

        </div>

      </header>

      {/* Success Notification */}

      {notice && (
        <div
          role="status"
          className="flex items-center justify-between gap-3 rounded-lg border border-emerald-500/20 bg-emerald-500/5 p-4 text-sm text-emerald-400"
        >
          <span>{notice}</span>

          <button
            type="button"
            onClick={() => setNotice("")}
            className="text-xs"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Error Notification */}

      {error && (
        <div
          role="alert"
          className="flex items-center gap-3 rounded-lg border border-red-500/20 bg-red-500/5 p-4 text-sm text-red-400"
        >
          <AlertCircle size={19} className="shrink-0" />

          <span className="flex-1">{error}</span>

          <button
            type="button"
            onClick={() => setError("")}
            className="text-xs"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Search and Filters */}

      <div className="flex flex-col gap-3 sm:flex-row">

        <div className="relative flex-1">

          <Search
            size={18}
            className="absolute left-4 top-1/2 -translate-y-1/2 text-zinc-500"
          />

          <input
            value={search}
            onChange={(event) =>
              setSearch(event.target.value)
            }
            placeholder="Search workflows..."
            aria-label="Search workflows"
            maxLength={100}
            className="w-full rounded-lg border border-zinc-800 bg-[#111113] py-3 pl-11 pr-4 text-sm outline-none placeholder:text-zinc-600 focus:border-violet-500"
          />

        </div>

        <select
          value={status}
          aria-label="Filter workflow status"
          onChange={(event) => {
            setStatus(
              event.target.value as WorkflowStatus | "all"
            );

            setPage(1);
          }}
          className="rounded-lg border border-zinc-800 bg-[#111113] px-4 py-3 text-sm outline-none"
        >
          <option value="all">All statuses</option>
          <option value="draft">Draft</option>
          <option value="active">Active</option>
          <option value="archived">Archived</option>
        </select>

        <button
          type="button"
          onClick={reload}
          disabled={isLoading}
          aria-label="Refresh workflows"
          className="flex items-center justify-center rounded-lg border border-zinc-800 bg-[#111113] px-4 py-3 text-zinc-400 hover:text-white disabled:opacity-50"
        >
          <RefreshCw
            size={18}
            className={isLoading ? "animate-spin" : ""}
          />
        </button>

      </div>

      {/* Workflow Count */}

      {pagination && (
        <p className="text-xs text-zinc-500">
          {pagination.total} workflow
          {pagination.total === 1 ? "" : "s"} found
        </p>
      )}

      {/* Loading State */}

      {isLoading ? (
        <div className="flex min-h-72 items-center justify-center">
          <Loader2
            size={30}
            className="animate-spin text-violet-400"
          />
        </div>

      ) : workflows.length === 0 ? (

        /* Empty State */

        <div className="rounded-xl border border-dashed border-zinc-800 bg-[#111113] px-6 py-16 text-center">

          <div className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-2xl bg-violet-500/10">
            <Workflow
              size={30}
              className="text-violet-400"
            />
          </div>

          <h2 className="font-semibold">
            {error
              ? "Unable to load workflows"
              : "No workflows found"}
          </h2>

          <p className="mt-2 text-sm text-zinc-500">
            {error
              ? "Refresh the page to try again."
              : "Create a workflow or adjust your filters."}
          </p>

          <button
            type="button"
            onClick={
              error ? reload : handleCreateWorkflow
            }
            className="mt-6 inline-flex items-center gap-2 rounded-lg bg-violet-600 px-4 py-2.5 text-sm hover:bg-violet-500"
          >
            {error
              ? <RefreshCw size={17} />
              : <Plus size={17} />}

            {error ? "Try again" : "Create workflow"}
          </button>

        </div>

      ) : (

        /* Workflow Cards */

        <div className="grid grid-cols-1 gap-4 xl:grid-cols-2 2xl:grid-cols-3">

          {workflows.map((workflow) => {
            const isDraft = workflow.status === "draft";
            const isActive = workflow.status === "active";
            const isArchived = workflow.status === "archived";

            const triggerNodes = workflow.nodes.filter(
              (node) => String(node.type).endsWith("_trigger")
            );

            const triggerType =
              triggerNodes.length === 1
                ? triggerNodes[0].type
                : undefined;

            const isManualWorkflow =
              triggerType === "manual_trigger";

            const isWebhookWorkflow =
              triggerType === "webhook_trigger";

            const isScheduleWorkflow =
              triggerType === "schedule_trigger";

            const containsAI = workflow.nodes.some(
              (node) => node.type === "ai_agent"
            );

            return (
              <article
                key={workflow._id}
                className="flex min-w-0 flex-col rounded-xl border border-zinc-800 bg-[#111113] p-5 transition-colors hover:border-zinc-700"
              >

                {/* Workflow Header */}

                <div className="flex items-start gap-3">

                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-violet-500/10">

                    {containsAI ? (
                      <Sparkles
                        size={22}
                        className="text-violet-400"
                      />
                    ) : (
                      <Workflow
                        size={22}
                        className="text-violet-400"
                      />
                    )}

                  </div>

                  <div className="min-w-0 flex-1">

                    <button
                      type="button"
                      onClick={() =>
                        handleOpenWorkflow(workflow)
                      }
                      disabled={busyId !== null}
                      className="text-left text-sm font-semibold wrap-break-word transition-colors hover:text-violet-400 disabled:opacity-50"
                    >
                      {workflow.name}
                    </button>

                    <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-zinc-500">
                      {workflow.description ||
                        "No description provided."}
                    </p>

                  </div>

                  <span
                    className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] capitalize ${
                      isActive
                        ? "bg-emerald-500/10 text-emerald-400"
                        : isDraft
                          ? "bg-amber-500/10 text-amber-400"
                          : "bg-zinc-800 text-zinc-400"
                    }`}
                  >
                    {workflow.status}
                  </span>

                </div>

                {/* Workflow Metadata */}

                <div className="mt-6 flex flex-wrap items-center gap-4 text-xs text-zinc-500">

                  <span className="flex items-center gap-1.5">
                    <Workflow size={14} />
                    {workflow.nodes.length} nodes
                  </span>

                  <span className="flex items-center gap-1.5">
                    <GitBranch size={14} />
                    {workflow.edges.length} edges
                  </span>

                  <span>
                    Version {workflow.version}
                  </span>

                </div>

                {/* AI Capability Indicator */}

                {containsAI && (
                  <div className="mt-4">
                    <span className="inline-flex items-center gap-1.5 rounded-md border border-violet-500/15 bg-violet-500/10 px-2 py-1 text-[11px] text-violet-400">
                      <Sparkles size={12} />
                      AI-Powered
                    </span>
                  </div>
                )}

                {/* Workflow Trigger Indicator */}

                <div className="mt-4 flex flex-wrap gap-2">

                  {isManualWorkflow && (
                    <span className="inline-flex items-center gap-1.5 rounded-md border border-blue-500/15 bg-blue-500/10 px-2 py-1 text-[11px] text-blue-400">
                      <Zap size={12} />
                      Manual Trigger
                    </span>
                  )}

                  {isWebhookWorkflow && (
                    <span className="inline-flex items-center gap-1.5 rounded-md border border-teal-500/15 bg-teal-500/10 px-2 py-1 text-[11px] text-teal-400">
                      <Webhook size={12} />
                      Webhook Trigger
                    </span>
                  )}

                  {isScheduleWorkflow && (
                    <span className="inline-flex items-center gap-1.5 rounded-md border border-orange-500/15 bg-orange-500/10 px-2 py-1 text-[11px] text-orange-400">
                      <Clock3 size={12} />
                      Schedule Trigger
                    </span>
                  )}

                  {!triggerType && (
                    <span className="inline-flex items-center gap-1.5 rounded-md border border-amber-500/15 bg-amber-500/10 px-2 py-1 text-[11px] text-amber-400">
                      <AlertCircle size={12} />
                      Invalid or Missing Trigger
                    </span>
                  )}

                </div>

                {/* Workflow Tags */}

                <div className="mt-4 flex min-h-7 flex-wrap gap-2">

                  {(workflow.tags ?? []).map(
                    (tag, index) => (
                      <span
                        key={`${tag}-${index}`}
                        className="rounded-md bg-zinc-800/70 px-2 py-1 text-[11px] text-zinc-400"
                      >
                        {tag}
                      </span>
                    )
                  )}

                </div>

                {/* Updated Date */}

                <p className="mb-5 mt-4 text-xs text-zinc-600">
                  Updated{" "}
                  {new Date(
                    workflow.updatedAt
                  ).toLocaleDateString()}
                </p>

                {/* Visual Editor Action */}

                <button
                  type="button"
                  disabled={busyId !== null}
                  onClick={() =>
                    handleOpenWorkflow(workflow)
                  }
                  className={`mb-4 flex w-full items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-xs font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${
                    isDraft
                      ? "border border-violet-500/20 bg-violet-500/10 text-violet-400 hover:bg-violet-500/20"
                      : "border border-zinc-800 bg-zinc-900 text-zinc-300 hover:bg-zinc-800"
                  }`}
                >
                  {isDraft ? (
                    <Pencil size={15} />
                  ) : (
                    <Eye size={15} />
                  )}

                  {isDraft
                    ? "Edit in Visual Builder"
                    : "View Workflow"}
                </button>

                {/* Workflow Actions */}

                <div className="mt-auto flex flex-wrap items-center gap-2 border-t border-zinc-800 pt-4">

                  {/* Run Manual Workflow */}

                  {isActive && isManualWorkflow && (
                    <button
                      type="button"
                      disabled={busyId !== null}
                      onClick={() =>
                        setRunningWorkflow(workflow)
                      }
                      className="flex items-center gap-2 rounded-lg bg-violet-600 px-3 py-2 text-xs font-medium transition-colors hover:bg-violet-500 disabled:opacity-50"
                    >
                      <Play size={14} />
                      Run
                    </button>
                  )}

                  {/* Manage Webhook */}

                  {isWebhookWorkflow && !isArchived && (
                    <button
                      type="button"
                      disabled={busyId !== null}
                      onClick={() => navigate("/webhooks")}
                      className="flex items-center gap-2 rounded-lg border border-teal-500/20 bg-teal-500/10 px-3 py-2 text-xs font-medium text-teal-400 transition-colors hover:bg-teal-500/20 disabled:opacity-50"
                    >
                      <Webhook size={14} />
                      Manage Webhook
                    </button>
                  )}

                  {/* Scheduled Workflow */}

                  {isScheduleWorkflow && !isArchived && (
                    <button
                      type="button"
                      disabled={busyId !== null}
                      onClick={() => navigate("/schedules")}
                      className="flex items-center gap-2 rounded-lg border border-orange-500/20 bg-orange-500/10 px-3 py-2 text-xs font-medium text-orange-400 transition-colors hover:bg-orange-500/20 disabled:opacity-50"
                    >
                      <Clock3 size={14} />
                      Manage Schedule
                    </button>
                  )}

                  {/* Activate / Deactivate */}

                  {!isArchived && (
                    <button
                      type="button"
                      onClick={() =>
                        void handleToggleStatus(workflow)
                      }
                      disabled={busyId !== null}
                      className={secondaryButton}
                    >
                      {busyId === workflow._id ? (
                        <Loader2
                          size={14}
                          className="animate-spin"
                        />
                      ) : (
                        <Power size={14} />
                      )}

                      {isActive
                        ? "Deactivate"
                        : "Activate"}
                    </button>
                  )}

                  {/* Execution History */}

                  <button
                    type="button"
                    onClick={() =>
                      navigate(
                        `/executions?workflowId=${encodeURIComponent(
                          workflow._id
                        )}`
                      )
                    }
                    className={secondaryButton}
                  >
                    <History size={14} />
                    History
                  </button>

                  {/* Delete Workflow */}

                  {!isActive && (
                    <button
                      type="button"
                      onClick={() =>
                        void handleDelete(workflow)
                      }
                      disabled={busyId !== null}
                      aria-label={`Delete ${workflow.name}`}
                      className="ml-auto rounded-lg p-2 text-zinc-500 hover:bg-red-500/10 hover:text-red-400 disabled:opacity-40"
                    >
                      <Trash2 size={16} />
                    </button>
                  )}

                </div>

              </article>
            );
          })}

        </div>
      )}

      {/* Pagination */}

      {pagination &&
        pagination.totalPages > 1 &&
        !isLoading && (

          <div className="flex flex-wrap items-center justify-between gap-3 pt-4">

            <p className="text-xs text-zinc-500">
              Page {pagination.page} of{" "}
              {pagination.totalPages}
            </p>

            <div className="flex gap-2">

              <button
                type="button"
                disabled={!pagination.hasPreviousPage}
                onClick={() =>
                  setPage((value) =>
                    Math.max(1, value - 1)
                  )
                }
                className={secondaryButton}
              >
                <ChevronLeft size={16} />
                Previous
              </button>

              <button
                type="button"
                disabled={!pagination.hasNextPage}
                onClick={() =>
                  setPage((value) => value + 1)
                }
                className={secondaryButton}
              >
                Next
                <ChevronRight size={16} />
              </button>

            </div>

          </div>
        )}

      {/* Execution Modal */}

      {runningWorkflow &&
        runningWorkflow.status === "active" &&
        runningWorkflow.nodes.filter(
          (node) => String(node.type).endsWith("_trigger")
        ).length === 1 &&
        runningWorkflow.nodes.some(
          (node) => node.type === "manual_trigger"
        ) && (
        <RunWorkflowModal
          workflow={runningWorkflow}
          onClose={() => setRunningWorkflow(null)}
        />
      )}

      {/* Visual Builder Information */}

      <div className="flex items-start gap-3 rounded-xl border border-zinc-800 bg-zinc-900/40 p-4">

        <LayoutDashboard
          size={19}
          className="shrink-0 text-violet-400"
        />

        <div>
          <p className="text-xs font-medium text-zinc-300">
            Visual Workflow Builder
          </p>

          <p className="mt-1 text-xs leading-relaxed text-zinc-500">
            Create workflows manually or generate them
            using AI. Draft workflows can be edited in
            the visual builder. Active and archived
            workflows are available in read-only mode.
          </p>
        </div>

      </div>

    </div>
  );
}

