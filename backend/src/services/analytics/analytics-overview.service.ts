import { Types } from "mongoose";

import type { PipelineStage } from "mongoose";

import ExecutionModel from "../../models/execution.model.js";

import { ExecutionStatus, ExecutionTrigger } from "../../types/execution.types.js";

import type {
  ExecutionOverview,
  AnalyticsComparison,
  ExecutionStatusDistribution,
  ExecutionTriggerDistribution,
} from "../../types/analytics.types.js";

import {
  AnalyticsValidationError,
  calculateAnalyticsPercentage,
  calculateSuccessRate,
  calculateFailureRate,
  compareAnalyticsMetrics,
  roundAnalyticsValue,
} from "../../utils/analytics.utils.js";

import type {
  ResolvedAnalyticsRange,
} from "../../utils/analytics.utils.js";

// ==========================================
// ANALYTICS CONSTANTS
// ==========================================

const EXECUTION_STATUSES: ExecutionStatus[] = [
  ExecutionStatus.COMPLETED,
  ExecutionStatus.FAILED,
  ExecutionStatus.RUNNING,
  ExecutionStatus.PENDING,
  ExecutionStatus.CANCELLED,
];

const EXECUTION_TRIGGERS: ExecutionTrigger[] = [
  ExecutionTrigger.MANUAL,
  ExecutionTrigger.SCHEDULE,
  ExecutionTrigger.WEBHOOK,
];

const ANALYTICS_QUERY_TIMEOUT_MS = 15000;

// ==========================================
// AGGREGATION RESULT TYPES
// ==========================================

interface OverviewAggregationResult {
  totalExecutions: number;

  completedExecutions: number;

  failedExecutions: number;

  runningExecutions: number;

  pendingExecutions: number;

  cancelledExecutions: number;

  averageDurationMs: number | null;

  minimumDurationMs: number | null;

  maximumDurationMs: number | null;
}

interface StatusAggregationResult {
  _id: ExecutionStatus;

  count: number;
}

interface TriggerAggregationResult {
  _id: ExecutionTrigger;

  count: number;
}

interface OverviewFacetResult {
  overview: OverviewAggregationResult[];

  statusDistribution: StatusAggregationResult[];

  triggerDistribution: TriggerAggregationResult[];
}

// ==========================================
// SERVICE INPUT AND OUTPUT
// ==========================================

export interface AnalyticsOverviewInput {
  ownerId: string;

  workflowId?: string;

  range: ResolvedAnalyticsRange;
}

export interface AnalyticsOverviewResult {
  overview: ExecutionOverview;

  comparison: AnalyticsComparison;

  statusDistribution: ExecutionStatusDistribution[];

  triggerDistribution: ExecutionTriggerDistribution[];
}

// ==========================================
// OWNER-SCOPED MATCH FILTER
// ==========================================

export const createAnalyticsMatchFilter = (
  ownerId: string,
  start: Date,
  end: Date,
  workflowId?: string
): PipelineStage.Match => {

  if (!/^[a-fA-F0-9]{24}$/.test(ownerId)) {

    throw new AnalyticsValidationError(
      "Invalid analytics owner ID."
    );
  }

  if (
    !Number.isFinite(start.getTime()) ||
    !Number.isFinite(end.getTime()) ||
    start.getTime() >= end.getTime()
  ) {

    throw new AnalyticsValidationError(
      "Invalid analytics date range."
    );
  }

  const filter: Record<string, unknown> = {
    ownerId: new Types.ObjectId(ownerId),

    createdAt: {
      $gte: start,
      $lt: end,
    },
  };

  if (workflowId !== undefined) {

    if (!/^[a-fA-F0-9]{24}$/.test(workflowId)) {

      throw new AnalyticsValidationError(
        "Invalid workflow ID."
      );
    }

    filter.workflowId =
      new Types.ObjectId(workflowId);
  }

  return {
    $match: filter,
  };
};

// ==========================================
// VALID DURATION EXPRESSION
// ==========================================

export const createMeasuredDurationExpression =
  () => {

    return {
      $cond: [

        {
          $and: [

            {
              $in: [
                "$status",
                [
                  ExecutionStatus.COMPLETED,
                  ExecutionStatus.FAILED,
                  ExecutionStatus.CANCELLED,
                ],
              ],
            },

            {
              $isNumber: "$durationMs",
            },

            {
              $gte: [
                "$durationMs",
                0,
              ],
            },

          ],
        },

        "$durationMs",

        null,
      ],
    };
  };

// ==========================================
// COUNT STATUS EXPRESSION
// ==========================================

