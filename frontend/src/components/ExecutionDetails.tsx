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
} from "lucide-react";

import {
  executionService,
} from "../services/execution.service";

import type {
  Execution,
} from "../types/execution.types";

interface ExecutionDetailsProps {
  executionId: string;
  onClose: () => void;
}

const statusStyles: Record<string, string> = {
  completed: "text-emerald-400 bg-emerald-500/10",
  failed: "text-red-400 bg-red-500/10",
  running: "text-blue-400 bg-blue-500/10",
  pending: "text-amber-400 bg-amber-500/10",
  skipped: "text-zinc-400 bg-zinc-800",
  cancelled: "text-zinc-400 bg-zinc-800",
};

const formatDate = (value?: string) => {
  return value
    ? new Date(value).toLocaleString()
    : "—";
};

const formatDuration = (value?: number) => {
  if (value === undefined) return "—";

  return value >= 1000
    ? `${(value / 1000).toFixed(2)} s`
    : `${value} ms`;
};

function JsonPanel({
  title,
  value,
}: {
  title: string;
  value: unknown;
}) {
  return (
    <div>
      <h4 className="text-xs font-medium text-zinc-400 mb-2">
        {title}
      </h4>

      <pre className="max-h-64 overflow-auto whitespace-pre-wrap break-all bg-[#09090b] border border-zinc-800 rounded-lg p-4 text-xs text-violet-300">
        {JSON.stringify(value ?? null, null, 2)}
      </pre>
    </div>
  );
}

