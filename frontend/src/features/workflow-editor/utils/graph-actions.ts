import type { Edge } from "@xyflow/react";

import type {
  EditorFlowNode,
} from "../components/EditorNode";

export interface GraphActionResult {
  nodes: EditorFlowNode[];
  edges: Edge[];
}

export interface DuplicateNodeResult
  extends GraphActionResult {
  duplicatedNodeId: string;
}

// Remove a node and all its associated connections.

export const removeGraphNode = (
  nodes: EditorFlowNode[],
  edges: Edge[],
  nodeId: string
): GraphActionResult => {

  return {
    nodes: nodes.filter(
      (node) => node.id !== nodeId
    ),

    edges: edges.filter(
      (edge) =>
        edge.source !== nodeId &&
        edge.target !== nodeId
    ),
  };
};

// Remove an individual connection.

export const removeGraphEdge = (
  edges: Edge[],
  edgeId: string
): Edge[] => {

  return edges.filter(
    (edge) => edge.id !== edgeId
  );
};

// Duplicate an existing node without its connections.

export const duplicateGraphNode = (
  nodes: EditorFlowNode[],
  edges: Edge[],
  nodeId: string
): DuplicateNodeResult => {

  const originalNode = nodes.find(
    (node) => node.id === nodeId
  );

  if (!originalNode) {
    throw new Error("Selected node was not found.");
  }

  if (
    originalNode.data.nodeType.endsWith("_trigger")
  ) {
    throw new Error(
      "Trigger nodes cannot be duplicated."
    );
  }

  if (nodes.length >= 100) {
    throw new Error(
      "Maximum workflow node limit reached."
    );
  }

  const duplicatedNodeId =
    `${originalNode.data.nodeType}_${crypto.randomUUID()}`;

  const duplicatedNode: EditorFlowNode = {

    id: duplicatedNodeId,

    type: "editorNode",

    position: {
      x: originalNode.position.x + 80,
      y: originalNode.position.y + 80,
    },

    data: {
      ...structuredClone(originalNode.data),

      label: `${originalNode.data.label} Copy`
        .slice(0, 100),

      hasError: false,
    },

    draggable: true,

    selectable: true,

    connectable: true,

    selected: true,
  };

  return {

    nodes: [
      ...nodes.map((node) => ({
        ...node,
        selected: false,
      })),

      duplicatedNode,
    ],

    edges: edges.map((edge) => ({
      ...edge,
      selected: false,
    })),

    duplicatedNodeId,
  };
};

// Remove multiple selected elements safely.

export const removeSelectedElements = (
  nodes: EditorFlowNode[],
  edges: Edge[]
): GraphActionResult => {

  const selectedNodeIds = new Set(

    nodes
      .filter((node) => node.selected)
      .map((node) => node.id)

  );

  return {

    nodes: nodes.filter(
      (node) => !selectedNodeIds.has(node.id)
    ),

    edges: edges.filter(
      (edge) =>
        !edge.selected &&
        !selectedNodeIds.has(edge.source) &&
        !selectedNodeIds.has(edge.target)
    ),
  };
};