export const createStatusCountExpression = (
  status: ExecutionStatus
) => {

  return {
    $sum: {
      $cond: [

        {
          $eq: [
            "$status",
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
// EXECUTION OVERVIEW PIPELINE
// ==========================================

const createOverviewGroupStage =
  (): PipelineStage.Group => {

    const measuredDuration =
      createMeasuredDurationExpression();

    return {
      $group: {

        _id: null,

        totalExecutions: {
          $sum: 1,
        },

        completedExecutions:
          createStatusCountExpression(
            ExecutionStatus.COMPLETED
          ),

        failedExecutions:
          createStatusCountExpression(
            ExecutionStatus.FAILED
          ),

        runningExecutions:
          createStatusCountExpression(
            ExecutionStatus.RUNNING
          ),

        pendingExecutions:
          createStatusCountExpression(
            ExecutionStatus.PENDING
          ),

        cancelledExecutions:
          createStatusCountExpression(
            ExecutionStatus.CANCELLED
          ),

        averageDurationMs: {
          $avg: measuredDuration,
        },

        minimumDurationMs: {
          $min: measuredDuration,
        },

        maximumDurationMs: {
          $max: measuredDuration,
        },
      },
    };
  };

// ==========================================
// STATUS DISTRIBUTION PIPELINE
// ==========================================

const createStatusDistributionGroupStage =
  (): PipelineStage.Group => {

    return {
      $group: {

        _id: "$status",

        count: {
          $sum: 1,
        },
      },
    };
  };

// ==========================================
// TRIGGER DISTRIBUTION PIPELINE
// ==========================================

const createTriggerDistributionGroupStage =
  (): PipelineStage.Group => {

    return {
      $group: {

        _id: "$trigger",

        count: {
          $sum: 1,
        },
      },
    };
  };

// ==========================================
// NORMALIZE OPTIONAL NUMERIC VALUE
// ==========================================

const normalizeMetric = (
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
// EMPTY EXECUTION OVERVIEW
// ==========================================

export const createEmptyExecutionOverview =
  (): ExecutionOverview => {

    return {
      totalExecutions: 0,

      completedExecutions: 0,

      failedExecutions: 0,

      runningExecutions: 0,

      pendingExecutions: 0,

      cancelledExecutions: 0,

      successRate: null,

      failureRate: null,

      averageDurationMs: null,

      minimumDurationMs: null,

      maximumDurationMs: null,
    };
  };

// ==========================================
// NORMALIZE EXECUTION OVERVIEW
// ==========================================

const normalizeOverview = (
  result?: OverviewAggregationResult
): ExecutionOverview => {

  if (!result) {
    return createEmptyExecutionOverview();
  }

  return {
    totalExecutions:
      result.totalExecutions,

    completedExecutions:
      result.completedExecutions,

    failedExecutions:
      result.failedExecutions,

    runningExecutions:
      result.runningExecutions,

    pendingExecutions:
      result.pendingExecutions,

    cancelledExecutions:
      result.cancelledExecutions,

    successRate:
      calculateSuccessRate(
        result.completedExecutions,
        result.failedExecutions
      ),

    failureRate:
      calculateFailureRate(
        result.completedExecutions,
        result.failedExecutions
      ),

    averageDurationMs:
      normalizeMetric(
        result.averageDurationMs
      ),

    minimumDurationMs:
      normalizeMetric(
        result.minimumDurationMs
      ),

    maximumDurationMs:
      normalizeMetric(
        result.maximumDurationMs
      ),
  };
};

// ==========================================
// NORMALIZE STATUS DISTRIBUTION
// ==========================================

const normalizeStatusDistribution = (
  results: StatusAggregationResult[],
  totalExecutions: number
): ExecutionStatusDistribution[] => {

  const counts = new Map(
    results.map(
      (result) => [
        result._id,
        result.count,
      ]
    )
  );

  return EXECUTION_STATUSES.map(
    (status) => {

      const count =
        counts.get(status) ?? 0;

      return {
        status,

        count,

        percentage:
          calculateAnalyticsPercentage(
            count,
            totalExecutions
          ) ?? 0,
      };
    }
  );
};

// ==========================================
// NORMALIZE TRIGGER DISTRIBUTION
// ==========================================

const normalizeTriggerDistribution = (
  results: TriggerAggregationResult[],
  totalExecutions: number
): ExecutionTriggerDistribution[] => {

  const counts = new Map(
    results.map(
      (result) => [
        result._id,
        result.count,
      ]
    )
  );

  return EXECUTION_TRIGGERS.map(
    (trigger) => {

      const count =
        counts.get(trigger) ?? 0;

      return {
        trigger,

        count,

        percentage:
          calculateAnalyticsPercentage(
            count,
            totalExecutions
          ) ?? 0,
      };
    }
  );
};

// ==========================================
// PREVIOUS PERIOD COMPARISON
// ==========================================

const createAnalyticsComparison = (
  current: ExecutionOverview,
  previous: ExecutionOverview
): AnalyticsComparison => {

  return {
    totalExecutions:
      compareAnalyticsMetrics(
        current.totalExecutions,
        previous.totalExecutions
      ),

    completedExecutions:
      compareAnalyticsMetrics(
        current.completedExecutions,
        previous.completedExecutions
      ),

    failedExecutions:
      compareAnalyticsMetrics(
        current.failedExecutions,
        previous.failedExecutions
      ),

    successRate:
      compareAnalyticsMetrics(
        current.successRate,
        previous.successRate
      ),

    averageDurationMs:
      compareAnalyticsMetrics(
        current.averageDurationMs,
        previous.averageDurationMs
      ),
  };
};

// ==========================================
// ANALYTICS OVERVIEW SERVICE
// ==========================================

class AnalyticsOverviewService {

  // ========================================
  // CURRENT PERIOD AGGREGATION
  // ========================================

  private async getCurrentPeriod(
    input: AnalyticsOverviewInput
  ): Promise<OverviewFacetResult> {

    const {
      ownerId,
      workflowId,
      range,
    } = input;

    const pipeline: PipelineStage[] = [

      createAnalyticsMatchFilter(
        ownerId,
        range.start,
        range.end,
        workflowId
      ),

      // Remove unnecessary workflow data,
      // node inputs and execution outputs.

      {
        $project: {

          status: 1,

          trigger: 1,

          durationMs: 1,
        },
      },

      // Compute multiple analytics results
      // from the same filtered documents.

      {
        $facet: {

          overview: [
            createOverviewGroupStage(),
          ],

          statusDistribution: [
            createStatusDistributionGroupStage(),
          ],

          triggerDistribution: [
            createTriggerDistributionGroupStage(),
          ],
        },
      },
    ];

    const results =
      await ExecutionModel.aggregate<
        OverviewFacetResult
      >(pipeline)

        .option({
          maxTimeMS:
            ANALYTICS_QUERY_TIMEOUT_MS,
        })

        .exec();

    return results[0] ?? {
      overview: [],
      statusDistribution: [],
      triggerDistribution: [],
    };
  }

  // ========================================
  // PREVIOUS PERIOD AGGREGATION
  // ========================================

  private async getPreviousPeriod(
    input: AnalyticsOverviewInput
  ): Promise<ExecutionOverview> {

    const {
      ownerId,
      workflowId,
      range,
    } = input;

    const pipeline: PipelineStage[] = [

      createAnalyticsMatchFilter(
        ownerId,
        range.previousStart,
        range.previousEnd,
        workflowId
      ),

      {
        $project: {

          status: 1,

          durationMs: 1,
        },
      },

      createOverviewGroupStage(),
    ];

    const results =
      await ExecutionModel.aggregate<
        OverviewAggregationResult
      >(pipeline)

        .option({
          maxTimeMS:
            ANALYTICS_QUERY_TIMEOUT_MS,
        })

        .exec();

    return normalizeOverview(
      results[0]
    );
  }

  // ========================================
  // COMPLETE ANALYTICS OVERVIEW
  // ========================================

  async getOverview(
    input: AnalyticsOverviewInput
  ): Promise<AnalyticsOverviewResult> {

    // Execute independent analytics queries
    // concurrently.

    const [
      currentResult,
      previousOverview,
    ] = await Promise.all([

      this.getCurrentPeriod(input),

      this.getPreviousPeriod(input),
    ]);

    const overview =
      normalizeOverview(
        currentResult.overview[0]
      );

    const comparison =
      createAnalyticsComparison(
        overview,
        previousOverview
      );

    const statusDistribution =
      normalizeStatusDistribution(
        currentResult.statusDistribution,
        overview.totalExecutions
      );

    const triggerDistribution =
      normalizeTriggerDistribution(
        currentResult.triggerDistribution,
        overview.totalExecutions
      );

    return {
      overview,

      comparison,

      statusDistribution,

      triggerDistribution,
    };
  }
}

// ==========================================
// SERVICE INSTANCE
// ==========================================

export const analyticsOverviewService =
  new AnalyticsOverviewService();
