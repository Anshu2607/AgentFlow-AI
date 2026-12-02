import type {
  ExecutionStatus,
  ExecutionTrigger,
} from "./execution.types.js";

import type {
  RetryErrorCategory,
} from "../workflows/retry/retry.types.js";

// ==========================================
// ANALYTICS DATE RANGE
// ==========================================

export type AnalyticsPeriod =
  | "24h"
  | "7d"
  | "30d"
  | "90d"
  | "custom";

export type AnalyticsGranularity =
  | "hour"
  | "day"
  | "week";

export interface AnalyticsDateRange {
  startDate: string;
  endDate: string;
  timezone: string;
  granularity: AnalyticsGranularity;
}

// ==========================================
// ANALYTICS QUERY
// ==========================================

export interface AnalyticsQuery {
  period?: AnalyticsPeriod;
  startDate?: string;
  endDate?: string;
  workflowId?: string;
  timezone?: string;
  granularity?: AnalyticsGranularity;
}

// ==========================================
// EXECUTION OVERVIEW
// ==========================================

export interface ExecutionOverview {
  totalExecutions: number;

  completedExecutions: number;

  failedExecutions: number;

  runningExecutions: number;

  pendingExecutions: number;

  cancelledExecutions: number;

  successRate: number | null;

  failureRate: number | null;

  averageDurationMs: number | null;

  minimumDurationMs: number | null;

  maximumDurationMs: number | null;
}

// ==========================================
// PERIOD COMPARISON
// ==========================================

export interface AnalyticsMetricComparison {
  current: number | null;

  previous: number | null;

  absoluteChange: number | null;

  percentageChange: number | null;
}

export interface AnalyticsComparison {
  totalExecutions: AnalyticsMetricComparison;

  completedExecutions: AnalyticsMetricComparison;

  failedExecutions: AnalyticsMetricComparison;

  successRate: AnalyticsMetricComparison;

  averageDurationMs: AnalyticsMetricComparison;
}

// ==========================================
// EXECUTION TIME SERIES
// ==========================================

export interface ExecutionTrendPoint {
  timestamp: string;

  total: number;

  completed: number;

  failed: number;

  cancelled: number;

  running: number;

  pending: number;

  averageDurationMs: number | null;

  successRate: number | null;
}

// ==========================================
// EXECUTION STATUS DISTRIBUTION
// ==========================================

export interface ExecutionStatusDistribution {
  status: ExecutionStatus;

  count: number;

  percentage: number;
}

// ==========================================
// EXECUTION TRIGGER DISTRIBUTION
// ==========================================

export interface ExecutionTriggerDistribution {
  trigger: ExecutionTrigger;

  count: number;

  percentage: number;
}

// ==========================================
// WORKFLOW PERFORMANCE
// ==========================================

export interface WorkflowPerformance {
  workflowId: string;

  workflowName: string;

  totalExecutions: number;

  completedExecutions: number;

  failedExecutions: number;

  cancelledExecutions: number;

  successRate: number | null;

  averageDurationMs: number | null;

  minimumDurationMs: number | null;

  maximumDurationMs: number | null;

  totalRetries: number;

  recoveredNodes: number;

  lastExecutionAt: string;
}

// ==========================================
// NODE EXECUTION PERFORMANCE
// ==========================================

export interface NodePerformance {
  nodeType: string;

  totalExecutions: number;

  completedExecutions: number;

  failedExecutions: number;

  skippedExecutions: number;

  averageDurationMs: number | null;

  successRate: number | null;

  totalRetries: number;
}

// ==========================================
// RETRY ANALYTICS
// ==========================================

export interface RetryAnalytics {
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

  recoveryRate: number | null;

  exhaustionRate: number | null;

  averageAttemptsPerNode: number | null;

  totalScheduledRetryDelayMs: number;
}

// ==========================================
// RETRY TIME SERIES
// ==========================================

export interface RetryTrendPoint {
  timestamp: string;

  totalRetries: number;

  retriedNodes: number;

  recoveredNodes: number;

  exhaustedNodes: number;
}

// ==========================================
// FAILURE CATEGORY DISTRIBUTION
// ==========================================

export interface FailureCategoryDistribution {
  category: RetryErrorCategory;

  count: number;

  percentage: number;
}

// ==========================================
// FAILURE ERROR CODE DISTRIBUTION
// ==========================================

export interface FailureCodeDistribution {
  code: string;

  category: RetryErrorCategory;

  count: number;
}

// ==========================================
// HTTP FAILURE DISTRIBUTION
// ==========================================

export interface HttpFailureDistribution {
  statusCode: number;

  count: number;
}

// ==========================================
// FAILURE ANALYTICS
// ==========================================

export interface FailureAnalytics {
  totalFailedNodes: number;

  categorizedFailures: number;

  uncategorizedFailures: number;

  totalFailedAttempts: number;

  categoryDistribution: FailureCategoryDistribution[];

  attemptFailureDistribution: FailureCategoryDistribution[];

  topErrorCodes: FailureCodeDistribution[];

  httpStatusDistribution: HttpFailureDistribution[];
}

// ==========================================
// COMPLETE ANALYTICS DASHBOARD RESPONSE
// ==========================================

export interface AnalyticsDashboardResponse {
  generatedAt: string;

  dateRange: AnalyticsDateRange;

  previousDateRange: AnalyticsDateRange;

  workflowId?: string;

  overview: ExecutionOverview;

  comparison: AnalyticsComparison;

  executionTrends: ExecutionTrendPoint[];

  statusDistribution: ExecutionStatusDistribution[];

  triggerDistribution: ExecutionTriggerDistribution[];

  workflowPerformance: WorkflowPerformance[];

  nodePerformance: NodePerformance[];

  retryAnalytics: RetryAnalytics;

  retryTrends: RetryTrendPoint[];

  failureAnalytics: FailureAnalytics;
}