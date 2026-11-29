import {
  NodeType,
  type WorkflowNode,
  type WorkflowEdge,
} from "../types/workflow.types.js";

export interface GraphValidationResult {
  valid: boolean;
  errors: string[];
}

const triggerTypes = new Set<NodeType>([
  NodeType.MANUAL_TRIGGER,
  NodeType.SCHEDULE_TRIGGER,
  NodeType.WEBHOOK_TRIGGER,
]);

export const validateWorkflowGraph = (
  nodes: WorkflowNode[],
  edges: WorkflowEdge[],
  strict: boolean = false
): GraphValidationResult => {
  const errors: string[] = [];

  const nodeMap = new Map<string, WorkflowNode>();
  const edgeIds = new Set<string>();
  const connections = new Set<string>();

  const adjacencyList = new Map<string, string[]>();
  const incomingCount = new Map<string, number>();

  // 1. Validate node IDs

  for (const node of nodes) {
    if (nodeMap.has(node.id)) {
      errors.push(`Duplicate node ID: ${node.id}`);
      continue;
    }

    nodeMap.set(node.id, node);
    adjacencyList.set(node.id, []);
    incomingCount.set(node.id, 0);
  }

  // 2. Validate edges

  for (const edge of edges) {
    if (edgeIds.has(edge.id)) {
      errors.push(`Duplicate edge ID: ${edge.id}`);
    }

    edgeIds.add(edge.id);

    if (!nodeMap.has(edge.source)) {
      errors.push(
        `Edge ${edge.id} has an invalid source`
      );
      continue;
    }

    if (!nodeMap.has(edge.target)) {
      errors.push(
        `Edge ${edge.id} has an invalid target`
      );
      continue;
    }

    if (edge.source === edge.target) {
      errors.push(
        `Self-loop detected at node ${edge.source}`
      );
      continue;
    }

    const connectionKey = JSON.stringify([
      edge.source,
      edge.target,
      edge.sourceHandle ?? null,
      edge.targetHandle ?? null,
    ]);

    if (connections.has(connectionKey)) {
      errors.push(
        `Duplicate connection: ${edge.source} -> ${edge.target}`
      );
      continue;
    }

    connections.add(connectionKey);

    adjacencyList
      .get(edge.source)!
      .push(edge.target);

    incomingCount.set(
      edge.target,
      (incomingCount.get(edge.target) ?? 0) + 1
    );
  }

  // 3. Detect cycles using DFS

  const visited = new Set<string>();
  const recursionStack = new Set<string>();

  const hasCycle = (nodeId: string): boolean => {
    if (recursionStack.has(nodeId)) {
      return true;
    }

    if (visited.has(nodeId)) {
      return false;
    }

    visited.add(nodeId);
    recursionStack.add(nodeId);

    const neighbors =
      adjacencyList.get(nodeId) ?? [];

    for (const neighbor of neighbors) {
      if (hasCycle(neighbor)) {
        return true;
      }
    }

    recursionStack.delete(nodeId);

    return false;
  };

  for (const nodeId of nodeMap.keys()) {
    if (hasCycle(nodeId)) {
      errors.push(
        "Circular dependency detected in workflow"
      );
      break;
    }
  }

  // Draft workflows only require structural validation

  if (!strict) {
    return {
      valid: errors.length === 0,
      errors,
    };
  }

  // 4. Validate executable workflow

  if (nodes.length === 0) {
    errors.push("Workflow must contain nodes");
  }

  const triggers = nodes.filter((node) =>
    triggerTypes.has(node.type)
  );

  if (triggers.length !== 1) {
    errors.push(
      "Workflow must contain exactly one trigger"
    );
  }

  const outputNodes = nodes.filter(
    (node) => node.type === NodeType.OUTPUT
  );

  if (outputNodes.length === 0) {
    errors.push(
      "Workflow must contain at least one output node"
    );
  }

  // 5. Validate incoming and outgoing connections

  for (const node of nodes) {
    const incoming =
      incomingCount.get(node.id) ?? 0;

    const outgoing =
      adjacencyList.get(node.id) ?? [];

    if (triggerTypes.has(node.type)) {
      if (incoming > 0) {
        errors.push(
          `Trigger "${node.label}" cannot have incoming connections`
        );
      }
    } else if (incoming === 0) {
      errors.push(
        `Node "${node.label}" has no incoming connection`
      );
    }

    if (node.type === NodeType.OUTPUT) {
      if (outgoing.length > 0) {
        errors.push(
          `Output "${node.label}" cannot have outgoing connections`
        );
      }
    } else if (outgoing.length === 0) {
      errors.push(
        `Node "${node.label}" has no outgoing connection`
      );
    }
  }

  // 6. Validate conditional branches

  for (const node of nodes) {
    if (node.type !== NodeType.CONDITION) {
      continue;
    }

    const outgoingEdges = edges.filter(
      (edge) => edge.source === node.id
    );

    const trueBranches = outgoingEdges.filter(
      (edge) => edge.sourceHandle === "true"
    );

    const falseBranches = outgoingEdges.filter(
      (edge) => edge.sourceHandle === "false"
    );

    if (
      trueBranches.length !== 1 ||
      falseBranches.length !== 1 ||
      outgoingEdges.length !== 2
    ) {
      errors.push(
        `Condition "${node.label}" must have exactly one true and one false branch`
      );
    }
  }

  // 7. Validate reachability from trigger

  if (triggers.length === 1) {
    const reachable = new Set<string>();

    const traverse = (nodeId: string): void => {
      if (reachable.has(nodeId)) {
        return;
      }

      reachable.add(nodeId);

      for (
        const neighbor of
        adjacencyList.get(nodeId) ?? []
      ) {
        traverse(neighbor);
      }
    };

    traverse(triggers[0].id);

    for (const node of nodes) {
      if (!reachable.has(node.id)) {
        errors.push(
          `Node "${node.label}" is unreachable from the trigger`
        );
      }
    }
  }

  return {
    valid: errors.length === 0,
    errors,
  };
};