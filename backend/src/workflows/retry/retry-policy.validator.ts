import { z } from "zod";

import {
  RETRY_LIMITS,
  createDefaultRetryPolicy,
} from "./retry.constants.js";

import type {
  RetryPolicy,
} from "./retry.types.js";

// ==========================================
// RETRY STRATEGY SCHEMA
// ==========================================

export const retryStrategySchema = z.enum([
  "fixed",
  "exponential",
]);

// ==========================================
// RETRYABLE ERROR CATEGORY SCHEMA
// ==========================================

export const retryableCategorySchema = z.enum([
  "network",
  "timeout",
  "rate_limit",
  "server_error",
]);

// ==========================================
// RETRY POLICY SCHEMA
// ==========================================

export const retryPolicySchema = z
  .object({

    enabled: z
      .boolean()
      .default(false),

    maxAttempts: z
      .number()
      .int()
      .min(RETRY_LIMITS.MIN_ATTEMPTS)
      .max(RETRY_LIMITS.MAX_ATTEMPTS)
      .default(RETRY_LIMITS.DEFAULT_ATTEMPTS),

    strategy: retryStrategySchema
      .default("exponential"),

    initialDelayMs: z
      .number()
      .int()
      .min(RETRY_LIMITS.MIN_DELAY_MS)
      .max(RETRY_LIMITS.MAX_DELAY_MS)
      .default(
        RETRY_LIMITS.DEFAULT_INITIAL_DELAY_MS
      ),

    maxDelayMs: z
      .number()
      .int()
      .min(RETRY_LIMITS.MIN_DELAY_MS)
      .max(RETRY_LIMITS.MAX_DELAY_MS)
      .default(
        RETRY_LIMITS.DEFAULT_MAX_DELAY_MS
      ),

    backoffMultiplier: z
      .number()
      .min(
        RETRY_LIMITS.MIN_BACKOFF_MULTIPLIER
      )
      .max(
        RETRY_LIMITS.MAX_BACKOFF_MULTIPLIER
      )
      .default(
        RETRY_LIMITS.DEFAULT_BACKOFF_MULTIPLIER
      ),

    jitter: z
      .boolean()
      .default(true),

    retryableCategories: z
      .array(retryableCategorySchema)
      .max(4)
      .default([
        "network",
        "timeout",
        "rate_limit",
        "server_error",
      ]),
  })
  .strict()

  // Maximum delay must not be smaller
  // than the initial delay.

  .refine(
    (policy) =>
      policy.maxDelayMs >=
      policy.initialDelayMs,
    {
      message:
        "Maximum delay must be greater than or equal to initial delay.",

      path: ["maxDelayMs"],
    }
  )

  // An enabled retry policy requires at
  // least two attempts.

  .refine(
    (policy) =>
      !policy.enabled ||
      policy.maxAttempts >= 2,
    {
      message:
        "An enabled retry policy requires at least two attempts.",

      path: ["maxAttempts"],
    }
  )

  // Require at least one retryable category.

  .refine(
    (policy) =>
      !policy.enabled ||
      policy.retryableCategories.length > 0,
    {
      message:
        "Select at least one retryable error category.",

      path: ["retryableCategories"],
    }
  )

  // Prevent duplicate categories.

  .refine(
    (policy) =>
      new Set(
        policy.retryableCategories
      ).size ===
      policy.retryableCategories.length,
    {
      message:
        "Duplicate retry categories are not allowed.",

      path: ["retryableCategories"],
    }
  );

// ==========================================
// VALIDATION RESULT
// ==========================================

export interface RetryPolicyValidationResult {

  valid: boolean;

  policy?: RetryPolicy;

  errors: string[];
}

// ==========================================
// VALIDATE RETRY POLICY
// ==========================================

export const validateRetryPolicy = (
  input: unknown
): RetryPolicyValidationResult => {

  const parsed =
    retryPolicySchema.safeParse(input);

  if (!parsed.success) {

    return {
      valid: false,

      errors: parsed.error.issues.map(
        (issue) => {

          const path =
            issue.path.join(".");

          return path
            ? `${path}: ${issue.message}`
            : issue.message;
        }
      ),
    };
  }

  return {

    valid: true,

    policy: {

      ...parsed.data,

      retryableCategories: [
        ...parsed.data.retryableCategories,
      ],
    },

    errors: [],
  };
};

// ==========================================
// RESOLVE EFFECTIVE RETRY POLICY
// ==========================================

export const resolveRetryPolicy = (
  input?: unknown
): RetryPolicy => {

  // Existing workflows without a retry
  // policy retain their original behaviour.

  if (input === undefined) {

    return createDefaultRetryPolicy();
  }

  const validation =
    validateRetryPolicy(input);

  if (
    !validation.valid ||
    !validation.policy
  ) {

    throw new Error(
      `Invalid retry policy: ${
        validation.errors.join("; ")
      }`
    );
  }

  return validation.policy;
};

// ==========================================
// INFERRED RETRY POLICY INPUT
// ==========================================

export type RetryPolicyInput = z.input<
  typeof retryPolicySchema
>;