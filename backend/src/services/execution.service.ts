import mongoose from "mongoose";
import { isDeepStrictEqual } from "node:util";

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

import { AppError } from "../middleware/error.middleware.js";
import { validateWorkflowGraph } from "../workflows/graph.validator.js";
import { nodeRegistry } from "../workflows/node.registry.js";
import { workflowExecutionEngine } from "../workflows/execution.engine.js";

import {
  scheduleTriggerConfigSchema,
  type ScheduleTriggerConfig,
} from "../triggers/schedule/schedule.validator.js";

import {
  executionNotificationService,
} from "./execution-notification.service.js";

// ==========================================
// EXECUTION CONFIGURATION
// ==========================================

const MAX_EXECUTION_TIME = 60000;

type SupportedExecutionTrigger =
  | ExecutionTrigger.MANUAL
  | ExecutionTrigger.WEBHOOK
  | ExecutionTrigger.SCHEDULE;

const triggerNodeTypes: Record<
  SupportedExecutionTrigger,
  NodeType
> = {
  [ExecutionTrigger.MANUAL]:
    NodeType.MANUAL_TRIGGER,

  [ExecutionTrigger.WEBHOOK]:
    NodeType.WEBHOOK_TRIGGER,

  [ExecutionTrigger.SCHEDULE]:
    NodeType.SCHEDULE_TRIGGER,
};

// ==========================================
// VALIDATE EXECUTION TRIGGER
// ==========================================

const validateExecutionTrigger = (
  nodes: WorkflowNode[],
  trigger: SupportedExecutionTrigger
): WorkflowNode => {
  const expectedNodeType =
    triggerNodeTypes[trigger];

  if (!expectedNodeType) {
    throw new AppError(
      400,
      "Unsupported execution trigger"
    );
  }

  const triggerNodes = nodes.filter(
    (node) =>
      String(node.type).endsWith("_trigger")
  );

  if (triggerNodes.length !== 1) {
    throw new AppError(
      400,
      "Workflow must contain exactly one trigger node"
    );
  }

  const triggerNode = triggerNodes[0];

  if (
    !triggerNode ||
    triggerNode.type !== expectedNodeType
  ) {
    throw new AppError(
      400,
      `Workflow requires a ${trigger} trigger`
    );
  }

  return triggerNode;
};

// ==========================================
// VALIDATE SCHEDULE CONFIGURATION
// ==========================================

const validateScheduleConfiguration = (
  triggerNode: WorkflowNode,
  expectedConfiguration: ScheduleTriggerConfig
): ScheduleTriggerConfig => {
  const actualResult =
    scheduleTriggerConfigSchema.safeParse(
      triggerNode.config
    );

  const expectedResult =
    scheduleTriggerConfigSchema.safeParse(
      expectedConfiguration
    );

  if (
    !actualResult.success ||
    !expectedResult.success
  ) {
    throw new AppError(
      400,
      "Invalid schedule configuration"
    );
  }

  if (
    !isDeepStrictEqual(
      actualResult.data,
      expectedResult.data
    )
  ) {
    throw new AppError(
      409,
      "Schedule configuration no longer matches the workflow"
    );
  }

  return actualResult.data;
};

// ==========================================
// INTERNAL WORKFLOW EXECUTION
// ==========================================

