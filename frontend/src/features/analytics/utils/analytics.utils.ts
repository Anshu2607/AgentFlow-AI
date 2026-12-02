import type {
  AnalyticsPeriod,
  AnalyticsGranularity,
  AnalyticsMetricComparison,
  ExecutionTrendPoint,
  RetryTrendPoint,
} from "../../../types/analytics.types";

import type {
  ExecutionStatus,
  ExecutionTrigger,
} from "../../../types/execution.types";

import type {
  RetryErrorCategory,
} from "../../../types/retry.types";

// ==========================================
// ANALYTICS PERIOD LABELS
// ==========================================

export const ANALYTICS_PERIODS: {
  value: AnalyticsPeriod;
  label: string;
}[] = [
  { value: "24h", label: "Last 24 Hours" },
  { value: "7d", label: "Last 7 Days" },
  { value: "30d", label: "Last 30 Days" },
  { value: "90d", label: "Last 90 Days" },
  { value: "custom", label: "Custom Range" },
];

// ==========================================
// GRANULARITY OPTIONS
// ==========================================

export const ANALYTICS_GRANULARITIES: {
  value: AnalyticsGranularity | "auto";
  label: string;
}[] = [
  { value: "auto", label: "Automatic" },
  { value: "hour", label: "Hourly" },
  { value: "day", label: "Daily" },
  { value: "week", label: "Weekly" },
];

// ==========================================
// EXECUTION STATUS COLORS
// ==========================================

export const EXECUTION_STATUS_COLORS: Record<
  ExecutionStatus,
  string
> = {
  completed: "#10b981",
  failed: "#ef4444",
  running: "#3b82f6",
  pending: "#f59e0b",
  cancelled: "#71717a",
};

export const EXECUTION_STATUS_LABELS: Record<
  ExecutionStatus,
  string
> = {
  completed: "Completed",
  failed: "Failed",
  running: "Running",
  pending: "Pending",
  cancelled: "Cancelled",
};

// ==========================================
// EXECUTION TRIGGER CONFIGURATION
// ==========================================

export const EXECUTION_TRIGGER_COLORS: Record<
  ExecutionTrigger,
  string
> = {
  manual: "#8b5cf6",
  schedule: "#3b82f6",
  webhook: "#14b8a6",
};

export const EXECUTION_TRIGGER_LABELS: Record<
  ExecutionTrigger,
  string
> = {
  manual: "Manual",
  schedule: "Scheduled",
  webhook: "Webhook",
};

// ==========================================
// ERROR CATEGORY CONFIGURATION
// ==========================================

export const ERROR_CATEGORY_LABELS: Record<
  RetryErrorCategory,
  string
> = {
  network: "Network Failure",
  timeout: "Request Timeout",
  rate_limit: "Rate Limit",
  server_error: "Server Error",
  authentication: "Authentication Failure",
  authorization: "Authorization Failure",
  validation: "Validation Error",
  configuration: "Configuration Error",
  cancelled: "Cancelled",
  unknown: "Unknown Error",
};

export const ERROR_CATEGORY_COLORS: Record<
  RetryErrorCategory,
  string
> = {
  network: "#ef4444",
  timeout: "#f97316",
  rate_limit: "#f59e0b",
  server_error: "#ec4899",
  authentication: "#8b5cf6",
  authorization: "#6366f1",
  validation: "#06b6d4",
  configuration: "#3b82f6",
  cancelled: "#71717a",
  unknown: "#a1a1aa",
};

// ==========================================
// NODE TYPE LABELS
// ==========================================

const NODE_TYPE_LABELS: Record<string, string> = {
  manual_trigger: "Manual Trigger",
  schedule_trigger: "Schedule Trigger",
  webhook_trigger: "Webhook Trigger",
  http_request: "HTTP Request",
  ai_agent: "AI Agent",
  condition: "Condition",
  transform: "Transform",
  delay: "Delay",
  output: "Output",
  email: "Email",
  slack: "Slack",
  unknown: "Unknown Node",
};

// ==========================================
// SHARED CHART COLORS
// ==========================================

export const ANALYTICS_CHART_COLORS = {
  primary: "#8b5cf6",
  completed: "#10b981",
  failed: "#ef4444",
  running: "#3b82f6",
  pending: "#f59e0b",
  cancelled: "#71717a",
  duration: "#38bdf8",
  retries: "#a78bfa",
  recovered: "#34d399",
  exhausted: "#f87171",
  grid: "#27272a",
  axis: "#71717a",
  tooltipBackground: "#18181b",
  tooltipBorder: "#3f3f46",
  tooltipText: "#e4e4e7",
} as const;

