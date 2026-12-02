import { useEffect } from "react";

import {
  Handle,
  Position,
  useUpdateNodeInternals,
  type Node,
  type NodeProps,
} from "@xyflow/react";

import {
  Workflow,
  AlertCircle,
  ShieldCheck,
  Globe,
  RefreshCw,
} from "lucide-react";

import { getNodeDefinition } from "../node-library";

import type {
  LayoutDirection,
} from "../utils/graph-layout";

import type {
  RetryPolicy,
} from "../../../types/retry.types";

import {
  getRetrySafetyInformation,
} from "../utils/retry-policy";

// ==========================================
// EDITOR NODE DATA
// ==========================================

export type EditorNodeData = {
  label: string;
  nodeType: string;
  description?: string;
  config: Record<string, unknown>;

  retryPolicy?: RetryPolicy;

  hasError?: boolean;
  layoutDirection?: LayoutDirection;
};

export type EditorFlowNode = Node<
  EditorNodeData,
  "editorNode"
>;

// ==========================================
// HTTP METHOD COLORS
// ==========================================

const methodColors: Record<string, string> = {
  GET: "bg-emerald-500/10 text-emerald-400",
  POST: "bg-blue-500/10 text-blue-400",
  PUT: "bg-amber-500/10 text-amber-400",
  PATCH: "bg-orange-500/10 text-orange-400",
  DELETE: "bg-red-500/10 text-red-400",
};

// ==========================================
// URL HOSTNAME
// ==========================================

const getHostname = (value: unknown): string => {
  if (typeof value !== "string" || !value.trim()) {
    return "Configure request URL";
  }

  try {
    return new URL(value).hostname;
  } catch {
    return "Invalid URL";
  }
};

// ==========================================
// HTTP REQUEST SUMMARY
// ==========================================

function HttpRequestSummary({
  config,
}: {
  config: Record<string, unknown>;
}) {
  const method = String(config.method ?? "GET");

  const hostname = getHostname(config.url);

  const hasCredential =
    typeof config.credentialId === "string" &&
    config.credentialId.length > 0;

  return (
    <div className="space-y-2.5">
      <div className="flex items-center gap-2">
        <span
          className={`shrink-0 rounded-md px-2 py-1 text-[10px] font-semibold ${
            methodColors[method] ??
            "bg-zinc-800 text-zinc-400"
          }`}
        >
          {method}
        </span>

        <span
          className="min-w-0 truncate text-[10px] text-zinc-300"
          title={hostname}
        >
          {hostname}
        </span>
      </div>

      <div className="flex items-center justify-between text-[10px]">
        <span className="text-zinc-500">
          Authentication
        </span>

        <span className="flex items-center gap-1 text-zinc-300">
          {hasCredential ? (
            <>
              <ShieldCheck
                size={12}
                className="text-emerald-400"
              />
              Credential
            </>
          ) : (
            <>
              <Globe size={12} />
              None
            </>
          )}
        </span>
      </div>

      <div className="flex items-center justify-between text-[10px]">
        <span className="text-zinc-500">
          Timeout
        </span>

        <span className="text-zinc-300">
          {String(config.timeoutMs ?? 10000)} ms
        </span>
      </div>

      <div className="flex items-center justify-between text-[10px]">
        <span className="text-zinc-500">
          Response
        </span>

        <span className="uppercase text-zinc-300">
          {String(config.responseType ?? "json")}
        </span>
      </div>
    </div>
  );
}

// ==========================================
// EMAIL SUMMARY
// ==========================================

