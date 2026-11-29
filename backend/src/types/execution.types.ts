import type {
  WorkflowNode,
} from "./workflow.types.js";

export enum ExecutionStatus {
  PENDING = "pending",
  RUNNING = "running",
  COMPLETED = "completed",
  FAILED = "failed",
  CANCELLED = "cancelled",
}

export enum NodeExecutionStatus {
  PENDING = "pending",
  RUNNING = "running",
  COMPLETED = "completed",
  FAILED = "failed",
  SKIPPED = "skipped",
}

export enum ExecutionTrigger {
  MANUAL = "manual",
  SCHEDULE = "schedule",
  WEBHOOK = "webhook",
}

export interface NodeExecutionResult {
  nodeId: string;
  nodeLabel: string;
  status: NodeExecutionStatus;

  input?: unknown;
  output?: unknown;

  error?: string;

  startedAt?: Date;
  completedAt?: Date;
  durationMs?: number;
}

export interface ExecutionContext {
  executionId: string;
  workflowId: string;
  ownerId: string;

  triggerInput: Record<string, unknown>;

  nodeOutputs: Map<string, unknown>;

  signal: AbortSignal;
}

export interface NodeExecutionInput {
  node: WorkflowNode;

  input: unknown;

  context: ExecutionContext;
}

export interface NodeHandlerResult {
  output: unknown;

  branch?: "true" | "false";
}

export type NodeHandler = (
  input: NodeExecutionInput
) => Promise<NodeHandlerResult>;