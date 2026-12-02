import type {
  RetryPolicy,
  RetryErrorCategory,
} from "./retry.types.js";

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
});

// ==========================================
// RETRYABLE ERROR CATEGORIES
// ==========================================

export const RETRYABLE_ERROR_CATEGORIES:
  readonly RetryErrorCategory[] = Object.freeze([

    "network",

    "timeout",

    "rate_limit",

    "server_error",
  ]);

// ==========================================
// NON-RETRYABLE ERROR CATEGORIES
// ==========================================

export const NON_RETRYABLE_ERROR_CATEGORIES:
  readonly RetryErrorCategory[] = Object.freeze([

    "authentication",

    "authorization",

    "validation",

    "configuration",

    "cancelled",

    "unknown",
  ]);

// ==========================================
// DEFAULT RETRY POLICY
// ==========================================

export const DEFAULT_RETRY_POLICY:
  Readonly<RetryPolicy> = Object.freeze({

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
      ...RETRYABLE_ERROR_CATEGORIES,
    ],
  });

// ==========================================
// DISABLED RETRY POLICY
// ==========================================

export const DISABLED_RETRY_POLICY:
  Readonly<RetryPolicy> = Object.freeze({

    enabled: false,

    maxAttempts: 1,

    strategy: "fixed",

    initialDelayMs: 1000,

    maxDelayMs: 1000,

    backoffMultiplier: 1,

    jitter: false,

    retryableCategories: [],
  });

// ==========================================
// CREATE INDEPENDENT RETRY POLICY
// ==========================================

export const createDefaultRetryPolicy =
  (): RetryPolicy => {

    return {

      ...DEFAULT_RETRY_POLICY,

      retryableCategories: [
        ...RETRYABLE_ERROR_CATEGORIES,
      ],
    };
  };

// ==========================================
// CREATE DISABLED RETRY POLICY
// ==========================================

export const createDisabledRetryPolicy =
  (): RetryPolicy => {

    return {

      ...DISABLED_RETRY_POLICY,

      retryableCategories: [],
    };
  };

// ==========================================
// TRANSIENT HTTP STATUS CODES
// ==========================================

export const RETRYABLE_HTTP_STATUS_CODES:
  ReadonlySet<number> = new Set([

    408,

    429,

    500,

    502,

    503,

    504,
  ]);

// ==========================================
// TRANSIENT NETWORK ERROR CODES
// ==========================================

export const RETRYABLE_NETWORK_ERROR_CODES:
  ReadonlySet<string> = new Set([

    "ECONNRESET",

    "ECONNREFUSED",

    "ETIMEDOUT",

    "EAI_AGAIN",

    "EPIPE",

    "ENETUNREACH",

    "EHOSTUNREACH",

    "UND_ERR_CONNECT_TIMEOUT",

    "UND_ERR_HEADERS_TIMEOUT",

    "UND_ERR_BODY_TIMEOUT",

    "UND_ERR_SOCKET",
  ]);

// ==========================================
// SAFE HTTP METHODS FOR AUTOMATIC RETRIES
// ==========================================

export const READ_ONLY_HTTP_METHODS:
  ReadonlySet<string> = new Set([

    "GET",

    "HEAD",

    "OPTIONS",
  ]);

// ==========================================
// EXTERNAL SIDE-EFFECT NODE TYPES
// ==========================================

export const SIDE_EFFECT_NODE_TYPES:
  ReadonlySet<string> = new Set([

    "email",

    "slack",

    "http_request",

    "integration",
  ]);