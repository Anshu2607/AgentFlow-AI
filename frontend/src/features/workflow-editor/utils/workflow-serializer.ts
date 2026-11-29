import {
  MarkerType,
  type Edge,
} from "@xyflow/react";

import type {
  EditorFlowNode,
} from "../components/EditorNode";

import type {
  Workflow,
  WorkflowNode,
  WorkflowEdge,
  CreateWorkflowInput,
} from "../../../types/workflow.types";

import {
  isEditorNodeType,
} from "../node-library";

interface SerializeWorkflowInput {
  name: string;
  description?: string;
  tags?: string[];
  nodes: EditorFlowNode[];
  edges: Edge[];
}

export interface DeserializedWorkflow {
  id: string;
  name: string;
  description: string;
  tags: string[];
  version: number;
  status: Workflow["status"];
  nodes: EditorFlowNode[];
  edges: Edge[];
}

// Convert React Flow node into backend format.

export const serializeNode = (
  node: EditorFlowNode
): WorkflowNode => {
  const nodeType = node.data.nodeType;

  if (!isEditorNodeType(nodeType)) {
    throw new Error(
      `Unsupported node type: ${nodeType}`
    );
  }

  const description =
    node.data.description?.trim();

  return {
    id: node.id,
    type: nodeType,
    label: node.data.label.trim(),

    ...(description
      ? { description }
      : {}),

    position: {
      x: node.position.x,
      y: node.position.y,
    },

    config: structuredClone(
      node.data.config
    ),
  };
};

// Convert React Flow edge into backend format.

export const serializeEdge = (
  edge: Edge
): WorkflowEdge => {
  const label =
    typeof edge.label === "string"
      ? edge.label.trim()
      : "";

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

    ...(label
      ? { label }
      : {}),
  };
};

// Convert complete editor state into API payload.

export const serializeWorkflow = ({
  name,
  description = "",
  tags = [],
  nodes,
  edges,
}: SerializeWorkflowInput): CreateWorkflowInput => {

  const cleanName = name.trim();

  if (
    !cleanName ||
    cleanName.length > 100
  ) {
    throw new Error(
      "Workflow name must contain 1–100 characters."
    );
  }

  if (nodes.length > 100) {
    throw new Error(
      "Maximum workflow node limit exceeded."
    );
  }

  if (edges.length > 300) {
    throw new Error(
      "Maximum workflow connection limit exceeded."
    );
  }

  return {
    name: cleanName,

    description: description.trim(),

    tags: Array.from(
      new Set(
        tags
          .map((tag) => tag.trim())
          .filter(Boolean)
      )
    ),

    nodes: nodes.map(serializeNode),

    edges: edges.map(serializeEdge),
  };
};

// Convert backend node into React Flow format.

export const deserializeNode = (
  node: WorkflowNode
): EditorFlowNode => ({
  id: node.id,

  type: "editorNode",

  position: {
    x: node.position.x,
    y: node.position.y,
  },

  data: {
    label: node.label,
    nodeType: node.type,
    description: node.description,

    config: structuredClone(
      node.config
    ),

    hasError: false,
  },

  draggable: true,
  selectable: true,
  connectable: true,
  selected: false,
});

// Convert backend edge into React Flow format.

export const deserializeEdge = (
  edge: WorkflowEdge
): Edge => {

  const isTrue =
    edge.sourceHandle === "true";

  const isFalse =
    edge.sourceHandle === "false";

  const color = isTrue
    ? "#34d399"
    : isFalse
      ? "#f87171"
      : "#71717a";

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
    selectable: true,
    selected: false,

    label:
      edge.label ||
      (isTrue
        ? "True"
        : isFalse
          ? "False"
          : undefined),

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
};

// Convert a saved workflow into editable state.

export const deserializeWorkflow = (
  workflow: Workflow
): DeserializedWorkflow => {

  return {
    id: workflow._id,

    name: workflow.name,

    description:
      workflow.description ?? "",

    tags: [...(workflow.tags ?? [])],

    version: workflow.version,

    status: workflow.status,

    nodes: workflow.nodes.map(
      deserializeNode
    ),

    edges: workflow.edges.map(
      deserializeEdge
    ),
  };
};

// Sort object keys for consistent comparisons.

const normalizeValue = (
  value: unknown
): unknown => {

  if (Array.isArray(value)) {
    return value.map(normalizeValue);
  }

  if (
    typeof value === "object" &&
    value !== null
  ) {
    return Object.fromEntries(
      Object.entries(value)
        .sort(([first], [second]) =>
          first.localeCompare(second)
        )
        .map(([key, item]) => [
          key,
          normalizeValue(item),
        ])
    );
  }

  return value;
};

// Generate a deterministic workflow signature.
// Used for unsaved change detection.

export const createWorkflowFingerprint = ({
  name,
  description = "",
  tags = [],
  nodes,
  edges,
}: SerializeWorkflowInput): string => {

  const snapshot = {
    name,

    description,

    tags: [...tags].sort(),

    nodes: nodes
      .map((node) => ({
        id: node.id,
        type: node.data.nodeType,
        label: node.data.label,

        description:
          node.data.description ?? "",

        position: {
          x: node.position.x,
          y: node.position.y,
        },

        config: node.data.config,
      }))
      .sort((first, second) =>
        first.id.localeCompare(second.id)
      ),

    edges: edges
      .map(serializeEdge)
      .sort((first, second) =>
        first.id.localeCompare(second.id)
      ),
  };

  return JSON.stringify(
    normalizeValue(snapshot)
  );
};