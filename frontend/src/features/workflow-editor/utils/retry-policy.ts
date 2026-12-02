import type {

  RetryPolicy,

  RetryCategoryDefinition,

  RetrySafetyInformation,

  RetryDelayPreview,

  RetryValidationResult,

  ConfigurableRetryCategory,

} from "../../../types/retry.types";

// ==========================================
// RETRY LIMITS
// ==========================================

export const RETRY_LIMITS = Object.freeze({

  MIN_ATTEMPTS: 1,

  MAX_ATTEMPTS: 5,

  MIN_DELAY_MS: 100,

  MAX_DELAY_MS: 30000,

  MIN_BACKOFF_MULTIPLIER: 1,

  MAX_BACKOFF_MULTIPLIER: 4,

  DEFAULT_ATTEMPTS: 3,

  DEFAULT_INITIAL_DELAY_MS: 1000,

  DEFAULT_MAX_DELAY_MS: 10000,

  DEFAULT_BACKOFF_MULTIPLIER: 2,

  WORKFLOW_TIMEOUT_MS: 60000,
});

// ==========================================
// RETRY CATEGORY DEFINITIONS
// ==========================================

export const RETRY_CATEGORY_DEFINITIONS:
  RetryCategoryDefinition[] = [

    {
      value: "network",

      label: "Network Failures",

      description:
        "Temporary connection interruptions and network errors.",
    },

    {
      value: "timeout",

      label: "Request Timeouts",

      description:
        "Operations that exceed their individual request timeout.",
    },

    {
      value: "rate_limit",

      label: "Rate Limits",

      description:
        "Temporary provider rate limits, including HTTP 429.",
    },

    {
      value: "server_error",

      label: "Server Errors",

      description:
        "Temporary external service failures such as HTTP 503.",
    },
  ];

// ==========================================
// CONFIGURABLE RETRY CATEGORIES
// ==========================================

export const RETRYABLE_CATEGORIES:
  readonly ConfigurableRetryCategory[] =
    Object.freeze([

      "network",

      "timeout",

      "rate_limit",

      "server_error",
    ]);

// ==========================================
// DEFAULT RETRY POLICY
// ==========================================

export const createDefaultRetryPolicy =
  (): RetryPolicy => {

    return {

      enabled: false,

      maxAttempts:
        RETRY_LIMITS.DEFAULT_ATTEMPTS,

      strategy: "exponential",

      initialDelayMs:
        RETRY_LIMITS.DEFAULT_INITIAL_DELAY_MS,

      maxDelayMs:
        RETRY_LIMITS.DEFAULT_MAX_DELAY_MS,

      backoffMultiplier:
        RETRY_LIMITS.DEFAULT_BACKOFF_MULTIPLIER,

      jitter: true,

      retryableCategories: [
        ...RETRYABLE_CATEGORIES,
      ],
    };
  };

// ==========================================
// DISABLED RETRY POLICY
// ==========================================

export const createDisabledRetryPolicy =
  (): RetryPolicy => {

    return {

      enabled: false,

      maxAttempts: 1,

      strategy: "fixed",

      initialDelayMs: 1000,

      maxDelayMs: 1000,

      backoffMultiplier: 1,

      jitter: false,

      retryableCategories: [],
    };
  };

// ==========================================
// CLONE RETRY POLICY
// ==========================================

export const cloneRetryPolicy = (

  policy: RetryPolicy

): RetryPolicy => {

  return {

    ...policy,

    retryableCategories: [

      ...policy.retryableCategories,
    ],
  };
};

// ==========================================
// INTERNAL NODE SAFETY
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

const safeHttpMethods = new Set([

  "GET",

  "HEAD",

  "OPTIONS",
]);

// ==========================================
// DETERMINE RETRY SAFETY
// ==========================================

