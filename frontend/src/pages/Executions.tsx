import { useEffect, useState } from "react";

import {
  useSearchParams,
} from "react-router-dom";

import axios from "axios";

import {
  Activity,
  RefreshCw,
  Loader2,
  AlertCircle,
  CheckCircle2,
  Clock,
  ChevronLeft,
  ChevronRight,
  Eye,
  X,
} from "lucide-react";

import {
  executionService,
} from "../services/execution.service";

import {
  workflowService,
} from "../services/workflow.service";

import ExecutionDetails
  from "../components/ExecutionDetails";

import type {
  ExecutionSummary,
  ExecutionStatus,
} from "../types/execution.types";

import type {
  Pagination,
  Workflow,
} from "../types/workflow.types";

const statusStyles: Record<ExecutionStatus, string> = {
  completed: "text-emerald-400 bg-emerald-500/10",
  failed: "text-red-400 bg-red-500/10",
  running: "text-blue-400 bg-blue-500/10",
  pending: "text-amber-400 bg-amber-500/10",
  cancelled: "text-zinc-400 bg-zinc-800",
};

const formatDuration = (value?: number) => {
  if (value === undefined) return "—";

  return value >= 1000
    ? `${(value / 1000).toFixed(2)} s`
    : `${value} ms`;
};

