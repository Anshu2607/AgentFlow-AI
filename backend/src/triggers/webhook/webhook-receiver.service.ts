import { WorkflowStatus } from "../../types/workflow.types.js";

import Webhook from "../../models/webhook.model.js";

import Workflow from "../../models/workflow.model.js";

import {
  decryptCredential,
} from "../../integrations/security/credential-encryption.js";

import {
  verifyWebhookToken,
  verifyWebhookSignature,
  isValidWebhookSecret,
  isValidWebhookEventId,
  isValidWebhookTimestamp,
  WEBHOOK_HEADERS,
} from "./webhook-security.js";

import {
  WebhookServiceError,
  buildWebhookSecretContext,
} from "./webhook.service.js";

import {
  webhookEventService,
} from "./webhook-event.service.js";

import {
  webhookPayloadSchema,
  webhookTriggerConfigSchema,
  type WebhookPayload,
} from "./webhook.validator.js";

const MAX_PAYLOAD_BYTES = 256 * 1024;

interface IncomingWebhookRequest {

  endpointId: string;

  headers: Record<
    string,
    string | string[] | undefined
  >;

  rawBody: Buffer;
}

interface AcceptedWebhookEvent {

  accepted: true;

  duplicate: false;

  recordId: string;

  webhookId: string;

  workflowId: string;

  ownerId: string;

  eventId: string;

  payload: WebhookPayload;
}

interface DuplicateWebhookEvent {

  accepted: false;

  duplicate: true;

  eventId: string;
}

export type IncomingWebhookResult =
  | AcceptedWebhookEvent
  | DuplicateWebhookEvent;

// Retrieve a single request header.

const getHeader = (
  headers: IncomingWebhookRequest["headers"],
  name: string
): string | undefined => {

  const value = headers[name.toLowerCase()];

  return typeof value === "string"
    ? value
    : undefined;
};

// Standardized authentication failure.

const unauthorized = (): WebhookServiceError => {

  return new WebhookServiceError(
    401,
    "Invalid webhook authentication."
  );
};

class WebhookReceiverService {

  // Authenticate and reserve incoming events.

