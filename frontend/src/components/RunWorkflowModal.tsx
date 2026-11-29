import { useState } from "react";

import axios from "axios";

import {
  X,
  Play,
  Loader2,
  CheckCircle2,
  AlertCircle,
  SkipForward,
  Clock,
} from "lucide-react";

import {
  executionService,
} from "../services/execution.service";

import type {
  Workflow,
} from "../types/workflow.types";

import type {
  Execution,
} from "../types/execution.types";

interface RunWorkflowModalProps {
  workflow: Workflow;
  onClose: () => void;
}

export default function RunWorkflowModal({
  workflow,
  onClose,
}: RunWorkflowModalProps) {
  const [input, setInput] = useState(
    JSON.stringify({ message: "Hello AgentFlow" }, null, 2)
  );

  const [isRunning, setIsRunning] =
    useState(false);

  const [error, setError] = useState("");

  const [execution, setExecution] =
    useState<Execution | null>(null);

  const handleRun = async () => {
    setError("");
    setExecution(null);

    let parsedInput: Record<string, unknown>;

    try {
      const parsed: unknown = JSON.parse(input);

      if (
        typeof parsed !== "object" ||
        parsed === null ||
        Array.isArray(parsed)
      ) {
        throw new Error(
          "Input must be a JSON object."
        );
      }

      parsedInput = parsed as Record<
        string,
        unknown
      >;

    } catch (error) {
      setError(
        error instanceof Error
          ? error.message
          : "Invalid JSON input"
      );

      return;
    }

    setIsRunning(true);

    try {
      const result =
        await executionService.execute(
          workflow._id,
          {
            input: parsedInput,
          }
        );

      setExecution(result);

    } catch (error) {
      setError(
        axios.isAxiosError(error)
          ? error.response?.data?.message ??
            "Execution request failed. Check execution history before retrying."
          : "Unable to execute workflow."
      );

    } finally {
      setIsRunning(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">

      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="run-workflow-title"
        className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-2xl border border-zinc-800 bg-[#111113]"
      >

        <div className="flex items-center justify-between p-6 border-b border-zinc-800">

          <div>
            <h2
              id="run-workflow-title"
              className="text-lg font-semibold"
            >
              Run workflow
            </h2>

            <p className="text-sm text-zinc-500 mt-1">
              {workflow.name}
            </p>
          </div>

          <button
            onClick={onClose}
            disabled={isRunning}
            aria-label="Close execution window"
            className="text-zinc-500 hover:text-white disabled:opacity-40"
          >
            <X size={22} />
          </button>

        </div>

        <div className="p-6 space-y-5">

          {error && (
            <div
              role="alert"
              className="p-4 rounded-lg bg-red-500/10 border border-red-500/20 text-red-400 text-sm"
            >
              {error}
            </div>
          )}

          <div>

            <label
              htmlFor="execution-input"
              className="block text-sm font-medium mb-2"
            >
              Execution input
            </label>

            <textarea
              id="execution-input"
              value={input}
              onChange={(e) =>
                setInput(e.target.value)
              }
              rows={7}
              spellCheck={false}
              disabled={isRunning}
              className="w-full resize-y bg-[#09090b] rounded-lg border border-zinc-800 px-4 py-3 font-mono text-sm text-violet-300 outline-none focus:border-violet-500"
            />

            <p className="text-xs text-zinc-500 mt-2">
              Enter a valid JSON object as workflow input.
            </p>

          </div>

          {isRunning && (
            <div className="flex items-center gap-3 p-4 rounded-lg border border-violet-500/20 bg-violet-500/5">

              <Loader2
                size={21}
                className="animate-spin text-violet-400"
              />

              <div>
                <p className="text-sm font-medium">
                  Executing workflow...
                </p>

                <p className="text-xs text-zinc-500 mt-1">
                  Waiting for the execution engine.
                </p>
              </div>

            </div>
          )}

          {execution && (
            <div className="space-y-5">

              <div
                className={`p-4 rounded-lg border ${
                  execution.status === "completed"
                    ? "border-emerald-500/20 bg-emerald-500/5"
                    : "border-red-500/20 bg-red-500/5"
                }`}
              >

                <div className="flex items-center gap-2">

                  {execution.status === "completed" ? (
                    <CheckCircle2
                      size={20}
                      className="text-emerald-400"
                    />
                  ) : (
                    <AlertCircle
                      size={20}
                      className="text-red-400"
                    />
                  )}

                  <p className="font-medium capitalize">
                    Execution {execution.status}
                  </p>

                </div>

                <p className="text-xs text-zinc-500 mt-2">
                  Duration: {execution.durationMs ?? "—"} ms
                </p>

                {execution.error && (
                  <p className="text-sm text-red-400 mt-2">
                    {execution.error}
                  </p>
                )}

              </div>

              <div>

                <h3 className="text-sm font-medium mb-3">
                  Node execution results
                </h3>

                <div className="border border-zinc-800 rounded-lg divide-y divide-zinc-800">

                  {execution.nodeResults.map((node) => (
                    <div
                      key={node.nodeId}
                      className="flex items-center gap-3 p-3"
                    >

                      {node.status === "completed" ? (
                        <CheckCircle2
                          size={17}
                          className="text-emerald-400 shrink-0"
                        />
                      ) : node.status === "skipped" ? (
                        <SkipForward
                          size={17}
                          className="text-zinc-500 shrink-0"
                        />
                      ) : node.status === "failed" ? (
                        <AlertCircle
                          size={17}
                          className="text-red-400 shrink-0"
                        />
                      ) : (
                        <Clock
                          size={17}
                          className="text-amber-400 shrink-0"
                        />
                      )}

                      <span className="flex-1 text-sm">
                        {node.nodeLabel}
                      </span>

                      <span className="text-xs text-zinc-500 capitalize">
                        {node.status}
                      </span>

                      <span className="text-xs text-zinc-600">
                        {node.durationMs ?? "—"} ms
                      </span>

                    </div>
                  ))}

                </div>

              </div>

              <div>

                <h3 className="text-sm font-medium mb-3">
                  Execution output
                </h3>

                <pre className="max-h-64 overflow-auto bg-[#09090b] border border-zinc-800 rounded-lg p-4 text-xs text-emerald-400">
                  {JSON.stringify(
                    execution.output ?? null,
                    null,
                    2
                  )}
                </pre>

              </div>

            </div>
          )}

        </div>

        <div className="flex justify-end gap-3 p-6 border-t border-zinc-800">

          <button
            onClick={onClose}
            disabled={isRunning}
            className="px-4 py-2.5 rounded-lg border border-zinc-800 text-sm text-zinc-400 disabled:opacity-40"
          >
            Close
          </button>

          <button
            onClick={handleRun}
            disabled={isRunning}
            className="flex items-center gap-2 px-5 py-2.5 rounded-lg bg-violet-600 hover:bg-violet-500 text-sm font-medium disabled:opacity-50"
          >
            {isRunning ? (
              <Loader2
                size={16}
                className="animate-spin"
              />
            ) : (
              <Play size={16} />
            )}

            {isRunning ? "Running..." : "Run workflow"}

          </button>

        </div>

      </div>

    </div>
  );
}