import { z } from "zod";

import type {
  NodeHandler,
} from "../../types/execution.types.js";

import {
  getValueByPath,
} from "../data.utils.js";

const conditionConfigSchema = z.object({
  field: z.string().default(""),

  operator: z.enum([
    "equals",
    "not_equals",
    "greater_than",
    "less_than",
    "greater_or_equal",
    "less_or_equal",
    "contains",
    "exists",
    "not_exists",
  ]),

  value: z.unknown().optional(),
}).strict();

export const conditionHandler: NodeHandler =
  async ({ node, input }) => {

    const config =
      conditionConfigSchema.parse(node.config);

    const actualValue = getValueByPath(
      input,
      config.field
    );

    const expectedValue = config.value;

    if (
      config.operator !== "exists" &&
      config.operator !== "not_exists" &&
      !Object.hasOwn(config, "value")
    ) {
      throw new Error(
        "Condition requires a comparison value"
      );
    }

    const compareNumbers = (
      comparison: (a: number, b: number) => boolean
    ): boolean => {
      if (
        typeof actualValue !== "number" ||
        typeof expectedValue !== "number" ||
        !Number.isFinite(actualValue) ||
        !Number.isFinite(expectedValue)
      ) {
        throw new Error(
          "Numeric comparison requires valid numbers"
        );
      }

      return comparison(
        actualValue,
        expectedValue
      );
    };

    let result: boolean;

    switch (config.operator) {
      case "equals":
        result = actualValue === expectedValue;
        break;

      case "not_equals":
        result = actualValue !== expectedValue;
        break;

      case "greater_than":
        result = compareNumbers((a, b) => a > b);
        break;

      case "less_than":
        result = compareNumbers((a, b) => a < b);
        break;

      case "greater_or_equal":
        result = compareNumbers((a, b) => a >= b);
        break;

      case "less_or_equal":
        result = compareNumbers((a, b) => a <= b);
        break;

      case "contains":
        if (typeof actualValue === "string") {
          result =
            typeof expectedValue === "string" &&
            actualValue.includes(expectedValue);

        } else if (Array.isArray(actualValue)) {
          result =
            actualValue.includes(expectedValue);

        } else {
          result = false;
        }

        break;

      case "exists":
        result = actualValue !== undefined;
        break;

      case "not_exists":
        result = actualValue === undefined;
        break;
    }

    return {
      output: input,
      branch: result ? "true" : "false",
    };
  };