function EmailSummary({
  config,
}: {
  config: Record<string, unknown>;
}) {
  const hasCredential =
    typeof config.credentialId === "string" &&
    /^[a-fA-F0-9]{24}$/.test(config.credentialId);

  const recipients = [
    config.to,
    config.cc,
    config.bcc,
  ].reduce<number>(
    (total, value) =>
      total + (Array.isArray(value) ? value.length : 0),
    0
  );

  const isDynamic =
    typeof config.toField === "string" &&
    config.toField.trim().length > 0;

  const format =
    config.format === "html"
      ? "HTML"
      : "Plain Text";

  return (
    <div className="space-y-2.5">
      <div className="flex items-center justify-between text-[10px]">
        <span className="text-zinc-500">
          Recipients
        </span>

        <span className="text-zinc-300">
          {isDynamic
            ? "Dynamic Input"
            : `${recipients} recipient${recipients === 1 ? "" : "s"}`}
        </span>
      </div>

      <div className="flex items-center justify-between text-[10px]">
        <span className="text-zinc-500">
          Credential
        </span>

        <span className="flex items-center gap-1">
          {hasCredential ? (
            <>
              <ShieldCheck
                size={12}
                className="text-emerald-400"
              />

              <span className="text-emerald-400">
                Configured
              </span>
            </>
          ) : (
            <span className="text-amber-400">
              Required
            </span>
          )}
        </span>
      </div>

      <div className="flex items-center justify-between text-[10px]">
        <span className="text-zinc-500">
          Format
        </span>

        <span className="text-zinc-300">
          {format}
        </span>
      </div>

      <div className="flex items-center justify-between text-[10px]">
        <span className="text-zinc-500">
          Timeout
        </span>

        <span className="text-zinc-300">
          {String(config.timeoutMs ?? 20000)} ms
        </span>
      </div>
    </div>
  );
}

// ==========================================
// SLACK SUMMARY
// ==========================================

function SlackSummary({
  config,
}: {
  config: Record<string, unknown>;
}) {
  const hasCredential =
    typeof config.credentialId === "string" &&
    /^[a-fA-F0-9]{24}$/.test(config.credentialId);

  const channelId =
    typeof config.channelId === "string" &&
    config.channelId.trim()
      ? config.channelId
      : "Not configured";

  const isDynamic =
    typeof config.messageField === "string" &&
    config.messageField.trim().length > 0;

  const format =
    !isDynamic && config.format === "mrkdwn"
      ? "Markdown"
      : "Plain Text";

  return (
    <div className="space-y-2.5">
      <div className="flex items-center justify-between gap-2 text-[10px]">
        <span className="shrink-0 text-zinc-500">
          Channel
        </span>

        <span
          title={channelId}
          className="min-w-0 truncate text-zinc-300"
        >
          {channelId}
        </span>
      </div>

      <div className="flex items-center justify-between text-[10px]">
        <span className="text-zinc-500">
          Credential
        </span>

        <span className="flex items-center gap-1">
          {hasCredential ? (
            <>
              <ShieldCheck
                size={12}
                className="text-emerald-400"
              />

              <span className="text-emerald-400">
                Configured
              </span>
            </>
          ) : (
            <span className="text-amber-400">
              Required
            </span>
          )}
        </span>
      </div>

      <div className="flex items-center justify-between text-[10px]">
        <span className="text-zinc-500">
          Message Source
        </span>

        <span className="text-zinc-300">
          {isDynamic
            ? "Dynamic Input"
            : "Static Value"}
        </span>
      </div>

      <div className="flex items-center justify-between text-[10px]">
        <span className="text-zinc-500">
          Format
        </span>

        <span className="text-zinc-300">
          {format}
        </span>
      </div>

      <div className="flex items-center justify-between text-[10px]">
        <span className="text-zinc-500">
          Timeout
        </span>

        <span className="text-zinc-300">
          {String(config.timeoutMs ?? 10000)} ms
        </span>
      </div>
    </div>
  );
}

// ==========================================
// RETRY POLICY SUMMARY
// ==========================================

