import type {
  AnalyticsQuery,
  AnalyticsDashboardResponse,
  RetryTrendPoint,
} from "../types/analytics.types.js";

import {
  resolveAnalyticsRange,
  validateAnalyticsWorkflowId,
  AnalyticsValidationError,
} from "../utils/analytics.utils.js";

import {
  analyticsOverviewService,
} from "./analytics/analytics-overview.service.js";

import type {
  AnalyticsOverviewInput,
} from "./analytics/analytics-overview.service.js";

import {
  analyticsTrendsService,
} from "./analytics/analytics-trends.service.js";

import {
  analyticsPerformanceService,
} from "./analytics/analytics-performance.service.js";

import {
  analyticsReliabilityService,
} from "./analytics/analytics-reliability.service.js";

// ==========================================
// ANALYTICS SERVICE
// ==========================================

class AnalyticsService {

  // ========================================
  // VALIDATE OWNER
  // ========================================

  private validateOwnerId(
    ownerId: string
  ): string {

    if (
      typeof ownerId !== "string" ||
      !/^[a-fA-F0-9]{24}$/.test(ownerId)
    ) {

      throw new AnalyticsValidationError(
        "Invalid analytics owner ID."
      );
    }

    return ownerId.toLowerCase();
  }

  // ========================================
  // CREATE AGGREGATION INPUT
  // ========================================

  private createAnalyticsInput(
    ownerId: string,
    query: AnalyticsQuery,
    now: Date
  ): AnalyticsOverviewInput {

    const validatedOwnerId =
      this.validateOwnerId(ownerId);

    const workflowId =
      validateAnalyticsWorkflowId(
        query.workflowId
      );

    const range =
      resolveAnalyticsRange(
        query,
        now
      );

    return {

      ownerId: validatedOwnerId,

      range,

      ...(workflowId !== undefined
        ? { workflowId }
        : {}),
    };
  }

  // ========================================
  // ALIGN RETRY TREND POINTS
  // ========================================

  private alignRetryTrends(
    executionTimestamps: string[],
    retryTrends: RetryTrendPoint[]
  ): RetryTrendPoint[] {

    const retryMap = new Map(
      retryTrends.map(
        (point) => [
          point.timestamp,
          point,
        ]
      )
    );

    const timestamps = Array.from(
      new Set([
        ...executionTimestamps,

        ...retryTrends.map(
          (point) => point.timestamp
        ),
      ])
    ).sort(
      (first, second) =>
        new Date(first).getTime() -
        new Date(second).getTime()
    );

    return timestamps.map(
      (timestamp) => {

        const existing =
          retryMap.get(timestamp);

        if (existing) {
          return existing;
        }

        return {

          timestamp,

          totalRetries: 0,

          retriedNodes: 0,

          recoveredNodes: 0,

          exhaustedNodes: 0,
        };
      }
    );
  }

  // ========================================
  // GET COMPLETE ANALYTICS DASHBOARD
  // ========================================

  async getDashboard(
    ownerId: string,
    query: AnalyticsQuery = {}
  ): Promise<AnalyticsDashboardResponse> {

    // Capture one reference timestamp so
    // all analytics services use identical
    // current and previous date ranges.

    const now = new Date();

    const input =
      this.createAnalyticsInput(
        ownerId,
        query,
        now
      );

    // ======================================
    // EXECUTION OVERVIEW AND TRENDS
    // ======================================

    const [
      overviewResult,
      executionTrends,
    ] = await Promise.all([

      analyticsOverviewService.getOverview(
        input
      ),

      analyticsTrendsService.getExecutionTrends(
        input
      ),
    ]);

    // ======================================
    // WORKFLOW AND NODE PERFORMANCE
    // ======================================

    const [
      workflowPerformance,
      nodePerformance,
    ] = await Promise.all([

      analyticsPerformanceService.getWorkflowPerformance(
        input
      ),

      analyticsPerformanceService.getNodePerformance(
        input
      ),
    ]);

    // ======================================
    // RETRY AND FAILURE ANALYTICS
    // ======================================

    const reliabilityResult =
      await analyticsReliabilityService.getReliabilityAnalytics(
        input
      );

    // ======================================
    // ALIGN RETRY AND EXECUTION CHART DATA
    // ======================================

    const retryTrends =
      this.alignRetryTrends(

        executionTrends.map(
          (point) => point.timestamp
        ),

        reliabilityResult.retryTrends
      );

    // ======================================
    // BUILD COMPLETE DASHBOARD RESPONSE
    // ======================================

    return {

      generatedAt:
        new Date().toISOString(),

      dateRange:
        input.range.dateRange,

      previousDateRange:
        input.range.previousDateRange,

      ...(input.workflowId !== undefined
        ? {
            workflowId:
              input.workflowId,
          }
        : {}),

      overview:
        overviewResult.overview,

      comparison:
        overviewResult.comparison,

      executionTrends,

      statusDistribution:
        overviewResult.statusDistribution,

      triggerDistribution:
        overviewResult.triggerDistribution,

      workflowPerformance,

      nodePerformance,

      retryAnalytics:
        reliabilityResult.retryAnalytics,

      retryTrends,

      failureAnalytics:
        reliabilityResult.failureAnalytics,
    };
  }
}

// ==========================================
// SERVICE INSTANCE
// ==========================================

export const analyticsService =
  new AnalyticsService();