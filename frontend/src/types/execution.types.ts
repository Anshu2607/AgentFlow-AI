import type {
  WorkflowNode,
  WorkflowEdge,
  Pagination,
} from "./workflow.types";

import type {
  RetryAttempt,
  RetryErrorClassification,
  NodeRetrySummary,
} from "./retry.types";

// ==========================================
// WORKFLOW EXECUTION STATUS
// ==========================================

export type ExecutionStatus =
  | "pending"
  | "running"
  | "completed"
  | "failed"
  | "cancelled";

// ==========================================
// NODE EXECUTION STATUS
// ==========================================

export type NodeExecutionStatus =
  | "pending"
  | "running"
  | "completed"
  | "failed"
  | "skipped";

// ==========================================
// EXECUTION TRIGGER
// ==========================================

export type ExecutionTrigger =
  | "manual"
  | "schedule"
  | "webhook";

// ==========================================
// NODE EXECUTION RESULT
// ==========================================

export interface NodeExecutionResult {
  nodeId: string;

  nodeLabel: string;

  status: NodeExecutionStatus;

  // Node input and output.

  input?: unknown;

  output?: unknown;

  // Existing error message.

  error?: string;

  // Structured failure details.

  errorDetails?: RetryErrorClassification;

  // Individual execution attempts.

  attempts?: RetryAttempt[];

  // Retry execution statistics.

  retrySummary?: NodeRetrySummary;

  // Execution timestamps.

  startedAt?: string;

  completedAt?: string;

  durationMs?: number;
}

// ==========================================
// WORKFLOW SNAPSHOT
// ==========================================

export interface WorkflowSnapshot {
  nodes: WorkflowNode[];

  edges: WorkflowEdge[];
}

// ==========================================
// EXECUTION SUMMARY
// ==========================================

export interface ExecutionSummary {
  _id: string;

  workflowId: string;

  ownerId: string;

  workflowName: string;

  workflowVersion: number;

  status: ExecutionStatus;

  trigger: ExecutionTrigger;

  error?: string;

  startedAt?: string;

  completedAt?: string;

  durationMs?: number;

  createdAt: string;

  updatedAt: string;
}

// ==========================================
// COMPLETE EXECUTION DETAILS
// ==========================================

export interface Execution
  extends ExecutionSummary {

  workflowSnapshot: WorkflowSnapshot;

  input?: unknown;

  output?: unknown;

  nodeResults: NodeExecutionResult[];
}

// ==========================================
// MANUAL WORKFLOW EXECUTION INPUT
// ==========================================

export interface ExecuteWorkflowInput {
  input: Record<string, unknown>;
}

// ==========================================
// EXECUTION QUERY PARAMETERS
// ==========================================

export interface ExecutionQueryParams {
  page?: number;

  limit?: number;

  status?: ExecutionStatus;

  workflowId?: string;
}

// ==========================================
// EXECUTION LIST RESPONSE
// ==========================================

export interface ExecutionListResponse {
  executions: ExecutionSummary[];

  pagination: Pagination;
}