function RetrySummary({
  policy,
  nodeType,
  config,
}: {
  policy: RetryPolicy;
  nodeType: string;
  config: Record<string, unknown>;
}) {
  if (!policy.enabled) {
    return null;
  }

  const safety = getRetrySafetyInformation(
    nodeType,
    config
  );

  if (!safety.supported) {
    return (
      <div className="mt-3 flex items-center gap-2 rounded-md border border-amber-500/20 bg-amber-500/5 px-2 py-2">
        <AlertCircle
          size={13}
          className="shrink-0 text-amber-400"
        />

        <span className="text-[10px] font-medium text-amber-400">
          Invalid retry configuration
        </span>
      </div>
    );
  }

  const strategy =
    policy.strategy === "exponential"
      ? "Exponential"
      : "Fixed delay";

  return (
    <div className="mt-3 space-y-2 rounded-lg border border-violet-500/20 bg-violet-500/5 p-2.5">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <RefreshCw
            size={12}
            className="text-violet-400"
          />

          <span className="text-[10px] font-semibold text-violet-400">
            Auto Retry
          </span>
        </div>

        <span className="text-[10px] font-medium text-violet-300">
          {policy.maxAttempts} attempts
        </span>
      </div>

      <div className="flex items-center justify-between gap-2 text-[10px]">
        <span className="text-zinc-500">
          Strategy
        </span>

        <span className="text-zinc-300">
          {strategy}
        </span>
      </div>

      <div className="flex items-center justify-between gap-2 text-[10px]">
        <span className="text-zinc-500">
          Initial Delay
        </span>

        <span className="text-zinc-300">
          {policy.initialDelayMs} ms
        </span>
      </div>

      <div className="flex items-center justify-between gap-2 text-[10px]">
        <span className="text-zinc-500">
          Jitter
        </span>

        <span className="text-zinc-300">
          {policy.jitter ? "Enabled" : "Disabled"}
        </span>
      </div>
    </div>
  );
}

// ==========================================
// MAIN EDITOR NODE COMPONENT
// ==========================================

