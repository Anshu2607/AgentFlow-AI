import type {
  WorkflowNode,
  WorkflowEdge,
  Pagination,
} from "./workflow.types";

export type ExecutionStatus =
  | "pending"
  | "running"
  | "completed"
  | "failed"
  | "cancelled";

export type NodeExecutionStatus =
  | "pending"
  | "running"
  | "completed"
  | "failed"
  | "skipped";

export type ExecutionTrigger =
  | "manual"
  | "schedule"
  | "webhook";

export interface NodeExecutionResult {
  nodeId: string;
  nodeLabel: string;

  status: NodeExecutionStatus;

  input?: unknown;
  output?: unknown;

  error?: string;

  startedAt?: string;
  completedAt?: string;
  durationMs?: number;
}

export interface WorkflowSnapshot {
  nodes: WorkflowNode[];
  edges: WorkflowEdge[];
}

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

export interface Execution extends ExecutionSummary {
  workflowSnapshot: WorkflowSnapshot;

  input?: unknown;
  output?: unknown;

  nodeResults: NodeExecutionResult[];
}

export interface ExecuteWorkflowInput {
  input: Record<string, unknown>;
}

export interface ExecutionQueryParams {
  page?: number;
  limit?: number;
  status?: ExecutionStatus;
  workflowId?: string;
}

export interface ExecutionListResponse {
  executions: ExecutionSummary[];
  pagination: Pagination;
}