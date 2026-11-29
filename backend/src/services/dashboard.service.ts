import mongoose from "mongoose";

import Workflow from "../models/workflow.model.js";
import Execution from "../models/execution.model.js";

import {
  WorkflowStatus,
} from "../types/workflow.types.js";

import {
  ExecutionStatus,
} from "../types/execution.types.js";

interface WorkflowStatistics {
  total: number;
  active: number;
  draft: number;
  archived: number;
}

interface ExecutionStatistics {
  total: number;
  completed: number;
  failed: number;
  running: number;
  pending: number;
  cancelled: number;
  averageDurationMs: number | null;
}

export const getDashboardStatistics = async (
  ownerId: string
) => {

  // Aggregation pipelines require explicit ObjectId conversion.

  const userId =
    new mongoose.Types.ObjectId(ownerId);

  const [
    workflowStats,
    executionStats,
    recentWorkflows,
    recentExecutions,
  ] = await Promise.all([

    // 1. Workflow statistics

    Workflow.aggregate<WorkflowStatistics>([
      {
        $match: {
          ownerId: userId,
        },
      },
      {
        $group: {
          _id: null,

          total: {
            $sum: 1,
          },

          active: {
            $sum: {
              $cond: [
                {
                  $eq: [
                    "$status",
                    WorkflowStatus.ACTIVE,
                  ],
                },
                1,
                0,
              ],
            },
          },

          draft: {
            $sum: {
              $cond: [
                {
                  $eq: [
                    "$status",
                    WorkflowStatus.DRAFT,
                  ],
                },
                1,
                0,
              ],
            },
          },

          archived: {
            $sum: {
              $cond: [
                {
                  $eq: [
                    "$status",
                    WorkflowStatus.ARCHIVED,
                  ],
                },
                1,
                0,
              ],
            },
          },
        },
      },
      {
        $project: {
          _id: 0,
        },
      },
    ]),

    // 2. Execution statistics

    Execution.aggregate<ExecutionStatistics>([
      {
        $match: {
          ownerId: userId,
        },
      },
      {
        $group: {
          _id: null,

          total: {
            $sum: 1,
          },

          completed: {
            $sum: {
              $cond: [
                {
                  $eq: [
                    "$status",
                    ExecutionStatus.COMPLETED,
                  ],
                },
                1,
                0,
              ],
            },
          },

          failed: {
            $sum: {
              $cond: [
                {
                  $eq: [
                    "$status",
                    ExecutionStatus.FAILED,
                  ],
                },
                1,
                0,
              ],
            },
          },

          running: {
            $sum: {
              $cond: [
                {
                  $eq: [
                    "$status",
                    ExecutionStatus.RUNNING,
                  ],
                },
                1,
                0,
              ],
            },
          },

          pending: {
            $sum: {
              $cond: [
                {
                  $eq: [
                    "$status",
                    ExecutionStatus.PENDING,
                  ],
                },
                1,
                0,
              ],
            },
          },

          cancelled: {
            $sum: {
              $cond: [
                {
                  $eq: [
                    "$status",
                    ExecutionStatus.CANCELLED,
                  ],
                },
                1,
                0,
              ],
            },
          },

          averageDurationMs: {
            $avg: {
              $cond: [
                {
                  $eq: [
                    "$status",
                    ExecutionStatus.COMPLETED,
                  ],
                },
                "$durationMs",
                null,
              ],
            },
          },
        },
      },
      {
        $project: {
          _id: 0,
        },
      },
    ]),

    // 3. Recent workflows

    Workflow.find({
      ownerId: userId,
    })
      .sort({
        updatedAt: -1,
        _id: -1,
      })
      .limit(5)
      .select(
        "name description status version nodes updatedAt"
      )
      .lean(),

    // 4. Recent executions

    Execution.find({
      ownerId: userId,
    })
      .sort({
        createdAt: -1,
        _id: -1,
      })
      .limit(5)
      .select(
        "workflowId workflowName status trigger durationMs createdAt"
      )
      .lean(),
  ]);

  // Handle users without workflow records.

  const workflows = workflowStats[0] ?? {
    total: 0,
    active: 0,
    draft: 0,
    archived: 0,
  };

  const executions = executionStats[0] ?? {
    total: 0,
    completed: 0,
    failed: 0,
    running: 0,
    pending: 0,
    cancelled: 0,
    averageDurationMs: null,
  };

  // Calculate success rate using completed and failed runs.

  const finishedExecutions =
    executions.completed +
    executions.failed;

  const successRate =
    finishedExecutions > 0
      ? Number(
          (
            (executions.completed /
              finishedExecutions) *
            100
          ).toFixed(2)
        )
      : null;

  return {
    workflows,

    executions: {
      ...executions,

      successRate,

      averageDurationMs:
        executions.averageDurationMs !== null
          ? Math.round(
              executions.averageDurationMs
            )
          : null,
    },

    recentWorkflows: recentWorkflows.map(
      (workflow) => ({
        _id: workflow._id,
        name: workflow.name,
        description: workflow.description,
        status: workflow.status,
        version: workflow.version,
        nodeCount: workflow.nodes.length,
        updatedAt: workflow.updatedAt,
      })
    ),

    recentExecutions,
  };
};