export default function ExecutionDetails({
  executionId,
  onClose,
}: ExecutionDetailsProps) {

  const [execution, setExecution] =
    useState<Execution | null>(null);

  const [isLoading, setIsLoading] =
    useState(true);

  const [error, setError] = useState("");

  const [expandedNodes, setExpandedNodes] =
    useState<string[]>([]);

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

  const toggleNode = (nodeId: string) => {
    setExpandedNodes((previous) =>
      previous.includes(nodeId)
        ? previous.filter(
            (id) => id !== nodeId
          )
        : [...previous, nodeId]
    );
  };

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

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">

      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="execution-details-title"
        className="w-full max-w-4xl max-h-[92vh] overflow-y-auto rounded-2xl border border-zinc-800 bg-[#111113]"
      >

        {/* Header */}

        <div className="sticky top-0 z-10 flex items-center justify-between p-6 border-b border-zinc-800 bg-[#111113]">

          <div className="flex items-center gap-3">

            <div className="w-11 h-11 rounded-xl bg-violet-500/10 flex items-center justify-center">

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

              <p className="text-xs text-zinc-500 mt-1">
                Inspect execution results and node logs.
              </p>
            </div>

          </div>

          <button
            onClick={onClose}
            aria-label="Close execution details"
            className="text-zinc-500 hover:text-white"
          >
            <X size={22} />
          </button>

        </div>

        {isLoading ? (

          <div className="min-h-72 flex items-center justify-center">

            <Loader2
              size={30}
              className="animate-spin text-violet-400"
            />

          </div>

        ) : error ? (

          <div className="m-6 p-4 rounded-lg border border-red-500/20 bg-red-500/10 text-red-400 text-sm">

            {error}

          </div>

        ) : execution && (

          <div className="p-6 space-y-7">

            {/* Execution overview */}

            <div className="flex flex-wrap items-center justify-between gap-4">

              <div>

                <h3 className="text-xl font-semibold">
                  {execution.workflowName}
                </h3>

                <p className="text-xs text-zinc-500 mt-2">
                  Workflow version {execution.workflowVersion}
                </p>

              </div>

              <span
                className={`px-3 py-1.5 rounded-full text-xs font-medium capitalize ${
                  statusStyles[execution.status]
                }`}
              >
                {execution.status}
              </span>

            </div>

            {/* Execution metadata */}

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">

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
                  className="p-4 rounded-lg border border-zinc-800 bg-[#09090b]"
                >

                  <p className="text-xs text-zinc-500">
                    {item.label}
                  </p>

                  <p className="text-sm font-medium mt-2 capitalize">
                    {item.value}
                  </p>

                </div>

              ))}

            </div>

            {/* Node statistics */}

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">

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
              ].map((item) => (

                <div
                  key={item.label}
                  className="p-4 rounded-lg border border-zinc-800"
                >

                  <div className="flex items-center gap-2 text-xs text-zinc-500">

                    <item.icon
                      size={15}
                      className={item.color}
                    />

                    {item.label}

                  </div>

                  <p
                    className={`text-2xl font-semibold mt-3 ${item.color}`}
                  >
                    {item.value}
                  </p>

                </div>

              ))}

            </div>

            {/* Error information */}

            {execution.error && (

              <div className="p-4 rounded-lg border border-red-500/20 bg-red-500/5">

                <div className="flex items-center gap-2 text-red-400 text-sm font-medium">

                  <AlertCircle size={18} />

                  Execution error

                </div>

                <p className="text-sm text-red-300 mt-2 break-words">
                  {execution.error}
                </p>

              </div>

            )}

            {/* Workflow input and output */}

            <section>

              <h3 className="font-semibold mb-4">
                Execution data
              </h3>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">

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

            {/* Node execution logs */}

            <section>

              <h3 className="font-semibold mb-4">
                Node execution logs
              </h3>

              <div className="rounded-xl border border-zinc-800 divide-y divide-zinc-800">

                {execution.nodeResults.map((node) => {

                  const expanded =
                    expandedNodes.includes(
                      node.nodeId
                    );

                  return (

                    <div key={node.nodeId}>

                      <button
                        onClick={() =>
                          toggleNode(node.nodeId)
                        }
                        aria-expanded={expanded}
                        className="w-full flex items-center gap-3 p-4 text-left hover:bg-zinc-800/30"
                      >

                        {node.status === "completed" ? (

                          <CheckCircle2
                            size={19}
                            className="text-emerald-400 shrink-0"
                          />

                        ) : node.status === "failed" ? (

                          <AlertCircle
                            size={19}
                            className="text-red-400 shrink-0"
                          />

                        ) : node.status === "skipped" ? (

                          <SkipForward
                            size={19}
                            className="text-zinc-500 shrink-0"
                          />

                        ) : (

                          <Clock
                            size={19}
                            className="text-amber-400 shrink-0"
                          />

                        )}

                        <div className="flex-1 min-w-0">

                          <p className="text-sm font-medium">
                            {node.nodeLabel}
                          </p>

                          <p className="text-xs text-zinc-600 mt-1">
                            {node.nodeId}
                          </p>

                        </div>

                        <span
                          className={`px-2 py-1 rounded text-[11px] capitalize ${
                            statusStyles[node.status]
                          }`}
                        >
                          {node.status}
                        </span>

                        <span className="hidden sm:block text-xs text-zinc-500">
                          {formatDuration(node.durationMs)}
                        </span>

                        {expanded ? (
                          <ChevronDown size={16} />
                        ) : (
                          <ChevronRight size={16} />
                        )}

                      </button>

                      {expanded && (

                        <div className="p-4 border-t border-zinc-800 bg-black/10 space-y-4">

                          <div className="flex flex-wrap gap-5 text-xs text-zinc-500">

                            <span>
                              Started:{" "}
                              {formatDate(node.startedAt)}
                            </span>

                            <span>
                              Completed:{" "}
                              {formatDate(node.completedAt)}
                            </span>

                            <span>
                              Duration:{" "}
                              {formatDuration(node.durationMs)}
                            </span>

                          </div>

                          {node.error && (

                            <div className="p-3 rounded-lg bg-red-500/10 text-red-400 text-xs break-words">
                              {node.error}
                            </div>

                          )}

                          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">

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

            </section>

            {/* Execution identifier */}

            <div className="p-4 rounded-lg border border-zinc-800 text-xs text-zinc-500 break-all">

              Execution ID: {execution._id}

            </div>

          </div>

        )}

      </div>

    </div>
  );
}