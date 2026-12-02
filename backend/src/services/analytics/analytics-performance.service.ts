import { ExecutionStatus } from "../../types/execution.types.js";

import type {
  PipelineStage,
} from "mongoose";

import ExecutionModel from "../../models/execution.model.js";

import type {
  WorkflowPerformance,
  NodePerformance,
} from "../../types/analytics.types.js";

import {
  ANALYTICS_LIMITS,
  calculateSuccessRate,
  roundAnalyticsValue,
} from "../../utils/analytics.utils.js";

import {
  createAnalyticsMatchFilter,
  createMeasuredDurationExpression,
  createStatusCountExpression,
} from "./analytics-overview.service.js";

import type {
  AnalyticsOverviewInput,
} from "./analytics-overview.service.js";

// ==========================================
// CONSTANTS
// ==========================================

const ANALYTICS_QUERY_TIMEOUT_MS = 15000;

// ==========================================
// AGGREGATION RESULT TYPES
// ==========================================

interface WorkflowPerformanceAggregation {
  _id: unknown;

  workflowName: string;

  totalExecutions: number;

  completedExecutions: number;

  failedExecutions: number;

  cancelledExecutions: number;

  averageDurationMs: number | null;

  minimumDurationMs: number | null;

  maximumDurationMs: number | null;

  totalRetries: number;

  recoveredNodes: number;

  lastExecutionAt: Date;
}

interface NodePerformanceAggregation {
  _id: string;

  totalExecutions: number;

  completedExecutions: number;

  failedExecutions: number;

  skippedExecutions: number;

  averageDurationMs: number | null;

  totalRetries: number;
}

// ==========================================
// NORMALIZE DURATION
// ==========================================

const normalizeDuration = (
  value: number | null | undefined
): number | null => {

  if (
    typeof value !== "number" ||
    !Number.isFinite(value) ||
    value < 0
  ) {
    return null;
  }

  return roundAnalyticsValue(value);
};

// ==========================================
// SAFE ARRAY EXPRESSION
// ==========================================

export const createSafeArrayExpression = (
  field: string
) => {

  return {
    $cond: [
      {
        $isArray: field,
      },
      field,
      [],
    ],
  };
};

// ==========================================
// NODE RETRY COUNT EXPRESSION
// ==========================================

export const createNodeRetryCountExpression = (
  nodeField: string
) => {

  return {
    $max: [
      0,

      {
        $ifNull: [

          `${nodeField}.retrySummary.retryCount`,

          {
            $subtract: [

              {
                $size:
                  createSafeArrayExpression(
                    `${nodeField}.attempts`
                  ),
              },

              1,
            ],
          },
        ],
      },
    ],
  };
};

// ==========================================
// RECOVERED NODE EXPRESSION
// ==========================================

export const createRecoveredNodeExpression = (
  nodeField: string
) => {

  return {
    $cond: [

      {
        $and: [

          {
            $eq: [
              `${nodeField}.status`,
              "completed",
            ],
          },

          {
            $gt: [
              createNodeRetryCountExpression(
                nodeField
              ),
              0,
            ],
          },
        ],
      },

      1,

      0,
    ],
  };
};

// ==========================================
// NODE STATUS COUNT EXPRESSION
// ==========================================

const createNodeStatusCountExpression = (
  status: string
) => {

  return {
    $sum: {

      $cond: [

        {
          $eq: [
            "$nodeResults.status",
            status,
          ],
        },

        1,

        0,
      ],
    },
  };
};

// ==========================================
// NODE DURATION EXPRESSION
// ==========================================

const createNodeDurationExpression =
  () => {

    return {

      $cond: [

        {
          $and: [

            {
              $in: [
                "$nodeResults.status",
                [
                  "completed",
                  "failed",
                ],
              ],
            },

            {
              $isNumber:
                "$nodeResults.durationMs",
            },

            {
              $gte: [
                "$nodeResults.durationMs",
                0,
              ],
            },
          ],
        },

        "$nodeResults.durationMs",

        null,
      ],
    };
  };

// ==========================================
// NORMALIZE WORKFLOW PERFORMANCE
// ==========================================

