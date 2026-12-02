// ==========================================
// RETRY STRATEGY
// ==========================================

export type RetryStrategy =
  | "fixed"
  | "exponential";

// ==========================================
// RETRY ERROR CATEGORIES
// ==========================================

export type RetryErrorCategory =
  | "network"
  | "timeout"
  | "rate_limit"
  | "server_error"
  | "authentication"
  | "authorization"
  | "validation"
  | "configuration"
  | "cancelled"
  | "unknown";

export type ConfigurableRetryCategory =
  | "network"
  | "timeout"
  | "rate_limit"
  | "server_error";

// ==========================================
// RETRY POLICY
// ==========================================

export interface RetryPolicy {

  enabled: boolean;

  maxAttempts: number;

  strategy: RetryStrategy;

  initialDelayMs: number;

  maxDelayMs: number;

  backoffMultiplier: number;

  jitter: boolean;

  retryableCategories:
    ConfigurableRetryCategory[];
}

// ==========================================
// OPERATION SAFETY
// ==========================================

export type RetryOperationSafety =
  | "read_only"
  | "idempotent"
  | "non_idempotent"
  | "unknown";

// ==========================================
// RETRY ERROR DETAILS
// ==========================================

export interface RetryErrorClassification {

  category: RetryErrorCategory;

  code: string;

  message: string;

  retryable: boolean;

  statusCode?: number;

  retryAfterMs?: number;

  deliveryUncertain: boolean;
}

// ==========================================
// RETRY ATTEMPT STATUS
// ==========================================

export type RetryAttemptStatus =
  | "running"
  | "completed"
  | "failed"
  | "cancelled";

// ==========================================
// EXECUTION ATTEMPT
// ==========================================

export interface RetryAttempt {

  attemptNumber: number;

  status: RetryAttemptStatus;

  startedAt: string;

  completedAt?: string;

  durationMs?: number;

  error?: RetryErrorClassification;

  nextRetryDelayMs?: number;
}

// ==========================================
// NODE RETRY SUMMARY
// ==========================================

export interface NodeRetrySummary {

  enabled: boolean;

  safety: RetryOperationSafety;

  maxAttempts: number;

  totalAttempts: number;

  retryCount: number;

  totalDurationMs: number;

  retriesExhausted: boolean;
}

// ==========================================
// RETRY CATEGORY DEFINITION
// ==========================================

export interface RetryCategoryDefinition {

  value: ConfigurableRetryCategory;

  label: string;

  description: string;
}

// ==========================================
// RETRY SAFETY INFORMATION
// ==========================================

export interface RetrySafetyInformation {

  safety: RetryOperationSafety;

  supported: boolean;

  reason: string;
}

// ==========================================
// RETRY DELAY PREVIEW
// ==========================================

export interface RetryDelayPreview {

  failedAttempt: number;

  nextAttempt: number;

  baseDelayMs: number;

  minimumDelayMs: number;

  maximumDelayMs: number;
}

// ==========================================
// RETRY VALIDATION RESULT
// ==========================================

export interface RetryValidationResult {

  valid: boolean;

  errors: string[];
}