export default function Executions() {

  const [searchParams, setSearchParams] =
    useSearchParams();

  const workflowFilter =
    searchParams.get("workflowId") ?? "";

  const [executions, setExecutions] =
    useState<ExecutionSummary[]>([]);

  const [workflows, setWorkflows] =
    useState<Workflow[]>([]);

  const [pagination, setPagination] =
    useState<Pagination | null>(null);

  const [page, setPage] = useState(1);

  const [status, setStatus] =
    useState<ExecutionStatus | "all">("all");

  const [isLoading, setIsLoading] =
    useState(true);

  const [error, setError] = useState("");

  const [reloadKey, setReloadKey] =
    useState(0);

  const [selectedExecution, setSelectedExecution] =
    useState<string | null>(null);

  // Load workflows for filtering

  useEffect(() => {
    let cancelled = false;

    const loadWorkflows = async () => {
      try {
        const result =
          await workflowService.getAll({
            page: 1,
            limit: 100,
          });

        if (!cancelled) {
          setWorkflows(result.workflows);
        }

      } catch {
        // Execution history remains available
        // even if the workflow dropdown fails.
      }
    };

    void loadWorkflows();

    return () => {
      cancelled = true;
    };

  }, []);

  // Reset pagination when workflow filter changes

  useEffect(() => {
    setPage(1);
  }, [workflowFilter]);

  // Load execution history

  useEffect(() => {
    let cancelled = false;

    const loadExecutions = async () => {

      setIsLoading(true);
      setError("");

      try {
        const result =
          await executionService.getAll({
            page,
            limit: 10,

            status:
              status === "all"
                ? undefined
                : status,

            workflowId:
              workflowFilter || undefined,
          });

        if (cancelled) return;

        setExecutions(result.executions);
        setPagination(result.pagination);

      } catch (error) {

        if (!cancelled) {

          setExecutions([]);
          setPagination(null);

          setError(
            axios.isAxiosError(error)
              ? error.response?.data?.message ??
                "Unable to load execution history."
              : "Something went wrong."
          );

        }

      } finally {
        if (!cancelled) {
          setIsLoading(false);
        }
      }
    };

    void loadExecutions();

    return () => {
      cancelled = true;
    };

  }, [
    page,
    status,
    workflowFilter,
    reloadKey,
  ]);

  const reload = () => {
    setReloadKey((value) => value + 1);
  };

  const changeWorkflowFilter = (
    workflowId: string
  ) => {

    setPage(1);

    setSearchParams((previous) => {
      const params =
        new URLSearchParams(previous);

      if (workflowId) {
        params.set(
          "workflowId",
          workflowId
        );
      } else {
        params.delete("workflowId");
      }

      return params;
    });
  };

  const filteredWorkflow = workflows.find(
    (workflow) =>
      workflow._id === workflowFilter
  );

  const secondaryButton =
    "flex items-center justify-center gap-2 rounded-lg border border-zinc-800 px-3 py-2 text-xs text-zinc-400 hover:text-white disabled:opacity-40 disabled:cursor-not-allowed";

  return (
    <div className="space-y-6">

      {/* Page heading */}

      <div className="flex flex-wrap items-center justify-between gap-4">

        <div>

          <h1 className="text-3xl font-semibold tracking-tight">
            Executions
          </h1>

          <p className="text-sm text-zinc-400 mt-2">
            Monitor workflow execution history and inspect detailed results.
          </p>

        </div>

        <button
          onClick={reload}
          disabled={isLoading}
          className="flex items-center gap-2 px-4 py-3 rounded-lg border border-zinc-800 bg-[#111113] text-sm text-zinc-400 hover:text-white"
        >

          <RefreshCw
            size={17}
            className={
              isLoading ? "animate-spin" : ""
            }
          />

          Refresh

        </button>

      </div>

      {/* Workflow-specific filter */}

      {workflowFilter && (

        <div className="flex items-center justify-between gap-3 p-4 rounded-lg border border-violet-500/20 bg-violet-500/5">

          <div>

            <p className="text-xs text-violet-400">
              Filtered by workflow
            </p>

            <p className="text-sm font-medium mt-1 break-all">
              {filteredWorkflow?.name ??
                workflowFilter}
            </p>

          </div>

          <button
            onClick={() =>
              changeWorkflowFilter("")
            }
            aria-label="Clear workflow filter"
            className="text-zinc-500 hover:text-white"
          >
            <X size={19} />
          </button>

        </div>

      )}

      {/* Filters */}

      <div className="flex flex-col sm:flex-row gap-3">

        <select
          value={status}
          aria-label="Filter execution status"
          onChange={(event) => {

            setStatus(
              event.target.value as
                ExecutionStatus | "all"
            );

            setPage(1);
          }}
          className="rounded-lg border border-zinc-800 bg-[#111113] px-4 py-3 text-sm outline-none"
        >

          <option value="all">
            All statuses
          </option>

          <option value="completed">
            Completed
          </option>

          <option value="failed">
            Failed
          </option>

          <option value="running">
            Running
          </option>

          <option value="pending">
            Pending
          </option>

          <option value="cancelled">
            Cancelled
          </option>

        </select>

        <select
          value={workflowFilter}
          aria-label="Filter by workflow"
          onChange={(event) =>
            changeWorkflowFilter(
              event.target.value
            )
          }
          className="max-w-full rounded-lg border border-zinc-800 bg-[#111113] px-4 py-3 text-sm outline-none"
        >

          <option value="">
            All workflows
          </option>

          {workflowFilter &&
            !filteredWorkflow && (

              <option value={workflowFilter}>
                Selected workflow
              </option>

            )}

          {workflows.map((workflow) => (

            <option
              key={workflow._id}
              value={workflow._id}
            >
              {workflow.name}
            </option>

          ))}

        </select>

      </div>

      {/* Error state */}

      {error && (

        <div className="flex items-center gap-3 p-4 rounded-lg border border-red-500/20 bg-red-500/10 text-red-400 text-sm">

          <AlertCircle size={19} />

          {error}

        </div>

      )}

      {/* Record count */}

      {pagination && (

        <p className="text-xs text-zinc-500">

          {pagination.total} execution
          {pagination.total === 1 ? "" : "s"} found

        </p>

      )}

      {/* Execution history */}

      {isLoading ? (

        <div className="min-h-72 flex items-center justify-center">

          <Loader2
            size={30}
            className="animate-spin text-violet-400"
          />

        </div>

      ) : executions.length === 0 ? (

        <div className="rounded-xl border border-dashed border-zinc-800 bg-[#111113] py-16 px-6 text-center">

          <div className="w-16 h-16 mx-auto mb-5 rounded-2xl bg-violet-500/10 flex items-center justify-center">

            <Activity
              size={30}
              className="text-violet-400"
            />

          </div>

          <h2 className="font-semibold">

            {error
              ? "Unable to load executions"
              : "No executions found"}

          </h2>

          <p className="text-sm text-zinc-500 mt-2">
            {error
              ? "Refresh to try again."
              : "Run a workflow or adjust your filters."}
          </p>

        </div>

      ) : (

        <div className="rounded-xl border border-zinc-800 bg-[#111113] overflow-hidden">

          <div className="overflow-x-auto">

            <table className="w-full text-left whitespace-nowrap">

              <thead className="bg-zinc-900/70 border-b border-zinc-800">

                <tr className="text-xs text-zinc-500">

                  <th className="px-5 py-4 font-medium">
                    Workflow
                  </th>

                  <th className="px-5 py-4 font-medium">
                    Status
                  </th>

                  <th className="px-5 py-4 font-medium">
                    Trigger
                  </th>

                  <th className="px-5 py-4 font-medium">
                    Duration
                  </th>

                  <th className="px-5 py-4 font-medium">
                    Executed at
                  </th>

                  <th className="px-5 py-4 font-medium">
                    Action
                  </th>

                </tr>

              </thead>

              <tbody className="divide-y divide-zinc-800">

                {executions.map((execution) => (

                  <tr
                    key={execution._id}
                    className="hover:bg-zinc-800/20 transition-colors"
                  >

                    <td className="px-5 py-4">

                      <div className="flex items-center gap-3">

                        <div className="w-10 h-10 shrink-0 rounded-lg bg-violet-500/10 flex items-center justify-center">

                          <Activity
                            size={20}
                            className="text-violet-400"
                          />

                        </div>

                        <div>

                          <p className="text-sm font-medium">

                            {execution.workflowName}

                          </p>

                          <p className="text-xs text-zinc-600 mt-1">

                            Version {execution.workflowVersion}

                          </p>

                        </div>

                      </div>

                    </td>

                    <td className="px-5 py-4">

                      <span
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-full text-[11px] font-medium capitalize ${
                          statusStyles[execution.status]
                        }`}
                      >

                        {execution.status === "completed" ? (

                          <CheckCircle2 size={13} />

                        ) : execution.status === "failed" ? (

                          <AlertCircle size={13} />

                        ) : (

                          <Clock size={13} />

                        )}

                        {execution.status}

                      </span>

                    </td>

                    <td className="px-5 py-4 text-xs text-zinc-400 capitalize">

                      {execution.trigger}

                    </td>

                    <td className="px-5 py-4 text-xs text-zinc-400">

                      {formatDuration(
                        execution.durationMs
                      )}

                    </td>

                    <td className="px-5 py-4 text-xs text-zinc-400">

                      {new Date(
                        execution.startedAt ??
                        execution.createdAt
                      ).toLocaleString()}

                    </td>

                    <td className="px-5 py-4">

                      <button
                        onClick={() =>
                          setSelectedExecution(
                            execution._id
                          )
                        }
                        className={secondaryButton}
                      >

                        <Eye size={15} />

                        View details

                      </button>

                    </td>

                  </tr>

                ))}

              </tbody>

            </table>

          </div>

        </div>

      )}

      {/* Pagination */}

      {pagination &&
        pagination.totalPages > 1 &&
        !isLoading && (

          <div className="flex items-center justify-between">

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

      {/* Execution details modal */}

      {selectedExecution && (

        <ExecutionDetails
          executionId={selectedExecution}
          onClose={() =>
            setSelectedExecution(null)
          }
        />

      )}

    </div>
  );
}