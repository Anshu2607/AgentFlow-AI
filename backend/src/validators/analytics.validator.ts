import { z } from "zod";

import type {
  AnalyticsQuery,
} from "../types/analytics.types.js";

import {
  AnalyticsValidationError,
  resolveAnalyticsRange,
  validateAnalyticsWorkflowId,
} from "../utils/analytics.utils.js";

// ==========================================
// ANALYTICS PERIOD SCHEMA
// ==========================================

export const analyticsPeriodSchema = z.enum([
  "24h",
  "7d",
  "30d",
  "90d",
  "custom",
]);

// ==========================================
// ANALYTICS GRANULARITY SCHEMA
// ==========================================

export const analyticsGranularitySchema = z.enum([
  "hour",
  "day",
  "week",
]);

// ==========================================
// WORKFLOW ID SCHEMA
// ==========================================

const workflowIdSchema = z
  .string()
  .trim()
  .regex(
    /^[a-fA-F0-9]{24}$/,
    "Workflow ID must be a valid MongoDB ObjectId."
  )
  .transform(
    (value) => value.toLowerCase()
  );

// ==========================================
// DATE INPUT SCHEMA
// ==========================================

const analyticsDateSchema = z
  .string()
  .trim()
  .min(
    1,
    "Date cannot be empty."
  )
  .max(
    40,
    "Date value is too long."
  );

// ==========================================
// TIMEZONE SCHEMA
// ==========================================

const analyticsTimezoneSchema = z
  .string()
  .trim()
  .min(
    1,
    "Timezone cannot be empty."
  )
  .max(
    100,
    "Timezone is too long."
  );

// ==========================================
// ANALYTICS QUERY SCHEMA
// ==========================================

export const analyticsQuerySchema = z
  .object({

    period:
      analyticsPeriodSchema.optional(),

    startDate:
      analyticsDateSchema.optional(),

    endDate:
      analyticsDateSchema.optional(),

    workflowId:
      workflowIdSchema.optional(),

    timezone:
      analyticsTimezoneSchema.optional(),

    granularity:
      analyticsGranularitySchema.optional(),

  })

  // Reject unsupported query parameters.

  .strict()

  // Validate dependent query parameters.

  .superRefine((query, context) => {

    const hasStartDate =
      query.startDate !== undefined;

    const hasEndDate =
      query.endDate !== undefined;

    const hasExplicitDates =
      hasStartDate || hasEndDate;

    const isCustomPeriod =
      query.period === "custom" ||
      (
        query.period === undefined &&
        hasExplicitDates
      );

    // ======================================
    // CUSTOM DATE RANGE VALIDATION
    // ======================================

    if (isCustomPeriod) {

      if (!hasStartDate) {

        context.addIssue({

          code: "custom",

          path: ["startDate"],

          message:
            "Start date is required for custom analytics.",
        });
      }

      if (!hasEndDate) {

        context.addIssue({

          code: "custom",

          path: ["endDate"],

          message:
            "End date is required for custom analytics.",
        });
      }
    }

    // ======================================
    // PREDEFINED PERIOD VALIDATION
    // ======================================

    if (
      query.period !== undefined &&
      query.period !== "custom" &&
      hasExplicitDates
    ) {

      context.addIssue({

        code: "custom",

        path: ["period"],

        message:
          "Explicit dates can only be used with a custom analytics period.",
      });
    }
  });

// ==========================================
// NORMALIZE ANALYTICS QUERY
// ==========================================

export const validateAnalyticsQuery = (
  input: unknown
): AnalyticsQuery => {

  const result =
    analyticsQuerySchema.safeParse(input);

  // ========================================
  // HANDLE INVALID QUERY PARAMETERS
  // ========================================

  if (!result.success) {

    const messages =
      result.error.issues.map(
        (issue) => {

          const field =
            issue.path.join(".");

          return field
            ? `${field}: ${issue.message}`
            : issue.message;
        }
      );

    throw new AnalyticsValidationError(
      messages.join("; ")
    );
  }

  const data = result.data;

  // ========================================
  // BUILD NORMALIZED QUERY
  // ========================================

  const query: AnalyticsQuery = {

    ...(data.period !== undefined
      ? {
          period: data.period,
        }
      : {}),

    ...(data.startDate !== undefined
      ? {
          startDate: data.startDate,
        }
      : {}),

    ...(data.endDate !== undefined
      ? {
          endDate: data.endDate,
        }
      : {}),

    ...(data.workflowId !== undefined
      ? {
          workflowId: data.workflowId,
        }
      : {}),

    ...(data.timezone !== undefined
      ? {
          timezone: data.timezone,
        }
      : {}),

    ...(data.granularity !== undefined
      ? {
          granularity: data.granularity,
        }
      : {}),
  };

  // ========================================
  // VALIDATE WORKFLOW ID
  // ========================================

  validateAnalyticsWorkflowId(
    query.workflowId
  );

  // ========================================
  // SEMANTIC DATE RANGE VALIDATION
  // ========================================

  // Reuse the existing analytics utilities
  // to validate:
  //
  // - ISO date format
  // - Calendar dates
  // - Future dates
  // - Maximum 90-day range
  // - Start and end date ordering
  // - Supported timezone
  // - Maximum time-series points
  // - Granularity compatibility

  resolveAnalyticsRange(query);

  return query;
};