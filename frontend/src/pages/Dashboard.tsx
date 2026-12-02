import { useEffect, useState } from "react";

import {
  Link,
  useNavigate,
} from "react-router-dom";

import axios from "axios";

import {
  Workflow,
  Zap,
  Activity,
  AlertCircle,
  Sparkles,
  ArrowRight,
  Plus,
  GitBranch,
  Mail,
  FileText,
  TrendingUp,
  Clock,
  RefreshCw,
  Loader2,
  CheckCircle2,
} from "lucide-react";

import { useAuthStore } from "../store/auth.store";
import { useSettingsStore } from "../store/settings.store";

import {
  DEFAULT_APPLICATION_PREFERENCES,
} from "../types/settings.types";

import {
  dashboardService,
} from "../services/dashboard.service";

import type {
  DashboardStatistics,
} from "../types/dashboard.types";

// ==========================================
// AUTOMATION TEMPLATES
// ==========================================

const templates = [
  {
    title: "Email automation",
    description:
      "Classify incoming emails and extract important information.",
    icon: Mail,
    prompt:
      "Read incoming emails, classify them by priority and generate a summary.",
  },
  {
    title: "GitHub issue tracker",
    description:
      "Analyze repository issues and organize them automatically.",
    icon: GitBranch,
    prompt:
      "Fetch GitHub issues, classify bugs and feature requests, and generate a report.",
  },
  {
    title: "Document processing",
    description:
      "Extract structured information from business documents.",
    icon: FileText,
    prompt:
      "Analyze a document, extract important information and generate a structured summary.",
  },
];

// ==========================================
// STATUS STYLES
// ==========================================

const statusStyles: Record<string, string> = {
  active:
    "bg-emerald-500/10 text-emerald-400",

  draft:
    "bg-amber-500/10 text-amber-400",

  archived:
    "bg-zinc-800 text-zinc-400",

  completed:
    "bg-emerald-500/10 text-emerald-400",

  failed:
    "bg-red-500/10 text-red-400",

  running:
    "bg-blue-500/10 text-blue-400",

  pending:
    "bg-amber-500/10 text-amber-400",

  cancelled:
    "bg-zinc-800 text-zinc-400",
};

// ==========================================
// FORMAT EXECUTION DURATION
// ==========================================

const formatDuration = (
  duration?: number | null
): string => {
  if (
    duration == null ||
    !Number.isFinite(duration) ||
    duration < 0
  ) {
    return "—";
  }

  return duration >= 1000
    ? `${(duration / 1000).toFixed(2)} s`
    : `${duration} ms`;
};

// ==========================================
// DASHBOARD COMPONENT
// ==========================================

