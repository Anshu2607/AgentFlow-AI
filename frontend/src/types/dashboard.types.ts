import type {
  WorkflowStatus,
} from "./workflow.types";

import type {
  ExecutionStatus,
  ExecutionTrigger,
} from "./execution.types";

export interface WorkflowStatistics {
  total: number;
  active: number;
  draft: number;
  archived: number;
}

export interface ExecutionStatistics {
  total: number;
  completed: number;
  failed: number;
  running: number;
  pending: number;
  cancelled: number;

  successRate: number | null;
  averageDurationMs: number | null;
}

export interface RecentWorkflow {
  _id: string;
  name: string;
  description: string;
  status: WorkflowStatus;
  version: number;
  nodeCount: number;
  updatedAt: string;
}

export interface RecentExecution {
  _id: string;
  workflowId: string;
  workflowName: string;
  status: ExecutionStatus;
  trigger: ExecutionTrigger;
  durationMs?: number;
  createdAt: string;
}

export interface DashboardStatistics {
  workflows: WorkflowStatistics;

  executions: ExecutionStatistics;

  recentWorkflows: RecentWorkflow[];

  recentExecutions: RecentExecution[];
}