const executeWorkflowInternal = async (
  ownerId: string,
  workflowId: string,
  input: Record<string, unknown>,
  trigger: SupportedExecutionTrigger,
  expectedScheduleConfiguration?: ScheduleTriggerConfig
) => {
  // Validate identifiers.

  if (
    !mongoose.isObjectIdOrHexString(workflowId)
  ) {
    throw new AppError(
      400,
      "Invalid workflow ID"
    );
  }

  if (
    !mongoose.isObjectIdOrHexString(ownerId)
  ) {
    throw new AppError(
      401,
      "Invalid user identity"
    );
  }

  // Load owned workflow.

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

  // Require an active workflow.

  if (
    workflow.status !== WorkflowStatus.ACTIVE
  ) {
    throw new AppError(
      409,
      "Activate the workflow before execution"
    );
  }

  // Preserve the workflow snapshot.

  const snapshot = workflow.toObject();

  const nodes: WorkflowNode[] =
    snapshot.nodes;

  const edges: WorkflowEdge[] =
    snapshot.edges;

  // Validate the workflow graph.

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

  // Validate the execution source.

  const triggerNode =
    validateExecutionTrigger(
      nodes,
      trigger
    );

  let executionInput = input;

  if (
    trigger === ExecutionTrigger.SCHEDULE
  ) {
    if (!expectedScheduleConfiguration) {
      throw new AppError(
        400,
        "Scheduled execution configuration is required"
      );
    }

    const configuration =
      validateScheduleConfiguration(
        triggerNode,
        expectedScheduleConfiguration
      );

    executionInput = configuration.input;
  }

  // Check supported node handlers.

  for (const node of nodes) {
    if (!nodeRegistry.has(node.type)) {
      throw new AppError(
        400,
        `Unsupported node type: ${node.type}`
      );
    }
  }

  // Create the execution record.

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
    trigger,

    input: executionInput,

    nodeResults: nodes.map((node) => ({
      nodeId: node.id,
      nodeLabel: node.label,
      status: NodeExecutionStatus.PENDING,
    })),
  });

  const startedAt = new Date();

  // Initialize execution context.

  const abortController =
    new AbortController();

  const context: ExecutionContext = {
    executionId: execution.id,
    workflowId,
    ownerId,

    triggerInput: executionInput,
    nodeOutputs: new Map(),

    signal: abortController.signal,
  };

  // Mark execution as running.

  await Execution.updateOne(
    {
      _id: execution._id,
      ownerId,
    },
    {
      $set: {
        status: ExecutionStatus.RUNNING,
        startedAt,
      },
    }
  );

  const timeout = setTimeout(() => {
    abortController.abort(
      new Error(
        "Workflow execution timed out"
      )
    );
  }, MAX_EXECUTION_TIME);

  // Persist individual node execution progress.

  const persistNodeResult = async (
    result: NodeExecutionResult
  ): Promise<void> => {
    const updateResult =
      await Execution.updateOne(
        {
          _id: execution._id,
          ownerId,

          "nodeResults.nodeId":
            result.nodeId,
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
    // Execute the workflow.

    const result =
      await workflowExecutionEngine.execute({
        nodes,
        edges,
        context,

        onNodeUpdate: persistNodeResult,
      });

    const completedAt = new Date();

    // Persist successful execution.

    await Execution.updateOne(
      {
        _id: execution._id,
        ownerId,
      },
      {
        $set: {
          status: ExecutionStatus.COMPLETED,
          output: result.output,
          completedAt,

          durationMs: Math.max(
            0,
            completedAt.getTime() -
              startedAt.getTime()
          ),
        },
      }
    );

  } catch (error) {
    const completedAt = new Date();

    const errorMessage =
      error instanceof Error
        ? error.message
        : "Unknown execution error";

    // Persist failed execution.

    await Execution.updateOne(
      {
        _id: execution._id,
        ownerId,
      },
      {
        $set: {
          status: ExecutionStatus.FAILED,

          error: errorMessage,
          completedAt,

          durationMs: Math.max(
            0,
            completedAt.getTime() -
              startedAt.getTime()
          ),
        },
      }
    );

    // Skip nodes that have not started.

    await Execution.updateOne(
      {
        _id: execution._id,
        ownerId,
      },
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

  // Load the persisted execution.

  const finalExecution =
    await Execution.findOne({
      _id: execution._id,
      ownerId,
    });

  if (!finalExecution) {
    throw new AppError(
      500,
      "Execution record unavailable"
    );
  }

  // ========================================
  // TYPE-SAFE NOTIFICATION INTEGRATION
  // ========================================

  try {
    const workflowName =
      typeof finalExecution.workflowName === "string"
        ? finalExecution.workflowName
        : "Workflow";

    const executionStatus =
      typeof finalExecution.status === "string"
        ? finalExecution.status
        : undefined;

    const executionTrigger =
      typeof finalExecution.trigger === "string"
        ? finalExecution.trigger
        : trigger;

    const durationMs =
      typeof finalExecution.durationMs === "number" &&
      Number.isFinite(finalExecution.durationMs) &&
      finalExecution.durationMs >= 0
        ? finalExecution.durationMs
        : undefined;

    // Publish only confirmed terminal outcomes.

    if (
      executionStatus === ExecutionStatus.COMPLETED ||
      executionStatus === ExecutionStatus.FAILED
    ) {
      await executionNotificationService.publish({
        ownerId,

        executionId:
          String(finalExecution._id),

        workflowId:
          String(finalExecution.workflowId),

        workflowName,

        status: executionStatus,

        trigger: executionTrigger,

        ...(durationMs !== undefined
          ? { durationMs }
          : {}),

        nodeResults:
          finalExecution.nodeResults.map((node) => {
            const summary = node.retrySummary;

            const retryCount =
              typeof summary?.retryCount === "number" &&
              Number.isSafeInteger(summary.retryCount) &&
              summary.retryCount >= 0
                ? summary.retryCount
                : Math.max(
                    0,
                    (Array.isArray(node.attempts)
                      ? node.attempts.length
                      : 0) - 1
                  );

            return {
              status:
                typeof node.status === "string"
                  ? node.status
                  : NodeExecutionStatus.PENDING,

              retrySummary: {
                retryCount,

                retriesExhausted:
                  summary?.retriesExhausted === true,
              },
            };
          }),
      });
    }

  } catch {
    // Notification errors must never change
    // the persisted execution outcome.

    console.warn(
      "[WorkflowExecution] Notification publishing failed",
      {
        executionId:
          String(finalExecution._id),
      }
    );
  }

  return finalExecution.toJSON();
};

// ==========================================
// MANUAL EXECUTION
// ==========================================

export const executeWorkflow = async (
  ownerId: string,
  workflowId: string,
  input: Record<string, unknown> = {}
) => {
  return executeWorkflowInternal(
    ownerId,
    workflowId,
    input,
    ExecutionTrigger.MANUAL
  );
};

// ==========================================
// WEBHOOK EXECUTION
// ==========================================

export const executeWebhookWorkflow = async (
  ownerId: string,
  workflowId: string,
  payload: Record<string, unknown>
) => {
  return executeWorkflowInternal(
    ownerId,
    workflowId,
    payload,
    ExecutionTrigger.WEBHOOK
  );
};

// ==========================================
// SCHEDULED EXECUTION
// ==========================================

export const executeScheduledWorkflow = async (
  ownerId: string,
  workflowId: string,
  configuration: ScheduleTriggerConfig
) => {
  return executeWorkflowInternal(
    ownerId,
    workflowId,
    configuration.input,
    ExecutionTrigger.SCHEDULE,
    configuration
  );
};