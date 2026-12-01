import { z } from "zod";

// Supported credential types.

export const credentialTypeSchema = z.enum([
  "api_key",
  "bearer_token",
  "basic_auth",
  "smtp",
  "slack_token",
]);

// Validate MongoDB ObjectId.

export const credentialIdSchema = z
  .string()
  .regex(
    /^[a-fA-F0-9]{24}$/,
    "Invalid credential ID."
  );

// Validate HTTP header names.

const headerNameSchema = z
  .string()
  .min(1)
  .max(100)
  .regex(
    /^[!#$%&'*+\-.^_`|~0-9A-Za-z]+$/,
    "Invalid HTTP header name."
  )
  .refine(
    (value) => {
      const blockedHeaders = [
        "host",
        "content-length",
        "transfer-encoding",
        "connection",
        "proxy-authorization",
        "proxy-connection",
        "upgrade",
        "te",
        "trailer",
      ];

      return !blockedHeaders.includes(
        value.toLowerCase()
      );
    },
    {
      message: "This header is not allowed.",
    }
  );

// Prevent control characters in HTTP credentials.

const headerSecretSchema = z
  .string()
  .min(1)
  .max(4096)
  .refine(
    (value) => !/[\x00-\x1F\x7F]/.test(value),
    {
      message: "Invalid credential characters.",
    }
  );

// API Key.

export const apiKeyCredentialSchema = z
  .object({
    apiKey: headerSecretSchema,

    headerName: headerNameSchema.default(
      "X-API-Key"
    ),
  })
  .strict();

// Bearer Token.

export const bearerTokenCredentialSchema = z
  .object({
    token: headerSecretSchema,
  })
  .strict();

// Basic Authentication.

export const basicAuthCredentialSchema = z
  .object({
    username: z
      .string()
      .min(1)
      .max(255)
      .refine(
        (value) =>
          !value.includes(":") &&
          !/[\x00-\x1F\x7F]/.test(value),
        {
          message: "Invalid username.",
        }
      ),

    password: z
      .string()
      .min(1)
      .max(4096),
  })
  .strict();

// SMTP credentials.

export const smtpCredentialSchema = z
  .object({
    host: z
      .string()
      .trim()
      .min(1)
      .max(253)
      .regex(
        /^[a-zA-Z0-9.-]+$/,
        "Invalid SMTP hostname."
      ),

    port: z.union([
      z.literal(465),
      z.literal(587),
    ]),

    secure: z.boolean(),

    username: z
      .string()
      .min(1)
      .max(255),

    password: z
      .string()
      .min(1)
      .max(4096),

    fromEmail: z
      .string()
      .email()
      .max(254),

    fromName: z
      .string()
      .trim()
      .max(100)
      .optional(),
  })
  .strict()
  .refine(
    (data) =>
      (data.port === 465 && data.secure) ||
      (data.port === 587 && !data.secure),
    {
      message: "SMTP port and TLS settings are incompatible.",
      path: ["secure"],
    }
  );

// Slack Bot Token.

export const slackCredentialSchema = z
  .object({
    token: headerSecretSchema.refine(
      (value) => value.startsWith("xoxb-"),
      {
        message: "A Slack bot token is required.",
      }
    ),
  })
  .strict();

// Shared credential metadata.

const credentialMetadataSchema = z.object({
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
});

// Create Credential Request.

export const createCredentialSchema =
  z.discriminatedUnion("type", [
    credentialMetadataSchema
      .extend({
        type: z.literal("api_key"),
        data: apiKeyCredentialSchema,
      })
      .strict(),

    credentialMetadataSchema
      .extend({
        type: z.literal("bearer_token"),
        data: bearerTokenCredentialSchema,
      })
      .strict(),

    credentialMetadataSchema
      .extend({
        type: z.literal("basic_auth"),
        data: basicAuthCredentialSchema,
      })
      .strict(),

    credentialMetadataSchema
      .extend({
        type: z.literal("smtp"),
        data: smtpCredentialSchema,
      })
      .strict(),

    credentialMetadataSchema
      .extend({
        type: z.literal("slack_token"),
        data: slackCredentialSchema,
      })
      .strict(),
  ]);

// Update Credential Request.
// Credential type and ownership cannot be updated.

export const updateCredentialSchema = z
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

    isActive: z.boolean().optional(),

    data: z
      .record(z.string(), z.unknown())
      .optional(),
  })
  .strict()
  .refine(
    (value) => Object.keys(value).length > 0,
    {
      message: "At least one update field is required.",
    }
  );

// List Credential Query.

export const listCredentialQuerySchema = z.object({
  page: z.coerce
    .number()
    .int()
    .min(1)
    .default(1),

  limit: z.coerce
    .number()
    .int()
    .min(1)
    .max(100)
    .default(20),

  search: z
    .string()
    .trim()
    .max(100)
    .optional(),

  type: credentialTypeSchema.optional(),

  isActive: z
    .enum(["true", "false"])
    .transform((value) => value === "true")
    .optional(),
});

// Validate credential data according to its type.

export const validateCredentialData = (
  type: z.infer<typeof credentialTypeSchema>,
  data: unknown
): Record<string, unknown> => {
  switch (type) {
    case "api_key":
      return apiKeyCredentialSchema.parse(data);

    case "bearer_token":
      return bearerTokenCredentialSchema.parse(data);

    case "basic_auth":
      return basicAuthCredentialSchema.parse(data);

    case "smtp":
      return smtpCredentialSchema.parse(data);

    case "slack_token":
      return slackCredentialSchema.parse(data);

    default:
      throw new Error("Unsupported credential type.");
  }
};

// Export inferred TypeScript types.

export type CreateCredentialInput = z.infer<
  typeof createCredentialSchema
>;

export type UpdateCredentialInput = z.infer<
  typeof updateCredentialSchema
>;

export type ListCredentialQuery = z.infer<
  typeof listCredentialQuerySchema
>;