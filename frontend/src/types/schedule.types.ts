export type ScheduleRunStatus =
  | "never_run"
  | "running"
  | "completed"
  | "failed";

export interface ScheduleTriggerConfig {
  cronExpression: string;
  timezone: string;
  input: Record<string, unknown>;
}

export interface Schedule {
  _id: string;
  ownerId: string;
  workflowId: string;
  name: string;
  description: string;

  cronExpression: string;
  timezone: string;
  input: Record<string, unknown>;

  isActive: boolean;

  nextRunAt: string | null;
  lastRunAt: string | null;
  lastScheduledAt: string | null;
  lastCompletedAt: string | null;
  lastExecutionId: string | null;

  lastRunStatus: ScheduleRunStatus;
  lastError: string | null;

  runCount: number;
  successCount: number;
  failureCount: number;

  createdAt: string;
  updatedAt: string;
}

export interface CreateScheduleInput {
  workflowId: string;
  name: string;
  description?: string;
  cronExpression: string;
  timezone: string;
  input: Record<string, unknown>;
}

export interface UpdateScheduleInput {
  name?: string;
  description?: string;
  isActive?: boolean;
}

export interface ScheduleQueryParams {
  page?: number;
  limit?: number;
  workflowId?: string;
  isActive?: boolean;
}

export interface SchedulePagination {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  hasNextPage: boolean;
  hasPreviousPage: boolean;
}

export interface ScheduleListResponse {
  schedules: Schedule[];
  pagination: SchedulePagination;
}

export interface SchedulePreviewInput {
  cronExpression: string;
  timezone: string;
  count?: number;
}

export interface SchedulePreviewItem {
  scheduledAt: string;
  localTime: string;
  timezone: string;
}

export interface SchedulePreviewResult {
  cronExpression: string;
  timezone: string;
  nextRunAt: string;
  upcomingRuns: SchedulePreviewItem[];
}

export interface ScheduleApiResponse<T> {
  success: boolean;
  message: string;
  data: T;
}