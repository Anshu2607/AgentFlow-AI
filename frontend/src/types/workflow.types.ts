import type {
  RetryPolicy,
} from "./retry.types";

// ==========================================
// WORKFLOW NODE TYPES
// ==========================================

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

// ==========================================
// WORKFLOW STATUS
// ==========================================

export type WorkflowStatus =
  | "draft"
  | "active"
  | "archived";

// ==========================================
// NODE POSITION
// ==========================================

export interface NodePosition {
  x: number;
  y: number;
}

// ==========================================
// WORKFLOW NODE
// ==========================================

export interface WorkflowNode {
  id: string;

  type: NodeType;

  label: string;

  description?: string;

  position: NodePosition;

  config: Record<string, unknown>;

  // Optional node-level retry policy.
  // Stored independently of provider configuration.

  retryPolicy?: RetryPolicy;
}

// ==========================================
// WORKFLOW EDGE
// ==========================================

export interface WorkflowEdge {
  id: string;

  source: string;

  target: string;

  sourceHandle?: string;

  targetHandle?: string;

  label?: string;
}

// ==========================================
// WORKFLOW
// ==========================================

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

// ==========================================
// CREATE WORKFLOW INPUT
// ==========================================

export interface CreateWorkflowInput {
  name: string;

  description?: string;

  nodes?: WorkflowNode[];

  edges?: WorkflowEdge[];

  tags?: string[];
}

// ==========================================
// UPDATE WORKFLOW INPUT
// ==========================================

export interface UpdateWorkflowInput {
  name?: string;

  description?: string;

  nodes?: WorkflowNode[];

  edges?: WorkflowEdge[];

  tags?: string[];
}

// ==========================================
// WORKFLOW QUERY PARAMETERS
// ==========================================

export interface WorkflowQueryParams {
  page?: number;

  limit?: number;

  search?: string;

  status?: WorkflowStatus;
}

// ==========================================
// PAGINATION
// ==========================================

export interface Pagination {
  page: number;

  limit: number;

  total: number;

  totalPages: number;

  hasNextPage: boolean;

  hasPreviousPage: boolean;
}

// ==========================================
// WORKFLOW LIST RESPONSE
// ==========================================

export interface WorkflowListResponse {
  workflows: Workflow[];

  pagination: Pagination;
}

// ==========================================
// GENERIC API RESPONSE
// ==========================================

export interface ApiResponse<T> {
  success: boolean;

  message: string;

  data: T;
}