import { useMemo, useState } from "react";

import dagre from "@dagrejs/dagre";

import {
  ReactFlow,
  Background,
  BackgroundVariant,
  Controls,
  MiniMap,
  MarkerType,
  type Edge,
  type NodeTypes,
} from "@xyflow/react";

import {
  Workflow,
  Maximize2,
  Minimize2,
  MousePointer2,
  FileJson,
  X,
  GitBranch,
  ArrowRight,
  ArrowDown,
} from "lucide-react";

import type {
  WorkflowNode,
  WorkflowEdge,
} from "../types/workflow.types";

import {
  useAuthStore,
} from "../store/auth.store";

import {
  useSettingsStore,
} from "../store/settings.store";

import WorkflowPreviewNode, {
  type PreviewNode,
} from "./WorkflowPreviewNode";

import "@xyflow/react/dist/style.css";

type LayoutDirection = "LR" | "TB";

interface WorkflowPreviewProps {
  nodes: WorkflowNode[];
  edges: WorkflowEdge[];
  title?: string;
}

const nodeTypes: NodeTypes = {
  workflowPreview: WorkflowPreviewNode,
};

const NODE_WIDTH = 240;
const NODE_HEIGHT = 160;

// ==========================================
// NODE COLORS
// ==========================================

const nodeColors: Record<string, string> = {
  manual_trigger: "#60a5fa",
  schedule_trigger: "#60a5fa",
  webhook_trigger: "#60a5fa",
  ai_agent: "#a78bfa",
  condition: "#fbbf24",
  transform: "#22d3ee",
  delay: "#fb923c",
  output: "#34d399",
  http_request: "#38bdf8",
  integration: "#f472b6",
  email: "#f472b6",
  slack: "#e879f9",
};

function getNodeColor(nodeType: string): string {
  return nodeColors[nodeType] ?? "#71717a";
}

// ==========================================
// PREVIEW GRAPH LAYOUT
// ==========================================

function layoutPreviewNodes(
  nodes: PreviewNode[],
  edges: Edge[],
  direction: LayoutDirection
): PreviewNode[] {
  if (nodes.length === 0) {
    return nodes;
  }

  try {
    const graph = new dagre.graphlib.Graph({
      multigraph: true,
    });

    graph.setDefaultEdgeLabel(() => ({}));

    graph.setGraph({
      rankdir: direction,
      nodesep: 75,
      ranksep: 110,
      marginx: 40,
      marginy: 40,
    });

    const nodeIds = new Set(
      nodes.map((node) => node.id)
    );

    for (const node of nodes) {
      graph.setNode(node.id, {
        width: NODE_WIDTH,
        height: NODE_HEIGHT,
      });
    }

    for (const edge of edges) {
      if (
        nodeIds.has(edge.source) &&
        nodeIds.has(edge.target)
      ) {
        graph.setEdge(
          edge.source,
          edge.target,
          {},
          edge.id
        );
      }
    }

    dagre.layout(graph);

    return nodes.map((node) => {
      const position = graph.node(node.id);

      if (
        !position ||
        !Number.isFinite(position.x) ||
        !Number.isFinite(position.y)
      ) {
        return node;
      }

      return {
        ...node,

        position: {
          x: position.x - NODE_WIDTH / 2,
          y: position.y - NODE_HEIGHT / 2,
        },
      };
    });

  } catch {
    // Preserve original positions if layout fails.

    return nodes;
  }
}

// ==========================================
// MAIN WORKFLOW PREVIEW
// ==========================================

