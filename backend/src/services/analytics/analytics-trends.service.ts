import { ExecutionStatus } from "../../types/execution.types.js";

import type {
  PipelineStage,
} from "mongoose";

import ExecutionModel from "../../models/execution.model.js";

import type {
  ExecutionTrendPoint,
} from "../../types/analytics.types.js";

import {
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
// AGGREGATION RESULT TYPE
// ==========================================

interface ExecutionTrendAggregationResult {
  _id: Date;

  total: number;

  completed: number;

  failed: number;

  cancelled: number;

  running: number;

  pending: number;

  averageDurationMs: number | null;
}

// ==========================================
// CREATE TIME BUCKET EXPRESSION
// ==========================================

export const createAnalyticsTimeBucket = (
  input: AnalyticsOverviewInput,
  dateField = "$createdAt"
) => {

  const {
    granularity,
    timezone,
  } = input.range;

  return {
    $dateTrunc: {

      date: dateField,

      unit: granularity,

      binSize: 1,

      timezone,

      ...(granularity === "week"
        ? {
            startOfWeek: "monday",
          }
        : {}),
    },
  };
};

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
// NORMALIZE EXECUTION TREND POINT
// ==========================================

const normalizeTrendPoint = (
  result: ExecutionTrendAggregationResult
): ExecutionTrendPoint => {

  return {

    timestamp:
      new Date(result._id).toISOString(),

    total:
      result.total,

    completed:
      result.completed,

    failed:
      result.failed,

    cancelled:
      result.cancelled,

    running:
      result.running,

    pending:
      result.pending,

    averageDurationMs:
      normalizeDuration(
        result.averageDurationMs
      ),

    successRate:
      calculateSuccessRate(
        result.completed,
        result.failed
      ),
  };
};

// ==========================================
// ANALYTICS TRENDS SERVICE
// ==========================================

class AnalyticsTrendsService {

  // ========================================
  // CREATE EXECUTION TRENDS PIPELINE
  // ========================================

  private createExecutionTrendsPipeline(
    input: AnalyticsOverviewInput
  ): PipelineStage[] {

    const {
      ownerId,
      workflowId,
      range,
    } = input;

    const timeBucket =
      createAnalyticsTimeBucket(input);

    const measuredDuration =
      createMeasuredDurationExpression();

    return [

      // ====================================
      // OWNER AND DATE RANGE FILTER
      // ====================================

      createAnalyticsMatchFilter(
        ownerId,
        range.start,
        range.end,
        workflowId
      ),

      // ====================================
      // SELECT REQUIRED FIELDS
      // ====================================

      {
        $project: {

          createdAt: 1,

          status: 1,

          durationMs: 1,
        },
      },

      // ====================================
      // GROUP EXECUTIONS BY TIME BUCKET
      // ====================================

      {
        $group: {

          _id: timeBucket,

          total: {
            $sum: 1,
          },

          completed:
            createStatusCountExpression(ExecutionStatus.COMPLETED),

          failed:
            createStatusCountExpression(ExecutionStatus.FAILED),

          cancelled:
            createStatusCountExpression(ExecutionStatus.CANCELLED),

          running:
            createStatusCountExpression(ExecutionStatus.RUNNING),

          pending:
            createStatusCountExpression(ExecutionStatus.PENDING),

          averageDurationMs: {
            $avg: measuredDuration,
          },
        },
      },

      // ====================================
      // CHRONOLOGICAL ORDER
      // ====================================

      {
        $sort: {
          _id: 1,
        },
      },
    ];
  }

  // ========================================
  // GET EXECUTION TIME SERIES
  // ========================================

  async getExecutionTrends(
    input: AnalyticsOverviewInput
  ): Promise<ExecutionTrendPoint[]> {

    const pipeline =
      this.createExecutionTrendsPipeline(
        input
      );

    const results =
      await ExecutionModel.aggregate<
        ExecutionTrendAggregationResult
      >(pipeline)

        .option({
          maxTimeMS:
            ANALYTICS_QUERY_TIMEOUT_MS,
        })

        .exec();

    return results.map(
      normalizeTrendPoint
    );
  }
}

// ==========================================
// SERVICE INSTANCE
// ==========================================

export const analyticsTrendsService =
  new AnalyticsTrendsService();
