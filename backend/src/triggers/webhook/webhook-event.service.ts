import { Types } from "mongoose";

import WebhookEvent, {
  WebhookEventStatus,
} from "../../models/webhook-event.model.js";

import {
  isValidWebhookEventId,
} from "./webhook-security.js";

// Retain event IDs for seven days.

const EVENT_RETENTION_MS =
  7 * 24 * 60 * 60 * 1000;

interface ReserveWebhookEventInput {

  webhookId: string;

  workflowId: string;

  ownerId: string;

  eventId: string;
}

interface WebhookEventReservation {

  accepted: boolean;

  recordId?: string;

  reason?: "duplicate";
}

const isDuplicateKeyError = (
  error: unknown
): boolean => {

  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    error.code === 11000
  );
};

const validateObjectId = (
  value: string
): void => {

  if (!/^[a-fA-F0-9]{24}$/.test(value)) {

    throw new Error(
      "Invalid webhook event reference."
    );
  }
};

class WebhookEventService {

  // Ensure required indexes exist before
  // accepting public webhook requests.

  async initialize(): Promise<void> {

    await WebhookEvent.createIndexes();
  }

  // Atomically reserve an authenticated event.

  async reserve(
    input: ReserveWebhookEventInput
  ): Promise<WebhookEventReservation> {

    validateObjectId(input.webhookId);

    validateObjectId(input.workflowId);

    validateObjectId(input.ownerId);

    if (
      !isValidWebhookEventId(input.eventId)
    ) {

      throw new Error(
        "Invalid webhook event ID."
      );
    }

    const now = new Date();

    const expiresAt = new Date(
      now.getTime() +
      EVENT_RETENTION_MS
    );

    try {

      const event =
        await WebhookEvent.create({

          webhookId:
            new Types.ObjectId(
              input.webhookId
            ),

          workflowId:
            new Types.ObjectId(
              input.workflowId
            ),

          ownerId:
            new Types.ObjectId(
              input.ownerId
            ),

          eventId:
            input.eventId,

          status:
            WebhookEventStatus.RECEIVED,

          receivedAt: now,

          expiresAt,
        });

      return {

        accepted: true,

        recordId: String(event._id),
      };

    } catch (error) {

      if (isDuplicateKeyError(error)) {

        return {

          accepted: false,

          reason: "duplicate",
        };
      }

      throw error;
    }
  }

  // Atomically claim an event for processing.

  async markProcessing(
    recordId: string
  ): Promise<boolean> {

    validateObjectId(recordId);

    const result =
      await WebhookEvent.updateOne(

        {
          _id: recordId,

          status:
            WebhookEventStatus.RECEIVED,
        },

        {
          $set: {

            status:
              WebhookEventStatus.PROCESSING,
          },
        }
      );

    return result.modifiedCount === 1;
  }

  // Associate an execution with the event.

  async attachExecution(
    recordId: string,
    executionId: string
  ): Promise<boolean> {

    validateObjectId(recordId);

    validateObjectId(executionId);

    const result =
      await WebhookEvent.updateOne(

        {
          _id: recordId,

          status:
            WebhookEventStatus.PROCESSING,

          executionId: {
            $exists: false,
          },
        },

        {
          $set: {

            executionId:
              new Types.ObjectId(
                executionId
              ),
          },
        }
      );

    return result.modifiedCount === 1;
  }

  // Mark event as successfully completed.

  async markCompleted(
    recordId: string
  ): Promise<boolean> {

    validateObjectId(recordId);

    const result =
      await WebhookEvent.updateOne(

        {
          _id: recordId,

          status:
            WebhookEventStatus.PROCESSING,

          executionId: {
            $exists: true,
          },
        },

        {
          $set: {

            status:
              WebhookEventStatus.COMPLETED,

            completedAt:
              new Date(),
          },
        }
      );

    return result.modifiedCount === 1;
  }

  // Mark an unsuccessful event.

  async markFailed(
    recordId: string
  ): Promise<boolean> {

    validateObjectId(recordId);

    const result =
      await WebhookEvent.updateOne(

        {
          _id: recordId,

          status: {

            $in: [

              WebhookEventStatus.RECEIVED,

              WebhookEventStatus.PROCESSING,
            ],
          },
        },

        {
          $set: {

            status:
              WebhookEventStatus.FAILED,

            completedAt:
              new Date(),
          },
        }
      );

    return result.modifiedCount === 1;
  }
}

export const webhookEventService =
  new WebhookEventService();