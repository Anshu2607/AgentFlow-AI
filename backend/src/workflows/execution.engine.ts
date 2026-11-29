import {
  NodeType,
  type WorkflowNode,
  type WorkflowEdge,
} from "../types/workflow.types.js";

import {
  NodeExecutionStatus,
  type ExecutionContext,
  type NodeExecutionResult,
} from "../types/execution.types.js";

import { nodeRegistry } from "./node.registry.js";

import {
  validateWorkflowGraph,
} from "./graph.validator.js";

import {
  topologicalSort,
} from "./topological-sort.js";

interface EngineOptions {
  nodes: WorkflowNode[];
  edges: WorkflowEdge[];
  context: ExecutionContext;

  onNodeUpdate?: (
    result: NodeExecutionResult
  ) => Promise<void>;
}

interface EngineResult {
  output: unknown;
  nodeResults: NodeExecutionResult[];
}

export class WorkflowExecutionEngine {

  async execute(
    options: EngineOptions
  ): Promise<EngineResult> {

    const {
      nodes,
      edges,
      context,
      onNodeUpdate,
    } = options;

    // 1. Validate graph structure

    const validation = validateWorkflowGraph(
      nodes,
      edges,
      true
    );

    if (!validation.valid) {
      throw new Error(
        validation.errors.join("; ")
      );
    }

    // 2. Ensure every node has a handler

    for (const node of nodes) {
      if (!nodeRegistry.has(node.type)) {
        throw new Error(
          `Unsupported node type: ${node.type}`
        );
      }
    }

    // 3. Determine execution order

    const executionOrder = topologicalSort(
      nodes,
      edges
    );

    const nodeMap = new Map(
      nodes.map((node) => [node.id, node])
    );

    const nodeResults: NodeExecutionResult[] = [];

    const activeEdges = new Set<string>();

    const finalOutputs =
      new Map<string, unknown>();

    // Prepare incoming and outgoing edges

    const incomingEdges =
      new Map<string, WorkflowEdge[]>();

    const outgoingEdges =
      new Map<string, WorkflowEdge[]>();

    for (const node of nodes) {
      incomingEdges.set(node.id, []);
      outgoingEdges.set(node.id, []);
    }

    for (const edge of edges) {
      incomingEdges.get(edge.target)!.push(edge);

      outgoingEdges.get(edge.source)!.push(edge);
    }

    // Persist node progress

    const saveResult = async (
      result: NodeExecutionResult
    ) => {

      const index = nodeResults.findIndex(
        (item) => item.nodeId === result.nodeId
      );

      if (index === -1) {
        nodeResults.push(result);
      } else {
        nodeResults[index] = result;
      }

      if (onNodeUpdate) {
        await onNodeUpdate(result);
      }
    };

    // 4. Execute nodes in dependency order

    for (const nodeId of executionOrder) {

      context.signal.throwIfAborted();

      const node = nodeMap.get(nodeId)!;

      const incoming =
        incomingEdges.get(nodeId) ?? [];

      const outgoing =
        outgoingEdges.get(nodeId) ?? [];

      const selectedIncoming = incoming.filter(
        (edge) => activeEdges.has(edge.id)
      );

      const isTrigger = incoming.length === 0;

      // 5. Skip inactive branches

      if (
        !isTrigger &&
        selectedIncoming.length === 0
      ) {
        await saveResult({
          nodeId: node.id,
          nodeLabel: node.label,
          status: NodeExecutionStatus.SKIPPED,
          completedAt: new Date(),
          durationMs: 0,
        });

        continue;
      }

      // 6. Resolve node input

      let input: unknown;

      if (isTrigger) {

        input = context.triggerInput;

      } else if (selectedIncoming.length === 1) {

        input = context.nodeOutputs.get(
          selectedIncoming[0].source
        );

      } else {

        input = Object.fromEntries(
          selectedIncoming.map((edge) => [
            edge.source,
            context.nodeOutputs.get(edge.source),
          ])
        );

      }

      const startedAt = new Date();

      await saveResult({
        nodeId: node.id,
        nodeLabel: node.label,
        status: NodeExecutionStatus.RUNNING,
        input,
        startedAt,
      });

      try {

        context.signal.throwIfAborted();

        // 7. Find and execute handler

        const handler = nodeRegistry.get(
          node.type
        );

        const result = await handler({
          node,
          input,
          context,
        });

        context.signal.throwIfAborted();

        // 8. Validate condition result

        if (
          node.type === NodeType.CONDITION &&
          result.branch !== "true" &&
          result.branch !== "false"
        ) {
          throw new Error(
            "Condition handler returned an invalid branch"
          );
        }

        // 9. Store node output

        context.nodeOutputs.set(
          node.id,
          result.output
        );

        // 10. Activate appropriate outgoing edges

        if (node.type === NodeType.CONDITION) {

          for (const edge of outgoing) {
            if (
              edge.sourceHandle === result.branch
            ) {
              activeEdges.add(edge.id);
            }
          }

        } else {

          for (const edge of outgoing) {
            activeEdges.add(edge.id);
          }

        }

        // 11. Collect final output nodes

        if (node.type === NodeType.OUTPUT) {
          finalOutputs.set(
            node.id,
            result.output
          );
        }

        const completedAt = new Date();

        await saveResult({
          nodeId: node.id,
          nodeLabel: node.label,
          status: NodeExecutionStatus.COMPLETED,
          input,
          output: result.output,
          startedAt,
          completedAt,
          durationMs:
            completedAt.getTime() -
            startedAt.getTime(),
        });

      } catch (error) {

        const completedAt = new Date();

        await saveResult({
          nodeId: node.id,
          nodeLabel: node.label,
          status: NodeExecutionStatus.FAILED,
          input,
          error:
            error instanceof Error
              ? error.message
              : "Unknown execution error",
          startedAt,
          completedAt,
          durationMs:
            completedAt.getTime() -
            startedAt.getTime(),
        });

        throw error;
      }
    }

    context.signal.throwIfAborted();

    // 12. Prepare final workflow result

    let output: unknown;

    if (finalOutputs.size === 0) {

      output = null;

    } else if (finalOutputs.size === 1) {

      output = finalOutputs.values().next().value;

    } else {

      output = Object.fromEntries(
        finalOutputs
      );

    }

    return {
      output,
      nodeResults,
    };
  }
}

export const workflowExecutionEngine =
  new WorkflowExecutionEngine();