export const getRetrySafetyInformation = (

  nodeType: string,

  config: Record<string, unknown> = {}

): RetrySafetyInformation => {

  // Internal workflow operations.

  if (safeNodeTypes.has(nodeType)) {

    return {

      safety: "read_only",

      supported: true,

      reason:
        "This internal workflow operation supports safe retries.",
    };
  }

  // HTTP Request nodes.

  if (nodeType === "http_request") {

    const method =

      typeof config.method === "string"

        ? config.method
            .trim()
            .toUpperCase()

        : "GET";

    if (safeHttpMethods.has(method)) {

      return {

        safety: "read_only",

        supported: true,

        reason:
          "Read-only HTTP requests can be retried after temporary failures.",
      };
    }

    return {

      safety: "non_idempotent",

      supported: false,

      reason:
        "Automatic retries are disabled for this HTTP method because repeating the request may modify external data.",
    };
  }

  // Email delivery.

  if (nodeType === "email") {

    return {

      safety: "non_idempotent",

      supported: false,

      reason:
        "Email delivery is not automatically retried because a previous attempt may already have sent the email.",
    };
  }

  // Slack delivery.

  if (nodeType === "slack") {

    return {

      safety: "non_idempotent",

      supported: false,

      reason:
        "Slack messages are not automatically retried to prevent duplicate notifications.",
    };
  }

  // AI Agent execution.

  if (nodeType === "ai_agent") {

    return {

      safety: "unknown",

      supported: false,

      reason:
        "AI Agent retries require a dedicated provider policy to manage repeated token consumption and execution behaviour.",
    };
  }

  // Unsupported or unknown operations.

  return {

    safety: "unknown",

    supported: false,

    reason:
      "Automatic retries are unavailable because this operation has no verified retry safety policy.",
  };
};

// ==========================================
// VALIDATE RETRY POLICY
// ==========================================

export const validateRetryPolicy = (

  policy: RetryPolicy,

  nodeType?: string,

  config: Record<string, unknown> = {}

): RetryValidationResult => {

  const errors: string[] = [];

  // Validate enabled state.

  if (typeof policy.enabled !== "boolean") {

    errors.push(
      "Retry enabled state must be a boolean."
    );
  }

  // Validate maximum attempts.

  if (

    !Number.isInteger(policy.maxAttempts) ||

    policy.maxAttempts <
      RETRY_LIMITS.MIN_ATTEMPTS ||

    policy.maxAttempts >
      RETRY_LIMITS.MAX_ATTEMPTS
  ) {

    errors.push(
      "Maximum attempts must be an integer between 1 and 5."
    );
  }

  if (

    policy.enabled &&

    policy.maxAttempts < 2
  ) {

    errors.push(
      "An enabled retry policy requires at least two attempts."
    );
  }

  // Validate retry strategy.

  if (

    policy.strategy !== "fixed" &&

    policy.strategy !== "exponential"
  ) {

    errors.push(
      "Select a supported retry strategy."
    );
  }

  // Validate initial delay.

  if (

    !Number.isInteger(policy.initialDelayMs) ||

    policy.initialDelayMs <
      RETRY_LIMITS.MIN_DELAY_MS ||

    policy.initialDelayMs >
      RETRY_LIMITS.MAX_DELAY_MS
  ) {

    errors.push(
      "Initial delay must be between 100 and 30000 milliseconds."
    );
  }

  // Validate maximum delay.

  if (

    !Number.isInteger(policy.maxDelayMs) ||

    policy.maxDelayMs <
      RETRY_LIMITS.MIN_DELAY_MS ||

    policy.maxDelayMs >
      RETRY_LIMITS.MAX_DELAY_MS
  ) {

    errors.push(
      "Maximum delay must be between 100 and 30000 milliseconds."
    );
  }

  if (

    policy.maxDelayMs <
    policy.initialDelayMs
  ) {

    errors.push(
      "Maximum delay cannot be smaller than the initial delay."
    );
  }

  // Validate exponential multiplier.

  if (

    !Number.isFinite(
      policy.backoffMultiplier
    ) ||

    policy.backoffMultiplier <
      RETRY_LIMITS.MIN_BACKOFF_MULTIPLIER ||

    policy.backoffMultiplier >
      RETRY_LIMITS.MAX_BACKOFF_MULTIPLIER
  ) {

    errors.push(
      "Backoff multiplier must be between 1 and 4."
    );
  }

  // Validate jitter configuration.

  if (typeof policy.jitter !== "boolean") {

    errors.push(
      "Jitter must be enabled or disabled."
    );
  }

  // Validate retryable error categories.

  if (
    !Array.isArray(policy.retryableCategories)
  ) {

    errors.push(
      "Retryable categories must be an array."
    );

  } else {

    if (
      policy.retryableCategories.length > 4
    ) {

      errors.push(
        "Maximum four retry categories are supported."
      );
    }

    if (

      policy.enabled &&

      policy.retryableCategories.length === 0
    ) {

      errors.push(
        "Select at least one retryable error category."
      );
    }

    const invalidCategories =

      policy.retryableCategories.filter(

        (category) =>

          !RETRYABLE_CATEGORIES.includes(
            category
          )
      );

    if (invalidCategories.length > 0) {

      errors.push(
        "Unsupported retry error category."
      );
    }

    if (

      new Set(
        policy.retryableCategories
      ).size !==

      policy.retryableCategories.length
    ) {

      errors.push(
        "Duplicate retry categories are not allowed."
      );
    }
  }

  // Validate node-specific retry safety.

  if (
    policy.enabled &&
    nodeType !== undefined
  ) {

    const safety =
      getRetrySafetyInformation(

        nodeType,

        config
      );

    if (!safety.supported) {

      errors.push(
        safety.reason
      );
    }
  }

  return {

    valid: errors.length === 0,

    errors,
  };
};

