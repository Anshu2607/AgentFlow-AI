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
} from "lucide-react";

import { getNodeDefinition } from "../node-library";

import type {
  LayoutDirection,
} from "../utils/graph-layout";

export type EditorNodeData = {
  label: string;
  nodeType: string;
  description?: string;
  config: Record<string, unknown>;
  hasError?: boolean;
  layoutDirection?: LayoutDirection;
};

export type EditorFlowNode = Node<
  EditorNodeData,
  "editorNode"
>;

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

  // Determine current layout direction.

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

  // Recalculate connection handles when
  // the layout direction changes.

  useEffect(() => {
    updateNodeInternals(id);
  }, [
    id,
    layoutDirection,
    updateNodeInternals,
  ]);

  const handleStyle = {
    width: 12,
    height: 12,
    border: "2px solid #09090b",
    background: color,
  };

  // Conditional branch positioning.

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

  // Generate configuration summary.

  const configSummary = (): string => {
    switch (data.nodeType) {
      case "manual_trigger":
        return "Manual execution";

      case "ai_agent":
        return `Output: ${String(
          data.config.outputFormat ?? "text"
        )}`;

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

      {/* Incoming Connection Handle */}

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

        <p className="truncate text-[11px] capitalize text-zinc-400">
          {configSummary()}
        </p>

        {data.description && (
          <p className="mt-1.5 line-clamp-2 text-[10px] leading-relaxed text-zinc-600">
            {data.description}
          </p>
        )}

      </div>

      {/* Vertical Conditional Branch Labels */}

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

      {/* Horizontal Conditional Branch Labels */}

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