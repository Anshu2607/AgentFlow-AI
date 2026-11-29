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

import {
  useAuthStore,
} from "../store/auth.store";

import {
  dashboardService,
} from "../services/dashboard.service";

import type {
  DashboardStatistics,
} from "../types/dashboard.types";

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

const formatDuration = (
  duration?: number | null
): string => {

  if (duration == null) {
    return "—";
  }

  return duration >= 1000
    ? `${(duration / 1000).toFixed(2)} s`
    : `${duration} ms`;
};

export default function Dashboard() {

  const user = useAuthStore(
    (state) => state.user
  );

  const navigate = useNavigate();

  const [prompt, setPrompt] =
    useState("");

  const [data, setData] =
    useState<DashboardStatistics | null>(null);

  const [isLoading, setIsLoading] =
    useState(true);

  const [error, setError] =
    useState("");

  const [reloadKey, setReloadKey] =
    useState(0);

  // Fetch actual dashboard statistics.

  useEffect(() => {

    let cancelled = false;

    const loadDashboard = async () => {

      setIsLoading(true);
      setError("");

      try {

        const result =
          await dashboardService.getStatistics();

        if (!cancelled) {
          setData(result);
        }

      } catch (error) {

        if (!cancelled) {

          setError(
            axios.isAxiosError(error)
              ? error.response?.data?.message ??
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

  }, [reloadKey]);

  const openGenerator = (
    instruction: string
  ) => {

    navigate("/ai-generator", {
      state: {
        prompt: instruction,
      },
    });
  };

  const statistics = [

    {
      label: "Total workflows",
      value: data?.workflows.total ?? "—",
      icon: Workflow,
      color: "text-violet-400",
      background: "bg-violet-500/10",
      description:
        `${data?.workflows.draft ?? 0} draft workflows`,
    },

    {
      label: "Active workflows",
      value: data?.workflows.active ?? "—",
      icon: Zap,
      color: "text-emerald-400",
      background: "bg-emerald-500/10",
      description: "Ready for execution",
    },

    {
      label: "Total executions",
      value: data?.executions.total ?? "—",
      icon: Activity,
      color: "text-blue-400",
      background: "bg-blue-500/10",
      description:
        `${data?.executions.completed ?? 0} completed executions`,
    },

    {
      label: "Failed executions",
      value: data?.executions.failed ?? "—",
      icon: AlertCircle,
      color: "text-red-400",
      background: "bg-red-500/10",
      description: "Failed workflow runs",
    },

    {
      label: "Success rate",
      value:
        data?.executions.successRate != null
          ? `${data.executions.successRate}%`
          : "—",

      icon: TrendingUp,
      color: "text-emerald-400",
      background: "bg-emerald-500/10",
      description: "Completed vs failed runs",
    },

    {
      label: "Average duration",
      value: formatDuration(
        data?.executions.averageDurationMs
      ),
      icon: Clock,
      color: "text-amber-400",
      background: "bg-amber-500/10",
      description: "Successful executions",
    },
  ];

  return (
    <div className="space-y-8">

      {/* Header */}

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">

        <div>

          <p className="text-sm text-violet-400 mb-2">
            Workspace overview
          </p>

          <h1 className="text-3xl font-semibold tracking-tight">
            Welcome, {user?.name.split(" ")[0]}
          </h1>

          <p className="text-sm text-zinc-400 mt-2">
            Build, automate and monitor intelligent workflows.
          </p>

        </div>

        <div className="flex gap-3">

          <button
            onClick={() =>
              setReloadKey((value) => value + 1)
            }
            disabled={isLoading}
            aria-label="Refresh dashboard"
            className="px-4 py-3 rounded-lg border border-zinc-800 bg-[#111113] text-zinc-400 hover:text-white"
          >

            <RefreshCw
              size={18}
              className={
                isLoading ? "animate-spin" : ""
              }
            />

          </button>

          <Link
            to="/workflows"
            className="flex items-center gap-2 bg-violet-600 hover:bg-violet-500 px-4 py-3 rounded-lg text-sm font-medium"
          >

            <Plus size={18} />

            New workflow

          </Link>

        </div>

      </div>

      {/* Error state */}

      {error && (

        <div className="flex items-center gap-3 p-4 rounded-lg border border-red-500/20 bg-red-500/10 text-sm text-red-400">

          <AlertCircle size={19} />

          <span className="flex-1">
            {error}
          </span>

          <button
            onClick={() =>
              setReloadKey((value) => value + 1)
            }
            className="text-xs underline"
          >
            Retry
          </button>

        </div>

      )}

      {/* AI Workflow Generator */}

      <section className="relative overflow-hidden rounded-2xl border border-violet-500/20 bg-gradient-to-br from-[#1c132e] to-[#111113] p-6 sm:p-8">

        <div className="absolute right-0 top-0 w-64 h-64 bg-violet-500/10 rounded-full blur-[100px] pointer-events-none" />

        <div className="relative">

          <div className="flex items-center gap-3 mb-4">

            <div className="w-11 h-11 rounded-xl bg-violet-500/15 flex items-center justify-center">

              <Sparkles
                size={23}
                className="text-violet-400"
              />

            </div>

            <span className="text-xs font-medium bg-violet-500/10 border border-violet-500/20 rounded-full px-3 py-1.5 text-violet-300">
              AI-powered automation
            </span>

          </div>

          <h2 className="text-2xl font-semibold tracking-tight">
            What would you like to automate?
          </h2>

          <p className="text-sm text-zinc-400 mt-2 mb-6">
            Describe a repetitive task in natural language to start creating a workflow.
          </p>

          <textarea
            value={prompt}
            onChange={(event) =>
              setPrompt(event.target.value)
            }
            placeholder="e.g. Check incoming emails, identify customer complaints and generate a daily report..."
            maxLength={2000}
            rows={4}
            className="w-full resize-none rounded-xl bg-black/25 border border-violet-500/20 p-4 text-sm outline-none focus:border-violet-500 placeholder:text-zinc-600 leading-relaxed"
          />

          <div className="flex items-center justify-between gap-3 mt-4">

            <span className="text-xs text-zinc-500">
              {prompt.length}/2000 characters
            </span>

            <button
              onClick={() =>
                openGenerator(prompt.trim())
              }
              disabled={!prompt.trim()}
              className="flex items-center gap-2 bg-violet-600 hover:bg-violet-500 px-4 py-3 rounded-lg text-sm font-medium disabled:opacity-50 disabled:cursor-not-allowed"
            >

              <Sparkles size={17} />

              Generate workflow

              <ArrowRight size={17} />

            </button>

          </div>

        </div>

      </section>

      {/* Actual dashboard statistics */}

      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">

        {statistics.map((item) => (

          <div
            key={item.label}
            className="rounded-xl border border-zinc-800 bg-[#111113] p-5"
          >

            <div className="flex items-center justify-between mb-5">

              <p className="text-sm text-zinc-400">
                {item.label}
              </p>

              <div
                className={`w-10 h-10 rounded-lg flex items-center justify-center ${item.background}`}
              >

                <item.icon
                  size={20}
                  className={item.color}
                />

              </div>

            </div>

            {isLoading && !data ? (

              <Loader2
                size={26}
                className="animate-spin text-zinc-500"
              />

            ) : (

              <p className="text-3xl font-semibold">
                {item.value}
              </p>

            )}

            <p className="text-xs text-zinc-500 mt-2">

              {data
                ? item.description
                : "Awaiting dashboard data"}

            </p>

          </div>

        ))}

      </section>

      {/* Recent workflows and executions */}

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">

        {/* Recent workflows */}

        <section>

          <div className="flex items-center justify-between mb-4">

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

          <div className="rounded-xl border border-zinc-800 bg-[#111113] overflow-hidden">

            {isLoading && !data ? (

              <div className="py-12 flex justify-center">

                <Loader2
                  size={24}
                  className="animate-spin text-violet-400"
                />

              </div>

            ) : data?.recentWorkflows.length ? (

              <div className="divide-y divide-zinc-800">

                {data.recentWorkflows.map(
                  (workflow) => (

                    <div
                      key={workflow._id}
                      className="flex items-center gap-3 p-4"
                    >

                      <div className="w-10 h-10 shrink-0 rounded-lg bg-violet-500/10 flex items-center justify-center">

                        <Workflow
                          size={19}
                          className="text-violet-400"
                        />

                      </div>

                      <div className="flex-1 min-w-0">

                        <p className="text-sm font-medium truncate">

                          {workflow.name}

                        </p>

                        <p className="text-xs text-zinc-500 mt-1">

                          {workflow.nodeCount} nodes
                          {" · "}
                          Version {workflow.version}

                        </p>

                      </div>

                      <span
                        className={`px-2.5 py-1 rounded-full text-[11px] capitalize ${
                          statusStyles[workflow.status]
                        }`}
                      >

                        {workflow.status}

                      </span>

                    </div>

                  )
                )}

              </div>

            ) : (

              <div className="py-12 px-5 text-center">

                <Workflow
                  size={28}
                  className="mx-auto text-zinc-600 mb-4"
                />

                <p className="text-sm text-zinc-400">
                  {error
                    ? "Unable to load workflows"
                    : "No workflows yet"}
                </p>

                <Link
                  to="/workflows"
                  className="inline-flex items-center gap-2 mt-4 text-sm text-violet-400"
                >
                  <Plus size={16} />
                  Manage workflows
                </Link>

              </div>

            )}

          </div>

        </section>

        {/* Recent executions */}

        <section>

          <div className="flex items-center justify-between mb-4">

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

          <div className="rounded-xl border border-zinc-800 bg-[#111113] overflow-hidden">

            {isLoading && !data ? (

              <div className="py-12 flex justify-center">

                <Loader2
                  size={24}
                  className="animate-spin text-violet-400"
                />

              </div>

            ) : data?.recentExecutions.length ? (

              <div className="divide-y divide-zinc-800">

                {data.recentExecutions.map(
                  (execution) => (

                    <Link
                      key={execution._id}
                      to={`/executions?workflowId=${execution.workflowId}`}
                      className="flex items-center gap-3 p-4 hover:bg-zinc-800/20"
                    >

                      <div className="w-10 h-10 shrink-0 rounded-lg bg-zinc-800/60 flex items-center justify-center">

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

                      <div className="flex-1 min-w-0">

                        <p className="text-sm font-medium truncate">

                          {execution.workflowName}

                        </p>

                        <p className="text-xs text-zinc-500 mt-1 capitalize">

                          {execution.trigger}
                          {" · "}
                          {formatDuration(
                            execution.durationMs
                          )}

                        </p>

                      </div>

                      <span
                        className={`px-2.5 py-1 rounded-full text-[11px] capitalize ${
                          statusStyles[execution.status]
                        }`}
                      >

                        {execution.status}

                      </span>

                    </Link>

                  )
                )}

              </div>

            ) : (

              <div className="py-12 px-5 text-center">

                <Activity
                  size={28}
                  className="mx-auto text-zinc-600 mb-4"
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

      {/* Automation templates */}

      <section>

        <h2 className="text-lg font-semibold mb-2">
          Get started with templates
        </h2>

        <p className="text-sm text-zinc-500 mb-5">
          Explore common business automation ideas.
        </p>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">

          {templates.map((template) => (

            <button
              key={template.title}
              onClick={() =>
                openGenerator(template.prompt)
              }
              className="text-left border border-zinc-800 rounded-xl bg-[#111113] p-5 hover:border-violet-500/40 transition-colors"
            >

              <div className="w-11 h-11 rounded-xl bg-violet-500/10 flex items-center justify-center mb-4">

                <template.icon
                  size={21}
                  className="text-violet-400"
                />

              </div>

              <h3 className="font-medium text-sm">
                {template.title}
              </h3>

              <p className="text-xs leading-relaxed text-zinc-500 mt-2">
                {template.description}
              </p>

              <div className="flex items-center gap-2 text-xs text-violet-400 mt-5">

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