// ==========================================
// CALCULATE RETRY DELAY PREVIEW
// ==========================================

export const calculateRetryDelayPreview = (

  policy: RetryPolicy

): RetryDelayPreview[] => {

  if (!policy.enabled) {

    return [];
  }

  const validation =
    validateRetryPolicy(policy);

  if (!validation.valid) {

    return [];
  }

  const delays: RetryDelayPreview[] = [];

  for (

    let failedAttempt = 1;

    failedAttempt < policy.maxAttempts;

    failedAttempt++

  ) {

    const rawDelay =

      policy.strategy === "fixed"

        ? policy.initialDelayMs

        : policy.initialDelayMs *

          Math.pow(

            policy.backoffMultiplier,

            failedAttempt - 1
          );

    const baseDelayMs =

      Math.round(

        Math.min(

          rawDelay,

          policy.maxDelayMs,

          RETRY_LIMITS.MAX_DELAY_MS
        )
      );

    const minimumDelayMs =

      policy.jitter

        ? Math.min(

            baseDelayMs,

            Math.max(

              RETRY_LIMITS.MIN_DELAY_MS,

              Math.round(
                baseDelayMs / 2
              )
            )
          )

        : baseDelayMs;

    delays.push({

      failedAttempt,

      nextAttempt:
        failedAttempt + 1,

      baseDelayMs,

      minimumDelayMs,

      maximumDelayMs:
        baseDelayMs,
    });
  }

  return delays;
};

// ==========================================
// CALCULATE TOTAL RETRY WAITING TIME
// ==========================================

export const calculateTotalRetryDelay = (

  policy: RetryPolicy

): {

  minimumMs: number;

  maximumMs: number;

} => {

  const delays =
    calculateRetryDelayPreview(policy);

  return delays.reduce(

    (total, delay) => ({

      minimumMs:

        total.minimumMs +

        delay.minimumDelayMs,

      maximumMs:

        total.maximumMs +

        delay.maximumDelayMs,
    }),

    {

      minimumMs: 0,

      maximumMs: 0,
    }
  );
};

// ==========================================
// ESTIMATE HTTP NODE EXECUTION BUDGET
// ==========================================

export const estimateHttpRetryBudget = (

  policy: RetryPolicy,

  requestTimeoutMs: number

): number | undefined => {

  if (

    !Number.isFinite(
      requestTimeoutMs
    ) ||

    requestTimeoutMs < 1000 ||

    requestTimeoutMs > 30000
  ) {

    return undefined;
  }

  if (
    !validateRetryPolicy(policy).valid
  ) {

    return undefined;
  }

  const attempts =

    policy.enabled

      ? policy.maxAttempts

      : 1;

  const totalDelay =
    calculateTotalRetryDelay(
      policy
    );

  return (

    attempts *
      requestTimeoutMs +

    totalDelay.maximumMs
  );
};

// ==========================================
// FORMAT RETRY DURATION
// ==========================================

export const formatRetryDuration = (

  durationMs: number

): string => {

  if (

    !Number.isFinite(durationMs) ||

    durationMs < 0
  ) {

    return "—";
  }

  if (durationMs < 1000) {

    return `${Math.round(durationMs)} ms`;
  }

  if (durationMs < 60000) {

    const seconds =
      durationMs / 1000;

    return `${Number(seconds.toFixed(2))} s`;
  }

  const minutes =
    Math.floor(durationMs / 60000);

  const seconds =
    Math.round(
      (durationMs % 60000) / 1000
    );

  if (seconds === 60) {

    return `${minutes + 1}m`;
  }

  return seconds === 0

    ? `${minutes}m`

    : `${minutes}m ${seconds}s`;
};