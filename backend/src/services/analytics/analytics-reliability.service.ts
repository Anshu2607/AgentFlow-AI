import type {
  PipelineStage,
} from "mongoose";

import ExecutionModel from "../../models/execution.model.js";

import type {
  RetryAnalytics,
  RetryTrendPoint,
  FailureAnalytics,
  FailureCategoryDistribution,
  FailureCodeDistribution,
  HttpFailureDistribution,
} from "../../types/analytics.types.js";

import type {
  RetryErrorCategory,
} from "../../workflows/retry/retry.types.js";

import {
  ANALYTICS_LIMITS,
  calculateAnalyticsPercentage,
  calculateAnalyticsAverage,
} from "../../utils/analytics.utils.js";

import {
  createAnalyticsMatchFilter,
} from "./analytics-overview.service.js";

import type {
  AnalyticsOverviewInput,
} from "./analytics-overview.service.js";

import {
  createAnalyticsTimeBucket,
} from "./analytics-trends.service.js";

import {
  createSafeArrayExpression,
  createNodeRetryCountExpression,
  createRecoveredNodeExpression,
} from "./analytics-performance.service.js";

// ==========================================
// CONSTANTS
// ==========================================

const ANALYTICS_QUERY_TIMEOUT_MS = 15000;

const ERROR_CATEGORIES: RetryErrorCategory[] = [
  "network",
  "timeout",
  "rate_limit",
  "server_error",
  "authentication",
  "authorization",
  "validation",
  "configuration",
  "cancelled",
  "unknown",
];

// ==========================================
// AGGREGATION RESULT TYPES
// ==========================================

interface RetryOverviewAggregation {
  nodesWithRetryMetadata: number;

  retryEnabledNodes: number;

  totalAttempts: number;

  totalRetries: number;

  retriedNodes: number;

  recoveredNodes: number;

  exhaustedNodes: number;

  cancelledAttempts: number;

  failedAttempts: number;

  successfulAttempts: number;

  totalScheduledRetryDelayMs: number;
}

interface RetryTrendAggregation {
  _id: Date;

  totalRetries: number;

  retriedNodes: number;

  recoveredNodes: number;

  exhaustedNodes: number;
}

interface FailureOverviewAggregation {
  totalFailedNodes: number;

  categorizedFailures: number;

  uncategorizedFailures: number;
}

interface CategoryAggregation {
  _id: RetryErrorCategory;

  count: number;
}

interface ErrorCodeAggregation {
  _id: {
    code: string;
    category: RetryErrorCategory;
  };

  count: number;
}

interface HttpStatusAggregation {
  _id: number;

  count: number;
}

interface AttemptCountAggregation {
  count: number;
}

interface ReliabilityFacetResult {
  retryOverview: RetryOverviewAggregation[];

  retryTrends: RetryTrendAggregation[];

  failureOverview: FailureOverviewAggregation[];

  categoryDistribution: CategoryAggregation[];

  attemptFailureDistribution: CategoryAggregation[];

  failedAttemptCount: AttemptCountAggregation[];

  topErrorCodes: ErrorCodeAggregation[];

  httpStatusDistribution: HttpStatusAggregation[];
}

export interface AnalyticsReliabilityResult {
  retryAnalytics: RetryAnalytics;

  retryTrends: RetryTrendPoint[];

  failureAnalytics: FailureAnalytics;
}

// ==========================================
// SAFE NUMERIC EXPRESSION
// ==========================================

const createNonNegativeNumberExpression = (
  field: string
) => {

  return {

    $cond: [

      {
        $and: [

          {
            $isNumber: field,
          },

          {
            $gte: [
              field,
              0,
            ],
          },
        ],
      },

      field,

      0,
    ],
  };
};

// ==========================================
// NODE ATTEMPTS EXPRESSION
// ==========================================

const createNodeAttemptsExpression =
  (nodeField = "$nodeResults") => {

    return createSafeArrayExpression(
      `${nodeField}.attempts`
    );
  };

// ==========================================
// RETRY METADATA DETECTION
// ==========================================

const createHasRetryMetadataExpression =
  (nodeField = "$nodeResults") => {

    return {

      $or: [

        {
          $eq: [

            {
              $type:
                `${nodeField}.retrySummary`,
            },

            "object",
          ],
        },

        {
          $gt: [

            {
              $size:
                createNodeAttemptsExpression(
                  nodeField
                ),
            },

            0,
          ],
        },

        {
          $eq: [

            {
              $type:
                `${nodeField}.errorDetails`,
            },

            "object",
          ],
        },
      ],
    };
  };

