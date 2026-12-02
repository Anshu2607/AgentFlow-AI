// ==========================================
// NOTIFICATION EVENT TYPES
// ==========================================

export enum NotificationEventType {
  WORKFLOW_COMPLETED = "workflow_completed",

  WORKFLOW_FAILED = "workflow_failed",

  WORKFLOW_RECOVERED = "workflow_recovered",

  RETRIES_EXHAUSTED = "retries_exhausted",

  WEBHOOK_FAILED = "webhook_failed",

  SCHEDULE_FAILED = "schedule_failed",
}

// ==========================================
// NOTIFICATION SEVERITY
// ==========================================

export enum NotificationSeverity {
  INFO = "info",

  SUCCESS = "success",

  WARNING = "warning",

  ERROR = "error",
}

// ==========================================
// NOTIFICATION SOURCE
// ==========================================

export enum NotificationSource {
  EXECUTION = "execution",

  WEBHOOK = "webhook",

  SCHEDULE = "schedule",

  SYSTEM = "system",
}

// ==========================================
// NOTIFICATION CHANNEL
// ==========================================

export enum NotificationChannel {
  IN_APP = "in_app",
}

// ==========================================
// NOTIFICATION METADATA
// ==========================================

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

// ==========================================
// CREATE NOTIFICATION INPUT
// ==========================================

export interface CreateNotificationInput {
  ownerId: string;

  eventType: NotificationEventType;

  severity: NotificationSeverity;

  source: NotificationSource;

  title: string;

  message: string;

  metadata?: NotificationMetadata;

  deduplicationKey: string;
}

// ==========================================
// NOTIFICATION RESPONSE
// ==========================================

export interface NotificationResponse {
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

// ==========================================
// NOTIFICATION FILTERS
// ==========================================

export interface NotificationQuery {
  page?: number;

  limit?: number;

  isRead?: boolean;

  eventType?: NotificationEventType;

  severity?: NotificationSeverity;

  source?: NotificationSource;
}

// ==========================================
// NOTIFICATION PAGINATION
// ==========================================

export interface NotificationPagination {
  page: number;

  limit: number;

  total: number;

  totalPages: number;

  hasNextPage: boolean;

  hasPreviousPage: boolean;
}

// ==========================================
// NOTIFICATION LIST RESPONSE
// ==========================================

export interface NotificationListResponse {
  notifications: NotificationResponse[];

  pagination: NotificationPagination;

  unreadCount: number;
}

// ==========================================
// NOTIFICATION COUNT RESPONSE
// ==========================================

export interface NotificationCountResponse {
  totalCount: number;

  unreadCount: number;
}

// ==========================================
// NOTIFICATION UPDATE RESPONSE
// ==========================================

export interface NotificationUpdateResponse {
  matchedCount: number;

  modifiedCount: number;

  unreadCount: number;
}

// ==========================================
// NOTIFICATION DELETE RESPONSE
// ==========================================

export interface NotificationDeleteResponse {
  deletedCount: number;

  unreadCount: number;
}

// ==========================================
// NOTIFICATION PREFERENCE KEYS
// ==========================================

export type NotificationPreferenceKey =
  | "workflowCompleted"
  | "workflowFailed"
  | "workflowRecovered"
  | "retriesExhausted"
  | "webhookFailed"
  | "scheduleFailed";

// ==========================================
// EVENT TO ACCOUNT PREFERENCE MAPPING
// ==========================================

export const NOTIFICATION_PREFERENCE_MAP: Record<
  NotificationEventType,
  NotificationPreferenceKey
> = {
  [NotificationEventType.WORKFLOW_COMPLETED]:
    "workflowCompleted",

  [NotificationEventType.WORKFLOW_FAILED]:
    "workflowFailed",

  [NotificationEventType.WORKFLOW_RECOVERED]:
    "workflowRecovered",

  [NotificationEventType.RETRIES_EXHAUSTED]:
    "retriesExhausted",

  [NotificationEventType.WEBHOOK_FAILED]:
    "webhookFailed",

  [NotificationEventType.SCHEDULE_FAILED]:
    "scheduleFailed",
};

// ==========================================
// DEFAULT EVENT SEVERITY
// ==========================================

export const NOTIFICATION_EVENT_SEVERITY: Record<
  NotificationEventType,
  NotificationSeverity
> = {
  [NotificationEventType.WORKFLOW_COMPLETED]:
    NotificationSeverity.SUCCESS,

  [NotificationEventType.WORKFLOW_FAILED]:
    NotificationSeverity.ERROR,

  [NotificationEventType.WORKFLOW_RECOVERED]:
    NotificationSeverity.SUCCESS,

  [NotificationEventType.RETRIES_EXHAUSTED]:
    NotificationSeverity.WARNING,

  [NotificationEventType.WEBHOOK_FAILED]:
    NotificationSeverity.ERROR,

  [NotificationEventType.SCHEDULE_FAILED]:
    NotificationSeverity.ERROR,
};

// ==========================================
// NOTIFICATION LIMITS
// ==========================================

export const NOTIFICATION_LIMITS = {
  DEFAULT_PAGE_SIZE: 20,

  MAX_PAGE_SIZE: 100,

  MAX_TITLE_LENGTH: 150,

  MAX_MESSAGE_LENGTH: 1000,

  MAX_DEDUPLICATION_KEY_LENGTH: 200,

  RETENTION_DAYS: 90,
} as const;