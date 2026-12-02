import type {
  Request,
  Response,
  NextFunction,
} from "express";

import {
  webhookReceiverService,
} from "../triggers/webhook/webhook-receiver.service.js";

import {
  webhookEventService,
} from "../triggers/webhook/webhook-event.service.js";

import {
  WebhookServiceError,
} from "../triggers/webhook/webhook.service.js";

import {
  executeWebhookWorkflow,
} from "../services/execution.service.js";

import {
  triggerNotificationService,
} from "../services/trigger-notification.service.js";

import {
  ExecutionStatus,
} from "../types/execution.types.js";

// ==========================================
// CONCURRENCY PROTECTION
// ==========================================

const MAX_CONCURRENT_EXECUTIONS = 5;

let activeExecutions = 0;

interface AuthenticatedEventContext {
  ownerId: string;
  workflowId: string;
  recordId: string;
}

// ==========================================
// RECEIVE WEBHOOK
// ==========================================

export const receiveWebhook = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {

  let recordId: string | undefined;

  let executionId: string | undefined;

  let executionSlotAcquired = false;

  let eventClaimed = false;

  let executionReturned = false;

  let executionReportedFailure = false;

  let eventFinalized = false;

  let authenticatedEvent:
    AuthenticatedEventContext | undefined;

  res.setHeader("Cache-Control", "no-store");

  try {
    // 1. Validate endpoint.

    const endpointId = req.params.endpointId;

    if (typeof endpointId !== "string") {
      throw new WebhookServiceError(
        400,
        "Invalid webhook endpoint."
      );
    }

    // 2. Validate raw request body.

    if (!req.is("application/json")) {
      throw new WebhookServiceError(
        415,
        "Content-Type must be application/json."
      );
    }

    if (!Buffer.isBuffer(req.body)) {
      throw new WebhookServiceError(
        400,
        "Raw webhook payload is required."
      );
    }

    // 3. Apply concurrency protection.

    if (
      activeExecutions >= MAX_CONCURRENT_EXECUTIONS
    ) {
      res.setHeader("Retry-After", "5");

      res.status(503).json({
        success: false,

        message:
          "Webhook execution capacity reached. Retry later.",
      });

      return;
    }

    activeExecutions++;
    executionSlotAcquired = true;

    // 4. Authenticate and reserve the event.

    const event =
      await webhookReceiverService.receive({
        endpointId,

        headers: req.headers,

        rawBody: req.body,
      });

    // 5. Ignore duplicate events.

    if (event.duplicate) {
      res.status(200).json({
        success: true,

        message:
          "Duplicate webhook event ignored.",

        data: {
          eventId: event.eventId,
          duplicate: true,
        },
      });

      return;
    }

    recordId = event.recordId;

    // 6. Atomically claim event ownership.

    const claimed =
      await webhookEventService.markProcessing(
        recordId
      );

    if (!claimed) {
      recordId = undefined;

      throw new WebhookServiceError(
        409,
        "Webhook event could not be claimed."
      );
    }

    eventClaimed = true;

    // Notification ownership is established
    // only after authentication and claiming.

    authenticatedEvent = {
      ownerId: event.ownerId,
      workflowId: event.workflowId,
      recordId,
    };

    // 7. Execute the associated workflow.

    const execution =
      await executeWebhookWorkflow(
        event.ownerId,
        event.workflowId,
        event.payload
      );

    executionReturned = true;

    executionReportedFailure =
      execution.status === ExecutionStatus.FAILED;

    executionId = String(execution._id);

    // 8. Associate execution with webhook event.

    const attached =
      await webhookEventService.attachExecution(
        recordId,
        executionId
      );

    if (!attached) {
      throw new Error(
        "Unable to associate webhook execution."
      );
    }

    // 9. Finalize the event status.

    const completed =
      execution.status === ExecutionStatus.COMPLETED;

    const finalized = completed

      ? await webhookEventService.markCompleted(
          recordId
        )

      : await webhookEventService.markFailed(
          recordId
        );

    if (!finalized) {
      throw new Error(
        "Unable to finalize webhook event."
      );
    }

    eventFinalized = true;

    // 10. Return safe execution metadata.

    res.status(200).json({
      success: true,

      message:
        "Webhook event processed.",

      data: {
        eventId: event.eventId,
        duplicate: false,
        executionId,
        status: execution.status,
      },
    });

  } catch (error) {

    // Only modify an event claimed by
    // this request and not already finalized.

    if (
      recordId &&
      eventClaimed &&
      !eventFinalized
    ) {
      await webhookEventService
        .markFailed(recordId)
        .catch(() => undefined);
    }

    // ======================================
    // AUTHENTICATED FAILURE NOTIFICATION
    // ======================================

    // Invalid authentication, duplicate events
    // and unclaimed requests must not produce
    // account notifications.

    // Failed workflow execution results are
    // already handled by the execution publisher.

    if (
      authenticatedEvent &&
      eventClaimed &&
      !eventFinalized &&
      (
        !executionReturned ||
        !executionReportedFailure
      )
    ) {
      await triggerNotificationService
        .publishWebhookFailure({
          ...authenticatedEvent,

          ...(executionId
            ? { executionId }
            : {}),
        });
    }

    if (res.headersSent) {
      next(error);
      return;
    }

    if (error instanceof WebhookServiceError) {
      res.status(error.statusCode).json({
        success: false,

        message: error.message,
      });

      return;
    }

    // Do not expose private execution details.

    next(
      new WebhookServiceError(
        500,
        "Unable to process webhook event."
      )
    );

  } finally {

    if (executionSlotAcquired) {
      activeExecutions--;
    }
  }
};