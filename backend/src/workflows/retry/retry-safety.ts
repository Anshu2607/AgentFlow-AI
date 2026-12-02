import type {
  RetryOperationSafety,
  RetryErrorClassification,
} from "./retry.types.js";

// ==========================================
// RETRY SAFETY RESULT
// ==========================================

export interface RetrySafetyDecision {

  allowed: boolean;

  reason: string;
}

// ==========================================
// PURE OR READ-ONLY NODE TYPES
// ==========================================

const safeNodeTypes = new Set([

  "manual_trigger",

  "schedule_trigger",

  "webhook_trigger",

  "condition",

  "transform",

  "delay",

  "output",
]);

// ==========================================
// EXTERNAL SIDE-EFFECT NODE TYPES
// ==========================================

const nonIdempotentNodeTypes = new Set([

  "email",

  "slack",
]);

// ==========================================
// READ-ONLY HTTP METHODS
// ==========================================

const safeHttpMethods = new Set([

  "GET",

  "HEAD",

  "OPTIONS",
]);

// ==========================================
// DETERMINE OPERATION SAFETY
// ==========================================

export const determineOperationSafety = (
  nodeType: string,
  config: Record<string, unknown> = {}
): RetryOperationSafety => {

  // Internal workflow operations.

  if (
    safeNodeTypes.has(nodeType)
  ) {

    return "read_only";
  }

  // Email and Slack delivery may cause
  // duplicate external messages.

  if (
    nonIdempotentNodeTypes.has(nodeType)
  ) {

    return "non_idempotent";
  }

  // HTTP request safety depends on
  // the configured HTTP method.

  if (nodeType === "http_request") {

    const method =
      typeof config.method === "string"
        ? config.method
            .trim()
            .toUpperCase()
        : "GET";

    if (
      safeHttpMethods.has(method)
    ) {

      return "read_only";
    }

    // Even PUT and DELETE are treated
    // conservatively because an external
    // API may have additional side effects.

    return "non_idempotent";
  }

  // AI calls can consume additional tokens
  // or provider quota. Do not assume that
  // repeating them is harmless.

  if (nodeType === "ai_agent") {

    return "unknown";
  }

  // Generic integrations and unsupported
  // node types require explicit safety rules.

  return "unknown";
};

// ==========================================
// CHECK WHETHER A RETRY IS SAFE
// ==========================================

export const evaluateRetrySafety = (
  safety: RetryOperationSafety,
  error: RetryErrorClassification
): RetrySafetyDecision => {

  // Permanent errors must never be retried.

  if (!error.retryable) {

    return {
      allowed: false,

      reason:
        "The failure is not retryable.",
    };
  }

  // Cancelled operations must not restart.

  if (
    error.category === "cancelled"
  ) {

    return {
      allowed: false,

      reason:
        "Cancelled operations cannot be retried.",
    };
  }

  // Read-only operations can be retried
  // when the failure is temporary.

  if (safety === "read_only") {

    return {
      allowed: true,

      reason:
        "The operation is classified as read-only.",
    };
  }

  // Explicitly verified idempotent operations
  // may be repeated without duplicating
  // the intended external effect.

  if (safety === "idempotent") {

    return {
      allowed: true,

      reason:
        "The operation supports idempotent execution.",
    };
  }

  // Never automatically retry external
  // actions such as Slack or Email delivery.

  if (
    safety === "non_idempotent"
  ) {

    if (error.deliveryUncertain) {

      return {
        allowed: false,

        reason:
          "The previous attempt may already have performed the external action.",
      };
    }

    return {
      allowed: false,

      reason:
        "Automatic retries are disabled for non-idempotent operations.",
    };
  }

  // Unknown safety must fail closed.

  return {
    allowed: false,

    reason:
      "The operation has no verified retry safety policy.",
  };
};