// ==========================================
// TOTAL ATTEMPTS EXPRESSION
// ==========================================

const createNodeAttemptCountExpression =
  (nodeField = "$nodeResults") => {

    return {

      $max: [

        0,

        {
          $ifNull: [

            `${nodeField}.retrySummary.totalAttempts`,

            {
              $size:
                createNodeAttemptsExpression(
                  nodeField
                ),
            },
          ],
        },
      ],
    };
  };

// ==========================================
// ATTEMPT STATUS COUNT EXPRESSION
// ==========================================

const createAttemptStatusCountExpression = (
  status: string,
  nodeField = "$nodeResults"
) => {

  return {

    $size: {

      $filter: {

        input:
          createNodeAttemptsExpression(
            nodeField
          ),

        as: "attempt",

        cond: {

          $eq: [

            "$$attempt.status",

            status,
          ],
        },
      },
    },
  };
};

// ==========================================
// RETRY WAITING TIME EXPRESSION
// ==========================================

const createScheduledRetryDelayExpression =
  (nodeField = "$nodeResults") => {

    return {

      $reduce: {

        input:
          createNodeAttemptsExpression(
            nodeField
          ),

        initialValue: 0,

        in: {

          $add: [

            "$$value",

            createNonNegativeNumberExpression(
              "$$this.nextRetryDelayMs"
            ),
          ],
        },
      },
    };
  };

// ==========================================
// RETRIED NODE EXPRESSION
// ==========================================

const createRetriedNodeExpression =
  (nodeField = "$nodeResults") => {

    return {

      $cond: [

        {
          $gt: [

            createNodeRetryCountExpression(
              nodeField
            ),

            0,
          ],
        },

        1,

        0,
      ],
    };
  };

// ==========================================
// EXHAUSTED NODE EXPRESSION
// ==========================================

const createExhaustedNodeExpression =
  (nodeField = "$nodeResults") => {

    return {

      $cond: [

        {
          $eq: [

            `${nodeField}.retrySummary.retriesExhausted`,

            true,
          ],
        },

        1,

        0,
      ],
    };
  };

// ==========================================
// VALID ERROR CATEGORY EXPRESSION
// ==========================================

const createValidCategoryExpression = (
  field: string
) => {

  return {

    $in: [

      {
        $ifNull: [
          field,
          "",
        ],
      },

      ERROR_CATEGORIES,
    ],
  };
};

// ==========================================
// NORMALIZE ERROR CATEGORY EXPRESSION
// ==========================================

const createNormalizedCategoryExpression = (
  field: string
) => {

  return {

    $cond: [

      createValidCategoryExpression(
        field
      ),

      field,

      "unknown",
    ],
  };
};

// ==========================================
// EMPTY RETRY OVERVIEW
// ==========================================

const createEmptyRetryOverview =
  (): RetryOverviewAggregation => {

    return {

      nodesWithRetryMetadata: 0,

      retryEnabledNodes: 0,

      totalAttempts: 0,

      totalRetries: 0,

      retriedNodes: 0,

      recoveredNodes: 0,

      exhaustedNodes: 0,

      cancelledAttempts: 0,

      failedAttempts: 0,

      successfulAttempts: 0,

      totalScheduledRetryDelayMs: 0,
    };
  };

// ==========================================
// NORMALIZE RETRY ANALYTICS
// ==========================================

const normalizeRetryAnalytics = (
  result?: RetryOverviewAggregation
): RetryAnalytics => {

  const data =
    result ??
    createEmptyRetryOverview();

  return {

    ...data,

    recoveryRate:
      calculateAnalyticsPercentage(
        data.recoveredNodes,
        data.retriedNodes
      ),

    exhaustionRate:
      calculateAnalyticsPercentage(
        data.exhaustedNodes,
        data.retryEnabledNodes
      ),

    averageAttemptsPerNode:
      calculateAnalyticsAverage(
        data.totalAttempts,
        data.nodesWithRetryMetadata
      ),
  };
};

// ==========================================
// NORMALIZE RETRY TREND
// ==========================================

