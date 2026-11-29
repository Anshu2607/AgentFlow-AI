import {
  useMemo,
  useState,
} from "react";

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
} from "lucide-react";

import type {
  WorkflowNode,
  WorkflowEdge,
} from "../types/workflow.types";

import WorkflowPreviewNode, {
  type PreviewNode,
} from "./WorkflowPreviewNode";

import "@xyflow/react/dist/style.css";

interface WorkflowPreviewProps {
  nodes: WorkflowNode[];
  edges: WorkflowEdge[];
  title?: string;
}

const nodeTypes: NodeTypes = {
  workflowPreview: WorkflowPreviewNode,
};

const getNodeColor = (
  nodeType: string
): string => {

  switch (nodeType) {

    case "manual_trigger":
    case "schedule_trigger":
    case "webhook_trigger":
      return "#60a5fa";

    case "ai_agent":
      return "#a78bfa";

    case "condition":
      return "#fbbf24";

    case "transform":
      return "#22d3ee";

    case "delay":
      return "#fb923c";

    case "output":
      return "#34d399";

    case "http_request":
      return "#38bdf8";

    case "integration":
      return "#f472b6";

    default:
      return "#71717a";
  }
};

export default function WorkflowPreview({
  nodes,
  edges,
  title = "Workflow Preview",
}: WorkflowPreviewProps) {

  const [expanded, setExpanded] =
    useState(false);

  const [selectedNodeId, setSelectedNodeId] =
    useState<string | null>(null);

  const selectedNode = nodes.find(
    (node) => node.id === selectedNodeId
  );

  // Convert backend nodes into React Flow nodes.

  const flowNodes = useMemo<PreviewNode[]>(
    () =>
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

          description: node.description,

          config: node.config,
        },

        selected:
          node.id === selectedNodeId,

        draggable: false,

        connectable: false,

        deletable: false,
      })),

    [nodes, selectedNodeId]
  );

  // Convert backend edges into React Flow edges.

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

          sourceHandle:
            edge.sourceHandle || undefined,

          targetHandle:
            edge.targetHandle || undefined,

          type: "smoothstep",

          animated: true,

          deletable: false,

          selectable: false,

          label,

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

  // Remount the graph when a new proposal is opened.

  const graphKey = JSON.stringify({
    nodes: nodes.map((node) => ({
      id: node.id,
      position: node.position,
      type: node.type,
      label: node.label,
    })),

    edges: edges.map((edge) => ({
      id: edge.id,
      source: edge.source,
      target: edge.target,
      sourceHandle: edge.sourceHandle,
    })),
  });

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

  return (

    <section className="min-w-0 space-y-3">

      {/* Graph header */}

      <div className="flex flex-wrap items-center justify-between gap-3">

        <div className="flex items-center gap-2">

          <Workflow
            size={19}
            className="text-violet-400"
          />

          <h3 className="font-medium text-white">
            {title}
          </h3>

        </div>

        <div className="flex items-center gap-3">

          <span className="text-xs text-zinc-500">
            {nodes.length} nodes · {edges.length} edges
          </span>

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

      {/* React Flow Canvas */}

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

          elementsSelectable={true}

          edgesReconnectable={false}

          deleteKeyCode={null}

          panOnDrag={true}

          zoomOnScroll={true}

          zoomOnPinch={true}

          zoomOnDoubleClick={false}

          onNodeClick={(_, node) => {

            setSelectedNodeId(
              node.id
            );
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
              getNodeColor(
                String(node.data.nodeType)
              )
            }

            maskColor="rgba(9, 9, 11, 0.75)"

            style={{
              backgroundColor: "#18181b",
              border: "1px solid #3f3f46",
              borderRadius: 8,
            }}
          />

        </ReactFlow>

        {/* Preview indicator */}

        <div className="pointer-events-none absolute left-3 top-3 rounded-lg border border-zinc-800 bg-zinc-900/90 px-3 py-2">

          <div className="flex items-center gap-2 text-[11px] text-zinc-400">

            <MousePointer2 size={13} />

            Read-only preview

          </div>

        </div>

      </div>

      {/* Branch legend */}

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

      {/* Selected node configuration */}

      {selectedNode && (

        <div className="space-y-4 rounded-xl border border-violet-500/20 bg-zinc-950 p-5">

          <div className="flex items-start justify-between gap-3">

            <div className="flex items-center gap-3">

              <div className="rounded-lg bg-violet-500/10 p-3 text-violet-400">

                <FileJson size={20} />

              </div>

              <div>

                <h4 className="font-medium text-white">
                  {selectedNode.label}
                </h4>

                <p className="mt-1 text-xs capitalize text-zinc-500">

                  {selectedNode.type.replaceAll(
                    "_",
                    " "
                  )}

                </p>

              </div>

            </div>

            <button
              type="button"

              aria-label="Close node details"

              onClick={() =>
                setSelectedNodeId(null)
              }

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

          {/* Incoming and outgoing edge count */}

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

        Scroll to zoom, drag the canvas to pan,
        and click any node to inspect its configuration.

      </p>

    </section>
  );
}