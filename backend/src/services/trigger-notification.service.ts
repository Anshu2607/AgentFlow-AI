import {
  notificationService,
} from "./notification.service.js";

import {
  NotificationEventType,
  NotificationSeverity,
  NotificationSource,
} from "../types/notification.types.js";

interface WebhookFailureInput {
  ownerId: string;
  workflowId: string;
  recordId: string;
  executionId?: string;
}

interface ScheduleFailureInput {
  ownerId: string;
  workflowId: string;
  scheduleId: string;
  scheduledAt: Date;
}

// ==========================================
// TRIGGER NOTIFICATION SERVICE
// ==========================================

class TriggerNotificationService {

  async publishWebhookFailure(
    input: WebhookFailureInput
  ): Promise<void> {
    try {
      await notificationService.create({
        ownerId: input.ownerId,

        eventType:
          NotificationEventType.WEBHOOK_FAILED,

        severity:
          NotificationSeverity.ERROR,

        source:
          NotificationSource.WEBHOOK,

        title: "Webhook processing failed",

        message:
          "An authenticated webhook event could not be fully processed. Review the associated workflow and execution history before retrying.",

        metadata: {
          workflowId: input.workflowId,

          ...(input.executionId
            ? { executionId: input.executionId }
            : {}),

          errorCode: "WEBHOOK_PROCESSING_FAILED",
        },

        deduplicationKey:
          `webhook-event:${input.recordId}:processing-failed`,
      });

    } catch {
      console.warn(
        "[TriggerNotification] Unable to publish webhook failure.",
        {
          recordId: input.recordId,
        }
      );
    }
  }

  async publishScheduleFailure(
    input: ScheduleFailureInput
  ): Promise<void> {
    try {
      await notificationService.create({
        ownerId: input.ownerId,

        eventType:
          NotificationEventType.SCHEDULE_FAILED,

        severity:
          NotificationSeverity.ERROR,

        source:
          NotificationSource.SCHEDULE,

        title: "Scheduled workflow could not start",

        message:
          "A scheduled workflow invocation failed before returning an execution result. Review the workflow status, schedule configuration and execution history.",

        metadata: {
          workflowId: input.workflowId,
          scheduleId: input.scheduleId,

          errorCode: "SCHEDULE_INVOCATION_FAILED",
        },

        deduplicationKey:
          `schedule:${input.scheduleId}:${input.scheduledAt.toISOString()}:invocation-failed`,
      });

    } catch {
      console.warn(
        "[TriggerNotification] Unable to publish schedule failure.",
        {
          scheduleId: input.scheduleId,
        }
      );
    }
  }
}

export const triggerNotificationService =
  new TriggerNotificationService();

export default triggerNotificationService;