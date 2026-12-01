import type {
  IntegrationErrorDetails,
  IntegrationProvider,
} from "./integration.types.js";

export class IntegrationError extends Error {
  public readonly provider: IntegrationProvider;
  public readonly operation: string | undefined;
  public readonly code: string;
  public readonly retryable: boolean;
  public readonly statusCode: number | undefined;

  constructor(details: IntegrationErrorDetails) {
    super(details.message);

    this.name = "IntegrationError";
    this.provider = details.provider;
    this.operation = details.operation;
    this.code = details.code;
    this.retryable = details.retryable;
    this.statusCode = details.statusCode;

    Error.captureStackTrace(this, IntegrationError);
  }

  toJSON(): IntegrationErrorDetails {
    return {
      provider: this.provider,
      code: this.code,
      message: this.message,
      retryable: this.retryable,

      ...(this.operation !== undefined
        ? { operation: this.operation }
        : {}),

      ...(this.statusCode !== undefined
        ? { statusCode: this.statusCode }
        : {}),
    };
  }
}

export const isIntegrationError = (
  error: unknown
): error is IntegrationError => {
  return error instanceof IntegrationError;
};

export const normalizeIntegrationError = (
  error: unknown,
  provider: IntegrationProvider,
  operation?: string
): IntegrationError => {
  if (isIntegrationError(error)) {
    return error;
  }

  if (
    error instanceof Error &&
    error.name === "AbortError"
  ) {
    return new IntegrationError({
      provider,
      code: "EXECUTION_ABORTED",
      message: "Integration execution was cancelled.",
      retryable: false,
      ...(operation !== undefined ? { operation } : {}),
    });
  }

  return new IntegrationError({
    provider,
    code: "INTEGRATION_EXECUTION_FAILED",
    message: "Integration execution failed.",
    retryable: false,
    ...(operation !== undefined ? { operation } : {}),
  });
};