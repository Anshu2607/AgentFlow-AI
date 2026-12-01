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
  ExecutionStatus,
} from "../types/execution.types.js";

// Limit simultaneous webhook executions
// within this server process.

const MAX_CONCURRENT_EXECUTIONS = 5;

let activeExecutions = 0;

// Receive an authenticated webhook request.

export const receiveWebhook = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {

  let recordId: string | undefined;

  let executionSlotAcquired = false;

  res.setHeader(
    "Cache-Control",
    "no-store"
  );

  try {

    // 1. Validate endpoint identifier.

    const endpointId =
      req.params.endpointId;

    if (typeof endpointId !== "string") {

      throw new WebhookServiceError(
        400,
        "Invalid webhook endpoint."
      );
    }

    // 2. Require a raw JSON request body.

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
      activeExecutions >=
      MAX_CONCURRENT_EXECUTIONS
    ) {

      res.setHeader(
        "Retry-After",
        "5"
      );

      res.status(503).json({

        success: false,

        message:
          "Webhook execution capacity reached. Retry later.",
      });

      return;
    }

    activeExecutions++;

    executionSlotAcquired = true;

    // 4. Authenticate and reserve event.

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

    // 6. Atomically claim the event.

    const claimed =
      await webhookEventService.markProcessing(
        recordId
      );

    if (!claimed) {

      // Do not modify an event claimed
      // by another execution.

      recordId = undefined;

      throw new WebhookServiceError(
        409,
        "Webhook event could not be claimed."
      );
    }

    // 7. Execute the associated workflow.
    // Owner and workflow IDs come exclusively
    // from the authenticated webhook record.

    const execution =
      await executeWebhookWorkflow(

        event.ownerId,

        event.workflowId,

        event.payload
      );

    const executionId =
      String(execution._id);

    // 8. Associate the execution with the event.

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

    // 9. Persist the final event status.

    const completed =
      execution.status ===
      ExecutionStatus.COMPLETED;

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

    // 10. Return execution metadata only.
    // Never expose workflow output, secrets,
    // or internal execution errors publicly.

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

    if (recordId) {

      await webhookEventService
        .markFailed(recordId)
        .catch(() => undefined);
    }

    if (
      error instanceof WebhookServiceError
    ) {

      res.status(error.statusCode).json({

        success: false,

        message: error.message,
      });

      return;
    }

    // Do not expose internal error details.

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