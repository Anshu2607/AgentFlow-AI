import type {
  LucideIcon,
} from "lucide-react";

import type {
  WorkflowNode,
  WorkflowEdge,
} from "../../types/workflow.types";

import type {
  RetryPolicy,
} from "../../types/retry.types";

// ==========================================
// EDITOR NODE TYPES
// ==========================================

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

// ==========================================
// NODE CATEGORIES
// ==========================================

export type NodeCategory =
  | "trigger"
  | "intelligence"
  | "integration"
  | "logic"
  | "processing"
  | "utility"
  | "output";

// ==========================================
// WEBHOOK CONFIGURATION
// ==========================================

export type WebhookAuthentication =
  | "secret_token"
  | "hmac_sha256";

export interface WebhookTriggerConfig {
  authentication: WebhookAuthentication;

  responseMode: "accepted";
}

// ==========================================
// SCHEDULE CONFIGURATION
// ==========================================

export interface ScheduleTriggerConfig {
  cronExpression: string;

  timezone: string;

  input: Record<string, unknown>;
}

// ==========================================
// EMAIL CONFIGURATION
// ==========================================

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

// ==========================================
// SLACK CONFIGURATION
// ==========================================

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

// ==========================================
// NODE LIBRARY DEFINITION
// ==========================================

export interface EditorNodeDefinition {
  type: EditorNodeType;

  label: string;

  description: string;

  category: NodeCategory;

  icon: LucideIcon;

  color: string;

  defaultConfig: Record<string, unknown>;

  // Optional retry defaults for future
  // node library configurations.

  defaultRetryPolicy?: RetryPolicy;

  hasInput: boolean;

  hasOutput: boolean;
}

// ==========================================
// EDITOR NODE POSITION
// ==========================================

export interface EditorPosition {
  x: number;

  y: number;
}

// ==========================================
// NODE CONFIGURATION UPDATE
// ==========================================

export interface EditorNodeConfigurationUpdate {
  label: string;

  description: string;

  config: Record<string, unknown>;

  retryPolicy?: RetryPolicy;
}

// ==========================================
// EDITOR WORKFLOW
// ==========================================

export interface EditorWorkflow {
  id: string | null;

  name: string;

  description: string;

  tags: string[];

  nodes: WorkflowNode[];

  edges: WorkflowEdge[];

  version: number;
}

// ==========================================
// VALIDATION ISSUE
// ==========================================

export interface EditorValidationIssue {
  severity: "error" | "warning";

  message: string;

  nodeId?: string;

  edgeId?: string;
}

// ==========================================
// VALIDATION RESULT
// ==========================================

export interface EditorValidationResult {
  valid: boolean;

  errors: EditorValidationIssue[];

  warnings: EditorValidationIssue[];
}

// ==========================================
// EDITOR HISTORY SNAPSHOT
// ==========================================

export interface EditorHistorySnapshot {
  nodes: WorkflowNode[];

  edges: WorkflowEdge[];
}

// ==========================================
// EDITOR SELECTION
// ==========================================

export interface EditorSelection {
  nodeId: string | null;

  edgeId: string | null;
}

// ==========================================
// EDITOR SAVE STATUS
// ==========================================

export type EditorSaveStatus =
  | "idle"
  | "unsaved"
  | "saving"
  | "saved"
  | "error";