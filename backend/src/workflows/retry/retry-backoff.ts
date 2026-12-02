import type {
  RetryPolicy,
  RetryDecision,
  RetryErrorClassification,
  RetryOperationSafety,
} from "./retry.types.js";

import {
  RETRY_LIMITS,
} from "./retry.constants.js";

import {
  evaluateRetrySafety,
} from "./retry-safety.js";

// ==========================================
// BACKOFF RESULT
// ==========================================

export interface RetryDelayResult {

  baseDelayMs: number;

  jitterDelayMs: number;

  retryAfterMs?: number;

  delayMs: number;
}

// ==========================================
// CANCELLATION ERROR
// ==========================================

export class RetryCancelledError extends Error {

  readonly code =
    "EXECUTION_CANCELLED";

  readonly retryable = false;

  readonly deliveryUncertain = true;

  constructor() {

    super(
      "Retry operation was cancelled."
    );

    this.name =
      "RetryCancelledError";
  }
}

// ==========================================
// CHECK ABORT SIGNAL
// ==========================================

export const throwIfRetryAborted = (
  signal?: AbortSignal
): void => {

  if (signal?.aborted) {

    throw new RetryCancelledError();
  }
};

// ==========================================
// CALCULATE BASE DELAY
// ==========================================

export const calculateBaseDelay = (
  policy: RetryPolicy,
  failedAttempt: number
): number => {

  if (
    !Number.isInteger(failedAttempt) ||
    failedAttempt < 1
  ) {

    throw new Error(
      "Failed attempt number must be a positive integer."
    );
  }

  let delayMs: number;

  if (policy.strategy === "fixed") {

    delayMs =
      policy.initialDelayMs;

  } else {

    const exponent =
      failedAttempt - 1;

    delayMs =
      policy.initialDelayMs *
      Math.pow(
        policy.backoffMultiplier,
        exponent
      );
  }

  return Math.round(
    Math.min(
      delayMs,
      policy.maxDelayMs,
      RETRY_LIMITS.MAX_DELAY_MS
    )
  );
};

// ==========================================
// APPLY JITTER
// ==========================================

// Equal jitter distributes the delay
// between 50% and 100% of its base value.

export const applyRetryJitter = (
  baseDelayMs: number,
  enabled: boolean,
  random: () => number = Math.random
): number => {

  if (!enabled) {

    return baseDelayMs;
  }

  const randomValue = random();

  if (
    !Number.isFinite(randomValue) ||
    randomValue < 0 ||
    randomValue > 1
  ) {

    throw new Error(
      "Invalid retry jitter value."
    );
  }

  const halfDelay =
    baseDelayMs / 2;

  const jitteredDelay =
    halfDelay +
    randomValue * halfDelay;

  return Math.min(

    baseDelayMs,

    Math.max(
      RETRY_LIMITS.MIN_DELAY_MS,
      Math.round(jitteredDelay)
    )
  );
};

// ==========================================
// CALCULATE RETRY DELAY
// ==========================================

export const calculateRetryDelay = (
  policy: RetryPolicy,

  failedAttempt: number,

  error?: RetryErrorClassification,

  random: () => number = Math.random
): RetryDelayResult => {

  const baseDelayMs =
    calculateBaseDelay(
      policy,
      failedAttempt
    );

  const jitterDelayMs =
    applyRetryJitter(
      baseDelayMs,
      policy.jitter,
      random
    );

  let retryAfterMs:
    number | undefined;

  if (
    typeof error?.retryAfterMs === "number" &&
    Number.isFinite(error.retryAfterMs) &&
    error.retryAfterMs >= 0
  ) {

    retryAfterMs =
      Math.ceil(
        error.retryAfterMs
      );
  }

  // Never shorten a provider's required
  // waiting period to fit the retry limit.

  if (
    retryAfterMs !== undefined &&
    (
      retryAfterMs > policy.maxDelayMs ||
      retryAfterMs >
        RETRY_LIMITS.MAX_DELAY_MS
    )
  ) {

    throw new Error(
      "Provider retry delay exceeds the allowed retry limit."
    );
  }

  const delayMs = Math.max(

    jitterDelayMs,

    retryAfterMs ?? 0
  );

  return {

    baseDelayMs,

    jitterDelayMs,

    ...(retryAfterMs !== undefined
      ? { retryAfterMs }
      : {}),

    delayMs,
  };
};

