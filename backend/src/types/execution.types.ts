import type {
  WorkflowNode,
} from "./workflow.types.js";

import type {
  RetryAttempt,
  RetryErrorClassification,
  RetryOperationSafety,
} from "../workflows/retry/retry.types.js";

// ==========================================
// WORKFLOW EXECUTION STATUS
// ==========================================

export enum ExecutionStatus {

  PENDING = "pending",

  RUNNING = "running",

  COMPLETED = "completed",

  FAILED = "failed",

  CANCELLED = "cancelled",
}

// ==========================================
// NODE EXECUTION STATUS
// ==========================================

export enum NodeExecutionStatus {

  PENDING = "pending",

  RUNNING = "running",

  COMPLETED = "completed",

  FAILED = "failed",

  SKIPPED = "skipped",
}

// ==========================================
// EXECUTION TRIGGER TYPES
// ==========================================

export enum ExecutionTrigger {

  MANUAL = "manual",

  SCHEDULE = "schedule",

  WEBHOOK = "webhook",
}

// ==========================================
// NODE RETRY SUMMARY
// ==========================================

export interface NodeRetrySummary {

  // Whether automatic retries were enabled
  // for this node.

  enabled: boolean;

  // Operation safety classification used
  // by the retry executor.

  safety: RetryOperationSafety;

  // Maximum permitted execution attempts,
  // including the original attempt.

  maxAttempts: number;

  // Number of attempt records generated.

  totalAttempts: number;

  // Number of additional attempts.

  retryCount: number;

  // Total elapsed operation time,
  // including retry waiting periods.

  totalDurationMs: number;

  // Whether a retryable operation reached
  // its configured maximum attempts.

  retriesExhausted: boolean;
}

// ==========================================
// NODE EXECUTION RESULT
// ==========================================

export interface NodeExecutionResult {

  nodeId: string;

  nodeLabel: string;

  status: NodeExecutionStatus;

  // Original node input and final output.

  input?: unknown;

  output?: unknown;

  // Backward-compatible execution error.

  error?: string;

  // Structured and sanitized failure details.

  errorDetails?: RetryErrorClassification;

  // Individual execution attempt records.

  attempts?: RetryAttempt[];

  // Aggregated retry statistics.

  retrySummary?: NodeRetrySummary;

  // Node execution timestamps.

  startedAt?: Date;

  completedAt?: Date;

  // Total elapsed node duration.

  durationMs?: number;
}

// ==========================================
// EXECUTION CONTEXT
// ==========================================

export interface ExecutionContext {

  executionId: string;

  workflowId: string;

  ownerId: string;

  triggerInput: Record<string, unknown>;

  nodeOutputs: Map<string, unknown>;

  // Shared cancellation signal for the
  // entire workflow execution.

  signal: AbortSignal;
}

// ==========================================
// NODE HANDLER INPUT
// ==========================================

export interface NodeExecutionInput {

  node: WorkflowNode;

  input: unknown;

  context: ExecutionContext;
}

// ==========================================
// NODE HANDLER RESULT
// ==========================================

export interface NodeHandlerResult {

  output: unknown;

  // Optional branch selection for
  // condition nodes.

  branch?: "true" | "false";
}

// ==========================================
// NODE HANDLER CONTRACT
// ==========================================

export type NodeHandler = (

  input: NodeExecutionInput

) => Promise<NodeHandlerResult>;