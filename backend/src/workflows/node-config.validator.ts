import { z } from "zod";

import {
  NodeType,
  type WorkflowNode,
} from "../types/workflow.types.js";

import {
  aiAgentConfigSchema,
} from "../validators/ai-agent.validator.js";

import {
  httpRequestConfigSchema,
} from "../integrations/providers/http/http.validator.js";

import {
  emailConfigSchema,
} from "../integrations/providers/email/email.validator.js";

import {
  slackConfigSchema,
} from "../integrations/providers/slack/slack.validator.js";

import {
  webhookTriggerConfigSchema,
} from "../triggers/webhook/webhook.validator.js";

import {
  scheduleTriggerConfigSchema,
} from "../triggers/schedule/schedule.validator.js";

// Safe property path validation.

const safePath = z.string()
  .max(200)
  .refine(
    (path) =>
      !path.split(".").some(
        (part) =>
          ["__proto__", "prototype", "constructor"]
            .includes(part)
      ),
    "Unsafe property path"
  );

// Manual Trigger configuration.

const manualTriggerSchema =
  z.object({}).strict();

// Transform configuration.

const transformSchema = z.object({

  operation: z.enum([
    "passthrough",
    "pick",
    "merge",
    "uppercase",
    "lowercase",
    "count",
  ]).default("passthrough"),

  field: safePath.optional(),

  fields: z.array(safePath)
    .min(1)
    .max(100)
    .optional(),

  values: z.record(
    z.string(),
    z.unknown()
  ).optional(),

})
.strict()
.superRefine((config, ctx) => {

  if (
    config.operation === "pick" &&
    !config.fields?.length
  ) {

    ctx.addIssue({
      code: "custom",
      path: ["fields"],
      message:
        "Pick operation requires fields",
    });
  }

  if (
    config.operation === "merge" &&
    !config.values
  ) {

    ctx.addIssue({
      code: "custom",
      path: ["values"],
      message:
        "Merge operation requires values",
    });
  }
});

// Condition configuration.

const conditionSchema = z.object({

  field: safePath.default(""),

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

})
.strict()
.superRefine((config, ctx) => {

  const existenceOperators = [
    "exists",
    "not_exists",
  ];

  if (
    !existenceOperators.includes(
      config.operator
    ) &&
    config.value === undefined
  ) {

    ctx.addIssue({
      code: "custom",
      path: ["value"],
      message:
        "Comparison value is required",
    });
  }

  const numericOperators = [
    "greater_than",
    "less_than",
    "greater_or_equal",
    "less_or_equal",
  ];

  if (
    numericOperators.includes(
      config.operator
    ) &&
    (
      typeof config.value !== "number" ||
      !Number.isFinite(config.value)
    )
  ) {

    ctx.addIssue({
      code: "custom",
      path: ["value"],
      message:
        "Numeric operator requires a finite numeric value",
    });
  }
});

// Delay configuration.

const delaySchema = z.object({

  durationMs: z.number()
    .int()
    .min(0)
    .max(30000)
    .default(1000),

}).strict();

// Output configuration.

const outputSchema = z.object({

  field: safePath.optional(),

}).strict();

// Register supported node configuration schemas.

const configSchemas =
  new Map<NodeType, z.ZodType>([

    [
      NodeType.MANUAL_TRIGGER,
      manualTriggerSchema,
    ],

    [
      NodeType.WEBHOOK_TRIGGER,
      webhookTriggerConfigSchema,
    ],

    [
      NodeType.SCHEDULE_TRIGGER,
      scheduleTriggerConfigSchema,
    ],

    [
      NodeType.TRANSFORM,
      transformSchema,
    ],

    [
      NodeType.CONDITION,
      conditionSchema,
    ],

    [
      NodeType.DELAY,
      delaySchema,
    ],

    [
      NodeType.OUTPUT,
      outputSchema,
    ],

    [
      NodeType.AI_AGENT,
      aiAgentConfigSchema,
    ],

    [
      NodeType.HTTP_REQUEST,
      httpRequestConfigSchema,
    ],

    [
      NodeType.EMAIL,
      emailConfigSchema,
    ],

    [
      NodeType.SLACK,
      slackConfigSchema,
    ],

  ]);

export interface NodeConfigValidationResult {

  valid: boolean;

  errors: string[];
}

// Validate an individual workflow node.

export const validateNodeConfiguration = (
  node: WorkflowNode
): NodeConfigValidationResult => {

  const schema =
    configSchemas.get(node.type);

  if (!schema) {

    return {

      valid: false,

      errors: [
        `Node "${node.label}": unsupported type "${node.type}"`,
      ],
    };
  }

  const result =
    schema.safeParse(node.config);

  if (result.success) {

    return {

      valid: true,

      errors: [],
    };
  }

  const errors = result.error.issues.map(
    (issue) =>
      `Node "${node.label}" (${node.id}): ${
        issue.path.join(".") || "config"
      } - ${issue.message}`
  );

  return {

    valid: false,

    errors,
  };
};

// Validate every node in a workflow.

export const validateAllNodeConfigurations = (
  nodes: WorkflowNode[]
): NodeConfigValidationResult => {

  const errors: string[] = [];

  for (const node of nodes) {

    const result =
      validateNodeConfiguration(node);

    errors.push(...result.errors);
  }

  return {

    valid: errors.length === 0,

    errors,
  };
};