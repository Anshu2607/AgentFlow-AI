import type {
  NodeHandler,
} from "../../types/execution.types.js";

export const manualTriggerHandler: NodeHandler =
  async ({ context }) => {
    return {
      output: context.triggerInput,
    };
  };