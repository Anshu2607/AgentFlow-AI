import type {
  WorkflowNode,
  WorkflowEdge,
} from "../../../types/workflow.types";

import type {
  EditorNodeType,
  EditorPosition,
  EditorWorkflow,
} from "../editor.types";

import {
  getNodeDefinition,
} from "../node-library";

// Generate a unique node identifier.

export const generateNodeId = (
  type: EditorNodeType
): string => {

  return `${type}_${crypto.randomUUID()}`;
};

// Generate a unique edge identifier.

export const generateEdgeId = (): string => {

  return `edge_${crypto.randomUUID()}`;
};

// Create a workflow node from the node library.

export const createEditorNode = (
  type: EditorNodeType,
  position: EditorPosition
): WorkflowNode => {

  const definition =
    getNodeDefinition(type);

  if (!definition) {

    throw new Error(
      `Unsupported node type: ${type}`
    );
  }

  return {

    id: generateNodeId(type),

    type: definition.type,

    label: definition.label,

    description:
      definition.description,

    position: {
      x: position.x,
      y: position.y,
    },

    config: structuredClone(
      definition.defaultConfig
    ),
  };
};

// Create a workflow connection.

export const createEditorEdge = (
  source: string,
  target: string,
  sourceHandle?: string | null,
  targetHandle?: string | null
): WorkflowEdge => {

  return {

    id: generateEdgeId(),

    source,

    target,

    ...(sourceHandle
      ? { sourceHandle }
      : {}),

    ...(targetHandle
      ? { targetHandle }
      : {}),
  };
};

// Duplicate an existing workflow node.

export const duplicateEditorNode = (
  node: WorkflowNode
): WorkflowNode => {

  return {

    ...structuredClone(node),

    id: `${node.type}_${crypto.randomUUID()}`,

    label: `${node.label} Copy`.slice(0, 100),

    position: {

      x: node.position.x + 60,

      y: node.position.y + 60,
    },
  };
};

// Create a new workflow with a default graph.

export const createEmptyWorkflow =
  (): EditorWorkflow => {

    const trigger = createEditorNode(

      "manual_trigger",

      {
        x: 250,
        y: 50,
      }
    );

    const output = createEditorNode(

      "output",

      {
        x: 250,
        y: 300,
      }
    );

    const edge = createEditorEdge(
      trigger.id,
      output.id
    );

    return {

      id: null,

      name: "Untitled Workflow",

      description: "",

      tags: [],

      nodes: [
        trigger,
        output,
      ],

      edges: [
        edge,
      ],

      version: 1,
    };
  };