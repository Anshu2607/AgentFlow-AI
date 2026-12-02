import type {
  RetryErrorCategory,
  RetryErrorClassification,
} from "./retry.types.js";

import {
  RETRYABLE_NETWORK_ERROR_CODES,
  RETRYABLE_HTTP_STATUS_CODES,
} from "./retry.constants.js";

// ==========================================
// ERROR METADATA
// ==========================================

interface ErrorMetadata {
  name?: unknown;
  code?: unknown;
  message?: unknown;
  status?: unknown;
  statusCode?: unknown;
  retryable?: unknown;
  retryAfterMs?: unknown;
  retryAfterSeconds?: unknown;
  deliveryUncertain?: unknown;
  cause?: unknown;
  response?: unknown;
}

// ==========================================
// SAFE ERROR MESSAGES
// ==========================================

// Never return raw provider error messages.
// They may contain sensitive request information.

const safeMessages: Record<
  RetryErrorCategory,
  string
> = {
  network:
    "A temporary network failure occurred.",

  timeout:
    "The operation exceeded its allowed timeout.",

  rate_limit:
    "The external service rate limit was reached.",

  server_error:
    "The external service encountered a temporary error.",

  authentication:
    "Authentication with the external service failed.",

  authorization:
    "The operation is not authorized.",

  validation:
    "The operation contains invalid input.",

  configuration:
    "The operation configuration is invalid or unavailable.",

  cancelled:
    "The operation was cancelled.",

  unknown:
    "An unexpected execution error occurred.",
};

// ==========================================
// SAFE METADATA EXTRACTION
// ==========================================

const asMetadata = (
  value: unknown
): ErrorMetadata => {

  if (
    typeof value === "object" &&
    value !== null
  ) {
    return value as ErrorMetadata;
  }

  return {};
};

const getString = (
  value: unknown
): string => {

  return typeof value === "string"
    ? value
    : "";
};

const getStatusCode = (
  error: ErrorMetadata
): number | undefined => {

  const response =
    asMetadata(error.response);

  const candidates = [
    error.statusCode,
    error.status,
    response.statusCode,
    response.status,
  ];

  for (const value of candidates) {

    if (
      typeof value === "number" &&
      Number.isInteger(value) &&
      value >= 100 &&
      value <= 599
    ) {
      return value;
    }
  }

  return undefined;
};

// ==========================================
// RETRY-AFTER EXTRACTION
// ==========================================

const getRetryAfterMs = (
  error: ErrorMetadata
): number | undefined => {

  if (
    typeof error.retryAfterMs === "number" &&
    Number.isFinite(error.retryAfterMs) &&
    error.retryAfterMs >= 0
  ) {

    return Math.ceil(
      error.retryAfterMs
    );
  }

  if (
    typeof error.retryAfterSeconds === "number" &&
    Number.isFinite(
      error.retryAfterSeconds
    ) &&
    error.retryAfterSeconds >= 0
  ) {

    return Math.ceil(
      error.retryAfterSeconds * 1000
    );
  }

  return undefined;
};

// ==========================================
// NORMALIZE ERROR CODES
// ==========================================

const normalizeCode = (
  value: unknown
): string => {

  const code =
    getString(value)
      .trim()
      .toUpperCase();

  if (
    code.length > 0 &&
    code.length <= 80 &&
    /^[A-Z0-9_-]+$/.test(code)
  ) {
    return code;
  }

  return "UNKNOWN_ERROR";
};

// ==========================================
// KNOWN PROVIDER ERROR CODES
// ==========================================

const cancellationCodes = new Set([
  "ABORT_ERR",
  "ABORTED",
  "CANCELLED",
  "CANCELED",
  "EXECUTION_CANCELLED",
  "REQUEST_ABORTED",
]);

const authenticationCodes = new Set([
  "INVALID_AUTH",
  "INVALID_TOKEN",
  "INVALID_API_KEY",
  "TOKEN_REVOKED",
  "TOKEN_EXPIRED",
  "NOT_AUTHED",
  "AUTHENTICATION_FAILED",
  "SMTP_AUTH_FAILED",
  "EAUTH",
  "UNAUTHORIZED",
]);

const authorizationCodes = new Set([
  "FORBIDDEN",
  "ACCESS_DENIED",
  "MISSING_SCOPE",
  "NOT_IN_CHANNEL",
  "PERMISSION_DENIED",
  "CREDENTIAL_UNAUTHORIZED",
]);

const configurationCodes = new Set([
  "INVALID_CONFIG",
  "INVALID_CONFIGURATION",
  "INVALID_CREDENTIAL",
  "CREDENTIAL_NOT_FOUND",
  "CREDENTIAL_UNAVAILABLE",
  "INVALID_URL",
  "CHANNEL_NOT_FOUND",
  "UNSUPPORTED_OPERATION",
  "SSRF_BLOCKED",
  "DESTINATION_NOT_ALLOWED",
  "DNS_BLOCKED",
  "TLS_ERROR",
  "CERT_HAS_EXPIRED",
  "ERR_TLS_CERT_ALTNAME_INVALID",
  "UNABLE_TO_VERIFY_LEAF_SIGNATURE",
  "SELF_SIGNED_CERT_IN_CHAIN",
  "DEPTH_ZERO_SELF_SIGNED_CERT",
  "ENOTFOUND",
]);

