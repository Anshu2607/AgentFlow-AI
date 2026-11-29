import { z } from "zod";

import {
  setTimeout as sleep,
} from "node:timers/promises";

import type {
  NodeHandler,
} from "../../types/execution.types.js";

const delayConfigSchema = z.object({
  durationMs: z
    .number()
    .int()
    .min(0)
    .max(30000)
    .default(1000),
}).strict();

export const delayHandler: NodeHandler =
  async ({ node, input, context }) => {

    const config =
      delayConfigSchema.parse(node.config);

    await sleep(
      config.durationMs,
      undefined,
      {
        signal: context.signal,
      }
    );

    return {
      output: input,
    };
  };