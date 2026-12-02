import type {
  RetryAttempt,
  RetryErrorClassification,
  RetryExecutionOptions,
  RetryExecutionResult,
  RetryOperation,
} from "./retry.types.js";

import {
  RETRY_LIMITS,
} from "./retry.constants.js";

import {
  classifyRetryError,
} from "./retry-error.classifier.js";

import {
  resolveRetryPolicy,
} from "./retry-policy.validator.js";

import {
  evaluateRetryDecision,
  waitForRetry,
  throwIfRetryAborted,
} from "./retry-backoff.js";

// ==========================================
// RETRY EXECUTION ERROR
// ==========================================

export class RetryExecutionError extends Error {

  readonly code: string;

  readonly category: string;

  readonly retryable = false;

  readonly statusCode?: number;

  readonly deliveryUncertain: boolean;

  readonly attempts: RetryAttempt[];

  readonly totalAttempts: number;

  readonly totalDurationMs: number;

  readonly retriesExhausted: boolean;

  constructor(
    classification: RetryErrorClassification,
    attempts: RetryAttempt[],
    totalDurationMs: number,
    retriesExhausted: boolean
  ) {

    super(classification.message);

    this.name = "RetryExecutionError";

    this.code = classification.code;

    this.category = classification.category;

    if (classification.statusCode !== undefined) {

      this.statusCode =
        classification.statusCode;
    }

    this.deliveryUncertain =
      classification.deliveryUncertain;

    this.attempts =
      structuredClone(attempts);

    this.totalAttempts =
      attempts.length;

    this.totalDurationMs =
      totalDurationMs;

    this.retriesExhausted =
      retriesExhausted;
  }
}

// ==========================================
// EXECUTION SERVICE
// ==========================================

class RetryExecutorService {

  // ========================================
  // NOTIFY ATTEMPT OBSERVER
  // ========================================

  private async notifyAttempt(
    attempt: RetryAttempt,
    options: RetryExecutionOptions
  ): Promise<void> {

    if (!options.onAttempt) {
      return;
    }

    try {

      // Provide an independent snapshot so
      // observers cannot mutate retry state.

      await options.onAttempt(
        structuredClone(attempt)
      );

    } catch {

      // An observer failure must not cause
      // an external operation to execute again.
      //
      // Logging and persistence failures will
      // be handled by the execution engine.
    }
  }

  // ========================================
  // CREATE FAILED EXECUTION RESULT
  // ========================================

  private createFailureResult<T>(
    classification: RetryErrorClassification,
    attempts: RetryAttempt[],
    executionStartedAt: number,
    retriesExhausted = false
  ): RetryExecutionResult<T> {

    return {

      success: false,

      error: classification,

      attempts:
        structuredClone(attempts),

      totalAttempts:
        attempts.length,

      totalDurationMs:
        Date.now() - executionStartedAt,

      retriesExhausted,
    };
  }

  // ========================================
  // EXECUTE OPERATION WITH RETRY POLICY
  // ========================================

