import type { Edge } from "@xyflow/react";

import type {
  EditorFlowNode,
} from "../components/EditorNode";

import type {
  EditorValidationIssue,
  EditorValidationResult,
} from "../editor.types";

import {
  validateAllEditorNodes,
} from "./node-validator";

interface ValidateWorkflowInput {
  name: string;
  nodes: EditorFlowNode[];
  edges: Edge[];
}

const supportedTriggerTypes = new Set([
  "manual_trigger",
  "webhook_trigger", "schedule_trigger",
]);

// Detect cycles using Kahn's topological algorithm.

const containsCycle = (
  nodes: EditorFlowNode[],
  edges: Edge[]
): boolean => {

  const adjacency =
    new Map<string, string[]>();

  const inDegree =
    new Map<string, number>();

  for (const node of nodes) {

    adjacency.set(node.id, []);

    inDegree.set(node.id, 0);
  }

  for (const edge of edges) {

    if (
      !adjacency.has(edge.source) ||
      !inDegree.has(edge.target)
    ) {
      continue;
    }

    adjacency.get(edge.source)?.push(
      edge.target
    );

    inDegree.set(
      edge.target,
      (inDegree.get(edge.target) ?? 0) + 1
    );
  }

  const queue: string[] = [];

  for (const [nodeId, degree] of inDegree) {

    if (degree === 0) {

      queue.push(nodeId);
    }
  }

  let processedNodes = 0;

  let cursor = 0;

  while (cursor < queue.length) {

    const current = queue[cursor++];

    processedNodes++;

    for (
      const neighbor of
      adjacency.get(current) ?? []
    ) {

      const degree =
        (inDegree.get(neighbor) ?? 0) - 1;

      inDegree.set(neighbor, degree);

      if (degree === 0) {

        queue.push(neighbor);
      }
    }
  }

  return processedNodes !== inDegree.size;
};

// Find all nodes reachable from the trigger.

const getReachableNodes = (
  triggerId: string,
  edges: Edge[]
): Set<string> => {

  const adjacency =
    new Map<string, string[]>();

  for (const edge of edges) {

    const targets =
      adjacency.get(edge.source) ?? [];

    targets.push(edge.target);

    adjacency.set(
      edge.source,
      targets
    );
  }

  const visited = new Set<string>();

  const stack = [triggerId];

  while (stack.length > 0) {

    const current = stack.pop();

    if (
      current === undefined ||
      visited.has(current)
    ) {
      continue;
    }

    visited.add(current);

    stack.push(
      ...(adjacency.get(current) ?? [])
    );
  }

  return visited;
};

// Validate complete workflow.

