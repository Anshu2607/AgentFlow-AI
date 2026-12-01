import type {
  NodeHandler,
} from "../../types/execution.types.js";

import {
  webhookTriggerConfigSchema,
  webhookPayloadSchema,
} from "../../triggers/webhook/webhook.validator.js";

import {
  scheduleTriggerConfigSchema,
  scheduleInputSchema,
} from "../../triggers/schedule/schedule.validator.js";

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

    context.signal.throwIfAborted();

    const configResult =
      webhookTriggerConfigSchema.safeParse(
        node.config
      );

    if (!configResult.success) {

      throw new Error(
        "Invalid Webhook Trigger configuration."
      );
    }

    const payloadResult =
      webhookPayloadSchema.safeParse(
        context.triggerInput
      );

    if (!payloadResult.success) {

      throw new Error(
        "Invalid webhook trigger payload."
      );
    }

    return {
      output: payloadResult.data,
    };
  };

// Schedule Trigger handler.

export const scheduleTriggerHandler: NodeHandler =
  async ({ node, context }) => {

    // Check execution cancellation.

    context.signal.throwIfAborted();

    // Validate schedule trigger configuration.

    const configResult =
      scheduleTriggerConfigSchema.safeParse(
        node.config
      );

    if (!configResult.success) {

      throw new Error(
        "Invalid Schedule Trigger configuration."
      );
    }

    // Validate scheduled execution input.

    const inputResult =
      scheduleInputSchema.safeParse(
        context.triggerInput
      );

    if (!inputResult.success) {

      throw new Error(
        "Invalid scheduled execution input."
      );
    }

    // Pass the scheduled input to subsequent nodes.

    return {

      output: inputResult.data,
    };
  };