// ==========================================
// CANCELLATION-AWARE DELAY
// ==========================================

export const waitForRetry = (
  delayMs: number,

  signal?: AbortSignal
): Promise<void> => {

  if (
    !Number.isFinite(delayMs) ||
    !Number.isInteger(delayMs) ||
    delayMs < 0 ||
    delayMs > RETRY_LIMITS.MAX_DELAY_MS
  ) {

    return Promise.reject(
      new Error("Invalid retry delay.")
    );
  }

  return new Promise<void>(
    (resolve, reject) => {

      if (signal?.aborted) {

        reject(
          new RetryCancelledError()
        );

        return;
      }

      let settled = false;

      let timer:
        ReturnType<typeof setTimeout>
        | undefined;

      const cleanup = () => {

        if (timer !== undefined) {

          clearTimeout(timer);
        }

        signal?.removeEventListener(
          "abort",
          handleAbort
        );
      };

      const handleAbort = () => {

        if (settled) {
          return;
        }

        settled = true;

        cleanup();

        reject(
          new RetryCancelledError()
        );
      };

      const handleComplete = () => {

        if (settled) {
          return;
        }

        if (signal?.aborted) {

          handleAbort();

          return;
        }

        settled = true;

        cleanup();

        resolve();
      };

      timer = setTimeout(
        handleComplete,
        delayMs
      );

      signal?.addEventListener(
        "abort",
        handleAbort,
        {
          once: true,
        }
      );

      // Recheck after registering the
      // cancellation listener.

      if (signal?.aborted) {

        handleAbort();
      }
    }
  );
};

// ==========================================
// RETRY DECISION
// ==========================================

export const evaluateRetryDecision = (
  policy: RetryPolicy,

  failedAttempt: number,

  error: RetryErrorClassification,

  safety: RetryOperationSafety,

  signal?: AbortSignal
): RetryDecision => {

  // Cancellation always takes priority.

  if (
    signal?.aborted ||
    error.category === "cancelled"
  ) {

    return {

      shouldRetry: false,

      reason:
        "Execution was cancelled.",
    };
  }

  // Reject invalid attempt numbers.

  if (
    !Number.isInteger(failedAttempt) ||
    failedAttempt < 1
  ) {

    return {

      shouldRetry: false,

      reason:
        "Invalid attempt number.",
    };
  }

  // Retry must be explicitly enabled.

  if (!policy.enabled) {

    return {

      shouldRetry: false,

      reason:
        "Automatic retries are disabled.",
    };
  }

  // Check maximum attempts.

  if (
    failedAttempt >= policy.maxAttempts ||
    failedAttempt >=
      RETRY_LIMITS.MAX_ATTEMPTS
  ) {

    return {

      shouldRetry: false,

      reason:
        "Maximum execution attempts reached.",
    };
  }

  // Check error retry eligibility.

  if (!error.retryable) {

    return {

      shouldRetry: false,

      reason:
        "The failure is not retryable.",
    };
  }

  // Check configured error categories.

  if (
    !policy.retryableCategories.includes(
      error.category
    )
  ) {

    return {

      shouldRetry: false,

      reason:
        "This error category is not enabled for retries.",
    };
  }

  // Prevent duplicate external side effects.

  const safetyDecision =
    evaluateRetrySafety(
      safety,
      error
    );

  if (!safetyDecision.allowed) {

    return {

      shouldRetry: false,

      reason:
        safetyDecision.reason,
    };
  }

  // Calculate the next retry delay.

  try {

    const delay =
      calculateRetryDelay(
        policy,
        failedAttempt,
        error
      );

    return {

      shouldRetry: true,

      reason:
        "Temporary failure and safe operation. Retry permitted.",

      delayMs:
        delay.delayMs,
    };

  } catch {

    return {

      shouldRetry: false,

      reason:
        "Required retry delay exceeds the permitted retry window or is invalid.",
    };
  }
};