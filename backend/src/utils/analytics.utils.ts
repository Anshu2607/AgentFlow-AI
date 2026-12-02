import type {
  AnalyticsQuery,
  AnalyticsPeriod,
  AnalyticsGranularity,
  AnalyticsDateRange,
  AnalyticsMetricComparison,
} from "../types/analytics.types.js";

// ==========================================
// ANALYTICS CONSTANTS
// ==========================================

const HOUR_MS = 60 * 60 * 1000;

const DAY_MS = 24 * HOUR_MS;

export const ANALYTICS_LIMITS = {
  maximumCustomRangeDays: 90,
  maximumWorkflowResults: 20,
  maximumErrorCodes: 15,
  maximumTimeSeriesPoints: 1000,
  defaultPeriod: "7d",
  defaultTimezone: "UTC",
} as const;

const periodDurations: Record<
  Exclude<AnalyticsPeriod, "custom">,
  number
> = {
  "24h": DAY_MS,
  "7d": 7 * DAY_MS,
  "30d": 30 * DAY_MS,
  "90d": 90 * DAY_MS,
};

// ==========================================
// RESOLVED ANALYTICS RANGE
// ==========================================

export interface ResolvedAnalyticsRange {
  start: Date;

  end: Date;

  timezone: string;

  granularity: AnalyticsGranularity;

  dateRange: AnalyticsDateRange;

  previousStart: Date;

  previousEnd: Date;

  previousDateRange: AnalyticsDateRange;
}

// ==========================================
// ANALYTICS VALIDATION ERROR
// ==========================================

export class AnalyticsValidationError
  extends Error {

  readonly statusCode = 400;

  constructor(message: string) {
    super(message);

    this.name = "AnalyticsValidationError";
  }
}

// ==========================================
// VALIDATE TIMEZONE
// ==========================================

export const validateAnalyticsTimezone = (
  value: string
): string => {

  const timezone = value.trim();

  if (!timezone || timezone.length > 100) {
    throw new AnalyticsValidationError(
      "Invalid analytics timezone."
    );
  }

  try {

    const formatter = new Intl.DateTimeFormat(
      "en-US",
      {
        timeZone: timezone,
      }
    );

    return formatter.resolvedOptions().timeZone;

  } catch {

    throw new AnalyticsValidationError(
      "Invalid or unsupported timezone."
    );
  }
};

// ==========================================
// PARSE ISO DATE
// ==========================================

export const parseAnalyticsDate = (
  value: string,
  label: string
): Date => {

  const normalized = value.trim();

  // Accept date-only ISO values as UTC midnight,
  // or timestamps with explicit timezone offsets.

  const dateOnly =
    /^\d{4}-\d{2}-\d{2}$/;

  const timestamp =
    /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?(?:Z|[+-]\d{2}:\d{2})$/;

  if (
    !dateOnly.test(normalized) &&
    !timestamp.test(normalized)
  ) {
    throw new AnalyticsValidationError(
      `${label} must be a valid ISO date or timestamp.`
    );
  }

  // Reject invalid calendar dates that JavaScript
  // might otherwise normalize automatically.

  const calendarPart =
    normalized.slice(0, 10);

  const calendarDate = new Date(
    `${calendarPart}T00:00:00.000Z`
  );

  if (
    Number.isNaN(calendarDate.getTime()) ||
    calendarDate.toISOString().slice(0, 10) !==
      calendarPart
  ) {
    throw new AnalyticsValidationError(
      `${label} contains an invalid calendar date.`
    );
  }

  const date = new Date(normalized);

  if (Number.isNaN(date.getTime())) {
    throw new AnalyticsValidationError(
      `${label} is invalid.`
    );
  }

  return date;
};

// ==========================================
// VALIDATE WORKFLOW ID
// ==========================================

