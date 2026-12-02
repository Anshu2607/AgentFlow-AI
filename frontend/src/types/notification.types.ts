export type NotificationEventType =
  | "workflow_completed"
  | "workflow_failed"
  | "workflow_recovered"
  | "retries_exhausted"
  | "webhook_failed"
  | "schedule_failed";

export type NotificationSeverity =
  | "info"
  | "success"
  | "warning"
  | "error";

export type NotificationSource =
  | "execution"
  | "webhook"
  | "schedule"
  | "system";

export type NotificationChannel = "in_app";

export interface NotificationMetadata {
  workflowId?: string;
  workflowName?: string;
  executionId?: string;
  nodeId?: string;
  nodeLabel?: string;
  webhookId?: string;
  scheduleId?: string;
  retryCount?: number;
  recoveredNodes?: number;
  exhaustedNodes?: number;
  durationMs?: number;
  errorCode?: string;
  errorCategory?: string;
}

export interface Notification {
  id: string;
  eventType: NotificationEventType;
  severity: NotificationSeverity;
  source: NotificationSource;
  channel: NotificationChannel;
  title: string;
  message: string;
  metadata: NotificationMetadata;
  isRead: boolean;
  readAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface NotificationQueryParams {
  page?: number;
  limit?: number;
  isRead?: boolean;
  eventType?: NotificationEventType;
  severity?: NotificationSeverity;
  source?: NotificationSource;
}

export interface NotificationPagination {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  hasNextPage: boolean;
  hasPreviousPage: boolean;
}

export interface NotificationListResponse {
  notifications: Notification[];
  pagination: NotificationPagination;
  unreadCount: number;
}

export interface NotificationCountResponse {
  totalCount: number;
  unreadCount: number;
}

export interface UnreadNotificationCountResponse {
  unreadCount: number;
}

export interface NotificationUpdateResponse {
  matchedCount: number;
  modifiedCount: number;
  unreadCount: number;
}

export interface NotificationDeleteResponse {
  deletedCount: number;
  unreadCount: number;
}

export interface UpdateNotificationReadInput {
  isRead: boolean;
}

export interface ClearReadNotificationsInput {
  confirm: true;
}

export type NotificationReadFilter =
  | "all"
  | "unread"
  | "read";

export type NotificationSeverityFilter =
  | "all"
  | NotificationSeverity;

export type NotificationEventFilter =
  | "all"
  | NotificationEventType;

export type NotificationSourceFilter =
  | "all"
  | NotificationSource;

export const NOTIFICATION_EVENT_LABELS: Record<
  NotificationEventType,
  string
> = {
  workflow_completed: "Workflow completed",
  workflow_failed: "Workflow failed",
  workflow_recovered: "Workflow recovered",
  retries_exhausted: "Retries exhausted",
  webhook_failed: "Webhook failed",
  schedule_failed: "Schedule failed",
};

export const NOTIFICATION_SOURCE_LABELS: Record<
  NotificationSource,
  string
> = {
  execution: "Workflow execution",
  webhook: "Webhook",
  schedule: "Scheduled workflow",
  system: "System",
};

export const NOTIFICATION_SEVERITY_LABELS: Record<
  NotificationSeverity,
  string
> = {
  info: "Information",
  success: "Success",
  warning: "Warning",
  error: "Error",
};

export const NOTIFICATION_EVENT_TYPES:
  readonly NotificationEventType[] = [
    "workflow_completed",
    "workflow_failed",
    "workflow_recovered",
    "retries_exhausted",
    "webhook_failed",
    "schedule_failed",
  ];

export const NOTIFICATION_CONFIG = {
  DEFAULT_PAGE_SIZE: 20,
  MAX_PAGE_SIZE: 100,
  DROPDOWN_LIMIT: 6,
  POLLING_INTERVAL_MS: 30000,
  RETENTION_DAYS: 90,
} as const;

export const DEFAULT_NOTIFICATION_PAGINATION:
  NotificationPagination = {
    page: 1,
    limit: NOTIFICATION_CONFIG.DEFAULT_PAGE_SIZE,
    total: 0,
    totalPages: 0,
    hasNextPage: false,
    hasPreviousPage: false,
  };