export default function Dashboard() {

  const user = useAuthStore(
    (state) => state.user
  );

  const authGeneration = useAuthStore(
    (state) => state.authGeneration
  );

  const ownerId = useSettingsStore(
    (state) => state.ownerId
  );

  const settings = useSettingsStore(
    (state) => state.settings
  );

  const profile = useSettingsStore(
    (state) => state.profile
  );

  const navigate = useNavigate();

  // ========================================
  // RESOLVE ACCOUNT PREFERENCES
  // ========================================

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
    Boolean(
      userId &&
      userId === ownerId
    );

  const preferences =
    ownsSettings && settings
      ? settings.preferences
      : DEFAULT_APPLICATION_PREFERENCES;

  const workspaceName =
    ownsSettings
      ? settings?.workspace.name ??
        "My Workspace"
      : "My Workspace";

  const workspaceDescription =
    ownsSettings
      ? settings?.workspace.description ??
        ""
      : "";

  const displayName =
    ownsSettings &&
    profile?.id === userId
      ? profile.name
      : user?.name ?? "User";

  const firstName =
    displayName.trim().split(/\s+/)[0] ||
    "User";

  const compactMode =
    preferences.compactMode;

  const showWelcomeMessage =
    preferences.showWelcomeMessage;

  // ========================================
  // DASHBOARD STATE
  // ========================================

  const [prompt, setPrompt] =
    useState("");

  const [data, setData] =
    useState<DashboardStatistics | null>(
      null
    );

  const [isLoading, setIsLoading] =
    useState(true);

  const [error, setError] =
    useState("");

  const [reloadKey, setReloadKey] =
    useState(0);

  const [
    dataGeneration,
    setDataGeneration,
  ] = useState<number | null>(null);

  // ========================================
  // ACCOUNT CHANGE PROTECTION
  // ========================================

  const dashboardData =
    dataGeneration === authGeneration
      ? data
      : null;

  // ========================================
  // FETCH DASHBOARD STATISTICS
  // ========================================

  useEffect(() => {

    let cancelled = false;

    const loadDashboard = async () => {

      setIsLoading(true);

      setError("");

      try {

        const result =
          await dashboardService.getStatistics();

        if (
          !cancelled &&
          useAuthStore
            .getState()
            .authGeneration === authGeneration
        ) {

          setData(result);

          setDataGeneration(
            authGeneration
          );
        }

      } catch (requestError) {

        if (
          !cancelled &&
          !axios.isCancel(requestError)
        ) {

          setError(
            axios.isAxiosError(requestError)
              ? requestError.response?.data
                  ?.message ??
                "Unable to load dashboard statistics."
              : "Something went wrong."
          );
        }

      } finally {

        if (!cancelled) {
          setIsLoading(false);
        }
      }
    };

    void loadDashboard();

    return () => {
      cancelled = true;
    };

  }, [
    reloadKey,
    authGeneration,
  ]);

  // Clear unsaved generator input when
  // the authenticated account changes.

  useEffect(() => {
    setPrompt("");
    setError("");
  }, [authGeneration]);

  // ========================================
  // OPEN AI GENERATOR
  // ========================================

  const openGenerator = (
    instruction: string
  ) => {

    const normalizedInstruction =
      instruction.trim();

    if (!normalizedInstruction) {
      return;
    }

    navigate("/ai-generator", {
      state: {
        prompt: normalizedInstruction,
      },
    });
  };

  // ========================================
  // DASHBOARD STATISTICS
  // ========================================

  const statistics = [
    {
      label: "Total workflows",

      value:
        dashboardData?.workflows.total ??
        "—",

      icon: Workflow,

      color: "text-violet-400",

      background: "bg-violet-500/10",

      description:
        `${dashboardData?.workflows.draft ?? 0} draft workflows`,
    },

    {
      label: "Active workflows",

      value:
        dashboardData?.workflows.active ??
        "—",

      icon: Zap,

      color: "text-emerald-400",

      background: "bg-emerald-500/10",

      description:
        "Ready for execution",
    },

    {
      label: "Total executions",

      value:
        dashboardData?.executions.total ??
        "—",

      icon: Activity,

      color: "text-blue-400",

      background: "bg-blue-500/10",

      description:
        `${dashboardData?.executions.completed ?? 0} completed executions`,
    },

    {
      label: "Failed executions",

      value:
        dashboardData?.executions.failed ??
        "—",

      icon: AlertCircle,

      color: "text-red-400",

      background: "bg-red-500/10",

      description:
        "Failed workflow runs",
    },

    {
      label: "Success rate",

      value:
        dashboardData?.executions.successRate != null
          ? `${dashboardData.executions.successRate}%`
          : "—",

      icon: TrendingUp,

      color: "text-emerald-400",

      background: "bg-emerald-500/10",

      description:
        "Completed vs failed runs",
    },

    {
      label: "Average duration",

      value:
        formatDuration(
          dashboardData
            ?.executions.averageDurationMs
        ),

      icon: Clock,

      color: "text-amber-400",

      background: "bg-amber-500/10",

      description:
        "Successful executions",
    },
  ];

  // ========================================
  // COMPACT MODE STYLES
  // ========================================

  const cardPadding =
    compactMode ? "p-3.5" : "p-5";

  const rowPadding =
    compactMode ? "p-3" : "p-4";

  const sectionGap =
    compactMode ? "gap-3" : "gap-4";

  const loadingWithoutData =
    isLoading && !dashboardData;

  // ========================================
  // RENDER DASHBOARD
  // ========================================

  return (
    <div
      className={
        compactMode
          ? "space-y-5"
          : "space-y-8"
      }
    >

      {/* DASHBOARD HEADER */}

      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">

        <div className="min-w-0">

          <p className="mb-2 truncate text-sm text-violet-400">
            {workspaceName}
          </p>

          <h1
            className={`font-semibold tracking-tight ${
              compactMode
                ? "text-2xl"
                : "text-3xl"
            }`}
          >

            {showWelcomeMessage
              ? `Welcome, ${firstName}`
              : "Workspace overview"}

          </h1>

          <p className="mt-2 break-words text-sm text-zinc-400">

            {workspaceDescription ||
              "Build, automate and monitor intelligent workflows."}

          </p>

        </div>

        <div className="flex shrink-0 flex-wrap gap-3">

          <button
            type="button"
            onClick={() =>
              setReloadKey(
                (value) => value + 1
              )
            }
            disabled={isLoading}
            aria-label="Refresh dashboard"
            className="rounded-lg border border-zinc-800 bg-[#111113] px-4 py-3 text-zinc-400 hover:text-white disabled:opacity-50"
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

          <Link
            to="/workflows"
            className="flex items-center gap-2 rounded-lg bg-violet-600 px-4 py-3 text-sm font-medium text-white hover:bg-violet-500"
          >
            <Plus size={18} />

            New workflow

          </Link>

        </div>

      </div>

      {/* ERROR STATE */}

      {error && (

        <div
          role="alert"
          className="flex items-center gap-3 rounded-lg border border-red-500/20 bg-red-500/10 p-4 text-sm text-red-400"
        >

          <AlertCircle
            size={19}
            className="shrink-0"
          />

          <span className="flex-1">
            {error}
          </span>

          <button
            type="button"
            disabled={isLoading}
            onClick={() =>
              setReloadKey(
                (value) => value + 1
              )
            }
            className="text-xs underline"
          >
            Retry
          </button>

        </div>

      )}

      {/* AI WORKFLOW GENERATOR */}

      <section
        className={`relative overflow-hidden rounded-2xl border border-violet-500/20 bg-violet-500/5 ${
          compactMode
            ? "p-4 sm:p-5"
            : "p-6 sm:p-8"
        }`}
      >

        <div className="pointer-events-none absolute right-0 top-0 h-64 w-64 rounded-full bg-violet-500/10 blur-[100px]" />

        <div className="relative">

          <div className="mb-4 flex items-center gap-3">

            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-violet-500/15">

              <Sparkles
                size={23}
                className="text-violet-400"
              />

            </div>

            <span className="rounded-full border border-violet-500/20 bg-violet-500/10 px-3 py-1.5 text-xs font-medium text-violet-300">

              AI-powered automation

            </span>

          </div>

          <h2 className="text-2xl font-semibold tracking-tight">

            What would you like to automate?

          </h2>

          <p
            className={`mt-2 text-sm text-zinc-400 ${
              compactMode
                ? "mb-4"
                : "mb-6"
            }`}
          >

            Describe a repetitive task in natural
            language to start creating a workflow.

          </p>

          <textarea
            value={prompt}
            onChange={(event) =>
              setPrompt(
                event.target.value
              )
            }
            aria-label="Describe your automation"
            placeholder="e.g. Check incoming emails, identify customer complaints and generate a daily report..."
            maxLength={2000}
            rows={compactMode ? 3 : 4}
            className="w-full resize-none rounded-xl border border-violet-500/20 bg-zinc-950/40 p-4 text-sm leading-relaxed outline-none placeholder:text-zinc-600 focus:border-violet-500"
          />

          <div className="mt-4 flex flex-wrap items-center justify-between gap-3">

            <span className="text-xs text-zinc-500">
              {prompt.length}/2000 characters
            </span>

            <button
              type="button"
              onClick={() =>
                openGenerator(prompt)
              }
              disabled={!prompt.trim()}
              className="flex items-center gap-2 rounded-lg bg-violet-600 px-4 py-3 text-sm font-medium text-white hover:bg-violet-500 disabled:cursor-not-allowed disabled:opacity-50"
            >

              <Sparkles size={17} />

              Generate workflow

              <ArrowRight size={17} />

            </button>

          </div>

        </div>

      </section>

      {/* STATISTICS CARDS */}

      <section
        aria-label="Dashboard statistics"
        className={`grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 ${sectionGap}`}
      >

        {statistics.map((item) => (

          <div
            key={item.label}
            className={`rounded-xl border border-zinc-800 bg-[#111113] ${cardPadding}`}
          >

            <div
              className={`flex items-center justify-between gap-2 ${
                compactMode
                  ? "mb-3"
                  : "mb-5"
              }`}
            >

              <p className="text-sm text-zinc-400">

                {item.label}

              </p>

              <div
                className={`flex shrink-0 items-center justify-center rounded-lg ${item.background} ${
                  compactMode
                    ? "h-9 w-9"
                    : "h-10 w-10"
                }`}
              >

                <item.icon
                  size={20}
                  className={item.color}
                />

              </div>

            </div>

            {loadingWithoutData ? (

              <Loader2
                size={26}
                className="animate-spin text-zinc-500"
              />

            ) : (

              <p
                className={`font-semibold ${
                  compactMode
                    ? "text-2xl"
                    : "text-3xl"
                }`}
              >

                {item.value}

              </p>

            )}

            <p className="mt-2 text-xs text-zinc-500">

              {dashboardData
                ? item.description
                : "Awaiting dashboard data"}

            </p>

          </div>

        ))}

      </section>

      {/* RECENT WORKFLOWS AND EXECUTIONS */}

      <div
        className={`grid grid-cols-1 xl:grid-cols-2 ${
          compactMode
            ? "gap-4"
            : "gap-6"
        }`}
      >

        {/* RECENT WORKFLOWS */}

        <section>

          <div className="mb-4 flex items-center justify-between gap-3">

            <h2 className="text-lg font-semibold">
              Recent workflows
            </h2>

            <Link
              to="/workflows"
              className="flex items-center gap-2 text-sm text-violet-400"
            >

              View all

              <ArrowRight size={16} />

            </Link>

          </div>

          <div className="overflow-hidden rounded-xl border border-zinc-800 bg-[#111113]">

            {loadingWithoutData ? (

              <div className="flex justify-center py-12">

                <Loader2
                  size={24}
                  className="animate-spin text-violet-400"
                />

              </div>

            ) : dashboardData
                ?.recentWorkflows.length ? (

              <div className="divide-y divide-zinc-800">

                {dashboardData
                  .recentWorkflows.map(
                    (workflow) => (

                      <div
                        key={workflow._id}
                        className={`flex items-center gap-3 ${rowPadding}`}
                      >

                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-violet-500/10">

                          <Workflow
                            size={19}
                            className="text-violet-400"
                          />

                        </div>

                        <div className="min-w-0 flex-1">

                          <p className="truncate text-sm font-medium">

                            {workflow.name}

                          </p>

                          <p className="mt-1 text-xs text-zinc-500">

                            {workflow.nodeCount} nodes
                            {" · "}
                            Version {workflow.version}

                          </p>

                        </div>

                        <span
                          className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] capitalize ${
                            statusStyles[workflow.status] ??
                            "bg-zinc-800 text-zinc-400"
                          }`}
                        >

                          {workflow.status}

                        </span>

                      </div>

                    )
                  )}

              </div>

            ) : (

              <div className="px-5 py-12 text-center">

                <Workflow
                  size={28}
                  className="mx-auto mb-4 text-zinc-600"
                />

                <p className="text-sm text-zinc-400">

                  {error
                    ? "Unable to load workflows"
                    : "No workflows yet"}

                </p>

                <Link
                  to="/workflows"
                  className="mt-4 inline-flex items-center gap-2 text-sm text-violet-400"
                >

                  <Plus size={16} />

                  Manage workflows

                </Link>

              </div>

            )}

          </div>

        </section>

        {/* RECENT EXECUTIONS */}

        <section>

          <div className="mb-4 flex items-center justify-between gap-3">

            <h2 className="text-lg font-semibold">
              Recent executions
            </h2>

            <Link
              to="/executions"
              className="flex items-center gap-2 text-sm text-violet-400"
            >

              View all

              <ArrowRight size={16} />

            </Link>

          </div>

          <div className="overflow-hidden rounded-xl border border-zinc-800 bg-[#111113]">

            {loadingWithoutData ? (

              <div className="flex justify-center py-12">

                <Loader2
                  size={24}
                  className="animate-spin text-violet-400"
                />

              </div>

            ) : dashboardData
                ?.recentExecutions.length ? (

              <div className="divide-y divide-zinc-800">

                {dashboardData
                  .recentExecutions.map(
                    (execution) => (

                      <Link
                        key={execution._id}
                        to={`/executions?workflowId=${execution.workflowId}`}
                        className={`flex items-center gap-3 hover:bg-zinc-800/20 ${rowPadding}`}
                      >

                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-zinc-800/60">

                          {execution.status === "completed" ? (

                            <CheckCircle2
                              size={20}
                              className="text-emerald-400"
                            />

                          ) : execution.status === "failed" ? (

                            <AlertCircle
                              size={20}
                              className="text-red-400"
                            />

                          ) : (

                            <Activity
                              size={20}
                              className="text-violet-400"
                            />

                          )}

                        </div>

                        <div className="min-w-0 flex-1">

                          <p className="truncate text-sm font-medium">

                            {execution.workflowName}

                          </p>

                          <p className="mt-1 text-xs capitalize text-zinc-500">

                            {execution.trigger}
                            {" · "}
                            {formatDuration(
                              execution.durationMs
                            )}

                          </p>

                        </div>

                        <span
                          className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] capitalize ${
                            statusStyles[execution.status] ??
                            "bg-zinc-800 text-zinc-400"
                          }`}
                        >

                          {execution.status}

                        </span>

                      </Link>

                    )
                  )}

              </div>

            ) : (

              <div className="px-5 py-12 text-center">

                <Activity
                  size={28}
                  className="mx-auto mb-4 text-zinc-600"
                />

                <p className="text-sm text-zinc-400">

                  {error
                    ? "Unable to load executions"
                    : "No executions yet"}

                </p>

              </div>

            )}

          </div>

        </section>

      </div>

      {/* AUTOMATION TEMPLATES */}

      <section>

        <h2 className="mb-2 text-lg font-semibold">

          Get started with templates

        </h2>

        <p
          className={`text-sm text-zinc-500 ${
            compactMode
              ? "mb-3"
              : "mb-5"
          }`}
        >

          Explore common business automation ideas.

        </p>

        <div
          className={`grid grid-cols-1 md:grid-cols-3 ${sectionGap}`}
        >

          {templates.map((template) => (

            <button
              key={template.title}
              type="button"
              onClick={() =>
                openGenerator(
                  template.prompt
                )
              }
              className={`rounded-xl border border-zinc-800 bg-[#111113] text-left transition-colors hover:border-violet-500/40 ${cardPadding}`}
            >

              <div
                className={`flex h-11 w-11 items-center justify-center rounded-xl bg-violet-500/10 ${
                  compactMode
                    ? "mb-3"
                    : "mb-4"
                }`}
              >

                <template.icon
                  size={21}
                  className="text-violet-400"
                />

              </div>

              <h3 className="text-sm font-medium">

                {template.title}

              </h3>

              <p className="mt-2 text-xs leading-relaxed text-zinc-500">

                {template.description}

              </p>

              <div
                className={`flex items-center gap-2 text-xs text-violet-400 ${
                  compactMode
                    ? "mt-3"
                    : "mt-5"
                }`}
              >

                Use template

                <ArrowRight size={14} />

              </div>

            </button>

          ))}

        </div>

      </section>

    </div>
  );
}