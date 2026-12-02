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
  validateEmailConfig,
} from "./email.validator.js";

import {
  buildEmailMessage,
  EmailMessageError,
} from "./email-message.builder.js";

import {
  smtpTransport,
  SmtpTransportError,
} from "./smtp.transport.js";

// Email integration provider definition.

export const emailIntegrationProvider: IntegrationHandler = {

  definition: {

    provider: "email",

    name: "Email",

    description:
      "Send automated emails using secure SMTP credentials.",

    category: "communication",

    requiresCredential: true,

    supportedCredentialTypes: [
      "smtp",
    ],

    supportedOperations: [
      "send",
    ],

    enabled: true,
  },

  // Validate Email node configuration.

  validate(config) {

    return validateEmailConfig(config);
  },

  // Execute the Email integration.

  async execute(

    context: IntegrationExecutionContext

  ): Promise<IntegrationExecutionResult> {

    const startedAt = Date.now();

    // 1. Check whether execution was cancelled.

    context.signal?.throwIfAborted();

    // 2. Resolve and validate the email message.

    let message;

    try {

      message = buildEmailMessage(

        context.config,

        context.input
      );

    } catch (error) {

      throw new IntegrationError({

        provider: "email",

        operation: "send",

        code: "INVALID_CONFIGURATION",

        message:

          error instanceof EmailMessageError

            ? error.message

            : "Unable to construct email message.",

        retryable: false,
      });
    }

    // 3. Verify credential consistency.

    if (

      context.credentialId &&

      context.credentialId !==
        message.credentialId

    ) {

      throw new IntegrationError({

        provider: "email",

        operation: "send",

        code: "INVALID_CREDENTIAL",

        message:
          "Email credential configuration does not match.",

        retryable: false,
      });
    }

    // 4. Retrieve the encrypted SMTP credential.
    //
    // The existing credential service validates
    // ownership, credential type and active status.

    let credential;

    try {

      credential =
        await credentialService.resolveForExecution(

          context.userId,

          message.credentialId,

          ["smtp"]
        );

    } catch {

      throw new IntegrationError({

        provider: "email",

        operation: "send",

        code: "INVALID_CREDENTIAL",

        message:
          "SMTP credential is unavailable or unauthorized.",

        retryable: false,
      });
    }

    // Check cancellation again after credential retrieval.

    context.signal?.throwIfAborted();

    // 5. Send the email through secure SMTP transport.

    let delivery;

    try {

      delivery = await smtpTransport.send({

        credential:
          credential.data,

        message,

        ...(context.signal

          ? { signal: context.signal }

          : {}),
      });

    } catch (error) {

      if (error instanceof SmtpTransportError) {

        throw new IntegrationError({

          provider: "email",

          operation: "send",

          code: error.code,

          message: error.message,

          // SMTP retries can accidentally
          // deliver duplicate emails.

          retryable: false,
        });
      }

      throw new IntegrationError({

        provider: "email",

        operation: "send",

        code: "DELIVERY_FAILED",

        message:
          "Unable to complete email delivery.",

        retryable: false,
      });
    }

    // 6. Update credential usage metadata.
    //
    // A metadata update failure must not turn
    // an accepted email into a failed delivery.

    void credentialService.markUsed(

      context.userId,

      message.credentialId

    ).catch(() => {

      console.warn(
        "[Email] Unable to update credential usage metadata."
      );
    });

    // 7. Return sanitized integration output.

    return {

      success: true,

      data: {

        messageId:
          delivery.messageId,

        deliveryStatus:
          delivery.deliveryStatus,

        recipientCount:
          delivery.recipientCount,

        acceptedCount:
          delivery.acceptedCount,

        rejectedCount:
          delivery.rejectedCount,

        sentAt:
          delivery.sentAt,
      },

      metadata: {

        provider: "email",

        operation: "send",

        durationMs:
          Date.now() - startedAt,

        executedAt:
          new Date().toISOString(),
      },
    };
  },
};