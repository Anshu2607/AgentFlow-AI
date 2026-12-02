import type { LucideIcon } from "lucide-react";

import type {
  WorkflowNode,
  WorkflowEdge,
} from "../../types/workflow.types";

export type EditorNodeType =
  | "manual_trigger"
  | "webhook_trigger"
  | "schedule_trigger"
  | "ai_agent"
  | "http_request"
  | "email"
  | "slack"
  | "condition"
  | "transform"
  | "delay"
  | "output";

export type NodeCategory =
  | "trigger"
  | "intelligence"
  | "integration"
  | "logic"
  | "processing"
  | "utility"
  | "output";

// Webhook configuration.

export type WebhookAuthentication =
  | "secret_token"
  | "hmac_sha256";

export interface WebhookTriggerConfig {
  authentication: WebhookAuthentication;
  responseMode: "accepted";
}

// Schedule configuration.

export interface ScheduleTriggerConfig {
  cronExpression: string;
  timezone: string;
  input: Record<string, unknown>;
}

// Email integration configuration.

export type EmailFormat =
  | "text"
  | "html";

export type EmailInputMode =
  | "static"
  | "dynamic";

export interface EmailNodeConfig {
  credentialId: string;

  to: string[];
  cc: string[];
  bcc: string[];

  toField?: string;

  subject: string;
  subjectField?: string;

  body: string;
  bodyField?: string;

  format: EmailFormat;

  timeoutMs: number;
}

// Slack integration configuration.

export type SlackMessageFormat =
  | "text"
  | "mrkdwn";

export type SlackInputMode =
  | "static"
  | "dynamic";

export interface SlackNodeConfig {
  credentialId: string;

  channelId: string;

  message: string;

  messageField?: string;

  format: SlackMessageFormat;

  timeoutMs: number;
}

// Node library definition.

export interface EditorNodeDefinition {
  type: EditorNodeType;

  label: string;

  description: string;

  category: NodeCategory;

  icon: LucideIcon;

  color: string;

  defaultConfig: Record<string, unknown>;

  hasInput: boolean;

  hasOutput: boolean;
}

export interface EditorPosition {
  x: number;
  y: number;
}

export interface EditorWorkflow {
  id: string | null;

  name: string;

  description: string;

  tags: string[];

  nodes: WorkflowNode[];

  edges: WorkflowEdge[];

  version: number;
}

export interface EditorValidationIssue {
  severity: "error" | "warning";

  message: string;

  nodeId?: string;

  edgeId?: string;
}

export interface EditorValidationResult {
  valid: boolean;

  errors: EditorValidationIssue[];

  warnings: EditorValidationIssue[];
}

export interface EditorHistorySnapshot {
  nodes: WorkflowNode[];

  edges: WorkflowEdge[];
}

export interface EditorSelection {
  nodeId: string | null;

  edgeId: string | null;
}

export type EditorSaveStatus =
  | "idle"
  | "unsaved"
  | "saving"
  | "saved"
  | "error";