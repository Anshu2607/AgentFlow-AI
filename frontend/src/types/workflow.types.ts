export type NodeType =
  | "manual_trigger"
  | "schedule_trigger"
  | "webhook_trigger"
  | "ai_agent"
  | "http_request"
  | "email"
  | "slack"
  | "condition"
  | "transform"
  | "delay"
  | "integration"
  | "output";

export type WorkflowStatus =
  | "draft"
  | "active"
  | "archived";

export interface NodePosition {
  x: number;
  y: number;
}

export interface WorkflowNode {
  id: string;
  type: NodeType;
  label: string;
  description?: string;
  position: NodePosition;
  config: Record<string, unknown>;
}

export interface WorkflowEdge {
  id: string;
  source: string;
  target: string;
  sourceHandle?: string;
  targetHandle?: string;
  label?: string;
}

export interface Workflow {
  _id: string;
  ownerId: string;

  name: string;
  description: string;

  status: WorkflowStatus;

  nodes: WorkflowNode[];
  edges: WorkflowEdge[];

  version: number;
  tags: string[];

  createdAt: string;
  updatedAt: string;
}

export interface CreateWorkflowInput {
  name: string;
  description?: string;
  nodes?: WorkflowNode[];
  edges?: WorkflowEdge[];
  tags?: string[];
}

export interface UpdateWorkflowInput {
  name?: string;
  description?: string;
  nodes?: WorkflowNode[];
  edges?: WorkflowEdge[];
  tags?: string[];
}

export interface WorkflowQueryParams {
  page?: number;
  limit?: number;
  search?: string;
  status?: WorkflowStatus;
}

export interface Pagination {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  hasNextPage: boolean;
  hasPreviousPage: boolean;
}

export interface WorkflowListResponse {
  workflows: Workflow[];
  pagination: Pagination;
}

export interface ApiResponse<T> {
  success: boolean;
  message: string;
  data: T;
}