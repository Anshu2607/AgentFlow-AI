import {
  notificationService,
} from "./notification.service.js";

import {
  NotificationEventType,
  NotificationSource,
  NOTIFICATION_EVENT_SEVERITY,
} from "../types/notification.types.js";

import type {
  CreateNotificationInput,
  NotificationMetadata,
} from "../types/notification.types.js";

import {
  ExecutionStatus,
  ExecutionTrigger,
  NodeExecutionStatus,
} from "../types/execution.types.js";

// ==========================================
// EXECUTION NOTIFICATION INPUT
// ==========================================

interface ExecutionNotificationNode {
  status: string;

  retrySummary?: {
    retryCount?: number;
    retriesExhausted?: boolean;
  } | undefined;

  attempts?: ReadonlyArray<unknown> | undefined;
}

interface ExecutionNotificationInput {
  ownerId: string;
  executionId: string;
  workflowId: string;
  workflowName: string;
  status: string;
  trigger: string;
  durationMs?: number | undefined;
  nodeResults: ReadonlyArray<ExecutionNotificationNode>;
}

// ==========================================
// RETRY STATISTICS
// ==========================================

function getRetryCount(
  node: ExecutionNotificationNode
): number {
  const count =
    node.retrySummary?.retryCount ??
    Math.max(0, (node.attempts?.length ?? 0) - 1);

  return Number.isSafeInteger(count) &&
    count >= 0
    ? count
    : 0;
}

function getRetryStatistics(
  nodes: ReadonlyArray<ExecutionNotificationNode>
) {
  let retryCount = 0;
  let recoveredNodes = 0;
  let exhaustedNodes = 0;

  for (const node of nodes) {
    const retries = getRetryCount(node);

    retryCount += retries;

    if (
      node.status === NodeExecutionStatus.COMPLETED &&
      retries > 0
    ) {
      recoveredNodes++;
    }

    if (
      node.retrySummary?.retriesExhausted === true
    ) {
      exhaustedNodes++;
    }
  }

  return {
    retryCount,
    recoveredNodes,
    exhaustedNodes,
  };
}

// ==========================================
// NOTIFICATION CONTENT
// ==========================================

function createNotificationEvent(
  execution: ExecutionNotificationInput,
  eventType: NotificationEventType,
  title: string,
  message: string,
  metadata: NotificationMetadata,
  source = NotificationSource.EXECUTION
): CreateNotificationInput {
  return {
    ownerId: execution.ownerId,
    eventType,

    severity:
      NOTIFICATION_EVENT_SEVERITY[eventType],

    source,
    title,
    message,
    metadata,

    deduplicationKey:
      `execution:${execution.executionId}:${eventType}`,
  };
}

// ==========================================
// GENERATE EXECUTION EVENTS
// ==========================================

function buildExecutionNotifications(
  execution: ExecutionNotificationInput
): CreateNotificationInput[] {
  const notifications: CreateNotificationInput[] = [];

  const isCompleted =
    execution.status === ExecutionStatus.COMPLETED;

  const isFailed =
    execution.status === ExecutionStatus.FAILED;

  if (!isCompleted && !isFailed) {
    return notifications;
  }

  const workflowName =
    execution.workflowName.trim().slice(0, 150) ||
    "Workflow";

  const statistics =
    getRetryStatistics(execution.nodeResults);

  const metadata: NotificationMetadata = {
    workflowId: execution.workflowId,
    workflowName,
    executionId: execution.executionId,

    retryCount: statistics.retryCount,
    recoveredNodes: statistics.recoveredNodes,
    exhaustedNodes: statistics.exhaustedNodes,

    ...(typeof execution.durationMs === "number" &&
      Number.isFinite(execution.durationMs) &&
      execution.durationMs >= 0
      ? {
          durationMs: execution.durationMs,
        }
      : {}),
  };

  // ========================================
  // WORKFLOW COMPLETED
  // ========================================

  if (isCompleted) {
    notifications.push(
      createNotificationEvent(
        execution,
        NotificationEventType.WORKFLOW_COMPLETED,
        "Workflow completed",
        `"${workflowName}" completed successfully.`,
        metadata
      )
    );
  }

  // ========================================
  // WORKFLOW FAILED
  // ========================================

  if (isFailed) {
    notifications.push(
      createNotificationEvent(
        execution,
        NotificationEventType.WORKFLOW_FAILED,
        "Workflow execution failed",
        `"${workflowName}" failed during execution. Open the execution details for more information.`,
        metadata
      )
    );
  }

  // ========================================
  // WORKFLOW RECOVERED
  // ========================================

  if (
    isCompleted &&
    statistics.recoveredNodes > 0
  ) {
    notifications.push(
      createNotificationEvent(
        execution,
        NotificationEventType.WORKFLOW_RECOVERED,
        "Workflow recovered successfully",

        `"${workflowName}" completed after recovering ${statistics.recoveredNodes} node(s) through automatic retries.`,

        metadata
      )
    );
  }

  // ========================================
  // RETRIES EXHAUSTED
  // ========================================

  if (statistics.exhaustedNodes > 0) {
    notifications.push(
      createNotificationEvent(
        execution,
        NotificationEventType.RETRIES_EXHAUSTED,
        "Retry attempts exhausted",

        `${statistics.exhaustedNodes} node(s) in "${workflowName}" exhausted their configured retry attempts.`,

        metadata
      )
    );
  }

  // ========================================
  // WEBHOOK EXECUTION FAILED
  // ========================================

  if (
    isFailed &&
    execution.trigger === ExecutionTrigger.WEBHOOK
  ) {
    notifications.push(
      createNotificationEvent(
        execution,
        NotificationEventType.WEBHOOK_FAILED,
        "Webhook execution failed",

        `A webhook-triggered execution of "${workflowName}" failed.`,

        metadata,
        NotificationSource.WEBHOOK
      )
    );
  }

  // ========================================
  // SCHEDULED EXECUTION FAILED
  // ========================================

  if (
    isFailed &&
    execution.trigger === ExecutionTrigger.SCHEDULE
  ) {
    notifications.push(
      createNotificationEvent(
        execution,
        NotificationEventType.SCHEDULE_FAILED,
        "Scheduled execution failed",

        `A scheduled execution of "${workflowName}" failed.`,

        metadata,
        NotificationSource.SCHEDULE
      )
    );
  }

  return notifications;
}

// ==========================================
// DELIVERY SERVICE
// ==========================================

export const executionNotificationService = {
  async publish(
    execution: ExecutionNotificationInput
  ): Promise<void> {
    try {
      const notifications =
        buildExecutionNotifications(execution);

      if (notifications.length === 0) {
        return;
      }

      const results = await Promise.allSettled(
        notifications.map((notification) =>
          notificationService.create(notification)
        )
      );

      results.forEach((result, index) => {
        if (result.status === "rejected") {
          console.warn(
            "[ExecutionNotification] Delivery failed",
            {
              executionId: execution.executionId,

              eventType:
                notifications[index]?.eventType,
            }
          );
        }
      });
    } catch {
      // Notification failures must never change
      // the persisted workflow execution status.

      console.warn(
        "[ExecutionNotification] Unable to publish events",
        {
          executionId: execution.executionId,
        }
      );
    }
  },
};

export default executionNotificationService;