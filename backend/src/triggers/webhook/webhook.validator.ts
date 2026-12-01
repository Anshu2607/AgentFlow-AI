import { z } from "zod";

// Validate webhook identifiers.

export const webhookIdSchema = z
  .string()
  .regex(
    /^[a-fA-F0-9]{24}$/,
    "Invalid webhook ID."
  );

// Validate workflow references.

export const webhookWorkflowIdSchema = z
  .string()
  .regex(
    /^[a-fA-F0-9]{24}$/,
    "Invalid workflow ID."
  );

// Supported webhook authentication methods.

export const webhookAuthenticationSchema =
  z.enum([
    "secret_token",
    "hmac_sha256",
  ]);

// Validate Webhook Trigger node configuration.

export const webhookTriggerConfigSchema = z
  .object({

    authentication:
      webhookAuthenticationSchema.default(
        "secret_token"
      ),

    responseMode: z
      .enum(["accepted"])
      .default("accepted"),

  })
  .strict();

// Validate webhook creation requests.

export const createWebhookSchema = z
  .object({

    workflowId: webhookWorkflowIdSchema,

    name: z
      .string()
      .trim()
      .min(1)
      .max(100),

    description: z
      .string()
      .trim()
      .max(500)
      .default(""),

    authentication:
      webhookAuthenticationSchema.default(
        "secret_token"
      ),

  })
  .strict();

// Validate webhook update requests.

export const updateWebhookSchema = z
  .object({

    name: z
      .string()
      .trim()
      .min(1)
      .max(100)
      .optional(),

    description: z
      .string()
      .trim()
      .max(500)
      .optional(),

    isActive: z
      .boolean()
      .optional(),

  })
  .strict()
  .refine(
    (value) =>
      Object.keys(value).length > 0,
    {
      message:
        "At least one update field is required.",
    }
  );

// Validate webhook listing queries.

export const webhookListQuerySchema = z
  .object({

    page: z
      .coerce
      .number()
      .int()
      .min(1)
      .default(1),

    limit: z
      .coerce
      .number()
      .int()
      .min(1)
      .max(100)
      .default(20),

    workflowId:
      webhookWorkflowIdSchema.optional(),

    isActive: z
      .enum(["true", "false"])
      .optional()
      .transform((value) =>
        value === undefined
          ? undefined
          : value === "true"
      ),

  })
  .strict();

// Validate incoming webhook JSON payloads.

export const webhookPayloadSchema = z.record(
  z.string(),
  z.unknown()
);

// TypeScript types.

export type WebhookAuthentication = z.infer<
  typeof webhookAuthenticationSchema
>;

export type WebhookTriggerConfig = z.infer<
  typeof webhookTriggerConfigSchema
>;

export type CreateWebhookInput = z.infer<
  typeof createWebhookSchema
>;

export type UpdateWebhookInput = z.infer<
  typeof updateWebhookSchema
>;

export type WebhookListQuery = z.infer<
  typeof webhookListQuerySchema
>;

export type WebhookPayload = z.infer<
  typeof webhookPayloadSchema
>;