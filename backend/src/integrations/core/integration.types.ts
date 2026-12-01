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

export interface IntegrationExecutionMetadata {
  provider: IntegrationProvider;
  operation: string;
  durationMs: number;
  statusCode?: number;
  attempt?: number;
  executedAt: string;
}

export interface IntegrationExecutionResult {
  success: boolean;
  data: unknown;
  metadata: IntegrationExecutionMetadata;
}

export interface IntegrationValidationResult {
  valid: boolean;
  errors: string[];
  warnings: string[];
}

export interface IntegrationHandler {
  definition: IntegrationDefinition;

  validate(
    config: Record<string, unknown>
  ): IntegrationValidationResult;

  execute(
    context: IntegrationExecutionContext
  ): Promise<IntegrationExecutionResult>;
}

export interface IntegrationRetryPolicy {
  enabled: boolean;
  maxAttempts: number;
  initialDelayMs: number;
  maxDelayMs: number;
  backoffMultiplier: number;
}

export interface IntegrationTimeoutPolicy {
  timeoutMs: number;
}

export interface IntegrationErrorDetails {
  provider: IntegrationProvider;
  operation?: string;
  code: string;
  message: string;
  retryable: boolean;
  statusCode?: number;
}