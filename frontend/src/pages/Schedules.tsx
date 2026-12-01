import {
  useEffect,
  useState,
} from "react";

import { useNavigate } from "react-router-dom";

import axios from "axios";

import {
  Clock3,
  CalendarDays,
  Plus,
  RefreshCw,
  Play,
  Pause,
  Trash2,
  History,
  Loader2,
  AlertCircle,
  CheckCircle2,
  X,
  Globe,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";

import {
  scheduleService,
} from "../services/schedule.service";

import {
  workflowService,
} from "../services/workflow.service";

import type {
  Schedule,
  SchedulePagination,
  SchedulePreviewResult,
  ScheduleTriggerConfig,
} from "../types/schedule.types";

import type {
  Workflow,
} from "../types/workflow.types";

const inputClass =
  "w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2.5 text-sm outline-none focus:border-orange-500";

const secondaryButton =
  "inline-flex items-center justify-center gap-2 rounded-lg border border-zinc-800 px-3 py-2 text-xs text-zinc-400 transition-colors hover:text-white disabled:opacity-40";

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

const formatDate = (
  value: string | null,
  timezone = "UTC"
): string => {

  if (!value) return "—";

  try {

    return new Intl.DateTimeFormat("en-GB", {

      timeZone: timezone,

      day: "2-digit",

      month: "short",

      year: "numeric",

      hour: "2-digit",

      minute: "2-digit",

      second: "2-digit",

      hourCycle: "h23",

      timeZoneName: "short",

    }).format(new Date(value));

  } catch {

    return value;
  }
};

const getScheduleConfiguration = (
  workflow: Workflow
): ScheduleTriggerConfig | null => {

  const triggers = workflow.nodes.filter(

    (node) =>
      String(node.type).endsWith("_trigger")
  );

  if (
    triggers.length !== 1 ||
    triggers[0]?.type !== "schedule_trigger"
  ) {

    return null;
  }

  const config = triggers[0].config;

  const input = config.input ?? {};

  if (

    typeof input !== "object" ||

    input === null ||

    Array.isArray(input)

  ) {

    return null;
  }

  return {

    cronExpression:
      typeof config.cronExpression === "string"
        ? config.cronExpression
        : "0 9 * * *",

    timezone:
      typeof config.timezone === "string"
        ? config.timezone
        : "UTC",

    input:
      input as Record<string, unknown>,
  };
};

const getCronDescription = (
  expression: string
): string => {

  const descriptions: Record<string, string> = {

    "* * * * *": "Every minute",

    "*/5 * * * *": "Every 5 minutes",

    "*/15 * * * *": "Every 15 minutes",

    "0 * * * *": "Every hour",

    "0 9 * * *": "Daily at 9 AM",

    "0 9 * * 1": "Every Monday at 9 AM",

    "0 9 1 * *": "Monthly at 9 AM",
  };

  return descriptions[expression] ??
    "Custom cron schedule";
};

const loadAllWorkflows = async (): Promise<
  Workflow[]
> => {

  const workflows: Workflow[] = [];

  let page = 1;

  while (true) {

    const result =
      await workflowService.getAll({

        page,

        limit: 100,
      });

    workflows.push(...result.workflows);

    if (
      page >= result.pagination.totalPages
    ) {

      break;
    }

    page++;
  }

  return workflows;
};

export default function Schedules() {

  const navigate = useNavigate();

  const [schedules, setSchedules] =
    useState<Schedule[]>([]);

  const [workflows, setWorkflows] =
    useState<Workflow[]>([]);

  const [pagination, setPagination] =
    useState<SchedulePagination | null>(null);

  const [page, setPage] = useState(1);

  const [reloadKey, setReloadKey] = useState(0);

  const [loading, setLoading] = useState(true);

  const [error, setError] = useState("");

  const [notice, setNotice] = useState("");

  const [busyId, setBusyId] =
    useState<string | null>(null);

  // Schedule registration form.

  const [showCreate, setShowCreate] =
    useState(false);

  const [workflowId, setWorkflowId] =
    useState("");

  const [name, setName] =
    useState("");

  const [description, setDescription] =
    useState("");

  const [creating, setCreating] =
    useState(false);

  // Upcoming execution preview.

  const [preview, setPreview] =
    useState<SchedulePreviewResult | null>(null);

  const [previewId, setPreviewId] =
    useState<string | null>(null);

  const [previewLoading, setPreviewLoading] =
    useState(false);

  const [previewError, setPreviewError] =
    useState("");

  // Load schedules and associated workflows.

  useEffect(() => {

    let cancelled = false;

    const loadData = async () => {

      setLoading(true);

      setError("");

      try {

        const [

          scheduleResult,

          workflowResult,

        ] = await Promise.all([

          scheduleService.getAll({

            page,

            limit: 9,
          }),

          loadAllWorkflows(),
        ]);

        if (cancelled) return;

        if (
          page > 1 &&
          page > Math.max(
            1,
            scheduleResult.pagination.totalPages
          )
        ) {

          setPage(
            Math.max(
              1,
              scheduleResult.pagination.totalPages
            )
          );

          return;
        }

        setSchedules(
          scheduleResult.schedules
        );

        setPagination(
          scheduleResult.pagination
        );

        setWorkflows(
          workflowResult
        );

      } catch (error) {

        if (!cancelled) {

          setError(
            getErrorMessage(error)
          );
        }

      } finally {

        if (!cancelled) {

          setLoading(false);
        }
      }
    };

    void loadData();

    return () => {

      cancelled = true;
    };

  }, [page, reloadKey]);

  const reload = () => {

    setReloadKey((value) => value + 1);
  };

  const workflowMap = new Map(

    workflows.map(
      (workflow) => [
        workflow._id,
        workflow,
      ] as const
    )
  );

  const eligibleWorkflows =
    workflows.filter(

      (workflow) =>

        workflow.status !== "archived" &&

        getScheduleConfiguration(
          workflow
        ) !== null
    );

  const selectedWorkflow =
    workflowMap.get(workflowId);

  const selectedConfiguration =
    selectedWorkflow

      ? getScheduleConfiguration(
          selectedWorkflow
        )

      : null;

  // Current page statistics.

  const enabledCount =
    schedules.filter(
      (schedule) => schedule.isActive
    ).length;

  const totalRuns =
    schedules.reduce(

      (total, schedule) =>
        total + schedule.runCount,

      0
    );

  const successfulRuns =
    schedules.reduce(

      (total, schedule) =>
        total + schedule.successCount,

      0
    );

  const failedRuns =
    schedules.reduce(

      (total, schedule) =>
        total + schedule.failureCount,

      0
    );

  const finishedRuns =
    successfulRuns + failedRuns;

  const successRate =
    finishedRuns > 0

      ? Math.round(
          successfulRuns /
          finishedRuns * 100
        )

      : null;

  // Open creation form.

  const handleOpenCreate = () => {

    setWorkflowId("");

    setName("");

    setDescription("");

    setError("");

    setShowCreate(true);
  };

  // Select a saved workflow.

  const handleWorkflowChange = (
    id: string
  ) => {

    setWorkflowId(id);

    const workflow =
      workflowMap.get(id);

    setName(

      workflow

        ? `${workflow.name} Schedule`.slice(0, 100)

        : ""
    );
  };

  // Register schedule.

  const handleCreate = async () => {

    if (creating) return;

    if (
      !workflowId ||
      !selectedConfiguration ||
      !name.trim()
    ) {

      setError(
        "Select a workflow and provide a schedule name."
      );

      return;
    }

    setCreating(true);

    setError("");

    setNotice("");

    try {

      // Prevent duplicate registration.

      const existing =
        await scheduleService.getByWorkflowId(
          workflowId
        );

      if (existing) {

        throw new Error(
          "This workflow already has a registered schedule."
        );
      }

      await scheduleService.create({

        workflowId,

        name: name.trim(),

        description: description.trim(),

        cronExpression:
          selectedConfiguration.cronExpression,

        timezone:
          selectedConfiguration.timezone,

        input:
          selectedConfiguration.input,
      });

      setNotice(
        "Schedule registered successfully."
      );

      setShowCreate(false);

      setPage(1);

      reload();

    } catch (error) {

      setError(
        getErrorMessage(error)
      );

    } finally {

      setCreating(false);
    }
  };

  // Enable or disable a schedule.

  const handleToggle = async (
    schedule: Schedule
  ) => {

    if (busyId !== null) return;

    const workflow =
      workflowMap.get(schedule.workflowId);

    if (
      !schedule.isActive &&
      workflow?.status !== "active"
    ) {

      setError(
        "Activate the associated workflow before enabling this schedule."
      );

      return;
    }

    setBusyId(schedule._id);

    setError("");

    setNotice("");

    try {

      if (schedule.isActive) {

        await scheduleService.deactivate(
          schedule._id
        );

        setNotice(
          "Schedule disabled successfully."
        );

      } else {

        await scheduleService.activate(
          schedule._id
        );

        setNotice(
          "Automatic scheduling enabled successfully."
        );
      }

      reload();

    } catch (error) {

      setError(
        getErrorMessage(error)
      );

    } finally {

      setBusyId(null);
    }
  };

  // Delete a disabled schedule.

  const handleDelete = async (
    schedule: Schedule
  ) => {

    if (
      busyId !== null ||
      schedule.isActive
    ) {

      return;
    }

    if (
      !window.confirm(
        `Delete schedule "${schedule.name}"?`
      )
    ) {

      return;
    }

    setBusyId(schedule._id);

    setError("");

    setNotice("");

    try {

      await scheduleService.remove(
        schedule._id
      );

      if (previewId === schedule._id) {

        setPreviewId(null);

        setPreview(null);

        setPreviewError("");
      }

      setNotice(
        "Schedule deleted successfully."
      );

      reload();

    } catch (error) {

      setError(
        getErrorMessage(error)
      );

    } finally {

      setBusyId(null);
    }
  };

  // Preview future cron occurrences.

  const handlePreview = async (
    schedule: Schedule
  ) => {

    if (previewLoading) return;

    setPreviewId(schedule._id);

    setPreview(null);

    setPreviewError("");

    setPreviewLoading(true);

    try {

      const result =
        await scheduleService.preview({

          cronExpression:
            schedule.cronExpression,

          timezone:
            schedule.timezone,

          count: 5,
        });

      setPreview(result);

    } catch (error) {

      setPreviewError(
        getErrorMessage(error)
      );

    } finally {

      setPreviewLoading(false);
    }
  };

  return (

    <div className="min-w-0 space-y-6">

      {/* Page header */}

      <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">

        <div>

          <h1 className="text-3xl font-semibold tracking-tight">

            Schedules

          </h1>

          <p className="mt-2 text-sm text-zinc-400">

            Manage recurring and automatic workflow executions.

          </p>

        </div>

        <div className="flex flex-wrap gap-3">

          <button

            type="button"

            disabled={loading}

            onClick={reload}

            className={secondaryButton}

          >

            <RefreshCw

              size={16}

              className={
                loading ? "animate-spin" : ""
              }

            />

            Refresh

          </button>

          <button

            type="button"

            onClick={handleOpenCreate}

            className="inline-flex items-center justify-center gap-2 rounded-lg bg-orange-600 px-4 py-3 text-sm font-medium text-white hover:bg-orange-500"

          >

            <Plus size={17} />

            New Schedule

          </button>

        </div>

      </header>

      {/* Notifications */}

      {notice && (

        <div
          role="status"
          className="flex items-center gap-3 rounded-lg border border-emerald-500/20 bg-emerald-500/5 p-4 text-sm text-emerald-400"
        >

          <CheckCircle2 size={18} />

          <span className="flex-1">

            {notice}

          </span>

          <button
            type="button"
            aria-label="Dismiss notification"
            onClick={() => setNotice("")}
          >

            <X size={16} />

          </button>

        </div>

      )}

      {error && (

        <div
          role="alert"
          className="flex items-center gap-3 rounded-lg border border-red-500/20 bg-red-500/5 p-4 text-sm text-red-400"
        >

          <AlertCircle
            size={18}
            className="shrink-0"
          />

          <span className="flex-1">

            {error}

          </span>

          <button
            type="button"
            aria-label="Dismiss error"
            onClick={() => setError("")}
          >

            <X size={16} />

          </button>

        </div>

      )}

      {/* Overview statistics */}

      <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">

        <div className="rounded-xl border border-zinc-800 bg-[#111113] p-5">

          <Clock3
            size={20}
            className="text-orange-400"
          />

          <p className="mt-4 text-xs text-zinc-500">

            Total Schedules

          </p>

          <p className="mt-1 text-3xl font-semibold">

            {pagination?.total ?? 0}

          </p>

        </div>

        <div className="rounded-xl border border-zinc-800 bg-[#111113] p-5">

          <Play
            size={20}
            className="text-emerald-400"
          />

          <p className="mt-4 text-xs text-zinc-500">

            Enabled (Current Page)

          </p>

          <p className="mt-1 text-3xl font-semibold">

            {enabledCount}

          </p>

        </div>

        <div className="rounded-xl border border-zinc-800 bg-[#111113] p-5">

          <History
            size={20}
            className="text-violet-400"
          />

          <p className="mt-4 text-xs text-zinc-500">

            Total Runs (Current Page)

          </p>

          <p className="mt-1 text-3xl font-semibold">

            {totalRuns}

          </p>

        </div>

        <div className="rounded-xl border border-zinc-800 bg-[#111113] p-5">

          <CheckCircle2
            size={20}
            className="text-emerald-400"
          />

          <p className="mt-4 text-xs text-zinc-500">

            Success Rate (Current Page)

          </p>

          <p className="mt-1 text-3xl font-semibold">

            {
              successRate === null

                ? "—"

                : `${successRate}%`
            }

          </p>

        </div>

      </div>

      {/* Schedule cards */}

      {loading ? (

        <div className="flex min-h-72 items-center justify-center">

          <Loader2
            size={30}
            className="animate-spin text-orange-400"
          />

        </div>

      ) : schedules.length === 0 ? (

        <div className="rounded-xl border border-dashed border-zinc-800 bg-[#111113] px-6 py-16 text-center">

          <Clock3
            size={40}
            className="mx-auto text-orange-400"
          />

          <h2 className="mt-5 font-semibold">

            {error
              ? "Unable to load schedules"
              : "No schedules registered"}

          </h2>

          <p className="mt-2 text-sm text-zinc-500">

            {error
              ? "Refresh the page to try again."
              : "Register a Schedule Trigger workflow to begin automatic execution."}

          </p>

          <button

            type="button"

            onClick={
              error ? reload : handleOpenCreate
            }

            className="mt-6 rounded-lg bg-orange-600 px-4 py-2.5 text-sm text-white hover:bg-orange-500"

          >

            {error
              ? "Try again"
              : "Create Schedule"}

          </button>

        </div>

      ) : (

        <div className="grid grid-cols-1 gap-4 xl:grid-cols-2 2xl:grid-cols-3">

          {schedules.map((schedule) => {

            const workflow =
              workflowMap.get(
                schedule.workflowId
              );

            const workflowActive =
              workflow?.status === "active";

            const ready =
              schedule.isActive &&
              workflowActive &&
              getScheduleConfiguration(
                workflow
              ) !== null;

            return (

              <article

                key={schedule._id}

                className="flex min-w-0 flex-col rounded-xl border border-zinc-800 bg-[#111113] p-5"

              >

                {/* Schedule header */}

                <div className="flex items-start gap-3">

                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-orange-500/10">

                    <Clock3
                      size={23}
                      className="text-orange-400"
                    />

                  </div>

                  <div className="min-w-0 flex-1">

                    <h3 className="wrap-break-word text-sm font-semibold">

                      {schedule.name}

                    </h3>

                    <p className="mt-2 line-clamp-2 text-xs text-zinc-500">

                      {schedule.description ||
                        "Recurring workflow automation"}

                    </p>

                  </div>

                  <span className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] ${

                    ready

                      ? "bg-emerald-500/10 text-emerald-400"

                      : schedule.isActive

                        ? "bg-amber-500/10 text-amber-400"

                        : "bg-zinc-800 text-zinc-400"

                  }`}>

                    {
                      ready

                        ? "Enabled"

                        : schedule.isActive

                          ? "Needs attention"

                          : "Disabled"
                    }

                  </span>

                </div>

                {/* Associated workflow */}

                <div className="mt-5 rounded-lg border border-zinc-800 bg-zinc-900/40 p-3">

                  <p className="text-[11px] text-zinc-500">

                    Associated Workflow

                  </p>

                  <p className="mt-1 text-sm font-medium">

                    {workflow?.name ??
                      "Workflow unavailable"}

                  </p>

                  <p className="mt-1 text-[11px] capitalize text-zinc-500">

                    Status: {
                      workflow?.status ??
                      "unavailable"
                    }

                  </p>

                  {!workflowActive &&
                    schedule.isActive && (

                    <p className="mt-2 text-[11px] text-amber-400">

                      The associated workflow must be active to execute successfully.

                    </p>

                  )}

                </div>

                {/* Cron configuration */}

                <div className="mt-4 space-y-2">

                  <p className="text-xs font-medium text-orange-400">

                    {getCronDescription(
                      schedule.cronExpression
                    )}

                  </p>

                  <div className="rounded-lg border border-orange-500/10 bg-orange-500/5 px-3 py-2 font-mono text-sm text-orange-300">

                    {schedule.cronExpression}

                  </div>

                  <p className="flex items-center gap-2 text-xs text-zinc-400">

                    <Globe size={14} />

                    {schedule.timezone}

                  </p>

                </div>

                {/* Execution times */}

                <div className="mt-5 space-y-3 border-t border-zinc-800 pt-4">

                  <div>

                    <p className="text-[11px] text-zinc-500">

                      Next Execution

                    </p>

                    <p className="mt-1 text-xs font-medium text-orange-400">

                      {
                        !schedule.isActive

                          ? "Not scheduled"

                          : schedule.lastRunStatus === "running"

                            ? "Execution in progress"

                            : formatDate(

                                schedule.nextRunAt,

                                schedule.timezone
                              )
                      }

                    </p>

                  </div>

                  <div>

                    <p className="text-[11px] text-zinc-500">

                      Last Execution

                    </p>

                    <p className="mt-1 text-xs text-zinc-300">

                      {formatDate(

                        schedule.lastRunAt,

                        schedule.timezone
                      )}

                    </p>

                  </div>

                  <div className="flex items-center justify-between gap-2">

                    <span className="text-xs text-zinc-500">

                      Last Run Status

                    </span>

                    <span className={`rounded-md px-2 py-1 text-[11px] capitalize ${

                      schedule.lastRunStatus === "completed"

                        ? "bg-emerald-500/10 text-emerald-400"

                        : schedule.lastRunStatus === "failed"

                          ? "bg-red-500/10 text-red-400"

                          : schedule.lastRunStatus === "running"

                            ? "bg-blue-500/10 text-blue-400"

                            : "bg-zinc-800 text-zinc-400"

                    }`}>

                      {schedule.lastRunStatus.replace(
                        "_",
                        " "
                      )}

                    </span>

                  </div>

                </div>

                {/* Execution statistics */}

                <div className="my-5 grid grid-cols-3 gap-2">

                  <div className="rounded-lg bg-zinc-900/70 p-3 text-center">

                    <p className="text-xl font-semibold">

                      {schedule.runCount}

                    </p>

                    <p className="mt-1 text-[10px] text-zinc-500">

                      Runs

                    </p>

                  </div>

                  <div className="rounded-lg bg-emerald-500/5 p-3 text-center">

                    <p className="text-xl font-semibold text-emerald-400">

                      {schedule.successCount}

                    </p>

                    <p className="mt-1 text-[10px] text-zinc-500">

                      Success

                    </p>

                  </div>

                  <div className="rounded-lg bg-red-500/5 p-3 text-center">

                    <p className="text-xl font-semibold text-red-400">

                      {schedule.failureCount}

                    </p>

                    <p className="mt-1 text-[10px] text-zinc-500">

                      Failed

                    </p>

                  </div>

                </div>

                {schedule.lastError && (

                  <div className="mb-4 rounded-lg border border-red-500/10 bg-red-500/5 p-3 text-xs text-red-400 wrap-break-word">

                    {schedule.lastError}

                  </div>

                )}

                {/* Upcoming execution preview */}

                {previewId === schedule._id && (

                  <div className="mb-4 rounded-lg border border-zinc-800 bg-zinc-900/40 p-3">

                    <div className="flex items-center justify-between">

                      <p className="text-xs font-medium">

                        Next Cron Occurrences

                      </p>

                      <button

                        type="button"

                        aria-label="Close preview"

                        disabled={previewLoading}

                        onClick={() => {

                          setPreviewId(null);

                          setPreview(null);

                          setPreviewError("");
                        }}

                      >

                        <X size={14} />

                      </button>

                    </div>

                    {previewLoading ? (

                      <Loader2
                        size={20}
                        className="mx-auto my-4 animate-spin text-orange-400"
                      />

                    ) : previewError ? (

                      <p className="mt-3 text-xs text-red-400">

                        {previewError}

                      </p>

                    ) : (

                      <div className="mt-3 space-y-2">

                        {preview?.upcomingRuns.map(
                          (run) => (

                            <p
                              key={run.scheduledAt}
                              className="rounded-md bg-zinc-950/60 p-2 text-xs text-zinc-400"
                            >

                              {run.localTime}

                            </p>

                          )
                        )}

                      </div>

                    )}

                    <p className="mt-3 text-[10px] text-zinc-600">

                      Preview shows cron occurrences, not guaranteed executions.

                    </p>

                  </div>

                )}

                {/* Schedule actions */}

                <div className="mt-auto flex flex-wrap gap-2 border-t border-zinc-800 pt-4">

                  <button

                    type="button"

                    disabled={

                      busyId !== null ||

                      (
                        !schedule.isActive &&
                        !workflowActive
                      )
                    }

                    onClick={() =>
                      void handleToggle(schedule)
                    }

                    className={`inline-flex items-center gap-2 rounded-lg px-3 py-2 text-xs font-medium transition-colors disabled:opacity-40 ${

                      schedule.isActive

                        ? "bg-amber-500/10 text-amber-400 hover:bg-amber-500/20"

                        : "bg-emerald-500/10 text-emerald-400 hover:bg-emerald-500/20"

                    }`}

                  >

                    {busyId === schedule._id ? (

                      <Loader2
                        size={14}
                        className="animate-spin"
                      />

                    ) : schedule.isActive ? (

                      <Pause size={14} />

                    ) : (

                      <Play size={14} />

                    )}

                    {schedule.isActive
                      ? "Disable"
                      : "Enable"}

                  </button>

                  <button

                    type="button"

                    disabled={previewLoading}

                    onClick={() =>
                      void handlePreview(schedule)
                    }

                    className={secondaryButton}

                  >

                    <CalendarDays size={14} />

                    Preview

                  </button>

                  <button

                    type="button"

                    onClick={() =>

                      navigate(
                        `/executions?workflowId=${encodeURIComponent(schedule.workflowId)}`
                      )
                    }

                    className={secondaryButton}

                  >

                    <History size={14} />

                    History

                  </button>

                  {!schedule.isActive && (

                    <button

                      type="button"

                      disabled={busyId !== null}

                      aria-label={`Delete ${schedule.name}`}

                      onClick={() =>
                        void handleDelete(schedule)
                      }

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
        !loading && (

        <div className="flex items-center justify-between gap-3">

          <p className="text-xs text-zinc-500">

            Page {pagination.page} of {pagination.totalPages}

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

              <ChevronLeft size={15} />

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

              <ChevronRight size={15} />

            </button>

          </div>

        </div>

      )}

      {/* Schedule registration modal */}

      {showCreate && (

        <div

          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"

        >

          <div

            role="dialog"

            aria-modal="true"

            aria-label="Register schedule"

            className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-zinc-800 bg-[#111113] p-6"

          >

            <div className="flex items-center justify-between">

              <div className="flex items-center gap-3">

                <Clock3
                  size={24}
                  className="text-orange-400"
                />

                <h2 className="text-lg font-semibold">

                  Register Schedule

                </h2>

              </div>

              <button

                type="button"

                disabled={creating}

                aria-label="Close registration form"

                onClick={() =>
                  setShowCreate(false)
                }

                className="text-zinc-500 hover:text-white"

              >

                <X size={20} />

              </button>

            </div>

            <form

              className="mt-6 space-y-5"

              onSubmit={(event) => {

                event.preventDefault();

                void handleCreate();
              }}

            >

              {error && (

                <p
                  role="alert"
                  className="rounded-lg bg-red-500/5 p-3 text-xs text-red-400"
                >

                  {error}

                </p>

              )}

              <div>

                <label className="mb-2 block text-xs text-zinc-400">

                  Select Schedule Workflow

                </label>

                <select

                  required

                  aria-label="Select schedule workflow"

                  value={workflowId}

                  disabled={creating}

                  onChange={(event) =>
                    handleWorkflowChange(
                      event.target.value
                    )
                  }

                  className={inputClass}

                >

                  <option value="">

                    Select a workflow

                  </option>

                  {eligibleWorkflows.map(
                    (workflow) => (

                      <option

                        key={workflow._id}

                        value={workflow._id}

                      >

                        {workflow.name} ({workflow.status})

                      </option>

                    )
                  )}

                </select>

                {eligibleWorkflows.length === 0 && (

                  <p className="mt-2 text-xs text-amber-400">

                    Create and save a workflow containing a Schedule Trigger first.

                  </p>

                )}

              </div>

              <div>

                <label className="mb-2 block text-xs text-zinc-400">

                  Schedule Name

                </label>

                <input

                  required

                  aria-label="Schedule name"

                  value={name}

                  disabled={creating}

                  maxLength={100}

                  onChange={(event) =>
                    setName(event.target.value)
                  }

                  placeholder="Daily automation"

                  className={inputClass}

                />

              </div>

              <div>

                <label className="mb-2 block text-xs text-zinc-400">

                  Description

                </label>

                <textarea

                  value={description}

                  aria-label="Schedule description"

                  disabled={creating}

                  maxLength={500}

                  rows={3}

                  onChange={(event) =>
                    setDescription(
                      event.target.value
                    )
                  }

                  placeholder="Describe this scheduled workflow"

                  className={inputClass}

                />

              </div>

              {selectedConfiguration && (

                <div className="space-y-3 rounded-lg border border-orange-500/15 bg-orange-500/5 p-4">

                  <p className="text-xs font-medium text-orange-400">

                    Workflow Schedule Configuration

                  </p>

                  <p className="font-mono text-sm">

                    {selectedConfiguration.cronExpression}

                  </p>

                  <p className="text-xs text-zinc-400">

                    Timezone: {selectedConfiguration.timezone}

                  </p>

                  <pre className="max-h-40 overflow-auto rounded-md bg-zinc-950/70 p-3 text-xs text-zinc-400">

                    {JSON.stringify(
                      selectedConfiguration.input,
                      null,
                      2
                    )}

                  </pre>

                  <p className="text-[11px] text-zinc-500">

                    Configuration is inherited from the saved workflow.

                  </p>

                </div>

              )}

              <div className="flex justify-end gap-3">

                <button

                  type="button"

                  disabled={creating}

                  onClick={() =>
                    setShowCreate(false)
                  }

                  className={secondaryButton}

                >

                  Cancel

                </button>

                <button

                  type="submit"

                  disabled={
                    creating ||
                    !selectedConfiguration ||
                    !name.trim()
                  }

                  className="inline-flex items-center gap-2 rounded-lg bg-orange-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-orange-500 disabled:opacity-40"

                >

                  {creating && (

                    <Loader2
                      size={15}
                      className="animate-spin"
                    />

                  )}

                  Register Schedule

                </button>

              </div>

            </form>

          </div>

        </div>

      )}

    </div>

  );
}