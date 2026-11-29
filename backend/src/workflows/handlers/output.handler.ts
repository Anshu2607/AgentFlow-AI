import { z } from "zod";

import type {
  NodeHandler,
} from "../../types/execution.types.js";

import {
  getValueByPath,
} from "../data.utils.js";

const outputConfigSchema = z.object({
  field: z.string().optional(),
}).strict();

export const outputHandler: NodeHandler =
  async ({ node, input }) => {

    const config =
      outputConfigSchema.parse(node.config);

    const output = config.field
      ? getValueByPath(
          input,
          config.field
        )
      : input;

    return {
      output: output ?? null,
    };
  };