const normalizeRetryTrend = (
  result: RetryTrendAggregation
): RetryTrendPoint => {

  return {

    timestamp:
      new Date(result._id).toISOString(),

    totalRetries:
      result.totalRetries,

    retriedNodes:
      result.retriedNodes,

    recoveredNodes:
      result.recoveredNodes,

    exhaustedNodes:
      result.exhaustedNodes,
  };
};

// ==========================================
// NORMALIZE CATEGORY DISTRIBUTION
// ==========================================

const normalizeCategoryDistribution = (
  results: CategoryAggregation[]
): FailureCategoryDistribution[] => {

  const total =
    results.reduce(
      (sum, result) =>
        sum + result.count,
      0
    );

  if (total === 0) {
    return [];
  }

  return results

    .map((result) => ({

      category:
        result._id,

      count:
        result.count,

      percentage:
        calculateAnalyticsPercentage(
          result.count,
          total
        ) ?? 0,
    }))

    .sort(
      (first, second) =>
        second.count - first.count ||
        first.category.localeCompare(
          second.category
        )
    );
};

// ==========================================
// NORMALIZE ERROR CODES
// ==========================================

const normalizeErrorCodes = (
  results: ErrorCodeAggregation[]
): FailureCodeDistribution[] => {

  return results.map(
    (result) => ({

      code:
        result._id.code,

      category:
        result._id.category,

      count:
        result.count,
    })
  );
};

// ==========================================
// NORMALIZE HTTP STATUS DISTRIBUTION
// ==========================================

const normalizeHttpStatuses = (
  results: HttpStatusAggregation[]
): HttpFailureDistribution[] => {

  return results.map(
    (result) => ({

      statusCode:
        result._id,

      count:
        result.count,
    })
  );
};

// ==========================================
// RETRY OVERVIEW FACET
// ==========================================

const createRetryOverviewFacet =
  (): PipelineStage.FacetPipelineStage[] => {

    return [

      {
        $match: {

          $expr:
            createHasRetryMetadataExpression(),
        },
      },

      {
        $group: {

          _id: null,

          nodesWithRetryMetadata: {
            $sum: 1,
          },

          retryEnabledNodes: {

            $sum: {

              $cond: [

                {
                  $eq: [

                    "$nodeResults.retrySummary.enabled",

                    true,
                  ],
                },

                1,

                0,
              ],
            },
          },

          totalAttempts: {

            $sum:
              createNodeAttemptCountExpression(),
          },

          totalRetries: {

            $sum:
              createNodeRetryCountExpression(
                "$nodeResults"
              ),
          },

          retriedNodes: {

            $sum:
              createRetriedNodeExpression(),
          },

          recoveredNodes: {

            $sum:
              createRecoveredNodeExpression(
                "$nodeResults"
              ),
          },

          exhaustedNodes: {

            $sum:
              createExhaustedNodeExpression(),
          },

          cancelledAttempts: {

            $sum:
              createAttemptStatusCountExpression(
                "cancelled"
              ),
          },

          failedAttempts: {

            $sum:
              createAttemptStatusCountExpression(
                "failed"
              ),
          },

          successfulAttempts: {

            $sum:
              createAttemptStatusCountExpression(
                "completed"
              ),
          },

          totalScheduledRetryDelayMs: {

            $sum:
              createScheduledRetryDelayExpression(),
          },
        },
      },
    ];
  };

// ==========================================
// RETRY TRENDS FACET
// ==========================================

const createRetryTrendsFacet = (
  input: AnalyticsOverviewInput
): PipelineStage.FacetPipelineStage[] => {

  return [

    {
      $match: {

        $expr:
          createHasRetryMetadataExpression(),
      },
    },

    {
      $group: {

        _id:
          createAnalyticsTimeBucket(
            input
          ),

        totalRetries: {

          $sum:
            createNodeRetryCountExpression(
              "$nodeResults"
            ),
        },

        retriedNodes: {

          $sum:
            createRetriedNodeExpression(),
        },

        recoveredNodes: {

          $sum:
            createRecoveredNodeExpression(
              "$nodeResults"
            ),
        },

        exhaustedNodes: {

          $sum:
            createExhaustedNodeExpression(),
        },
      },
    },

    {
      $sort: {
        _id: 1,
      },
    },
  ];
};

// ==========================================
// FINAL FAILURE OVERVIEW FACET
// ==========================================