export const validateEditorWorkflow = ({

  name,
  nodes,
  edges,

}: ValidateWorkflowInput): EditorValidationResult => {

  const errors: EditorValidationIssue[] = [];

  const warnings: EditorValidationIssue[] = [];

  const addError = (
    message: string,
    nodeId?: string,
    edgeId?: string
  ) => {

    errors.push({

      severity: "error",

      message,

      ...(nodeId ? { nodeId } : {}),

      ...(edgeId ? { edgeId } : {}),
    });
  };

  const addWarning = (
    message: string,
    nodeId?: string
  ) => {

    warnings.push({

      severity: "warning",

      message,

      ...(nodeId ? { nodeId } : {}),
    });
  };

  // 1. Workflow metadata validation.

  if (
    !name.trim() ||
    name.trim().length > 100
  ) {

    addError(
      "Workflow name must contain 1–100 characters."
    );
  }

  // 2. Graph size validation.

  if (nodes.length === 0) {

    addError(
      "The workflow contains no nodes."
    );
  }

  if (nodes.length > 100) {

    addError(
      "A workflow cannot contain more than 100 nodes."
    );
  }

  if (edges.length > 300) {

    addError(
      "A workflow cannot contain more than 300 connections."
    );
  }

  // 3. Validate unique node IDs.

  const nodeIds = new Set<string>();

  for (const node of nodes) {

    if (!node.id.trim()) {

      addError(
        "A node has an empty identifier."
      );
    }

    if (nodeIds.has(node.id)) {

      addError(
        `Duplicate node ID: ${node.id}.`,
        node.id
      );
    }

    nodeIds.add(node.id);
  }

  const nodeMap = new Map(
    nodes.map(
      (node) => [node.id, node]
    )
  );

  // 4. Validate connection IDs and endpoints.

  const edgeIds = new Set<string>();

  const connectionKeys = new Set<string>();

  const validEdges: Edge[] = [];

  for (const edge of edges) {

    if (!edge.id.trim()) {

      addError(
        "A connection has an empty identifier."
      );
    }

    if (edgeIds.has(edge.id)) {

      addError(
        `Duplicate connection ID: ${edge.id}.`,
        undefined,
        edge.id
      );
    }

    edgeIds.add(edge.id);

    const source = nodeMap.get(edge.source);

    const target = nodeMap.get(edge.target);

    if (!source || !target) {

      addError(
        "Connection references a missing node.",
        undefined,
        edge.id
      );

      continue;
    }

    if (edge.source === edge.target) {

      addError(
        "A node cannot connect to itself.",
        edge.source,
        edge.id
      );
    }

    const connectionKey = JSON.stringify([
      edge.source,
      edge.target,
      edge.sourceHandle ?? null,
      edge.targetHandle ?? null,
    ]);

    if (connectionKeys.has(connectionKey)) {

      addError(
        "Duplicate connection detected.",
        undefined,
        edge.id
      );
    }

    connectionKeys.add(connectionKey);

    validEdges.push(edge);

    // Validate connection handles.

    if (
      source.data.nodeType === "condition"
    ) {

      if (
        edge.sourceHandle !== "true" &&
        edge.sourceHandle !== "false"
      ) {

        addError(
          "Condition connections must use a true or false branch.",
          source.id,
          edge.id
        );
      }

    } else if (edge.sourceHandle) {

      addError(
        "Invalid source handle on a standard node.",
        source.id,
        edge.id
      );
    }

    if (edge.targetHandle) {

      addError(
        "Invalid target handle.",
        target.id,
        edge.id
      );
    }
  }

  // 5. Validate trigger nodes.

  const triggers = nodes.filter(
    (node) =>
      node.data.nodeType.endsWith("_trigger")
  );

  if (triggers.length === 0) {

    addError(
      "A Manual Trigger or Webhook Trigger is required."
    );
  }

  if (triggers.length > 1) {

    addError(
      "A workflow must contain exactly one trigger."
    );

    for (const trigger of triggers) {

      addError(
        "Multiple trigger nodes detected.",
        trigger.id
      );
    }
  }

  for (const trigger of triggers) {

    if (
      !supportedTriggerTypes.has(
        trigger.data.nodeType
      )
    ) {

      addError(
        "Unsupported workflow trigger type.",
        trigger.id
      );
    }
  }

  // 6. Validate output nodes.

  const outputs = nodes.filter(
    (node) =>
      node.data.nodeType === "output"
  );

  if (outputs.length === 0) {

    addError(
      "At least one output node is required."
    );
  }

  // 7. Validate incoming and outgoing edges.

  for (const node of nodes) {

    const incoming = validEdges.filter(
      (edge) => edge.target === node.id
    );

    const outgoing = validEdges.filter(
      (edge) => edge.source === node.id
    );

    const isTrigger =
      node.data.nodeType.endsWith("_trigger");

    const isOutput =
      node.data.nodeType === "output";

    if (isTrigger && incoming.length > 0) {

      addError(
        "Trigger nodes cannot have incoming connections.",
        node.id
      );
    }

    if (!isTrigger && incoming.length === 0) {

      addError(
        `${node.data.label} has no incoming connection.`,
        node.id
      );
    }

    if (isOutput && outgoing.length > 0) {

      addError(
        "Output nodes cannot have outgoing connections.",
        node.id
      );
    }

    if (!isOutput && outgoing.length === 0) {

      addError(
        `${node.data.label} has no outgoing connection.`,
        node.id
      );
    }

    // 8. Validate conditional branches.

    if (
      node.data.nodeType === "condition"
    ) {

      const trueBranches = outgoing.filter(
        (edge) =>
          edge.sourceHandle === "true"
      );

      const falseBranches = outgoing.filter(
        (edge) =>
          edge.sourceHandle === "false"
      );

      if (outgoing.length !== 2) {

        addError(
          `${node.data.label} must have exactly two outgoing connections.`,
          node.id
        );
      }

      if (trueBranches.length !== 1) {

        addError(
          `${node.data.label} requires exactly one true branch.`,
          node.id
        );
      }

      if (falseBranches.length !== 1) {

        addError(
          `${node.data.label} requires exactly one false branch.`,
          node.id
        );
      }
    }
  }

  // 9. Detect circular dependencies.

  if (containsCycle(nodes, validEdges)) {

    addError(
      "Circular dependencies are not allowed."
    );
  }

  // 10. Detect unreachable nodes.

  if (triggers.length === 1) {

    const reachableNodes =
      getReachableNodes(
        triggers[0].id,
        validEdges
      );

    for (const node of nodes) {

      if (!reachableNodes.has(node.id)) {

        addError(
          `${node.data.label} is not reachable from the trigger.`,
          node.id
        );
      }
    }
  }

  // 11. Validate node configurations.

  errors.push(
    ...validateAllEditorNodes(nodes)
  );

  // 12. Estimate potential execution timeout.

  const aiNodes = nodes.filter(
    (node) =>
      node.data.nodeType === "ai_agent"
  );

  const delayNodes = nodes.filter(
    (node) =>
      node.data.nodeType === "delay"
  );

  const totalDelay = delayNodes.reduce(
    (total, node) => {

      const duration =
        node.data.config?.durationMs ?? 1000;

      return total + (
        typeof duration === "number" &&
        Number.isFinite(duration) &&
        duration >= 0
          ? duration
          : 0
      );
    },
    0
  );

  if (aiNodes.length > 1) {

    addWarning(
      "Multiple AI agents may exceed the current 60-second workflow execution timeout."
    );
  }

  if (totalDelay >= 60000) {

    addWarning(
      "Combined configured delays reach or exceed the workflow execution timeout if all delay nodes execute."
    );
  }

  if (
    aiNodes.length > 0 &&
    totalDelay >= 15000
  ) {

    addWarning(
      "AI processing combined with delays may exceed the workflow execution timeout."
    );
  }

  return {

    valid: errors.length === 0,

    errors,

    warnings,
  };
};

// Return IDs of invalid nodes.

export const getInvalidNodeIds = (
  result: EditorValidationResult
): Set<string> => {

  return new Set(
    result.errors
      .map((issue) => issue.nodeId)
      .filter(
        (nodeId): nodeId is string =>
          typeof nodeId === "string"
      )
  );
};

// Return IDs of invalid connections.

export const getInvalidEdgeIds = (
  result: EditorValidationResult
): Set<string> => {

  return new Set(
    result.errors
      .map((issue) => issue.edgeId)
      .filter(
        (edgeId): edgeId is string =>
          typeof edgeId === "string"
      )
  );
};
