import { z } from "zod";

// Slack integration limits.

export const SLACK_LIMITS = {
  MAX_MESSAGE_LENGTH: 4000,

  MAX_FIELD_PATH_LENGTH: 200,

  MIN_TIMEOUT_MS: 1000,

  MAX_TIMEOUT_MS: 30000,

  DEFAULT_TIMEOUT_MS: 10000,
} as const;

// Validate encrypted credential references.

export const slackCredentialIdSchema =
  z.string().regex(
    /^[a-fA-F0-9]{24}$/,
    "Invalid Slack credential ID."
  );

// Validate Slack channel identifiers.
//
// C = public/private channel
// G = private group or legacy private channel
//
// Direct messages are not supported initially.

export const slackChannelIdSchema =
  z.string()
    .trim()
    .min(2)
    .max(32)
    .regex(
      /^[CG][A-Z0-9]+$/,
      "Enter a valid Slack channel ID."
    );

// Block unsafe property traversal.

const blockedProperties = new Set([
  "__proto__",
  "prototype",
  "constructor",
]);

// Validate dynamic workflow input paths.

export const slackInputFieldSchema =
  z.string()
    .trim()
    .min(1)
    .max(SLACK_LIMITS.MAX_FIELD_PATH_LENGTH)
    .refine(
      (value) => {

        const segments = value.split(".");

        return segments.every(
          (segment) =>

            /^[a-zA-Z0-9_-]+$/.test(segment) &&

            !blockedProperties.has(segment)
        );
      },
      "Invalid or unsafe Slack input field path."
    );

// Validate message content.

export const slackMessageSchema =
  z.string()
    .max(SLACK_LIMITS.MAX_MESSAGE_LENGTH)
    .refine(
      (value) => !value.includes("\0"),
      "Slack message contains invalid characters."
    );

// Supported message formats.

export const slackMessageFormatSchema =
  z.enum([
    "text",
    "mrkdwn",
  ]);

// Main Slack node configuration.

export const slackConfigSchema =
  z.object({

    // Encrypted Slack bot credential.

    credentialId:
      slackCredentialIdSchema,

    // Destination channel.

    channelId:
      slackChannelIdSchema,

    // Static message content.

    message:
      slackMessageSchema.default(""),

    // Dynamic message field.

    messageField:
      slackInputFieldSchema.optional(),

    // Plain text or Slack Markdown.

    format:
      slackMessageFormatSchema.default("text"),

    // Request timeout.

    timeoutMs:
      z.number()
        .int()
        .min(SLACK_LIMITS.MIN_TIMEOUT_MS)
        .max(SLACK_LIMITS.MAX_TIMEOUT_MS)
        .default(SLACK_LIMITS.DEFAULT_TIMEOUT_MS),

  })
  .strict()
  .superRefine((config, ctx) => {

    const hasStaticMessage =
      config.message.trim().length > 0;

    const hasDynamicMessage =
      config.messageField !== undefined;

    // Require a static or dynamic message.

    if (
      !hasStaticMessage &&
      !hasDynamicMessage
    ) {

      ctx.addIssue({
        code: "custom",

        path: ["message"],

        message:
          "A Slack message or dynamic message field is required.",
      });
    }

    // Prevent ambiguous configurations.

    if (
      hasStaticMessage &&
      hasDynamicMessage
    ) {

      ctx.addIssue({
        code: "custom",

        path: ["messageField"],

        message:
          "Choose either a static message or a dynamic message field.",
      });
    }
  });

// Export inferred configuration types.

export type SlackConfig =
  z.infer<typeof slackConfigSchema>;

export type SlackMessageFormat =
  z.infer<typeof slackMessageFormatSchema>;

// Standardized integration validation.

export const validateSlackConfig = (

  config: unknown

): {

  valid: boolean;

  errors: string[];

  warnings: string[];

} => {

  const result =
    slackConfigSchema.safeParse(config);

  if (!result.success) {

    return {

      valid: false,

      errors: result.error.issues.map(
        (issue) =>

          `${issue.path.join(".") || "config"}: ${issue.message}`
      ),

      warnings: [],
    };
  }

  const warnings: string[] = [];

  if (
    result.data.messageField &&
    result.data.format === "mrkdwn"
  ) {

    warnings.push(
      "Dynamic message content must be escaped before Slack delivery."
    );
  }

  return {

    valid: true,

    errors: [],

    warnings,
  };
};