export const validateAnalyticsWorkflowId = (
  workflowId?: string
): string | undefined => {

  if (workflowId === undefined) {
    return undefined;
  }

  const normalized = workflowId.trim();

  if (!/^[a-fA-F0-9]{24}$/.test(normalized)) {

    throw new AnalyticsValidationError(
      "Invalid workflow ID."
    );
  }

  return normalized.toLowerCase();
};

// ==========================================
// DEFAULT GRANULARITY
// ==========================================

export const getDefaultGranularity = (
  durationMs: number
): AnalyticsGranularity => {

  if (durationMs <= DAY_MS) {
    return "hour";
  }

  if (durationMs <= 30 * DAY_MS) {
    return "day";
  }

  return "week";
};

// ==========================================
// VALIDATE GRANULARITY
// ==========================================

export const validateAnalyticsGranularity = (
  granularity: AnalyticsGranularity,
  durationMs: number
): AnalyticsGranularity => {

  const supported: AnalyticsGranularity[] = [
    "hour",
    "day",
    "week",
  ];

  if (!supported.includes(granularity)) {

    throw new AnalyticsValidationError(
      "Granularity must be hour, day or week."
    );
  }

  const approximateUnitMs =
    granularity === "hour"
      ? HOUR_MS
      : granularity === "day"
        ? DAY_MS
        : 7 * DAY_MS;

  // Additional allowance for partial buckets
  // and daylight-saving time transitions.

  const estimatedPoints =
    Math.ceil(
      durationMs / approximateUnitMs
    ) + 3;

  if (
    estimatedPoints >
    ANALYTICS_LIMITS.maximumTimeSeriesPoints
  ) {

    throw new AnalyticsValidationError(
      "Too many analytics data points. Select a larger granularity."
    );
  }

  return granularity;
};

// ==========================================
// CREATE DATE RANGE RESPONSE
// ==========================================

const createDateRange = (
  start: Date,
  end: Date,
  timezone: string,
  granularity: AnalyticsGranularity
): AnalyticsDateRange => {

  return {
    startDate: start.toISOString(),

    endDate: end.toISOString(),

    timezone,

    granularity,
  };
};

// ==========================================
// RESOLVE ANALYTICS DATE RANGE
// ==========================================

export const resolveAnalyticsRange = (
  query: AnalyticsQuery = {},
  now: Date = new Date()
): ResolvedAnalyticsRange => {

  if (Number.isNaN(now.getTime())) {

    throw new AnalyticsValidationError(
      "Invalid analytics reference time."
    );
  }

  const period =
    query.period ??
    (
      query.startDate !== undefined ||
      query.endDate !== undefined
        ? "custom"
        : ANALYTICS_LIMITS.defaultPeriod
    );

  const supportedPeriods: AnalyticsPeriod[] = [
    "24h",
    "7d",
    "30d",
    "90d",
    "custom",
  ];

  if (!supportedPeriods.includes(period)) {

    throw new AnalyticsValidationError(
      "Unsupported analytics period."
    );
  }

  const timezone =
    validateAnalyticsTimezone(
      query.timezone ??
      ANALYTICS_LIMITS.defaultTimezone
    );

  let start: Date;

  let end: Date;

  // ========================================
  // CUSTOM DATE RANGE
  // ========================================

  if (period === "custom") {

    if (!query.startDate || !query.endDate) {

      throw new AnalyticsValidationError(
        "Custom analytics requires startDate and endDate."
      );
    }

    start = parseAnalyticsDate(
      query.startDate,
      "Start date"
    );

    end = parseAnalyticsDate(
      query.endDate,
      "End date"
    );

  } else {

    // ======================================
    // PREDEFINED DATE RANGE
    // ======================================

    if (
      query.startDate !== undefined ||
      query.endDate !== undefined
    ) {

      throw new AnalyticsValidationError(
        "Explicit dates require a custom analytics period."
      );
    }

    end = new Date(now.getTime());

    start = new Date(
      end.getTime() -
      periodDurations[period]
    );
  }

  // ========================================
  // VALIDATE DATE RANGE
  // ========================================

  if (start.getTime() >= end.getTime()) {

    throw new AnalyticsValidationError(
      "Start date must be earlier than end date."
    );
  }

  if (end.getTime() > now.getTime()) {

    throw new AnalyticsValidationError(
      "Analytics end date cannot be in the future."
    );
  }

  const durationMs =
    end.getTime() - start.getTime();

  const maximumDuration =
    ANALYTICS_LIMITS.maximumCustomRangeDays *
    DAY_MS;

  if (durationMs > maximumDuration) {

    throw new AnalyticsValidationError(
      `Analytics date range cannot exceed ${
        ANALYTICS_LIMITS.maximumCustomRangeDays
      } days.`
    );
  }

  // ========================================
  // RESOLVE GRANULARITY
  // ========================================

  const granularity =
    validateAnalyticsGranularity(
      query.granularity ??
      getDefaultGranularity(durationMs),
      durationMs
    );

  // ========================================
  // PREVIOUS PERIOD COMPARISON
  // ========================================

  const previousEnd =
    new Date(start.getTime());

  const previousStart =
    new Date(
      previousEnd.getTime() -
      durationMs
    );

  return {
    start,

    end,

    timezone,

    granularity,

    dateRange: createDateRange(
      start,
      end,
      timezone,
      granularity
    ),

    previousStart,

    previousEnd,

    previousDateRange: createDateRange(
      previousStart,
      previousEnd,
      timezone,
      granularity
    ),
  };
};