const createFailureOverviewFacet =
  (): PipelineStage.FacetPipelineStage[] => {

    return [

      {
        $match: {

          "nodeResults.status":
            "failed",
        },
      },

      {
        $group: {

          _id: null,

          totalFailedNodes: {
            $sum: 1,
          },

          categorizedFailures: {

            $sum: {

              $cond: [

                createValidCategoryExpression(
                  "$nodeResults.errorDetails.category"
                ),

                1,

                0,
              ],
            },
          },

          uncategorizedFailures: {

            $sum: {

              $cond: [

                createValidCategoryExpression(
                  "$nodeResults.errorDetails.category"
                ),

                0,

                1,
              ],
            },
          },
        },
      },
    ];
  };

// ==========================================
// FINAL FAILURE CATEGORY FACET
// ==========================================

const createFailureCategoriesFacet =
  (): PipelineStage.FacetPipelineStage[] => {

    return [

      {
        $match: {

          "nodeResults.status":
            "failed",
        },
      },

      {
        $group: {

          _id:
            createNormalizedCategoryExpression(
              "$nodeResults.errorDetails.category"
            ),

          count: {
            $sum: 1,
          },
        },
      },

      {
        $sort: {
          count: -1,
          _id: 1,
        },
      },
    ];
  };

// ==========================================
// FAILED ATTEMPT FILTER
// ==========================================

const createFailedAttemptStages =
  (): PipelineStage.FacetPipelineStage[] => {

    return [

      {
        $unwind:
          "$nodeResults.attempts",
      },

      {
        $match: {

          "nodeResults.attempts.status":
            "failed",
        },
      },
    ];
  };

// ==========================================
// ATTEMPT FAILURE CATEGORY FACET
// ==========================================

const createAttemptFailureCategoriesFacet =
  (): PipelineStage.FacetPipelineStage[] => {

    return [

      ...createFailedAttemptStages(),

      {
        $group: {

          _id:
            createNormalizedCategoryExpression(
              "$nodeResults.attempts.error.category"
            ),

          count: {
            $sum: 1,
          },
        },
      },

      {
        $sort: {

          count: -1,

          _id: 1,
        },
      },
    ];
  };

// ==========================================
// FAILED ATTEMPT COUNT FACET
// ==========================================

const createFailedAttemptCountFacet =
  (): PipelineStage.FacetPipelineStage[] => {

    return [

      ...createFailedAttemptStages(),

      {
        $count: "count",
      },
    ];
  };

// ==========================================
// TOP ERROR CODES FACET
// ==========================================

const createTopErrorCodesFacet =
  (): PipelineStage.FacetPipelineStage[] => {

    return [

      {
        $match: {

          "nodeResults.status":
            "failed",

          "nodeResults.errorDetails.code": {

            $type: "string",

            $ne: "",
          },
        },
      },

      {
        $group: {

          _id: {

            code:
              "$nodeResults.errorDetails.code",

            category:
              createNormalizedCategoryExpression(
                "$nodeResults.errorDetails.category"
              ),
          },

          count: {
            $sum: 1,
          },
        },
      },

      {
        $sort: {

          count: -1,

          "_id.code": 1,

          "_id.category": 1,
        },
      },

      {
        $limit:
          ANALYTICS_LIMITS.maximumErrorCodes,
      },
    ];
  };

// ==========================================
// HTTP FAILURE DISTRIBUTION FACET
// ==========================================

const createHttpFailureFacet =
  (): PipelineStage.FacetPipelineStage[] => {

    return [

      ...createFailedAttemptStages(),

      {
        $match: {

          "nodeResults.attempts.error.statusCode": {

            $type: "number",

            $gte: 100,

            $lte: 599,
          },
        },
      },

      {
        $group: {

          _id:
            "$nodeResults.attempts.error.statusCode",

          count: {
            $sum: 1,
          },
        },
      },

      {
        $sort: {

          count: -1,

          _id: 1,
        },
      },
    ];
  };

// ==========================================
// RELIABILITY ANALYTICS SERVICE
// ==========================================

class AnalyticsReliabilityService {

  // ========================================
  // CREATE RELIABILITY PIPELINE
  // ========================================