  async receive(
    request: IncomingWebhookRequest
  ): Promise<IncomingWebhookResult> {

    const {
      endpointId,
      headers,
      rawBody,
    } = request;

    // 1. Validate endpoint identifier.

    if (
      !/^[a-f0-9]{64}$/.test(endpointId)
    ) {

      throw new WebhookServiceError(
        404,
        "Webhook endpoint not found."
      );
    }

    // 2. Validate raw request body.

    if (!Buffer.isBuffer(rawBody)) {

      throw new WebhookServiceError(
        400,
        "Raw webhook request body is required."
      );
    }

    if (
      rawBody.length >
      MAX_PAYLOAD_BYTES
    ) {

      throw new WebhookServiceError(
        413,
        "Webhook payload exceeds the 256 KB limit."
      );
    }

    // 3. Retrieve active webhook and secret.

    const webhook =
      await Webhook.findOne({

        endpointId,

        isActive: true,

      }).select(
        "+secretHash +encryptedSecret"
      );

    if (!webhook) {

      throw new WebhookServiceError(
        404,
        "Webhook endpoint not found."
      );
    }

    const webhookId =
      String(webhook._id);

    const ownerId =
      String(webhook.ownerId);

    const workflowId =
      String(webhook.workflowId);

    // 4. Verify incoming authentication.

    const eventId = getHeader(
      headers,
      WEBHOOK_HEADERS.EVENT_ID
    );

    if (
      webhook.authentication ===
      "secret_token"
    ) {

      const token = getHeader(
        headers,
        WEBHOOK_HEADERS.TOKEN
      );

      if (
        !webhook.secretHash ||
        !verifyWebhookToken(
          token,
          webhook.secretHash
        )
      ) {

        throw unauthorized();
      }

    } else if (
      webhook.authentication ===
      "hmac_sha256"
    ) {

      const timestamp = getHeader(
        headers,
        WEBHOOK_HEADERS.TIMESTAMP
      );

      const signature = getHeader(
        headers,
        WEBHOOK_HEADERS.SIGNATURE
      );

      if (
        !isValidWebhookTimestamp(
          timestamp
        ) ||
        !isValidWebhookEventId(
          eventId
        ) ||
        !signature ||
        !webhook.encryptedSecret
      ) {

        throw unauthorized();
      }

      let secret: unknown;

      try {

        const decrypted =
          decryptCredential(
            webhook.encryptedSecret,

            buildWebhookSecretContext(
              webhookId,
              ownerId
            )
          );

        secret = decrypted.secret;

      } catch {

        throw unauthorized();
      }

      if (
        !isValidWebhookSecret(secret)
      ) {

        throw unauthorized();
      }

      const authenticated =
        verifyWebhookSignature({

          secret,

          timestamp,

          eventId,

          rawBody,

          suppliedSignature:
            signature,
        });

      if (!authenticated) {

        throw unauthorized();
      }

    } else {

      throw unauthorized();
    }

    // 5. Validate event identifier.

    if (
      !isValidWebhookEventId(eventId)
    ) {

      throw new WebhookServiceError(
        400,
        "A valid x-webhook-event-id header is required."
      );
    }

    // 6. Verify workflow ownership and status.

    const workflow =
      await Workflow.findOne({

        _id: workflowId,

        ownerId,

        status: WorkflowStatus.ACTIVE,
      });

    if (!workflow) {

      throw new WebhookServiceError(
        409,
        "Associated workflow is unavailable or inactive."
      );
    }

    // 7. Validate workflow trigger.

    const triggers =
      workflow.nodes.filter(
        (node) =>
          String(node.type).endsWith(
            "_trigger"
          )
      );

    if (
      triggers.length !== 1 ||
      String(triggers[0]?.type) !==
        "webhook_trigger"
    ) {

      throw new WebhookServiceError(
        409,
        "Workflow has an invalid webhook trigger."
      );
    }

    const triggerConfig =
      webhookTriggerConfigSchema.safeParse(
        triggers[0].config
      );

    if (
      !triggerConfig.success ||
      triggerConfig.data.authentication !==
        webhook.authentication
    ) {

      throw new WebhookServiceError(
        409,
        "Webhook authentication configuration does not match."
      );
    }

    // 8. Parse the authenticated JSON body.

    let parsedBody: unknown;

    try {

      parsedBody = JSON.parse(
        rawBody.toString("utf8")
      );

    } catch {

      throw new WebhookServiceError(
        400,
        "Invalid webhook JSON payload."
      );
    }

    const payloadResult =
      webhookPayloadSchema.safeParse(
        parsedBody
      );

    if (!payloadResult.success) {

      throw new WebhookServiceError(
        400,
        "Webhook payload must be a JSON object."
      );
    }

    // 9. Recheck webhook status and secret
    // before reserving the event.

    const authenticationFilter: Record<string, string | undefined> =
      webhook.authentication === "secret_token"
        ? {
            secretHash: webhook.secretHash,
          }
        : {
            "encryptedSecret.ciphertext":
              webhook.encryptedSecret?.ciphertext,

            "encryptedSecret.iv":
              webhook.encryptedSecret?.iv,

            "encryptedSecret.authTag":
              webhook.encryptedSecret?.authTag,
          };

    const stillActive =
      await Webhook.exists({

        _id: webhookId,

        ownerId,

        workflowId,

        isActive: true,

        ...authenticationFilter,
      });

    if (!stillActive) {

      throw unauthorized();
    }

    // 10. Atomically reserve the event.

    const reservation =
      await webhookEventService.reserve({

        webhookId,

        workflowId,

        ownerId,

        eventId,
      });

    // 11. Reject duplicate executions.

    if (!reservation.accepted) {

      return {

        accepted: false,

        duplicate: true,

        eventId,
      };
    }

    if (!reservation.recordId) {

      throw new WebhookServiceError(
        500,
        "Unable to reserve webhook event."
      );
    }

    // 12. Update webhook usage statistics.

    await Webhook.updateOne(

      {
        _id: webhookId,

        ownerId,
      },

      {
        $inc: {
          requestCount: 1,
        },

        $max: {
          lastTriggeredAt: new Date(),
        },
      }

    ).catch(() => undefined);

    // 13. Return authenticated event.

    return {

      accepted: true,

      duplicate: false,

      recordId: reservation.recordId,

      webhookId,

      workflowId,

      ownerId,

      eventId,

      payload: payloadResult.data,
    };
  }
}

export const webhookReceiverService =
  new WebhookReceiverService();

