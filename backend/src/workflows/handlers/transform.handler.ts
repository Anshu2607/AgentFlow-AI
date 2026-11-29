import { z } from "zod";

import type {
  NodeHandler,
} from "../../types/execution.types.js";

import {
  getValueByPath,
  isRecord,
} from "../data.utils.js";

const transformConfigSchema = z.object({
  operation: z.enum([
    "passthrough",
    "pick",
    "merge",
    "uppercase",
    "lowercase",
    "count",
  ]).default("passthrough"),

  field: z.string().optional(),

  fields: z.array(z.string()).optional(),

  values: z
    .record(z.string(), z.unknown())
    .optional(),
}).strict();

export const transformHandler: NodeHandler =
  async ({ node, input }) => {

    const config =
      transformConfigSchema.parse(node.config);

    const selectedValue = config.field
      ? getValueByPath(input, config.field)
      : input;

    switch (config.operation) {
      case "passthrough":
        return {
          output: input,
        };

      case "pick": {
        if (!config.fields?.length) {
          throw new Error(
            "Pick operation requires fields"
          );
        }

        const entries = config.fields.map(
          (field) => [
            field,
            getValueByPath(input, field),
          ]
        );

        return {
          output: Object.fromEntries(
            entries.filter(
              ([, value]) => value !== undefined
            )
          ),
        };
      }

      case "merge": {
        if (!isRecord(input)) {
          throw new Error(
            "Merge operation requires object input"
          );
        }

        return {
          output: {
            ...input,
            ...config.values,
          },
        };
      }

      case "uppercase": {
        if (typeof selectedValue !== "string") {
          throw new Error(
            "Uppercase operation requires a string"
          );
        }

        return {
          output: selectedValue.toUpperCase(),
        };
      }

      case "lowercase": {
        if (typeof selectedValue !== "string") {
          throw new Error(
            "Lowercase operation requires a string"
          );
        }

        return {
          output: selectedValue.toLowerCase(),
        };
      }

      case "count": {
        if (
          Array.isArray(selectedValue) ||
          typeof selectedValue === "string"
        ) {
          return {
            output: selectedValue.length,
          };
        }

        if (isRecord(selectedValue)) {
          return {
            output: Object.keys(
              selectedValue
            ).length,
          };
        }

        throw new Error(
          "Count requires an array, string or object"
        );
      }
    }
  };