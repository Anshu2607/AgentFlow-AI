import mongoose from "mongoose";

import {
  isDeepStrictEqual,
} from "node:util";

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

import {
  scheduleTriggerConfigSchema,
  type ScheduleTriggerConfig,
} from "../triggers/schedule/schedule.validator.js";

const MAX_EXECUTION_TIME = 60000;

// Supported execution trigger types.

type SupportedExecutionTrigger =
  | ExecutionTrigger.MANUAL
  | ExecutionTrigger.WEBHOOK
  | ExecutionTrigger.SCHEDULE;

// Map execution sources to workflow trigger nodes.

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

// Validate that the workflow trigger matches
// the requested execution source.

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

// Verify scheduled execution against the
// actual workflow snapshot.

const validateScheduleConfiguration = (

  triggerNode: WorkflowNode,

  expectedConfiguration:
    ScheduleTriggerConfig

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

// Execute a workflow using an authorized execution source.

const executeWorkflowInternal = async (

  ownerId: string,

  workflowId: string,

  input: Record<string, unknown>,

  trigger: SupportedExecutionTrigger,

  expectedScheduleConfiguration?:
    ScheduleTriggerConfig

) => {

  // 1. Validate identifiers.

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

  // 2. Find the owned workflow.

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

  // 3. Require an active workflow.

  if (
    workflow.status !== WorkflowStatus.ACTIVE
  ) {

    throw new AppError(
      409,
      "Activate the workflow before execution"
    );
  }

  // 4. Preserve workflow snapshot.

  const snapshot =
    workflow.toObject();

  const nodes: WorkflowNode[] =
    snapshot.nodes;

  const edges: WorkflowEdge[] =
    snapshot.edges;

  // 5. Validate workflow graph.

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

  // 6. Validate execution source.

  const triggerNode =
    validateExecutionTrigger(
      nodes,
      trigger
    );

  let executionInput = input;

  // Scheduled executions must match the saved
  // workflow trigger configuration.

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

    executionInput =
      configuration.input;
  }

  // 7. Check supported node handlers.

  for (const node of nodes) {

    if (!nodeRegistry.has(node.type)) {

      throw new AppError(
        400,
        `Unsupported node type: ${node.type}`
      );
    }
  }

  // 8. Initialize execution record.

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

  // 9. Initialize execution context.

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

  // 10. Mark execution as running.

  await Execution.updateOne(

    {
      _id: execution._id,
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

  // 11. Persist individual node progress.

  const persistNodeResult = async (
    result: NodeExecutionResult
  ): Promise<void> => {

    const updateResult =
      await Execution.updateOne(

        {

          _id: execution._id,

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

    // 12. Execute workflow.

    const result =
      await workflowExecutionEngine.execute({

        nodes,

        edges,

        context,

        onNodeUpdate: persistNodeResult,
      });

    const completedAt = new Date();

    // 13. Mark execution as completed.

    await Execution.updateOne(

      {

        _id: execution._id,
      },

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

    // 14. Mark execution as failed.

    await Execution.updateOne(

      {

        _id: execution._id,
      },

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

    // Skip nodes that have not started.

    await Execution.updateOne(

      {

        _id: execution._id,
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

  // 15. Return persisted execution.

  const finalExecution =
    await Execution.findById(
      execution._id
    );

  if (!finalExecution) {

    throw new AppError(
      500,
      "Execution record unavailable"
    );
  }

  return finalExecution.toJSON();
};

// Execute a workflow manually.
//
// Public execution controllers continue
// using this function exclusively.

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

// Execute a workflow through an authenticated webhook.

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

// Execute a workflow through the internal scheduler.
//
// The scheduler must acquire a valid execution
// claim before invoking this function.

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