import {
  useEffect,
  useState,
} from "react";

import { useNavigate } from "react-router-dom";

import axios from "axios";

import {
  Plus,
  Search,
  Workflow,
  Play,
  Pencil,
  Trash2,
  History,
  Loader2,
  ChevronLeft,
  ChevronRight,
  GitBranch,
  Power,
  RefreshCw,
  AlertCircle,
} from "lucide-react";

import {
  workflowService,
} from "../services/workflow.service";

import WorkflowForm
  from "../components/WorkflowForm";

import RunWorkflowModal
  from "../components/RunWorkflowModal";

import type {
  Workflow as WorkflowData,
  WorkflowStatus,
  Pagination,
  CreateWorkflowInput,
} from "../types/workflow.types";

const getErrorMessage = (
  error: unknown
): string => {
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

export default function Workflows() {
  const navigate = useNavigate();

  const [workflows, setWorkflows] =
    useState<WorkflowData[]>([]);

  const [pagination, setPagination] =
    useState<Pagination | null>(null);

  const [page, setPage] = useState(1);

  const [search, setSearch] = useState("");

  const [debouncedSearch, setDebouncedSearch] =
    useState("");

  const [status, setStatus] =
    useState<WorkflowStatus | "all">("all");

  const [isLoading, setIsLoading] =
    useState(true);

  const [error, setError] = useState("");

  const [notice, setNotice] = useState("");

  const [reloadKey, setReloadKey] =
    useState(0);

  const [formOpen, setFormOpen] =
    useState(false);

  const [editingWorkflow, setEditingWorkflow] =
    useState<WorkflowData | undefined>();

  const [runningWorkflow, setRunningWorkflow] =
    useState<WorkflowData | null>(null);

  const [busyId, setBusyId] =
    useState<string | null>(null);

  const [isSaving, setIsSaving] =
    useState(false);

  const [formError, setFormError] =
    useState("");

  // Debounced search

  useEffect(() => {
    const timer = setTimeout(() => {
      setPage(1);
      setDebouncedSearch(search.trim());
    }, 350);

    return () => clearTimeout(timer);
  }, [search]);

  // Fetch real workflow records

  useEffect(() => {
    let cancelled = false;

    const loadWorkflows = async () => {
      setIsLoading(true);
      setError("");

      try {
        const result =
          await workflowService.getAll({
            page,
            limit: 9,

            search:
              debouncedSearch || undefined,

            status:
              status === "all"
                ? undefined
                : status,
          });

        if (cancelled) return;

        if (
          page > 1 &&
          page > Math.max(
            1,
            result.pagination.totalPages
          )
        ) {
          setPage(
            Math.max(
              1,
              result.pagination.totalPages
            )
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

  }, [
    page,
    debouncedSearch,
    status,
    reloadKey,
  ]);

  const reload = () => {
    setReloadKey((value) => value + 1);
  };

  // Create workflow modal

  const openCreateForm = () => {
    setEditingWorkflow(undefined);
    setFormError("");
    setFormOpen(true);
  };

  // Edit workflow modal

  const openEditForm = (
    workflow: WorkflowData
  ) => {
    setEditingWorkflow(workflow);
    setFormError("");
    setFormOpen(true);
  };

  // Save workflow

  const handleSave = async (
    input: CreateWorkflowInput
  ) => {
    setIsSaving(true);
    setFormError("");
    setNotice("");

    try {
      if (editingWorkflow) {

        await workflowService.update(
          editingWorkflow._id,
          input
        );

        setNotice(
          "Workflow updated successfully."
        );

      } else {

        await workflowService.create({
          ...input,

          nodes: [
            {
              id: "trigger-1",
              type: "manual_trigger",
              label: "Manual Trigger",
              position: { x: 0, y: 0 },
              config: {},
            },
            {
              id: "output-1",
              type: "output",
              label: "Output",
              position: { x: 300, y: 0 },
              config: {},
            },
          ],

          edges: [
            {
              id: "edge-1",
              source: "trigger-1",
              target: "output-1",
            },
          ],
        });

        setNotice(
          "Workflow created successfully."
        );

        setPage(1);
        setSearch("");
        setDebouncedSearch("");
        setStatus("all");
      }

      setFormOpen(false);

      reload();

    } catch (error) {
      setFormError(
        getErrorMessage(error)
      );

    } finally {
      setIsSaving(false);
    }
  };

  // Activate / deactivate

  const handleToggleStatus = async (
    workflow: WorkflowData
  ) => {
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

  // Delete workflow

  const handleDelete = async (
    workflow: WorkflowData
  ) => {
    const confirmed = window.confirm(
      `Delete "${workflow.name}"? This cannot be undone.`
    );

    if (!confirmed) return;

    setBusyId(workflow._id);
    setError("");
    setNotice("");

    try {
      await workflowService.remove(
        workflow._id
      );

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

  const secondaryButton =
    "inline-flex items-center justify-center gap-2 rounded-lg border border-zinc-800 px-3 py-2 text-xs text-zinc-400 hover:text-white hover:border-zinc-700 transition-colors disabled:opacity-40 disabled:cursor-not-allowed";

  return (
    <div className="space-y-6">

      {/* Page heading */}

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">

        <div>
          <h1 className="text-3xl font-semibold tracking-tight">
            Workflows
          </h1>

          <p className="text-sm text-zinc-400 mt-2">
            Create, manage and execute intelligent automations.
          </p>
        </div>

        <button
          onClick={openCreateForm}
          className="flex items-center justify-center gap-2 px-4 py-3 rounded-lg bg-violet-600 hover:bg-violet-500 text-sm font-medium transition-colors"
        >
          <Plus size={18} />
          New workflow
        </button>

      </div>

      {/* Notifications */}

      {notice && (
        <div
          role="status"
          className="flex items-center justify-between p-4 rounded-lg border border-emerald-500/20 bg-emerald-500/5 text-emerald-400 text-sm"
        >
          {notice}

          <button
            onClick={() => setNotice("")}
            className="text-xs"
          >
            Dismiss
          </button>
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="flex items-center gap-3 p-4 rounded-lg border border-red-500/20 bg-red-500/5 text-red-400 text-sm"
        >
          <AlertCircle size={19} />

          <span className="flex-1">
            {error}
          </span>

          <button
            onClick={() => setError("")}
            className="text-xs"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Search and filters */}

      <div className="flex flex-col sm:flex-row gap-3">

        <div className="relative flex-1">

          <Search
            size={18}
            className="absolute left-4 top-1/2 -translate-y-1/2 text-zinc-500"
          />

          <input
            value={search}
            onChange={(e) =>
              setSearch(e.target.value)
            }
            placeholder="Search workflows..."
            aria-label="Search workflows"
            maxLength={100}
            className="w-full rounded-lg border border-zinc-800 bg-[#111113] pl-11 pr-4 py-3 text-sm outline-none focus:border-violet-500 placeholder:text-zinc-600"
          />

        </div>

        <select
          value={status}
          aria-label="Filter workflow status"
          onChange={(e) => {
            setStatus(
              e.target.value as
                WorkflowStatus | "all"
            );

            setPage(1);
          }}
          className="rounded-lg border border-zinc-800 bg-[#111113] px-4 py-3 text-sm outline-none"
        >
          <option value="all">
            All statuses
          </option>

          <option value="draft">
            Draft
          </option>

          <option value="active">
            Active
          </option>

          <option value="archived">
            Archived
          </option>
        </select>

        <button
          onClick={reload}
          disabled={isLoading}
          aria-label="Refresh workflows"
          className="flex items-center justify-center rounded-lg border border-zinc-800 bg-[#111113] px-4 py-3 text-zinc-400 hover:text-white"
        >
          <RefreshCw
            size={18}
            className={
              isLoading ? "animate-spin" : ""
            }
          />
        </button>

      </div>

      {/* Workflow count */}

      {pagination && (
        <p className="text-xs text-zinc-500">
          {pagination.total} workflow
          {pagination.total === 1 ? "" : "s"} found
        </p>
      )}

      {/* Loading state */}

      {isLoading ? (

        <div className="min-h-72 flex items-center justify-center">

          <Loader2
            size={30}
            className="animate-spin text-violet-400"
          />

        </div>

      ) : workflows.length === 0 ? (

        <div className="rounded-xl border border-dashed border-zinc-800 bg-[#111113] py-16 px-6 text-center">

          <div className="w-16 h-16 mx-auto mb-5 rounded-2xl bg-violet-500/10 flex items-center justify-center">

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

          <p className="text-sm text-zinc-500 mt-2">
            {error
              ? "Refresh the page to try again."
              : "Create a workflow or adjust your filters."}
          </p>

          <button
            onClick={error ? reload : openCreateForm}
            className="inline-flex items-center gap-2 mt-6 bg-violet-600 hover:bg-violet-500 px-4 py-2.5 rounded-lg text-sm"
          >
            {error ? (
              <RefreshCw size={17} />
            ) : (
              <Plus size={17} />
            )}

            {error
              ? "Try again"
              : "Create workflow"}
          </button>

        </div>

      ) : (

        <div className="grid grid-cols-1 xl:grid-cols-2 2xl:grid-cols-3 gap-4">

          {workflows.map((workflow) => (
            <div
              key={workflow._id}
              className="flex flex-col rounded-xl border border-zinc-800 bg-[#111113] p-5 hover:border-zinc-700 transition-colors"
            >

              {/* Workflow heading */}

              <div className="flex items-start gap-3">

                <div className="w-11 h-11 shrink-0 rounded-xl bg-violet-500/10 flex items-center justify-center">
                  <Workflow
                    size={22}
                    className="text-violet-400"
                  />
                </div>

                <div className="min-w-0 flex-1">

                  <h2 className="font-semibold text-sm break-words">
                    {workflow.name}
                  </h2>

                  <p className="text-xs leading-relaxed text-zinc-500 mt-2 line-clamp-2">
                    {workflow.description ||
                      "No description provided."}
                  </p>

                </div>

                <span
                  className={`shrink-0 px-2.5 py-1 rounded-full text-[11px] capitalize ${
                    workflow.status === "active"
                      ? "bg-emerald-500/10 text-emerald-400"
                      : workflow.status === "draft"
                      ? "bg-amber-500/10 text-amber-400"
                      : "bg-zinc-800 text-zinc-400"
                  }`}
                >
                  {workflow.status}
                </span>

              </div>

              {/* Workflow metadata */}

              <div className="flex flex-wrap items-center gap-4 text-xs text-zinc-500 mt-6">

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

              {/* Tags */}

              <div className="flex flex-wrap gap-2 mt-4 min-h-7">

                {workflow.tags.map((tag, index) => (
                  <span
                    key={`${tag}-${index}`}
                    className="px-2 py-1 rounded-md text-[11px] bg-zinc-800/70 text-zinc-400"
                  >
                    {tag}
                  </span>
                ))}

              </div>

              <p className="text-xs text-zinc-600 mt-4 mb-5">
                Updated{" "}
                {new Date(
                  workflow.updatedAt
                ).toLocaleDateString()}
              </p>

              {/* Workflow actions */}

              <div className="flex flex-wrap items-center gap-2 pt-4 border-t border-zinc-800 mt-auto">

                {workflow.status === "active" && (
                  <button
                    disabled={
                      busyId !== null
                    }
                    onClick={() =>
                      setRunningWorkflow(workflow)
                    }
                    className="flex items-center gap-2 px-3 py-2 rounded-lg bg-violet-600 hover:bg-violet-500 text-xs font-medium disabled:opacity-50"
                  >
                    <Play size={14} />
                    Run
                  </button>
                )}

                {workflow.status === "draft" && (
                  <button
                    onClick={() =>
                      openEditForm(workflow)
                    }
                    disabled={busyId !== null}
                    className={secondaryButton}
                  >
                    <Pencil size={14} />
                    Edit
                  </button>
                )}

                {workflow.status !== "archived" && (
                  <button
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

                    {workflow.status === "active"
                      ? "Deactivate"
                      : "Activate"}
                  </button>
                )}

                <button
                  onClick={() =>
                    navigate(
                      `/executions?workflowId=${workflow._id}`
                    )
                  }
                  className={secondaryButton}
                >
                  <History size={14} />
                  History
                </button>

                {workflow.status !== "active" && (
                  <button
                    onClick={() =>
                      void handleDelete(workflow)
                    }
                    disabled={busyId !== null}
                    aria-label={`Delete ${workflow.name}`}
                    className="ml-auto p-2 rounded-lg text-zinc-500 hover:text-red-400 hover:bg-red-500/10 disabled:opacity-40"
                  >
                    <Trash2 size={16} />
                  </button>
                )}

              </div>

            </div>
          ))}

        </div>
      )}

      {/* Pagination */}

      {pagination &&
        pagination.totalPages > 1 &&
        !isLoading && (

          <div className="flex items-center justify-between pt-4">

            <p className="text-xs text-zinc-500">
              Page {pagination.page} of{" "}
              {pagination.totalPages}
            </p>

            <div className="flex gap-2">

              <button
                disabled={
                  !pagination.hasPreviousPage
                }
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
                disabled={
                  !pagination.hasNextPage
                }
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

      {/* Create / Edit modal */}

      {formOpen && (
        <WorkflowForm
          key={
            editingWorkflow?._id ?? "new"
          }
          workflow={editingWorkflow}
          isSaving={isSaving}
          error={formError}
          onClose={() => {
            if (!isSaving) {
              setFormOpen(false);
            }
          }}
          onSubmit={handleSave}
        />
      )}

      {/* Execution modal */}

      {runningWorkflow && (
        <RunWorkflowModal
          workflow={runningWorkflow}
          onClose={() =>
            setRunningWorkflow(null)
          }
        />
      )}

    </div>
  );
}