export default function EditorNode({
  id,
  data,
  selected,
  isConnectable,
}: NodeProps<EditorFlowNode>) {
  const updateNodeInternals =
    useUpdateNodeInternals();

  const definition = getNodeDefinition(
    data.nodeType
  );

  const Icon = definition?.icon ?? Workflow;

  const color = definition?.color ?? "#a1a1aa";

  const isTrigger =
    data.nodeType.endsWith("_trigger");

  const isOutput =
    data.nodeType === "output";

  const isCondition =
    data.nodeType === "condition";

  const isHttpRequest =
    data.nodeType === "http_request";

  const isEmail =
    data.nodeType === "email";

  const isSlack =
    data.nodeType === "slack";

  const retryEnabled =
    data.retryPolicy?.enabled === true;

  const layoutDirection =
    data.layoutDirection ?? "TB";

  const isHorizontal =
    layoutDirection === "LR";

  const targetPosition = isHorizontal
    ? Position.Left
    : Position.Top;

  const sourcePosition = isHorizontal
    ? Position.Right
    : Position.Bottom;

  // Refresh handles when node orientation
  // or retry summary visibility changes.

  useEffect(() => {
    updateNodeInternals(id);
  }, [
    id,
    layoutDirection,
    retryEnabled,
    updateNodeInternals,
  ]);

  const handleStyle = {
    width: 12,
    height: 12,
    border: "2px solid #09090b",
    background: color,
  };

  const trueHandleStyle = {
    ...handleStyle,

    ...(isHorizontal
      ? { top: "25%" }
      : { left: "25%" }),

    background: "#34d399",
  };

  const falseHandleStyle = {
    ...handleStyle,

    ...(isHorizontal
      ? { top: "75%" }
      : { left: "75%" }),

    background: "#f87171",
  };

  // ========================================
  // CONFIGURATION SUMMARY
  // ========================================

  const configSummary = (): string => {
    switch (data.nodeType) {
      case "manual_trigger":
        return "Manual execution";

      case "schedule_trigger":
        return `${String(
          data.config.cronExpression ?? "0 9 * * *"
        )} | ${String(
          data.config.timezone ?? "UTC"
        )}`;

      case "webhook_trigger":
        return data.config.authentication === "hmac_sha256"
          ? "HMAC SHA-256 authentication"
          : "Secret Token authentication";

      case "ai_agent":
        return `Output: ${String(
          data.config.outputFormat ?? "text"
        )}`;

      case "http_request":
        return `${String(
          data.config.method ?? "GET"
        )} ${getHostname(data.config.url)}`;

      case "condition":
        return `${String(
          data.config.field ?? ""
        )} ${String(
          data.config.operator ?? "equals"
        ).replaceAll("_", " ")}`;

      case "transform":
        return String(
          data.config.operation ?? "passthrough"
        ).replaceAll("_", " ");

      case "delay":
        return `${String(
          data.config.durationMs ?? 1000
        )} ms`;

      case "output":
        return data.config.field
          ? `Field: ${String(data.config.field)}`
          : "Complete result";

      default:
        return "Configure node";
    }
  };

  // ========================================
  // RENDER NODE
  // ========================================

  return (
    <div
      className="relative w-60 rounded-xl border bg-zinc-900 shadow-xl transition-shadow"
      style={{
        borderColor: data.hasError
          ? "#ef4444"
          : selected
            ? color
            : "#3f3f46",

        boxShadow: selected
          ? `0 0 0 3px ${color}25`
          : undefined,
      }}
    >
      {/* Input Handle */}

      {!isTrigger && (
        <Handle
          type="target"
          position={targetPosition}
          isConnectable={isConnectable}
          style={handleStyle}
        />
      )}

      {/* Node Header */}

      <div className="flex items-center gap-3 p-4">
        <div
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl"
          style={{
            color,
            backgroundColor: `${color}18`,
          }}
        >
          <Icon size={22} />
        </div>

        <div className="min-w-0 flex-1">
          <p
            title={data.label}
            className="truncate text-sm font-semibold text-zinc-100"
          >
            {data.label}
          </p>

          <p
            className="mt-1 text-[11px] font-medium"
            style={{ color }}
          >
            {definition?.label ??
              data.nodeType.replaceAll("_", " ")}
          </p>
        </div>

        {data.hasError && (
          <AlertCircle
            size={17}
            className="shrink-0 text-red-400"
          />
        )}
      </div>

      {/* Configuration Summary */}

      <div className="border-t border-zinc-800 px-4 py-3">
        {isSlack ? (
          <SlackSummary
            config={data.config}
          />
        ) : isEmail ? (
          <EmailSummary
            config={data.config}
          />
        ) : isHttpRequest ? (
          <HttpRequestSummary
            config={data.config}
          />
        ) : (
          <p className="truncate text-[11px] capitalize text-zinc-400">
            {configSummary()}
          </p>
        )}

        {data.description && (
          <p className="mt-1.5 line-clamp-2 text-[10px] leading-relaxed text-zinc-600">
            {data.description}
          </p>
        )}

        {/* Retry Configuration Summary */}

        {data.retryPolicy && (
          <RetrySummary
            policy={data.retryPolicy}
            nodeType={data.nodeType}
            config={data.config}
          />
        )}
      </div>

      {/* Vertical Condition Labels */}

      {isCondition && !isHorizontal && (
        <div className="flex justify-between border-t border-zinc-800 px-8 py-3 text-[10px] font-semibold">
          <span className="text-emerald-400">
            TRUE
          </span>

          <span className="text-red-400">
            FALSE
          </span>
        </div>
      )}

      {/* Horizontal Condition Labels */}

      {isCondition && isHorizontal && (
        <>
          <span
            className="pointer-events-none absolute right-3 -translate-y-1/2 rounded bg-zinc-950 px-1.5 py-0.5 text-[9px] font-semibold text-emerald-400"
            style={{ top: "25%" }}
          >
            TRUE
          </span>

          <span
            className="pointer-events-none absolute right-3 -translate-y-1/2 rounded bg-zinc-950 px-1.5 py-0.5 text-[9px] font-semibold text-red-400"
            style={{ top: "75%" }}
          >
            FALSE
          </span>
        </>
      )}

      {/* Conditional Output Handles */}

      {isCondition && (
        <>
          <Handle
            id="true"
            type="source"
            position={sourcePosition}
            isConnectable={isConnectable}
            style={trueHandleStyle}
          />

          <Handle
            id="false"
            type="source"
            position={sourcePosition}
            isConnectable={isConnectable}
            style={falseHandleStyle}
          />
        </>
      )}

      {/* Standard Output Handle */}

      {!isOutput && !isCondition && (
        <Handle
          type="source"
          position={sourcePosition}
          isConnectable={isConnectable}
          style={handleStyle}
        />
      )}
    </div>
  );
}