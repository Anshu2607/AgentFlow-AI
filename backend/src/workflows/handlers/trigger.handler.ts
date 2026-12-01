import type {
  NodeHandler,
} from "../../types/execution.types.js";

import {
  webhookTriggerConfigSchema,
  webhookPayloadSchema,
} from "../../triggers/webhook/webhook.validator.js";

// Manual Trigger handler.

export const manualTriggerHandler: NodeHandler =
  async ({ context }) => {

    context.signal.throwIfAborted();

    return {
      output: context.triggerInput,
    };
  };

// Webhook Trigger handler.

export const webhookTriggerHandler: NodeHandler =
  async ({ node, context }) => {

    // 1. Check execution cancellation.

    context.signal.throwIfAborted();

    // 2. Validate webhook trigger configuration.

    const configResult =
      webhookTriggerConfigSchema.safeParse(
        node.config
      );

    if (!configResult.success) {

      throw new Error(
        "Invalid Webhook Trigger configuration."
      );
    }

    // 3. Validate incoming webhook payload.

    const payloadResult =
      webhookPayloadSchema.safeParse(
        context.triggerInput
      );

    if (!payloadResult.success) {

      throw new Error(
        "Invalid webhook trigger payload."
      );
    }

    // 4. Return the authenticated event payload.

    return {
      output: payloadResult.data,
    };
  };