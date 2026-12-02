import type {
  IntegrationHandler,
  IntegrationExecutionContext,
  IntegrationExecutionResult,
} from "../../core/integration.types.js";

import {
  IntegrationError,
} from "../../core/integration-error.js";

import {
  credentialService,
} from "../../../services/credential.service.js";

import {
  validateSlackConfig,
} from "./slack.validator.js";

import {
  buildSlackMessage,
  SlackMessageError,
} from "./slack-message.builder.js";

import {
  slackClient,
  validateSlackBotToken,
  SlackClientError,
} from "./slack.client.js";

// Slack integration provider.

export const slackIntegrationProvider: IntegrationHandler = {

  definition: {

    provider: "slack",

    name: "Slack",

    description:
      "Send automated messages and notifications to Slack channels.",

    category: "communication",

    requiresCredential: true,

    supportedCredentialTypes: [
      "slack_token",
    ],

    supportedOperations: [
      "send",
    ],

    enabled: true,
  },

  // Validate Slack node configuration.

  validate(config) {

    return validateSlackConfig(config);
  },

  // Execute Slack integration.

  async execute(

    context: IntegrationExecutionContext

  ): Promise<IntegrationExecutionResult> {

    const startedAt = Date.now();

    // 1. Check execution cancellation.

    context.signal?.throwIfAborted();

    // 2. Construct and validate Slack message.

    let message;

    try {

      message = buildSlackMessage(

        context.config,

        context.input
      );

    } catch (error) {

      throw new IntegrationError({

        provider: "slack",

        operation: "send",

        code: "INVALID_CONFIGURATION",

        message:

          error instanceof SlackMessageError

            ? error.message

            : "Unable to construct Slack message.",

        retryable: false,
      });
    }

    // 3. Verify credential reference consistency.

    if (

      context.credentialId &&

      context.credentialId !==
        message.credentialId

    ) {

      throw new IntegrationError({

        provider: "slack",

        operation: "send",

        code: "INVALID_CREDENTIAL",

        message:
          "Slack credential configuration does not match.",

        retryable: false,
      });
    }

    // 4. Retrieve encrypted Slack credentials.
    //
    // Credential service validates ownership,
    // credential type and active status.

    let credential;

    try {

      credential =
        await credentialService.resolveForExecution(

          context.userId,

          message.credentialId,

          ["slack_token"]
        );

    } catch {

      throw new IntegrationError({

        provider: "slack",

        operation: "send",

        code: "INVALID_CREDENTIAL",

        message:
          "Slack credential is unavailable or unauthorized.",

        retryable: false,
      });
    }

    // 5. Validate decrypted bot token.

    let token: string;

    try {

      token = validateSlackBotToken(
        credential.data.token
      );

    } catch {

      throw new IntegrationError({

        provider: "slack",

        operation: "send",

        code: "INVALID_CREDENTIAL",

        message:
          "Stored Slack bot token is invalid.",

        retryable: false,
      });
    }

    context.signal?.throwIfAborted();

    // 6. Send Slack message.

    let delivery;

    try {

      delivery = await slackClient.send({

        token,

        message,

        ...(context.signal

          ? { signal: context.signal }

          : {}),
      });

    } catch (error) {

      if (error instanceof SlackClientError) {

        const retryAfterMessage =

          error.code === "RATE_LIMITED" &&

          error.retryAfterSeconds !== undefined

            ? ` Retry after ${error.retryAfterSeconds} seconds.`

            : "";

        throw new IntegrationError({

          provider: "slack",

          operation: "send",

          code: error.code,

          message:
            error.message + retryAfterMessage,

          ...(error.statusCode !== undefined

            ? {
                statusCode: error.statusCode,
              }

            : {}),

          // Prevent duplicate Slack messages.

          retryable: false,
        });
      }

      throw new IntegrationError({

        provider: "slack",

        operation: "send",

        code: "DELIVERY_FAILED",

        message:
          "Unable to complete Slack message delivery.",

        retryable: false,
      });
    }

    // 7. Update credential usage metadata.

    void credentialService.markUsed(

      context.userId,

      message.credentialId

    ).catch(() => {

      console.warn(
        "[Slack] Unable to update credential usage metadata."
      );
    });

    // 8. Return sanitized delivery information.

    return {

      success: true,

      data: {

        channelId:
          delivery.channelId,

        messageTimestamp:
          delivery.messageTimestamp,

        deliveryStatus:
          delivery.deliveryStatus,

        sentAt:
          delivery.sentAt,
      },

      metadata: {

        provider: "slack",

        operation: "send",

        durationMs:
          Date.now() - startedAt,

        statusCode:
          delivery.statusCode,

        executedAt:
          new Date().toISOString(),
      },
    };
  },
};