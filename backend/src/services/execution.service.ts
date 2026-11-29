import mongoose from "mongoose";

import Execution from "../models/execution.model.js";
import Workflow from "../models/workflow.model.js";

import {
  NodeType,
  WorkflowStatus,
  type WorkflowNode,
  type WorkflowEdge,
} from "../types/workflow.types.js";

import {
  ExecutionStatus,
  ExecutionTrigger,
  NodeExecutionStatus,
  type ExecutionContext,
  type NodeExecutionResult,
} from "../types/execution.types.js";

import {
  AppError,
} from "../middleware/error.middleware.js";

import {
  validateWorkflowGraph,
} from "../workflows/graph.validator.js";

import {
  nodeRegistry,
} from "../workflows/node.registry.js";

import {
  workflowExecutionEngine,
} from "../workflows/execution.engine.js";

const MAX_EXECUTION_TIME = 60000;

// Execute a workflow manually

export const executeWorkflow = async (
  ownerId: string,
  workflowId: string,
  input: Record<string, unknown> = {}
) => {

  // 1. Validate workflow ID

  if (
    !mongoose.isObjectIdOrHexString(workflowId)
  ) {
    throw new AppError(
      400,
      "Invalid workflow ID"
    );
  }

  // 2. Find user's workflow

  const workflow = await Workflow.findOne({
    _id: workflowId,
    ownerId,
  });

  if (!workflow) {
    throw new AppError(
      404,
      "Workflow not found"
    );
  }

  // 3. Require active workflow

  if (
    workflow.status !== WorkflowStatus.ACTIVE
  ) {
    throw new AppError(
      409,
      "Activate the workflow before execution"
    );
  }

  // 4. Preserve workflow snapshot

  const snapshot = workflow.toObject();

  const nodes: WorkflowNode[] =
    snapshot.nodes;

  const edges: WorkflowEdge[] =
    snapshot.edges;

  // 5. Validate workflow graph

  const validation = validateWorkflowGraph(
    nodes,
    edges,
    true
  );

  if (!validation.valid) {
    throw new AppError(
      400,
      validation.errors.join("; ")
    );
  }

  // Only manual triggers are supported currently

  const manualTrigger = nodes.find(
    (node) =>
      node.type === NodeType.MANUAL_TRIGGER
  );

  if (!manualTrigger) {
    throw new AppError(
      400,
      "Workflow must contain a manual trigger"
    );
  }

  // 6. Check supported handlers

  for (const node of nodes) {
    if (!nodeRegistry.has(node.type)) {
      throw new AppError(
        400,
        `Unsupported node type: ${node.type}`
      );
    }
  }

  // 7. Initialize execution record

  const execution = await Execution.create({
    workflowId: workflow._id,
    ownerId,

    workflowName: workflow.name,
    workflowVersion: workflow.version,

    workflowSnapshot: {
      nodes,
      edges,
    },

    status: ExecutionStatus.PENDING,

    trigger: ExecutionTrigger.MANUAL,

    input,

    nodeResults: nodes.map((node) => ({
      nodeId: node.id,
      nodeLabel: node.label,
      status: NodeExecutionStatus.PENDING,
    })),
  });

  const startedAt = new Date();

  // 8. Initialize execution context

  const abortController =
    new AbortController();

  const context: ExecutionContext = {
    executionId: execution.id,
    workflowId,
    ownerId,

    triggerInput: input,

    nodeOutputs: new Map(),

    signal: abortController.signal,
  };

  // 9. Mark execution as running

  await Execution.updateOne(
    { _id: execution._id },
    {
      $set: {
        status: ExecutionStatus.RUNNING,
        startedAt,
      },
    }
  );

  const timeout = setTimeout(() => {
    abortController.abort(
      new Error("Workflow execution timed out")
    );
  }, MAX_EXECUTION_TIME);

  // 10. Persist individual node progress

  const persistNodeResult = async (
    result: NodeExecutionResult
  ): Promise<void> => {

    const updateResult =
      await Execution.updateOne(
        {
          _id: execution._id,
          "nodeResults.nodeId": result.nodeId,
        },
        {
          $set: {
            "nodeResults.$": result,
          },
        },
        {
          runValidators: true,
        }
      );

    if (updateResult.matchedCount !== 1) {
      throw new Error(
        "Unable to persist node execution result"
      );
    }
  };

  try {

    // 11. Execute workflow

    const result =
      await workflowExecutionEngine.execute({
        nodes,
        edges,
        context,

        onNodeUpdate: persistNodeResult,
      });

    const completedAt = new Date();

    // 12. Mark execution as completed

    await Execution.updateOne(
      { _id: execution._id },
      {
        $set: {
          status: ExecutionStatus.COMPLETED,

          output: result.output,

          completedAt,

          durationMs:
            completedAt.getTime() -
            startedAt.getTime(),
        },
      }
    );

  } catch (error) {

    const completedAt = new Date();

    const errorMessage =
      error instanceof Error
        ? error.message
        : "Unknown execution error";

    // 13. Mark execution as failed

    await Execution.updateOne(
      { _id: execution._id },
      {
        $set: {
          status: ExecutionStatus.FAILED,
          error: errorMessage,
          completedAt,

          durationMs:
            completedAt.getTime() -
            startedAt.getTime(),
        },
      }
    );

    // Skip nodes that have not started

    await Execution.updateOne(
      { _id: execution._id },
      {
        $set: {
          "nodeResults.$[node].status":
            NodeExecutionStatus.SKIPPED,

          "nodeResults.$[node].completedAt":
            completedAt,
        },
      },
      {
        arrayFilters: [
          {
            "node.status":
              NodeExecutionStatus.PENDING,
          },
        ],
      }
    );

  } finally {

    clearTimeout(timeout);

  }

  // 14. Return persisted execution

  const finalExecution =
    await Execution.findById(execution._id);

  if (!finalExecution) {
    throw new AppError(
      500,
      "Execution record unavailable"
    );
  }

  return finalExecution.toJSON();
};