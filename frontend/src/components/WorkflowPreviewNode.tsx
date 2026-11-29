import {
  Handle,
  Position,
  type Node,
  type NodeProps,
} from "@xyflow/react";

import {
  Zap,
  BrainCircuit,
  GitBranch,
  Layers3,
  Clock3,
  Database,
  Workflow,
  Globe,
  Webhook,
  Plug,
} from "lucide-react";

export type WorkflowPreviewNodeData = {
  label: string;
  nodeType: string;
  description?: string;
  config: Record<string, unknown>;
};

export type PreviewNode = Node<
  WorkflowPreviewNodeData,
  "workflowPreview"
>;

const nodeStyles = {
  manual_trigger: {
    icon: Zap,
    title: "Manual Trigger",
    color: "#60a5fa",
  },

  schedule_trigger: {
    icon: Clock3,
    title: "Schedule Trigger",
    color: "#60a5fa",
  },

  webhook_trigger: {
    icon: Webhook,
    title: "Webhook Trigger",
    color: "#60a5fa",
  },

  ai_agent: {
    icon: BrainCircuit,
    title: "AI Agent",
    color: "#a78bfa",
  },

  condition: {
    icon: GitBranch,
    title: "Condition",
    color: "#fbbf24",
  },

  transform: {
    icon: Layers3,
    title: "Transform",
    color: "#22d3ee",
  },

  delay: {
    icon: Clock3,
    title: "Delay",
    color: "#fb923c",
  },

  output: {
    icon: Database,
    title: "Output",
    color: "#34d399",
  },

  http_request: {
    icon: Globe,
    title: "HTTP Request",
    color: "#38bdf8",
  },

  integration: {
    icon: Plug,
    title: "Integration",
    color: "#f472b6",
  },
};

export default function WorkflowPreviewNode({
  data,
  selected,
}: NodeProps<PreviewNode>) {

  const style =
    nodeStyles[
      data.nodeType as keyof typeof nodeStyles
    ] ?? {
      icon: Workflow,
      title: data.nodeType,
      color: "#a1a1aa",
    };

  const Icon = style.icon;

  const isTrigger =
    data.nodeType.endsWith("_trigger");

  const isOutput =
    data.nodeType === "output";

  const isCondition =
    data.nodeType === "condition";

  const handleStyle = {
    width: 10,
    height: 10,
    border: "2px solid #09090b",
    background: style.color,
  };

  return (

    <div
      className="relative w-[240px] rounded-xl border bg-zinc-900 shadow-xl transition-shadow"

      style={{
        borderColor: selected
          ? style.color
          : "#3f3f46",

        boxShadow: selected
          ? `0 0 0 3px ${style.color}25`
          : undefined,
      }}
    >

      {/* Incoming connection */}

      {!isTrigger && (
        <Handle
          type="target"
          position={Position.Top}
          isConnectable={false}
          style={handleStyle}
        />
      )}

      {/* Node content */}

      <div className="flex items-center gap-3 p-4">

        <div
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl"

          style={{
            color: style.color,
            backgroundColor: `${style.color}18`,
          }}
        >
          <Icon size={22} />
        </div>

        <div className="min-w-0 flex-1">

          <p
            className="truncate text-sm font-semibold text-zinc-100"
            title={data.label}
          >
            {data.label}
          </p>

          <p
            className="mt-1 text-xs font-medium"
            style={{ color: style.color }}
          >
            {style.title}
          </p>

        </div>

      </div>

      {/* Optional description */}

      {data.description && (

        <div className="border-t border-zinc-800 px-4 py-3">

          <p className="line-clamp-2 text-[11px] leading-relaxed text-zinc-500">
            {data.description}
          </p>

        </div>

      )}

      {/* Condition branch labels */}

      {isCondition && (

        <div className="flex justify-between border-t border-zinc-800 px-8 py-3 text-[10px] font-semibold">

          <span className="text-emerald-400">
            TRUE
          </span>

          <span className="text-red-400">
            FALSE
          </span>

        </div>

      )}

      {/* Conditional output handles */}

      {isCondition && (
        <>
          <Handle
            id="true"
            type="source"
            position={Position.Bottom}
            isConnectable={false}
            style={{
              ...handleStyle,
              left: "25%",
              background: "#34d399",
            }}
          />

          <Handle
            id="false"
            type="source"
            position={Position.Bottom}
            isConnectable={false}
            style={{
              ...handleStyle,
              left: "75%",
              background: "#f87171",
            }}
          />
        </>
      )}

      {/* Standard output handle */}

      {!isOutput && !isCondition && (

        <Handle
          type="source"
          position={Position.Bottom}
          isConnectable={false}
          style={handleStyle}
        />

      )}

    </div>
  );
}