// ==========================================
// VALID NUMERIC VALUE
// ==========================================

const isValidNumber = (
  value: unknown
): value is number => {
  return (
    typeof value === "number" &&
    Number.isFinite(value)
  );
};

// ==========================================
// FORMAT NUMBERS
// ==========================================

export const formatAnalyticsNumber = (
  value?: number | null,
  maximumFractionDigits = 0
): string => {

  if (!isValidNumber(value)) {
    return "—";
  }

  return new Intl.NumberFormat(
    "en-US",
    {
      maximumFractionDigits,
    }
  ).format(value);
};

// ==========================================
// FORMAT COMPACT NUMBERS
// ==========================================

export const formatCompactNumber = (
  value?: number | null
): string => {

  if (!isValidNumber(value)) {
    return "—";
  }

  return new Intl.NumberFormat(
    "en-US",
    {
      notation: "compact",
      compactDisplay: "short",
      maximumFractionDigits: 1,
    }
  ).format(value);
};

// ==========================================
// FORMAT PERCENTAGES
// ==========================================

export const formatAnalyticsPercentage = (
  value?: number | null,
  precision = 1
): string => {

  if (!isValidNumber(value)) {
    return "—";
  }

  return `${value.toFixed(precision)}%`;
};

// ==========================================
// FORMAT EXECUTION DURATION
// ==========================================

export const formatAnalyticsDuration = (
  durationMs?: number | null
): string => {

  if (
    !isValidNumber(durationMs) ||
    durationMs < 0
  ) {
    return "—";
  }

  if (durationMs < 1000) {
    return `${Math.round(durationMs)} ms`;
  }

  if (durationMs < 60000) {
    return `${Number(
      (durationMs / 1000).toFixed(2)
    )} s`;
  }

  const totalSeconds =
    Math.round(durationMs / 1000);

  const hours =
    Math.floor(totalSeconds / 3600);

  const minutes =
    Math.floor(
      (totalSeconds % 3600) / 60
    );

  const seconds =
    totalSeconds % 60;

  if (hours > 0) {
    return `${hours}h ${minutes}m ${seconds}s`;
  }

  return `${minutes}m ${seconds}s`;
};

// ==========================================
// FORMAT NODE TYPE
// ==========================================

export const formatNodeType = (
  nodeType: string
): string => {

  return (
    NODE_TYPE_LABELS[nodeType] ??
    nodeType
      .replace(/_/g, " ")
      .replace(
        /\b\w/g,
        (letter) => letter.toUpperCase()
      )
  );
};

// ==========================================
// FORMAT ERROR CATEGORY
// ==========================================

export const formatErrorCategory = (
  category: RetryErrorCategory
): string => {

  return (
    ERROR_CATEGORY_LABELS[category] ??
    "Unknown Error"
  );
};

// ==========================================
// FORMAT ANALYTICS DATE
// ==========================================

export const formatAnalyticsDate = (
  value?: string | null,
  timezone = "UTC"
): string => {

  if (!value) {
    return "—";
  }

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "—";
  }

  const options: Intl.DateTimeFormatOptions = {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: timezone,
  };

  try {

    return new Intl.DateTimeFormat(
      "en-GB",
      options
    ).format(date);

  } catch {

    return new Intl.DateTimeFormat(
      "en-GB",
      {
        ...options,
        timeZone: "UTC",
      }
    ).format(date);
  }
};

// ==========================================
// FORMAT CHART BUCKET LABEL
// ==========================================

export const formatChartTimestamp = (
  timestamp: string,
  granularity: AnalyticsGranularity,
  timezone = "UTC"
): string => {

  const date = new Date(timestamp);

  if (Number.isNaN(date.getTime())) {
    return "—";
  }

  const options: Intl.DateTimeFormatOptions =
    granularity === "hour"
      ? {
          day: "numeric",
          month: "short",
          hour: "2-digit",
          minute: "2-digit",
          hour12: false,
          timeZone: timezone,
        }
      : {
          day: "numeric",
          month: "short",
          timeZone: timezone,
        };

  let formatted: string;

  try {

    formatted =
      new Intl.DateTimeFormat(
        "en-GB",
        options
      ).format(date);

  } catch {

    formatted =
      new Intl.DateTimeFormat(
        "en-GB",
        {
          ...options,
          timeZone: "UTC",
        }
      ).format(date);
  }

  return granularity === "week"
    ? `Week of ${formatted}`
    : formatted;
};

// ==========================================
// METRIC COMPARISON PRESENTATION
// ==========================================

export type MetricTrendDirection =
  | "up"
  | "down"
  | "flat"
  | "unavailable";

export type MetricTrendTone =
  | "positive"
  | "negative"
  | "neutral";

