import type {
  RetryPolicy,
} from "../workflows/retry/retry.types.js";

// ==========================================
// WORKFLOW NODE TYPES
// ==========================================

export enum NodeType {

  MANUAL_TRIGGER = "manual_trigger",

  SCHEDULE_TRIGGER = "schedule_trigger",

  WEBHOOK_TRIGGER = "webhook_trigger",

  AI_AGENT = "ai_agent",

  HTTP_REQUEST = "http_request",

  EMAIL = "email",

  SLACK = "slack",

  CONDITION = "condition",

  TRANSFORM = "transform",

  DELAY = "delay",

  INTEGRATION = "integration",

  OUTPUT = "output",
}

// ==========================================
// WORKFLOW STATUS
// ==========================================

export enum WorkflowStatus {

  DRAFT = "draft",

  ACTIVE = "active",

  ARCHIVED = "archived",
}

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

  // Optional node-level retry configuration.
  //
  // Kept outside the provider configuration
  // to preserve strict integration validation.
  //
  // Existing nodes without this property
  // retain their original execution behaviour.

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