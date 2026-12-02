// ==========================================
// RETRY POLICY TYPES
// ==========================================

export type RetryStrategy =
  | "fixed"
  | "exponential";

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

// ==========================================
// RETRY POLICY
// ==========================================

export interface RetryPolicy {

  enabled: boolean;

  // Includes the original execution attempt.

  maxAttempts: number;

  strategy: RetryStrategy;

  initialDelayMs: number;

  maxDelayMs: number;

  backoffMultiplier: number;

  jitter: boolean;

  retryableCategories: RetryErrorCategory[];
}

// ==========================================
// ERROR CLASSIFICATION
// ==========================================

export interface RetryErrorClassification {

  category: RetryErrorCategory;

  code: string;

  message: string;

  retryable: boolean;

  statusCode?: number;

  retryAfterMs?: number;

  // Indicates whether an external action
  // might already have been performed.

  deliveryUncertain: boolean;
}

// ==========================================
// OPERATION SAFETY
// ==========================================

export type RetryOperationSafety =
  | "read_only"
  | "idempotent"
  | "non_idempotent"
  | "unknown";

export interface RetryOperationContext {

  executionId: string;

  workflowId: string;

  nodeId: string;

  nodeType: string;

  safety: RetryOperationSafety;

  signal?: AbortSignal;
}

// ==========================================
// RETRY ATTEMPT STATUS
// ==========================================

export type RetryAttemptStatus =
  | "running"
  | "completed"
  | "failed"
  | "cancelled";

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
// RETRY DECISION
// ==========================================

export interface RetryDecision {

  shouldRetry: boolean;

  reason: string;

  delayMs?: number;
}

// ==========================================
// RETRY EXECUTION OPTIONS
// ==========================================

export interface RetryExecutionOptions {

  policy: RetryPolicy;

  context: RetryOperationContext;

  onAttempt?: (
    attempt: RetryAttempt
  ) => void | Promise<void>;
}

// ==========================================
// RETRY EXECUTION RESULT
// ==========================================

export interface RetryExecutionResult<T> {

  success: boolean;

  output?: T;

  error?: RetryErrorClassification;

  attempts: RetryAttempt[];

  totalAttempts: number;

  totalDurationMs: number;

  retriesExhausted: boolean;
}

// ==========================================
// RETRY OPERATION
// ==========================================

export type RetryOperation<T> = (
  attemptNumber: number,
  signal?: AbortSignal
) => Promise<T>;