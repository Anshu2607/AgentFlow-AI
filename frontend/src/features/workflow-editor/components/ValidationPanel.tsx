import {
  ShieldCheck,
  ShieldAlert,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  X,
  Crosshair,
  GitBranch,
  RefreshCw,
} from "lucide-react";

import type {
  EditorValidationIssue,
  EditorValidationResult,
} from "../editor.types";

interface ValidationPanelProps {
  result: EditorValidationResult;

  onFocusNode: (nodeId: string) => void;

  onFocusEdge: (edgeId: string) => void;

  onValidate: () => void;

  onClose: () => void;
}

export default function ValidationPanel({
  result,
  onFocusNode,
  onFocusEdge,
  onValidate,
  onClose,
}: ValidationPanelProps) {

  const renderIssue = (
    issue: EditorValidationIssue,
    index: number
  ) => {

    const isError =
      issue.severity === "error";

    const Icon = isError
      ? XCircle
      : AlertTriangle;

    const canLocate = Boolean(
      issue.nodeId || issue.edgeId
    );

    const handleLocate = () => {
      if (issue.nodeId) {
        onFocusNode(issue.nodeId);
      } else if (issue.edgeId) {
        onFocusEdge(issue.edgeId);
      }
    };

    return (
      <div
        key={`${issue.severity}-${index}`}
        className={`flex items-start gap-3 rounded-xl border p-4 ${
          isError
            ? "border-red-500/15 bg-red-500/5"
            : "border-amber-500/15 bg-amber-500/5"
        }`}
      >

        <Icon
          size={18}
          className={`mt-0.5 shrink-0 ${
            isError
              ? "text-red-400"
              : "text-amber-400"
          }`}
        />

        <div className="min-w-0 flex-1">

          <p className="text-sm leading-relaxed text-zinc-300">
            {issue.message}
          </p>

          {issue.nodeId && (
            <p className="mt-2 wrap-break-word text-[10px] text-zinc-600">
              Node: {issue.nodeId}
            </p>
          )}

          {issue.edgeId && (
            <p className="mt-1 wrap-break-word text-[10px] text-zinc-600">
              Connection: {issue.edgeId}
            </p>
          )}

        </div>

        {canLocate && (
          <button
            type="button"
            onClick={handleLocate}
            title="Locate issue on canvas"
            aria-label="Locate validation issue"
            className="shrink-0 rounded-lg border border-zinc-800 p-2 text-zinc-400 transition hover:bg-zinc-800 hover:text-white"
          >

            {issue.nodeId
              ? <Crosshair size={15} />
              : <GitBranch size={15} />}

          </button>
        )}

      </div>
    );
  };

  return (
    <section
      aria-label="Workflow validation report"
      className="overflow-hidden rounded-2xl border border-zinc-800 bg-zinc-900/60"
    >

      {/* Header */}

      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-800 p-5">

        <div className="flex items-center gap-3">

          <div
            className={`flex h-12 w-12 items-center justify-center rounded-xl ${
              result.valid
                ? "bg-emerald-500/10 text-emerald-400"
                : "bg-red-500/10 text-red-400"
            }`}
          >

            {result.valid
              ? <ShieldCheck size={25} />
              : <ShieldAlert size={25} />}

          </div>

          <div>

            <h2 className="font-semibold text-white">
              Workflow Validation
            </h2>

            <p className="mt-1 text-xs text-zinc-500">
              Graph and configuration analysis
            </p>

          </div>

        </div>

        <div className="flex items-center gap-2">

          <button
            type="button"
            onClick={onValidate}
            className="flex items-center gap-2 rounded-lg border border-zinc-800 px-3 py-2 text-xs text-zinc-400 hover:bg-zinc-800 hover:text-white"
          >
            <RefreshCw size={14} />
            Validate Again
          </button>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close validation report"
            className="rounded-lg p-2 text-zinc-500 hover:bg-zinc-800 hover:text-white"
          >
            <X size={18} />
          </button>

        </div>

      </div>

      <div className="space-y-5 p-5">

        {/* Result Summary */}

        <div
          role="status"
          className={`rounded-xl border p-4 ${
            result.valid
              ? "border-emerald-500/20 bg-emerald-500/5"
              : "border-red-500/20 bg-red-500/5"
          }`}
        >

          <div className="flex items-center gap-2">

            {result.valid ? (
              <CheckCircle2
                size={20}
                className="text-emerald-400"
              />
            ) : (
              <XCircle
                size={20}
                className="text-red-400"
              />
            )}

            <h3
              className={`text-sm font-semibold ${
                result.valid
                  ? "text-emerald-400"
                  : "text-red-400"
              }`}
            >

              {result.valid
                ? "Workflow validation passed"
                : "Workflow validation failed"}

            </h3>

          </div>

          <p className="mt-2 text-xs leading-relaxed text-zinc-400">

            {result.valid
              ? "No blocking issues were detected by the frontend validator. Backend validation is still required."
              : "Resolve the following errors before saving an executable workflow."}

          </p>

        </div>

        {/* Statistics */}

        <div className="grid grid-cols-2 gap-3">

          <div className="rounded-xl border border-zinc-800 bg-zinc-950 p-4">

            <p className="text-xs text-zinc-500">
              Blocking Errors
            </p>

            <p
              className={`mt-2 text-2xl font-semibold ${
                result.errors.length
                  ? "text-red-400"
                  : "text-emerald-400"
              }`}
            >
              {result.errors.length}
            </p>

          </div>

          <div className="rounded-xl border border-zinc-800 bg-zinc-950 p-4">

            <p className="text-xs text-zinc-500">
              Warnings
            </p>

            <p
              className={`mt-2 text-2xl font-semibold ${
                result.warnings.length
                  ? "text-amber-400"
                  : "text-zinc-300"
              }`}
            >
              {result.warnings.length}
            </p>

          </div>

        </div>

        {/* Blocking Errors */}

        {result.errors.length > 0 && (

          <div className="space-y-3">

            <h3 className="flex items-center gap-2 text-sm font-medium text-red-400">

              <ShieldAlert size={17} />

              Errors to Resolve

            </h3>

            <div className="max-h-96 space-y-2 overflow-y-auto">

              {result.errors.map(
                (issue, index) =>
                  renderIssue(issue, index)
              )}

            </div>

          </div>

        )}

        {/* Warnings */}

        {result.warnings.length > 0 && (

          <div className="space-y-3">

            <h3 className="flex items-center gap-2 text-sm font-medium text-amber-400">

              <AlertTriangle size={17} />

              Performance Warnings

            </h3>

            <div className="max-h-72 space-y-2 overflow-y-auto">

              {result.warnings.map(
                (issue, index) =>
                  renderIssue(issue, index)
              )}

            </div>

            <p className="text-xs text-zinc-500">

              Warnings do not block validation,
              but may affect execution reliability.

            </p>

          </div>

        )}

        {/* Fully Valid State */}

        {result.valid &&
          result.warnings.length === 0 && (

          <div className="space-y-3 rounded-xl border border-zinc-800 bg-zinc-950/50 p-4">

            {[
              "Workflow metadata is valid",
              "Trigger and output nodes are present",
              "All nodes are connected and reachable",
              "No circular dependencies detected",
              "Conditional branches are valid",
              "Node configurations are valid",
            ].map((message) => (

              <div
                key={message}
                className="flex items-center gap-2 text-xs text-zinc-400"
              >

                <CheckCircle2
                  size={15}
                  className="shrink-0 text-emerald-400"
                />

                {message}

              </div>

            ))}

          </div>

        )}

      </div>

    </section>
  );
}