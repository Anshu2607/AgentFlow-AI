import {
  NodeType,
} from "../types/workflow.types.js";

import {
  nodeRegistry,
} from "./node.registry.js";

import {
  manualTriggerHandler,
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

export const registerNodeHandlers = (): void => {

  const handlers = [

    {
      type: NodeType.MANUAL_TRIGGER,
      handler: manualTriggerHandler,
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

  ];

  for (const { type, handler } of handlers) {

    if (!nodeRegistry.has(type)) {

      nodeRegistry.register(
        type,
        handler
      );
    }
  }

  console.log(
    "Registered node handlers:",
    nodeRegistry.getRegisteredTypes()
  );
};