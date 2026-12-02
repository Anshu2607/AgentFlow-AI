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

export enum WorkflowStatus {
  DRAFT = "draft",
  ACTIVE = "active",
  ARCHIVED = "archived",
}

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