// ==========================================
// ROUND NUMERIC VALUE
// ==========================================

export const roundAnalyticsValue = (
  value: number,
  precision = 2
): number => {

  if (!Number.isFinite(value)) {
    return 0;
  }

  const multiplier =
    Math.pow(10, precision);

  const rounded =
    Math.round(value * multiplier) /
    multiplier;

  return Object.is(rounded, -0)
    ? 0
    : rounded;
};

// ==========================================
// CALCULATE PERCENTAGE
// ==========================================

export const calculateAnalyticsPercentage = (
  numerator: number,
  denominator: number,
  precision = 2
): number | null => {

  if (
    !Number.isFinite(numerator) ||
    !Number.isFinite(denominator) ||
    numerator < 0 ||
    denominator <= 0
  ) {
    return null;
  }

  return roundAnalyticsValue(
    (numerator / denominator) * 100,
    precision
  );
};

// ==========================================
// CALCULATE SUCCESS RATE
// ==========================================

export const calculateSuccessRate = (
  completed: number,
  failed: number
): number | null => {

  return calculateAnalyticsPercentage(
    completed,
    completed + failed
  );
};

// ==========================================
// CALCULATE FAILURE RATE
// ==========================================

export const calculateFailureRate = (
  completed: number,
  failed: number
): number | null => {

  return calculateAnalyticsPercentage(
    failed,
    completed + failed
  );
};

// ==========================================
// CALCULATE AVERAGE
// ==========================================

export const calculateAnalyticsAverage = (
  total: number,
  count: number
): number | null => {

  if (
    !Number.isFinite(total) ||
    !Number.isFinite(count) ||
    total < 0 ||
    count <= 0
  ) {
    return null;
  }

  return roundAnalyticsValue(
    total / count
  );
};

// ==========================================
// COMPARE ANALYTICS METRICS
// ==========================================

export const compareAnalyticsMetrics = (
  current: number | null,
  previous: number | null
): AnalyticsMetricComparison => {

  if (
    current === null ||
    previous === null ||
    !Number.isFinite(current) ||
    !Number.isFinite(previous)
  ) {

    return {
      current,

      previous,

      absoluteChange: null,

      percentageChange: null,
    };
  }

  const absoluteChange =
    roundAnalyticsValue(
      current - previous
    );

  const percentageChange =
    previous === 0
      ? current === 0
        ? 0
        : null
      : roundAnalyticsValue(
          (
            (current - previous) /
            Math.abs(previous)
          ) * 100
        );

  return {
    current,

    previous,

    absoluteChange,

    percentageChange,
  };
};