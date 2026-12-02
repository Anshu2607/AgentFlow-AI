import api from "./api";

import type {
  ApiResponse,
} from "../types/workflow.types";

import type {
  AnalyticsQuery,
  AnalyticsDashboardResponse,
} from "../types/analytics.types";

// ==========================================
// CONSTANTS
// ==========================================

const ANALYTICS_REQUEST_TIMEOUT_MS = 60000;

// ==========================================
// NORMALIZE ANALYTICS QUERY PARAMETERS
// ==========================================

const buildAnalyticsParams = (
  query: AnalyticsQuery
): Record<string, string> => {

  const params: Record<string, string> = {};

  if (query.period !== undefined) {
    params.period = query.period;
  }

  if (query.startDate?.trim()) {
    params.startDate =
      query.startDate.trim();
  }

  if (query.endDate?.trim()) {
    params.endDate =
      query.endDate.trim();
  }

  if (query.workflowId?.trim()) {
    params.workflowId =
      query.workflowId.trim();
  }

  if (query.timezone?.trim()) {
    params.timezone =
      query.timezone.trim();
  }

  if (query.granularity !== undefined) {
    params.granularity =
      query.granularity;
  }

  return params;
};

// ==========================================
// ANALYTICS API SERVICE
// ==========================================

export const analyticsService = {

  // ========================================
  // RETRIEVE ANALYTICS DASHBOARD
  // ========================================

  async getDashboard(
    query: AnalyticsQuery = {},
    signal?: AbortSignal
  ): Promise<AnalyticsDashboardResponse> {

    const params =
      buildAnalyticsParams(query);

    const response = await api.get<
      ApiResponse<AnalyticsDashboardResponse>
    >(
      "/analytics/dashboard",
      {
        params,

        timeout:
          ANALYTICS_REQUEST_TIMEOUT_MS,

        ...(signal !== undefined
          ? { signal }
          : {}),
      }
    );

    return response.data.data;
  },
};