  private createReliabilityPipeline(
    input: AnalyticsOverviewInput
  ): PipelineStage[] {

    const {
      ownerId,
      workflowId,
      range,
    } = input;

    return [

      // Restrict all analytics to
      // the authenticated owner's records.

      createAnalyticsMatchFilter(

        ownerId,

        range.start,

        range.end,

        workflowId
      ),

      // Select only the fields required
      // for reliability analytics.
      //
      // Raw input, output and error
      // messages are excluded.

      {
        $project: {

          createdAt: 1,

          "nodeResults.status": 1,

          "nodeResults.retrySummary.enabled": 1,

          "nodeResults.retrySummary.totalAttempts": 1,

          "nodeResults.retrySummary.retryCount": 1,

          "nodeResults.retrySummary.retriesExhausted": 1,

          "nodeResults.errorDetails.category": 1,

          "nodeResults.errorDetails.code": 1,

          "nodeResults.errorDetails.statusCode": 1,

          "nodeResults.attempts.attemptNumber": 1,

          "nodeResults.attempts.status": 1,

          "nodeResults.attempts.nextRetryDelayMs": 1,

          "nodeResults.attempts.error.category": 1,

          "nodeResults.attempts.error.code": 1,

          "nodeResults.attempts.error.statusCode": 1,
        },
      },

      // Process node execution records
      // individually.

      {
        $unwind:
          "$nodeResults",
      },

      // Calculate independent reliability
      // metrics from the filtered records.

      {
        $facet: {

          retryOverview:
            createRetryOverviewFacet(),

          retryTrends:
            createRetryTrendsFacet(
              input
            ),

          failureOverview:
            createFailureOverviewFacet(),

          categoryDistribution:
            createFailureCategoriesFacet(),

          attemptFailureDistribution:
            createAttemptFailureCategoriesFacet(),

          failedAttemptCount:
            createFailedAttemptCountFacet(),

          topErrorCodes:
            createTopErrorCodesFacet(),

          httpStatusDistribution:
            createHttpFailureFacet(),
        },
      },
    ];
  }

  // ========================================
  // EMPTY RELIABILITY FACET
  // ========================================

  private createEmptyFacet():
    ReliabilityFacetResult {

    return {

      retryOverview: [],

      retryTrends: [],

      failureOverview: [],

      categoryDistribution: [],

      attemptFailureDistribution: [],

      failedAttemptCount: [],

      topErrorCodes: [],

      httpStatusDistribution: [],
    };
  }

  // ========================================
  // NORMALIZE FAILURE ANALYTICS
  // ========================================

  private normalizeFailureAnalytics(
    facet: ReliabilityFacetResult
  ): FailureAnalytics {

    const overview =
      facet.failureOverview[0];

    return {

      totalFailedNodes:
        overview?.totalFailedNodes ?? 0,

      categorizedFailures:
        overview?.categorizedFailures ?? 0,

      uncategorizedFailures:
        overview?.uncategorizedFailures ?? 0,

      totalFailedAttempts:
        facet.failedAttemptCount[0]?.count ?? 0,

      categoryDistribution:
        normalizeCategoryDistribution(
          facet.categoryDistribution
        ),

      attemptFailureDistribution:
        normalizeCategoryDistribution(
          facet.attemptFailureDistribution
        ),

      topErrorCodes:
        normalizeErrorCodes(
          facet.topErrorCodes
        ),

      httpStatusDistribution:
        normalizeHttpStatuses(
          facet.httpStatusDistribution
        ),
    };
  }

  // ========================================
  // GET COMPLETE RELIABILITY ANALYTICS
  // ========================================

  async getReliabilityAnalytics(
    input: AnalyticsOverviewInput
  ): Promise<AnalyticsReliabilityResult> {

    const pipeline =
      this.createReliabilityPipeline(
        input
      );

    const results =
      await ExecutionModel.aggregate<
        ReliabilityFacetResult
      >(pipeline)

        .option({

          maxTimeMS:
            ANALYTICS_QUERY_TIMEOUT_MS,

          allowDiskUse: true,
        })

        .exec();

    const facet =
      results[0] ??
      this.createEmptyFacet();

    return {

      retryAnalytics:
        normalizeRetryAnalytics(
          facet.retryOverview[0]
        ),

      retryTrends:
        facet.retryTrends.map(
          normalizeRetryTrend
        ),

      failureAnalytics:
        this.normalizeFailureAnalytics(
          facet
        ),
    };
  }
}

// ==========================================
// SERVICE INSTANCE
// ==========================================

export const analyticsReliabilityService =
  new AnalyticsReliabilityService();