const normalizeWorkflowPerformance = (
  result: WorkflowPerformanceAggregation
): WorkflowPerformance => {

  return {

    workflowId:
      String(result._id),

    workflowName:
      result.workflowName,

    totalExecutions:
      result.totalExecutions,

    completedExecutions:
      result.completedExecutions,

    failedExecutions:
      result.failedExecutions,

    cancelledExecutions:
      result.cancelledExecutions,

    successRate:
      calculateSuccessRate(
        result.completedExecutions,
        result.failedExecutions
      ),

    averageDurationMs:
      normalizeDuration(
        result.averageDurationMs
      ),

    minimumDurationMs:
      normalizeDuration(
        result.minimumDurationMs
      ),

    maximumDurationMs:
      normalizeDuration(
        result.maximumDurationMs
      ),

    totalRetries:
      result.totalRetries,

    recoveredNodes:
      result.recoveredNodes,

    lastExecutionAt:
      new Date(
        result.lastExecutionAt
      ).toISOString(),
  };
};

// ==========================================
// NORMALIZE NODE PERFORMANCE
// ==========================================

const normalizeNodePerformance = (
  result: NodePerformanceAggregation
): NodePerformance => {

  return {

    nodeType:
      result._id,

    totalExecutions:
      result.totalExecutions,

    completedExecutions:
      result.completedExecutions,

    failedExecutions:
      result.failedExecutions,

    skippedExecutions:
      result.skippedExecutions,

    averageDurationMs:
      normalizeDuration(
        result.averageDurationMs
      ),

    successRate:
      calculateSuccessRate(
        result.completedExecutions,
        result.failedExecutions
      ),

    totalRetries:
      result.totalRetries,
  };
};

// ==========================================
// PERFORMANCE ANALYTICS SERVICE
// ==========================================

class AnalyticsPerformanceService {

  // ========================================
  // WORKFLOW PERFORMANCE PIPELINE
  // ========================================

  private createWorkflowPerformancePipeline(
    input: AnalyticsOverviewInput
  ): PipelineStage[] {

    const {
      ownerId,
      workflowId,
      range,
    } = input;

    const measuredDuration =
      createMeasuredDurationExpression();

    return [

      // Restrict analytics to the
      // authenticated owner's executions.

      createAnalyticsMatchFilter(
        ownerId,
        range.start,
        range.end,
        workflowId
      ),

      // Extract required execution fields
      // and calculate node-level retries.

      {
        $project: {

          workflowId: 1,

          workflowName: 1,

          status: 1,

          durationMs: 1,

          createdAt: 1,

          totalRetries: {

            $reduce: {

              input:
                createSafeArrayExpression(
                  "$nodeResults"
                ),

              initialValue: 0,

              in: {

                $add: [

                  "$$value",

                  createNodeRetryCountExpression(
                    "$$this"
                  ),
                ],
              },
            },
          },

          recoveredNodes: {

            $reduce: {

              input:
                createSafeArrayExpression(
                  "$nodeResults"
                ),

              initialValue: 0,

              in: {

                $add: [

                  "$$value",

                  createRecoveredNodeExpression(
                    "$$this"
                  ),
                ],
              },
            },
          },
        },
      },

      // Sort newest records first so that
      // the latest recorded workflow name
      // is used when grouping by workflow ID.

      {
        $sort: {
          createdAt: -1,
          _id: -1,
        },
      },

      // Group execution metrics by workflow.

      {
        $group: {

          _id: "$workflowId",

          workflowName: {
            $first: "$workflowName",
          },

          totalExecutions: {
            $sum: 1,
          },

          completedExecutions:
            createStatusCountExpression(ExecutionStatus.COMPLETED),

          failedExecutions:
            createStatusCountExpression(ExecutionStatus.FAILED),

          cancelledExecutions:
            createStatusCountExpression(ExecutionStatus.CANCELLED),

          averageDurationMs: {
            $avg: measuredDuration,
          },

          minimumDurationMs: {
            $min: measuredDuration,
          },

          maximumDurationMs: {
            $max: measuredDuration,
          },

          totalRetries: {
            $sum: "$totalRetries",
          },

          recoveredNodes: {
            $sum: "$recoveredNodes",
          },

          lastExecutionAt: {
            $max: "$createdAt",
          },
        },
      },

      // Most frequently executed workflows.

      {
        $sort: {

          totalExecutions: -1,

          lastExecutionAt: -1,

          _id: 1,
        },
      },

      {
        $limit:
          ANALYTICS_LIMITS.maximumWorkflowResults,
      },
    ];
  }