export default function WorkflowPreview({
  nodes,
  edges,
  title = "Workflow Preview",
}: WorkflowPreviewProps) {
  const user = useAuthStore(
    (state) => state.user
  );

  const isAuthenticated = useAuthStore(
    (state) => state.isAuthenticated
  );

  const authGeneration = useAuthStore(
    (state) => state.authGeneration
  );

  const ownerId = useSettingsStore(
    (state) => state.ownerId
  );

  const workflowLayout = useSettingsStore(
    (state) =>
      state.settings?.preferences.workflowLayout
  );

  const identity = user as {
    id?: string;
    _id?: string;
  } | null;

  const userId =
    identity?.id ?? identity?._id ?? null;

  const preferredDirection: LayoutDirection =
    isAuthenticated &&
    userId &&
    ownerId === userId &&
    workflowLayout === "vertical"
      ? "TB"
      : "LR";

  const [expanded, setExpanded] =
    useState(false);

  const [selectedNodeId, setSelectedNodeId] =
    useState<string | null>(null);

  const [layoutOverride, setLayoutOverride] =
    useState<{
      direction: LayoutDirection;
      authGeneration: number;
    } | null>(null);

  const direction =
    layoutOverride?.authGeneration === authGeneration
      ? layoutOverride.direction
      : preferredDirection;

  const selectedNode = nodes.find(
    (node) => node.id === selectedNodeId
  );

  const setDirection = (
    nextDirection: LayoutDirection
  ) => {
    setLayoutOverride({
      direction: nextDirection,
      authGeneration,
    });
  };

  // ========================================
  // CONVERT WORKFLOW EDGES
  // ========================================

  const flowEdges = useMemo<Edge[]>(
    () =>
      edges.map((edge) => {
        const isTrue =
          edge.sourceHandle === "true";

        const isFalse =
          edge.sourceHandle === "false";

        const color = isTrue
          ? "#34d399"
          : isFalse
            ? "#f87171"
            : "#71717a";

        const label =
          edge.label ||
          (isTrue
            ? "True"
            : isFalse
              ? "False"
              : undefined);

        return {
          id: edge.id,
          source: edge.source,
          target: edge.target,

          ...(edge.sourceHandle
            ? { sourceHandle: edge.sourceHandle }
            : {}),

          ...(edge.targetHandle
            ? { targetHandle: edge.targetHandle }
            : {}),

          type: "smoothstep",
          animated: true,
          deletable: false,
          selectable: false,

          ...(label ? { label } : {}),

          style: {
            stroke: color,
            strokeWidth: 2,
          },

          markerEnd: {
            type: MarkerType.ArrowClosed,
            color,
            width: 18,
            height: 18,
          },

          labelStyle: {
            fill: color,
            fontSize: 11,
            fontWeight: 600,
          },

          labelBgStyle: {
            fill: "#18181b",
            fillOpacity: 0.95,
          },

          labelBgPadding: [7, 4],
          labelBgBorderRadius: 5,
        };
      }),
    [edges]
  );

  // ========================================
  // CONVERT AND LAYOUT NODES
  // ========================================

  const positionedNodes = useMemo<PreviewNode[]>(
    () => {
      const previewNodes: PreviewNode[] =
        nodes.map((node) => ({
          id: node.id,
          type: "workflowPreview",

          position: {
            x: node.position.x,
            y: node.position.y,
          },

          data: {
            label: node.label,
            nodeType: node.type,

            ...(node.description !== undefined
              ? { description: node.description }
              : {}),

            config: node.config,
            layoutDirection: direction,
          },

          draggable: false,
          connectable: false,
          deletable: false,
        }));

      return layoutPreviewNodes(
        previewNodes,
        flowEdges,
        direction
      );
    },
    [nodes, flowEdges, direction]
  );

  const flowNodes = useMemo(
    () =>
      positionedNodes.map((node) => ({
        ...node,
        selected: node.id === selectedNodeId,
      })),
    [positionedNodes, selectedNodeId]
  );

  const graphKey = useMemo(
    () =>
      JSON.stringify({
        direction,

        nodes: positionedNodes.map((node) => ({
          id: node.id,
          position: node.position,
          type: node.data.nodeType,
          label: node.data.label,
        })),

        edges: flowEdges.map((edge) => ({
          id: edge.id,
          source: edge.source,
          target: edge.target,
          sourceHandle: edge.sourceHandle,
          targetHandle: edge.targetHandle,
        })),
      }),
    [direction, positionedNodes, flowEdges]
  );

  // ========================================
  // EMPTY GRAPH
  // ========================================

  if (nodes.length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-zinc-800 p-8 text-center">
        <Workflow
          size={30}
          className="mx-auto text-zinc-600"
        />

        <p className="mt-3 text-sm text-zinc-500">
          No workflow nodes available.
        </p>
      </div>
    );
  }

  // ========================================
  // RENDER
  // ========================================

  return (
    <section className="min-w-0 space-y-3">

      {/* Graph header */}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Workflow
            size={19}
            className="text-violet-400"
          />

          <h3 className="font-medium">
            {title}
          </h3>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs text-zinc-500">
            {nodes.length} nodes · {edges.length} edges
          </span>

          {/* Layout switch */}

          <div className="flex items-center rounded-lg border border-zinc-800 p-1">
            <button
              type="button"
              title="Horizontal layout"
              aria-label="Horizontal layout"
              aria-pressed={direction === "LR"}
              onClick={() => setDirection("LR")}
              className={`rounded-md p-2 transition ${
                direction === "LR"
                  ? "bg-violet-500/10 text-violet-400"
                  : "text-zinc-500 hover:text-white"
              }`}
            >
              <ArrowRight size={16} />
            </button>

            <button
              type="button"
              title="Vertical layout"
              aria-label="Vertical layout"
              aria-pressed={direction === "TB"}
              onClick={() => setDirection("TB")}
              className={`rounded-md p-2 transition ${
                direction === "TB"
                  ? "bg-violet-500/10 text-violet-400"
                  : "text-zinc-500 hover:text-white"
              }`}
            >
              <ArrowDown size={16} />
            </button>
          </div>

          <button
            type="button"
            onClick={() =>
              setExpanded((previous) => !previous)
            }
            aria-label={
              expanded
                ? "Reduce preview size"
                : "Expand preview"
            }
            className="rounded-lg border border-zinc-800 p-2 text-zinc-400 transition hover:bg-zinc-800 hover:text-white"
          >
            {expanded ? (
              <Minimize2 size={16} />
            ) : (
              <Maximize2 size={16} />
            )}
          </button>
        </div>
      </div>

      {/* React Flow canvas */}

      <div
        className="relative overflow-hidden rounded-xl border border-zinc-800 bg-zinc-950 transition-all"
        style={{
          width: "100%",
          height: expanded ? 800 : 500,
        }}
      >
        <ReactFlow
          key={graphKey}
          nodes={flowNodes}
          edges={flowEdges}
          nodeTypes={nodeTypes}
          className="dark"
          fitView
          fitViewOptions={{
            padding: 0.25,
            maxZoom: 1.1,
          }}
          minZoom={0.1}
          maxZoom={2}
          nodesDraggable={false}
          nodesConnectable={false}
          elementsSelectable
          edgesReconnectable={false}
          deleteKeyCode={null}
          panOnDrag
          zoomOnScroll
          zoomOnPinch
          zoomOnDoubleClick={false}
          onNodeClick={(_, node) => {
            setSelectedNodeId(node.id);
          }}
          onPaneClick={() => {
            setSelectedNodeId(null);
          }}
        >
          <Background
            variant={BackgroundVariant.Dots}
            gap={20}
            size={1}
            color="#3f3f46"
          />

          <Controls
            showInteractive={false}
            position="bottom-left"
          />

          <MiniMap
            pannable
            zoomable
            nodeColor={(node) =>
              getNodeColor(String(node.data.nodeType))
            }
            maskColor="rgba(9, 9, 11, 0.75)"
            style={{
              backgroundColor: "#18181b",
              border: "1px solid #3f3f46",
              borderRadius: 8,
            }}
          />
        </ReactFlow>

        <div className="pointer-events-none absolute left-3 top-3 rounded-lg border border-zinc-800 bg-zinc-900/90 px-3 py-2">
          <div className="flex items-center gap-2 text-[11px] text-zinc-400">
            <MousePointer2 size={13} />

            Read-only preview ·{" "}
            {direction === "LR"
              ? "Horizontal"
              : "Vertical"}
          </div>
        </div>
      </div>

      {/* Connection legend */}

      <div className="flex flex-wrap items-center gap-4 text-xs text-zinc-500">
        <div className="flex items-center gap-2">
          <span className="h-2 w-2 rounded-full bg-zinc-500" />
          Standard connection
        </div>

        <div className="flex items-center gap-2">
          <span className="h-2 w-2 rounded-full bg-emerald-400" />
          True branch
        </div>

        <div className="flex items-center gap-2">
          <span className="h-2 w-2 rounded-full bg-red-400" />
          False branch
        </div>
      </div>

      {/* Selected node information */}

      {selectedNode && (
        <div className="space-y-4 rounded-xl border border-violet-500/20 bg-zinc-950 p-5">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="rounded-lg bg-violet-500/10 p-3 text-violet-400">
                <FileJson size={20} />
              </div>

              <div>
                <h4 className="font-medium">
                  {selectedNode.label}
                </h4>

                <p className="mt-1 text-xs capitalize text-zinc-500">
                  {selectedNode.type.replaceAll("_", " ")}
                </p>
              </div>
            </div>

            <button
              type="button"
              aria-label="Close node details"
              onClick={() => setSelectedNodeId(null)}
              className="rounded-lg p-2 text-zinc-500 hover:bg-zinc-800 hover:text-white"
            >
              <X size={17} />
            </button>
          </div>

          {selectedNode.description && (
            <p className="text-sm leading-relaxed text-zinc-400">
              {selectedNode.description}
            </p>
          )}

          <div>
            <p className="mb-2 text-xs font-medium uppercase tracking-wide text-zinc-500">
              Node Configuration
            </p>

            <pre className="max-h-72 overflow-auto rounded-lg border border-zinc-800 bg-black/30 p-4 text-xs leading-relaxed text-emerald-300">
              {JSON.stringify(
                selectedNode.config,
                null,
                2
              )}
            </pre>
          </div>

          <div className="flex flex-wrap items-center gap-4 text-xs text-zinc-500">
            <GitBranch size={15} />

            <span>
              Incoming:{" "}
              {edges.filter(
                (edge) =>
                  edge.target === selectedNode.id
              ).length}
            </span>

            <span>
              Outgoing:{" "}
              {edges.filter(
                (edge) =>
                  edge.source === selectedNode.id
              ).length}
            </span>
          </div>
        </div>
      )}

      <p className="text-xs text-zinc-600">
        Scroll to zoom, drag the canvas to pan, and click
        any node to inspect its configuration. Preview
        layout changes do not modify the saved workflow.
      </p>

    </section>
  );
}