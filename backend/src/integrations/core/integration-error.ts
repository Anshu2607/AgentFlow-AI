import type {
  IntegrationErrorDetails,
  IntegrationProvider,
} from "./integration.types.js";

// ==========================================
// STRUCTURED INTEGRATION ERROR
// ==========================================

export class IntegrationError extends Error {

  public readonly provider: IntegrationProvider;

  public readonly operation: string | undefined;

  public readonly code: string;

  public readonly retryable: boolean;

  public readonly statusCode: number | undefined;

  public readonly retryAfterMs: number | undefined;

  public readonly deliveryUncertain: boolean;

  constructor(details: IntegrationErrorDetails) {

    super(details.message);

    this.name = "IntegrationError";

    this.provider = details.provider;

    this.operation = details.operation;

    this.code = details.code;

    this.retryable = details.retryable;

    // Preserve valid HTTP status codes.

    this.statusCode =

      typeof details.statusCode === "number" &&

      Number.isInteger(details.statusCode) &&

      details.statusCode >= 100 &&

      details.statusCode <= 599

        ? details.statusCode

        : undefined;

    // Preserve provider-required retry delays.
    //
    // Do not shorten large Retry-After values.
    // The retry executor will decide whether
    // the required delay exceeds its limits.

    this.retryAfterMs =

      typeof details.retryAfterMs === "number" &&

      Number.isFinite(details.retryAfterMs) &&

      details.retryAfterMs >= 0

        ? Math.min(
            Number.MAX_SAFE_INTEGER,
            Math.ceil(details.retryAfterMs)
          )

        : undefined;

    // Assume delivery is uncertain unless the
    // provider explicitly confirms otherwise.

    this.deliveryUncertain =
      details.deliveryUncertain !== false;

    Error.captureStackTrace(
      this,
      IntegrationError
    );
  }

  // ========================================
  // SERIALIZE STRUCTURED ERROR
  // ========================================

  toJSON(): IntegrationErrorDetails {

    return {

      provider: this.provider,

      code: this.code,

      message: this.message,

      retryable: this.retryable,

      deliveryUncertain:
        this.deliveryUncertain,

      ...(this.operation !== undefined

        ? {
            operation: this.operation,
          }

        : {}),

      ...(this.statusCode !== undefined

        ? {
            statusCode: this.statusCode,
          }

        : {}),

      ...(this.retryAfterMs !== undefined

        ? {
            retryAfterMs: this.retryAfterMs,
          }

        : {}),
    };
  }
}

// ==========================================
// CHECK INTEGRATION ERROR INSTANCE
// ==========================================

export const isIntegrationError = (

  error: unknown

): error is IntegrationError => {

  return error instanceof IntegrationError;
};

// ==========================================
// NORMALIZE INTEGRATION ERRORS
// ==========================================

export const normalizeIntegrationError = (

  error: unknown,

  provider: IntegrationProvider,

  operation?: string

): IntegrationError => {

  // ========================================
  // 1. PRESERVE EXISTING STRUCTURED ERRORS
  // ========================================

  if (isIntegrationError(error)) {

    // Existing structured metadata must
    // not be lost during normalization.

    if (
      error.operation === undefined &&
      operation !== undefined
    ) {

      return new IntegrationError({

        ...error.toJSON(),

        operation,
      });
    }

    return error;
  }

  // ========================================
  // 2. HANDLE EXECUTION CANCELLATION
  // ========================================

  if (

    error instanceof Error &&

    (

      error.name === "AbortError" ||

      error.name === "RetryCancelledError"
    )
  ) {

    return new IntegrationError({

      provider,

      code: "EXECUTION_ABORTED",

      message:
        "Integration execution was cancelled.",

      retryable: false,

      deliveryUncertain: true,

      ...(operation !== undefined

        ? { operation }

        : {}),
    });
  }

  // ========================================
  // 3. HANDLE TIMEOUT ERRORS
  // ========================================

  if (

    error instanceof Error &&

    error.name === "TimeoutError"
  ) {

    return new IntegrationError({

      provider,

      code: "REQUEST_TIMEOUT",

      message:
        "Integration execution timed out.",

      retryable: provider === "http",

      deliveryUncertain: true,

      ...(operation !== undefined

        ? { operation }

        : {}),
    });
  }

  // ========================================
  // 4. HANDLE UNKNOWN ERRORS SAFELY
  // ========================================

  // Never expose raw error messages,
  // stack traces, authentication headers,
  // provider responses or credentials.
  //
  // Unknown failures remain non-retryable.

  return new IntegrationError({

    provider,

    code: "INTEGRATION_EXECUTION_FAILED",

    message:
      "Integration execution failed.",

    retryable: false,

    deliveryUncertain: true,

    ...(operation !== undefined

      ? { operation }

      : {}),
  });
};