  // ========================================
  // NODE PERFORMANCE PIPELINE
  // ========================================

  private createNodePerformancePipeline(
    input: AnalyticsOverviewInput
  ): PipelineStage[] {

    const {
      ownerId,
      workflowId,
      range,
    } = input;

    return [

      // Restrict the execution collection.

      createAnalyticsMatchFilter(
        ownerId,
        range.start,
        range.end,
        workflowId
      ),

      // Retain only fields required for
      // node performance calculations.

      {
        $project: {

          "nodeResults.nodeId": 1,

          "nodeResults.status": 1,

          "nodeResults.durationMs": 1,

          "nodeResults.retrySummary.retryCount": 1,

          "nodeResults.attempts.attemptNumber": 1,

          "workflowSnapshot.nodes.id": 1,

          "workflowSnapshot.nodes.type": 1,
        },
      },

      // Process each node result separately.

      {
        $unwind: "$nodeResults",
      },

      // Find the original node definition
      // inside the saved workflow snapshot.

      {
        $addFields: {

          matchedNode: {

            $arrayElemAt: [

              {
                $filter: {

                  input:
                    createSafeArrayExpression(
                      "$workflowSnapshot.nodes"
                    ),

                  as: "snapshotNode",

                  cond: {

                    $eq: [
                      "$$snapshotNode.id",
                      "$nodeResults.nodeId",
                    ],
                  },
                },
              },

              0,
            ],
          },
        },
      },

      // Resolve the original node type.
      // Older or incomplete snapshots
      // are grouped under "unknown".

      {
        $addFields: {

          analyticsNodeType: {

            $ifNull: [
              "$matchedNode.type",
              "unknown",
            ],
          },
        },
      },

      // Group metrics by node type.

      {
        $group: {

          _id: "$analyticsNodeType",

          totalExecutions: {
            $sum: 1,
          },

          completedExecutions:
            createNodeStatusCountExpression(
              "completed"
            ),

          failedExecutions:
            createNodeStatusCountExpression(
              "failed"
            ),

          skippedExecutions:
            createNodeStatusCountExpression(
              "skipped"
            ),

          averageDurationMs: {

            $avg:
              createNodeDurationExpression(),
          },

          totalRetries: {

            $sum:
              createNodeRetryCountExpression(
                "$nodeResults"
              ),
          },
        },
      },

      // Sort the most frequently used
      // node types first.

      {
        $sort: {

          totalExecutions: -1,

          _id: 1,
        },
      },
    ];
  }

  // ========================================
  // GET WORKFLOW PERFORMANCE
  // ========================================

  async getWorkflowPerformance(
    input: AnalyticsOverviewInput
  ): Promise<WorkflowPerformance[]> {

    const pipeline =
      this.createWorkflowPerformancePipeline(
        input
      );

    const results =
      await ExecutionModel.aggregate<
        WorkflowPerformanceAggregation
      >(pipeline)

        .option({

          maxTimeMS:
            ANALYTICS_QUERY_TIMEOUT_MS,

          allowDiskUse: true,
        })

        .exec();

    return results.map(
      normalizeWorkflowPerformance
    );
  }

  // ========================================
  // GET NODE PERFORMANCE
  // ========================================

  async getNodePerformance(
    input: AnalyticsOverviewInput
  ): Promise<NodePerformance[]> {

    const pipeline =
      this.createNodePerformancePipeline(
        input
      );

    const results =
      await ExecutionModel.aggregate<
        NodePerformanceAggregation
      >(pipeline)

        .option({

          maxTimeMS:
            ANALYTICS_QUERY_TIMEOUT_MS,

          allowDiskUse: true,
        })

        .exec();

    return results.map(
      normalizeNodePerformance
    );
  }
}

// ==========================================
// SERVICE INSTANCE
// ==========================================

export const analyticsPerformanceService =
  new AnalyticsPerformanceService();
