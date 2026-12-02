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

import {
  cloneRetryPolicy,
  validateRetryPolicy,
} from "./retry-policy";

// ==========================================
// SERIALIZATION INPUT
// ==========================================

interface SerializeWorkflowInput {
  name: string;

  description?: string;

  tags?: string[];

  nodes: EditorFlowNode[];

  edges: Edge[];
}

// ==========================================
// DESERIALIZED WORKFLOW
// ==========================================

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

// ==========================================
// SERIALIZE WORKFLOW NODE
// ==========================================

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

  const retryPolicy =
    node.data.retryPolicy;

  // Validate retry configuration before
  // including it in the backend payload.

  if (retryPolicy !== undefined) {
    const validation =
      validateRetryPolicy(
        retryPolicy,
        nodeType,
        node.data.config
      );

    if (!validation.valid) {
      throw new Error(
        `${node.data.label}: ${validation.errors.join("; ")}`
      );
    }
  }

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

    // Keep retry configuration separate
    // from provider-specific config.

    ...(retryPolicy !== undefined
      ? {
          retryPolicy:
            cloneRetryPolicy(retryPolicy),
        }
      : {}),
  };
};

// ==========================================
// SERIALIZE WORKFLOW EDGE
// ==========================================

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

// ==========================================
// SERIALIZE COMPLETE WORKFLOW
// ==========================================

export const serializeWorkflow = ({
  name,
  description = "",
  tags = [],
  nodes,
  edges,
}: SerializeWorkflowInput): CreateWorkflowInput => {
  const cleanName = name.trim();

  if (
    cleanName.length < 2 ||
    cleanName.length > 100
  ) {
    throw new Error(
      "Workflow name must contain 2–100 characters."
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

// ==========================================
// DESERIALIZE WORKFLOW NODE
// ==========================================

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

    // Restore the saved retry policy
    // without changing existing workflows
    // that do not contain one.

    ...(node.retryPolicy !== undefined
      ? {
          retryPolicy:
            cloneRetryPolicy(
              node.retryPolicy
            ),
        }
      : {}),

    hasError: false,
  },

  draggable: true,

  selectable: true,

  connectable: true,

  selected: false,
});

// ==========================================
// DESERIALIZE WORKFLOW EDGE
// ==========================================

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

// ==========================================
// DESERIALIZE COMPLETE WORKFLOW
// ==========================================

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

// ==========================================
// NORMALIZE OBJECT KEYS
// ==========================================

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

// ==========================================
// WORKFLOW FINGERPRINT
// ==========================================

// Generate a deterministic workflow signature
// for unsaved change detection.
//
// Retry policy changes must be included
// so that enabling, disabling or updating
// retries marks the workflow as unsaved.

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

        // Normalize the error category order
        // because category selection order
        // does not change retry behaviour.

        ...(node.data.retryPolicy !== undefined
          ? {
              retryPolicy: {
                ...node.data.retryPolicy,

                retryableCategories: [
                  ...node.data.retryPolicy
                    .retryableCategories,
                ].sort(),
              },
            }
          : {}),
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