export interface MetricTrend {
  direction: MetricTrendDirection;
  tone: MetricTrendTone;
  label: string;
}

interface MetricTrendOptions {
  higherIsBetter?: boolean;
  usePercentagePoints?: boolean;
  neutral?: boolean;
}

// ==========================================
// FORMAT METRIC COMPARISON
// ==========================================

export const formatMetricComparison = (
  comparison?: AnalyticsMetricComparison,
  options: MetricTrendOptions = {}
): MetricTrend => {

  if (
    !comparison ||
    !isValidNumber(
      comparison.absoluteChange
    )
  ) {

    return {
      direction: "unavailable",
      tone: "neutral",
      label: "No comparison available",
    };
  }

  const higherIsBetter =
    options.higherIsBetter ?? true;

  const change =
    options.usePercentagePoints
      ? comparison.absoluteChange
      : comparison.percentageChange;

  const direction: MetricTrendDirection =
    comparison.absoluteChange > 0
      ? "up"
      : comparison.absoluteChange < 0
        ? "down"
        : "flat";

  const tone: MetricTrendTone =
    options.neutral ||
    direction === "flat"
      ? "neutral"
      : (
          direction === "up" &&
          higherIsBetter
        ) ||
        (
          direction === "down" &&
          !higherIsBetter
        )
        ? "positive"
        : "negative";

  if (!isValidNumber(change)) {

    return {
      direction,
      tone,
      label:
        comparison.previous === 0 &&
        comparison.current !== null &&
        comparison.current > 0
          ? "New activity"
          : "No comparison available",
    };
  }

  const sign =
    change > 0 ? "+" : "";

  const unit =
    options.usePercentagePoints
      ? " pp"
      : "%";

  return {
    direction,
    tone,
    label: `${sign}${change.toFixed(1)}${unit}`,
  };
};

// ==========================================
// EXECUTION CHART DATA
// ==========================================

export interface ExecutionChartPoint {
  timestamp: string;
  label: string;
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
// PREPARE EXECUTION CHART DATA
// ==========================================

export const prepareExecutionChartData = (
  points: ExecutionTrendPoint[],
  granularity: AnalyticsGranularity,
  timezone = "UTC"
): ExecutionChartPoint[] => {

  return [...points]

    .sort(
      (first, second) =>
        new Date(first.timestamp).getTime() -
        new Date(second.timestamp).getTime()
    )

    .map((point) => ({

      ...point,

      label: formatChartTimestamp(
        point.timestamp,
        granularity,
        timezone
      ),
    }));
};

// ==========================================
// RETRY CHART DATA
// ==========================================

export interface RetryChartPoint {
  timestamp: string;
  label: string;
  totalRetries: number;
  retriedNodes: number;
  recoveredNodes: number;
  exhaustedNodes: number;
  recoveryRate: number | null;
}

// ==========================================
// PREPARE RETRY CHART DATA
// ==========================================

export const prepareRetryChartData = (
  points: RetryTrendPoint[],
  granularity: AnalyticsGranularity,
  timezone = "UTC"
): RetryChartPoint[] => {

  return [...points]

    .sort(
      (first, second) =>
        new Date(first.timestamp).getTime() -
        new Date(second.timestamp).getTime()
    )

    .map((point) => ({

      ...point,

      label: formatChartTimestamp(
        point.timestamp,
        granularity,
        timezone
      ),

      recoveryRate:
        point.retriedNodes > 0
          ? Number(
              (
                (
                  point.recoveredNodes /
                  point.retriedNodes
                ) * 100
              ).toFixed(2)
            )
          : null,
    }));
};

// ==========================================
// GET BROWSER TIMEZONE
// ==========================================

export const getAnalyticsBrowserTimezone =
  (): string => {

    try {

      return (
        Intl.DateTimeFormat()
          .resolvedOptions()
          .timeZone || "UTC"
      );

    } catch {

      return "UTC";
    }
  };

// ==========================================
// FORMAT DATE INPUT AS UTC DATE
// ==========================================

export const formatDateInputValue = (
  date: Date
): string => {

  if (Number.isNaN(date.getTime())) {
    return "";
  }

  return date.toISOString().slice(0, 10);
};

// ==========================================
// DEFAULT CUSTOM DATE RANGE
// ==========================================

export const createDefaultCustomDateRange =
  (): {
    startDate: string;
    endDate: string;
  } => {

    const end = new Date();

    const start = new Date(
      end.getTime() -
      7 * 24 * 60 * 60 * 1000
    );

    return {

      startDate:
        formatDateInputValue(start),

      endDate:
        formatDateInputValue(end),
    };
  };