const validationCodes = new Set([
  "VALIDATION_ERROR",
  "INVALID_INPUT",
  "BAD_REQUEST",
  "INVALID_ARGUMENT",
  "MESSAGE_TOO_LONG",
  "INVALID_PAYLOAD",
  "INVALID_RECIPIENT",
]);

const rateLimitCodes = new Set([
  "RATE_LIMIT",
  "RATE_LIMITED",
  "RATELIMITED",
  "TOO_MANY_REQUESTS",
  "RESOURCE_EXHAUSTED",
]);

const timeoutCodes = new Set([
  "TIMEOUT",
  "REQUEST_TIMEOUT",
  "EXECUTION_TIMEOUT",
  "ETIMEDOUT",
  "ESOCKETTIMEDOUT",
  "UND_ERR_CONNECT_TIMEOUT",
  "UND_ERR_HEADERS_TIMEOUT",
  "UND_ERR_BODY_TIMEOUT",
]);

const temporaryServerCodes = new Set([
  "SERVICE_UNAVAILABLE",
  "INTERNAL_SERVER_ERROR",
  "BAD_GATEWAY",
  "GATEWAY_TIMEOUT",
  "SERVER_ERROR",
]);

// ==========================================
// CLASSIFICATION RESULT
// ==========================================

const createClassification = (
  category: RetryErrorCategory,
  code: string,
  retryable: boolean,
  metadata: ErrorMetadata,
  statusCode?: number
): RetryErrorClassification => {

  const retryAfterMs =
    getRetryAfterMs(metadata);

  return {

    category,

    code,

    message:
      safeMessages[category],

    // A provider may explicitly disable retries.
    // It cannot override a permanent error.

    retryable:
      retryable &&
      metadata.retryable !== false,

    deliveryUncertain:
      metadata.deliveryUncertain !== false,

    ...(statusCode !== undefined
      ? { statusCode }
      : {}),

    ...(retryAfterMs !== undefined
      ? { retryAfterMs }
      : {}),
  };
};

// ==========================================
// MAIN ERROR CLASSIFIER
// ==========================================

export const classifyRetryError = (
  error: unknown,
  signal?: AbortSignal
): RetryErrorClassification => {

  const metadata =
    asMetadata(error);

  const cause =
    asMetadata(metadata.cause);

  const name =
    getString(metadata.name);

  const code =
    normalizeCode(
      metadata.code ?? cause.code
    );

  const causeCode =
    normalizeCode(cause.code);

  const statusCode =
    getStatusCode(metadata);

  const matchesCode = (
    codes: ReadonlySet<string>
  ): boolean => {

    return (
      codes.has(code) ||
      codes.has(causeCode)
    );
  };

  const result = (
    category: RetryErrorCategory,
    retryable: boolean
  ): RetryErrorClassification => {

    return createClassification(
      category,
      code,
      retryable,
      metadata,
      statusCode
    );
  };

  // ========================================
  // CANCELLATION
  // ========================================

  if (
    signal?.aborted ||
    name === "AbortError" ||
    matchesCode(cancellationCodes)
  ) {

    return result(
      "cancelled",
      false
    );
  }

  // ========================================
  // AUTHENTICATION
  // ========================================

  if (
    statusCode === 401 ||
    matchesCode(authenticationCodes)
  ) {

    return result(
      "authentication",
      false
    );
  }

  // ========================================
  // AUTHORIZATION
  // ========================================

  if (
    statusCode === 403 ||
    matchesCode(authorizationCodes)
  ) {

    return result(
      "authorization",
      false
    );
  }

  // ========================================
  // CONFIGURATION
  // ========================================

  if (
    matchesCode(configurationCodes)
  ) {

    return result(
      "configuration",
      false
    );
  }

  // ========================================
  // VALIDATION
  // ========================================

  if (
    name === "ZodError" ||
    statusCode === 400 ||
    statusCode === 422 ||
    matchesCode(validationCodes)
  ) {

    return result(
      "validation",
      false
    );
  }

  // ========================================
  // HTTP CLIENT ERRORS
  // ========================================

  if (
    statusCode !== undefined &&
    statusCode >= 400 &&
    statusCode < 500 &&
    statusCode !== 408 &&
    statusCode !== 429
  ) {

    return result(
      "configuration",
      false
    );
  }

  // ========================================
  // RATE LIMIT
  // ========================================

  if (
    statusCode === 429 ||
    matchesCode(rateLimitCodes)
  ) {

    return result(
      "rate_limit",
      true
    );
  }

  // ========================================
  // TIMEOUT
  // ========================================

  if (
    statusCode === 408 ||
    name === "TimeoutError" ||
    matchesCode(timeoutCodes)
  ) {

    return result(
      "timeout",
      true
    );
  }

  // ========================================
  // TRANSIENT NETWORK FAILURE
  // ========================================

  if (
    matchesCode(
      RETRYABLE_NETWORK_ERROR_CODES
    )
  ) {

    return result(
      "network",
      true
    );
  }

  // ========================================
  // TEMPORARY SERVER FAILURE
  // ========================================

  if (
    (
      statusCode !== undefined &&
      statusCode >= 500 &&
      RETRYABLE_HTTP_STATUS_CODES.has(
        statusCode
      )
    ) ||
    matchesCode(temporaryServerCodes)
  ) {

    return result(
      "server_error",
      true
    );
  }

  // ========================================
  // UNKNOWN FAILURE
  // ========================================

  // Fail safely when an error cannot be
  // classified confidently.

  return result(
    "unknown",
    false
  );
};