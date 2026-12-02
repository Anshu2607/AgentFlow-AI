export type IntegrationProvider =
  | "http"
  | "email"
  | "slack";

export type CredentialType =
  | "api_key"
  | "bearer_token"
  | "basic_auth"
  | "smtp"
  | "slack_token";

export type IntegrationCategory =
  | "network"
  | "communication"
  | "productivity"
  | "data"
  | "custom";

// ==========================================
// INTEGRATION DEFINITION
// ==========================================

export interface IntegrationDefinition {

  provider: IntegrationProvider;

  name: string;

  description: string;

  category: IntegrationCategory;

  requiresCredential: boolean;

  supportedCredentialTypes: CredentialType[];

  supportedOperations: string[];

  enabled: boolean;
}

// ==========================================
// INTEGRATION EXECUTION CONTEXT
// ==========================================

export interface IntegrationExecutionContext {

  executionId: string;

  workflowId: string;

  nodeId: string;

  userId: string;

  input: unknown;

  config: Record<string, unknown>;

  credentialId?: string;

  signal?: AbortSignal;
}

// ==========================================
// EXECUTION METADATA
// ==========================================

export interface IntegrationExecutionMetadata {

  provider: IntegrationProvider;

  operation: string;

  durationMs: number;

  statusCode?: number;

  attempt?: number;

  executedAt: string;
}

// ==========================================
// EXECUTION RESULT
// ==========================================

export interface IntegrationExecutionResult {

  success: boolean;

  data: unknown;

  metadata: IntegrationExecutionMetadata;
}

// ==========================================
// VALIDATION RESULT
// ==========================================

export interface IntegrationValidationResult {

  valid: boolean;

  errors: string[];

  warnings: string[];
}

// ==========================================
// INTEGRATION HANDLER
// ==========================================

export interface IntegrationHandler {

  definition: IntegrationDefinition;

  validate(
    config: Record<string, unknown>
  ): IntegrationValidationResult;

  execute(
    context: IntegrationExecutionContext
  ): Promise<IntegrationExecutionResult>;
}

// ==========================================
// RETRY POLICY
// ==========================================

export interface IntegrationRetryPolicy {

  enabled: boolean;

  maxAttempts: number;

  initialDelayMs: number;

  maxDelayMs: number;

  backoffMultiplier: number;
}

// ==========================================
// TIMEOUT POLICY
// ==========================================

export interface IntegrationTimeoutPolicy {

  timeoutMs: number;
}

// ==========================================
// STRUCTURED INTEGRATION ERROR
// ==========================================

export interface IntegrationErrorDetails {

  provider: IntegrationProvider;

  operation?: string;

  code: string;

  message: string;

  retryable: boolean;

  statusCode?: number;

  // Provider-requested waiting period
  // before another execution attempt.

  retryAfterMs?: number;

  // Indicates whether the failed operation
  // might already have produced an effect.

  deliveryUncertain?: boolean;
}