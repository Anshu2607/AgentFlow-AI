import type {
  WorkflowNode,
  WorkflowEdge,
} from "../types/workflow.types.js";

import {
  validateWorkflowGraph,
} from "./graph.validator.js";

export const topologicalSort = (
  nodes: WorkflowNode[],
  edges: WorkflowEdge[]
): string[] => {
  const validation = validateWorkflowGraph(
    nodes,
    edges
  );

  if (!validation.valid) {
    throw new Error(
      validation.errors.join("; ")
    );
  }

  const adjacencyList =
    new Map<string, string[]>();

  const inDegree =
    new Map<string, number>();

  for (const node of nodes) {
    adjacencyList.set(node.id, []);
    inDegree.set(node.id, 0);
  }

  for (const edge of edges) {
    adjacencyList
      .get(edge.source)!
      .push(edge.target);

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

  const executionOrder: string[] = [];

  let head = 0;

  while (head < queue.length) {
    const currentNode = queue[head++];

    executionOrder.push(currentNode);

    const neighbors =
      adjacencyList.get(currentNode) ?? [];

    for (const neighbor of neighbors) {
      const remainingDependencies =
        (inDegree.get(neighbor) ?? 0) - 1;

      inDegree.set(
        neighbor,
        remainingDependencies
      );

      if (remainingDependencies === 0) {
        queue.push(neighbor);
      }
    }
  }

  if (executionOrder.length !== nodes.length) {
    throw new Error(
      "Unable to determine workflow execution order"
    );
  }

  return executionOrder;
};