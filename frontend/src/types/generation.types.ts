import type {
  CreateWorkflowInput,
} from "./workflow.types";

export type GenerationStatus =
  | "generating"
  | "pending_approval"
  | "approving"
  | "approved"
  | "rejected"
  | "unsupported"
  | "failed";

export interface GenerationEvent {
  stage: string;
  attempt: number;
  message: string;
  timestamp: string;
}

export interface WorkflowProposal {
  supported: boolean;

  explanation: string;

  assumptions: string[];

  limitations: string[];

  exampleInput: Record<string, unknown>;

  workflow: CreateWorkflowInput | null;

  model: string;

  durationMs: number;
}

export interface GenerationSummary {
  _id: string;

  ownerId: string;

  instruction: string;

  status: GenerationStatus;

  attempts: number;

  errors: string[];

  model: string | null;

  durationMs?: number;

  workflowId: string | null;

  approvedAt?: string;

  rejectedAt?: string;

  completedAt?: string;

  createdAt: string;

  updatedAt: string;
}

export interface Generation
  extends GenerationSummary {

  proposal: WorkflowProposal | null;

  history: GenerationEvent[];
}

export interface GenerateWorkflowInput {
  instruction: string;
}

export interface GenerationListParams {
  page?: number;

  limit?: number;

  status?: GenerationStatus;
}

export interface GenerationPagination {
  page: number;

  limit: number;

  total: number;

  totalPages: number;

  hasNextPage: boolean;

  hasPreviousPage: boolean;
}

export interface GenerationListResponse {
  generations: GenerationSummary[];

  pagination: GenerationPagination;
}

export interface GenerationApiResponse<T> {
  success: boolean;

  message: string;

  data: T;
}