  async execute<T>(
    operation: RetryOperation<T>,
    options: RetryExecutionOptions
  ): Promise<RetryExecutionResult<T>> {

    const executionStartedAt =
      Date.now();

    const attempts: RetryAttempt[] = [];

    const { context } = options;

    const signal = context.signal;

    // Validate the retry policy before
    // executing any workflow operation.

    const policy = resolveRetryPolicy(
      options.policy
    );

    // A disabled retry policy allows
    // exactly one execution attempt.

    const maximumAttempts =
      policy.enabled
        ? Math.min(
            policy.maxAttempts,
            RETRY_LIMITS.MAX_ATTEMPTS
          )
        : 1;

    let lastError:
      RetryErrorClassification | undefined;

    // ======================================
    // EXECUTION ATTEMPT LOOP
    // ======================================

    for (
      let attemptNumber = 1;
      attemptNumber <= maximumAttempts;
      attemptNumber++
    ) {

      // Check cancellation before starting
      // another execution attempt.

      try {

        throwIfRetryAborted(signal);

      } catch (error) {

        return this.createFailureResult<T>(

          classifyRetryError(error, signal),

          attempts,

          executionStartedAt
        );
      }

      const attemptStartedAt =
        Date.now();

      const attempt: RetryAttempt = {

        attemptNumber,

        status: "running",

        startedAt:
          new Date(
            attemptStartedAt
          ).toISOString(),
      };

      await this.notifyAttempt(
        attempt,
        options
      );

      let output: T;

      // ====================================
      // EXECUTE CURRENT OPERATION
      // ====================================

      try {

        throwIfRetryAborted(signal);

        output = await operation(
          attemptNumber,
          signal
        );

      } catch (error) {

        // ==================================
        // CLASSIFY OPERATION FAILURE
        // ==================================

        const classification =
          classifyRetryError(
            error,
            signal
          );

        lastError = classification;

        const attemptCompletedAt =
          Date.now();

        attempt.status =
          classification.category ===
          "cancelled"
            ? "cancelled"
            : "failed";

        attempt.completedAt =
          new Date(
            attemptCompletedAt
          ).toISOString();

        attempt.durationMs =
          attemptCompletedAt -
          attemptStartedAt;

        attempt.error =
          classification;

        // ==================================
        // EVALUATE RETRY ELIGIBILITY
        // ==================================

        const decision =
          evaluateRetryDecision(

            policy,

            attemptNumber,

            classification,

            context.safety,

            signal
          );

        const shouldRetry =
          decision.shouldRetry &&
          attemptNumber < maximumAttempts &&
          typeof decision.delayMs === "number";

        if (
          shouldRetry &&
          decision.delayMs !== undefined
        ) {

          attempt.nextRetryDelayMs =
            decision.delayMs;
        }

        // Store exactly one final record
        // for this execution attempt.

        attempts.push(
          structuredClone(attempt)
        );

        await this.notifyAttempt(
          attempt,
          options
        );

        // ==================================
        // STOP WHEN RETRY IS NOT PERMITTED
        // ==================================

        if (!shouldRetry) {

          const retriesExhausted =
            policy.enabled &&
            attemptNumber >= maximumAttempts &&
            classification.retryable &&
            policy.retryableCategories.includes(
              classification.category
            ) &&
            (
              context.safety === "read_only" ||
              context.safety === "idempotent"
            ) &&
            !signal?.aborted;

          return this.createFailureResult<T>(

            classification,

            attempts,

            executionStartedAt,

            retriesExhausted
          );
        }

        // ==================================
        // WAIT BEFORE NEXT RETRY
        // ==================================

        try {

          await waitForRetry(

            decision.delayMs!,

            signal
          );

        } catch (delayError) {

          const delayClassification =
            classifyRetryError(

              delayError,

              signal
            );

          return this.createFailureResult<T>(

            delayClassification,

            attempts,

            executionStartedAt,

            false
          );
        }

        continue;
      }

      // ====================================
      // SUCCESSFUL OPERATION
      // ====================================

      // Do not repeat an operation that has
      // already returned a successful result,
      // even if cancellation arrives afterward.

      const attemptCompletedAt =
        Date.now();

      attempt.status = "completed";

      attempt.completedAt =
        new Date(
          attemptCompletedAt
        ).toISOString();

      attempt.durationMs =
        attemptCompletedAt -
        attemptStartedAt;

      attempts.push(
        structuredClone(attempt)
      );

      await this.notifyAttempt(
        attempt,
        options
      );

      return {

        success: true,

        output,

        attempts:
          structuredClone(attempts),

        totalAttempts:
          attempts.length,

        totalDurationMs:
          Date.now() -
          executionStartedAt,

        retriesExhausted: false,
      };
    }

    // ======================================
    // DEFENSIVE FALLBACK
    // ======================================

    const fallbackError =
      lastError ??
      classifyRetryError(
        new Error(
          "Retry execution ended unexpectedly."
        ),
        signal
      );

    return this.createFailureResult<T>(

      fallbackError,

      attempts,

      executionStartedAt,

      policy.enabled &&
      attempts.length >= maximumAttempts
    );
  }

  // ========================================
  // EXECUTE OR THROW
  // ========================================

  async executeOrThrow<T>(
    operation: RetryOperation<T>,
    options: RetryExecutionOptions
  ): Promise<T> {

    const result = await this.execute(

      operation,

      options
    );

    if (result.success) {

      return result.output as T;
    }

    const classification =
      result.error ??
      classifyRetryError(
        new Error(
          "Workflow operation failed."
        )
      );

    throw new RetryExecutionError(

      classification,

      result.attempts,

      result.totalDurationMs,

      result.retriesExhausted
    );
  }
}

// ==========================================
// EXPORT SERVICE INSTANCE
// ==========================================

export const retryExecutorService =
  new RetryExecutorService();

export default retryExecutorService;