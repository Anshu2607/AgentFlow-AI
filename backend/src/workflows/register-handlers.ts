import {
  NodeType,
} from "../types/workflow.types.js";

import {
  nodeRegistry,
} from "./node.registry.js";

import {
  registerIntegrations,
  getRegisteredIntegrations,
} from "../integrations/core/register-integrations.js";

import {
  manualTriggerHandler,
  webhookTriggerHandler,
  scheduleTriggerHandler,
} from "./handlers/trigger.handler.js";

import {
  transformHandler,
} from "./handlers/transform.handler.js";

import {
  conditionHandler,
} from "./handlers/condition.handler.js";

import {
  delayHandler,
} from "./handlers/delay.handler.js";

import {
  outputHandler,
} from "./handlers/output.handler.js";

import {
  aiAgentHandler,
} from "./handlers/ai-agent.handler.js";

import {
  httpRequestHandler,
} from "./handlers/http-request.handler.js";

import {
  emailHandler,
} from "./handlers/email.handler.js";

import {
  slackHandler,
} from "./handlers/slack.handler.js";

export const registerNodeHandlers = (): void => {

  // Initialize external integration providers.

  registerIntegrations();

  // Define supported workflow node handlers.

  const handlers = [

    {
      type: NodeType.MANUAL_TRIGGER,
      handler: manualTriggerHandler,
    },

    {
      type: NodeType.WEBHOOK_TRIGGER,
      handler: webhookTriggerHandler,
    },

    {
      type: NodeType.SCHEDULE_TRIGGER,
      handler: scheduleTriggerHandler,
    },

    {
      type: NodeType.TRANSFORM,
      handler: transformHandler,
    },

    {
      type: NodeType.CONDITION,
      handler: conditionHandler,
    },

    {
      type: NodeType.DELAY,
      handler: delayHandler,
    },

    {
      type: NodeType.OUTPUT,
      handler: outputHandler,
    },

    {
      type: NodeType.AI_AGENT,
      handler: aiAgentHandler,
    },

    {
      type: NodeType.HTTP_REQUEST,
      handler: httpRequestHandler,
    },

    {
      type: NodeType.EMAIL,
      handler: emailHandler,
    },

    {
      type: NodeType.SLACK,
      handler: slackHandler,
    },

  ];

  // Register handlers without duplication.

  for (const { type, handler } of handlers) {

    if (!nodeRegistry.has(type)) {

      nodeRegistry.register(
        type,
        handler
      );
    }
  }

  console.log(
    "Registered integration providers:",
    getRegisteredIntegrations()
  );

  console.log(
    "Registered node handlers:",
    nodeRegistry.getRegisteredTypes()
  );
};