import { z } from "zod";

export const EMAIL_LIMITS = {

  MAX_RECIPIENTS: 10,

  MAX_SUBJECT_LENGTH: 250,

  MAX_BODY_LENGTH: 100000,

  MAX_FIELD_PATH_LENGTH: 200,

  DEFAULT_TIMEOUT_MS: 20000,

  MIN_TIMEOUT_MS: 5000,

  MAX_TIMEOUT_MS: 30000,

} as const;

// Validate SMTP credential identifiers.

export const emailCredentialIdSchema =
  z.string().regex(

    /^[a-fA-F0-9]{24}$/,

    "Invalid SMTP credential ID."
  );

// Validate individual recipient addresses.

export const emailAddressSchema =
  z.string()

    .trim()

    .min(1)

    .max(254)

    .email("Invalid email address.")

    .refine(

      (value) =>
        !/[\r\n\0]/.test(value),

      "Email address contains invalid characters."
    );

// Validate paths used to retrieve dynamic
// values from previous workflow node outputs.

export const emailInputFieldSchema =
  z.string()

    .trim()

    .min(1)

    .max(EMAIL_LIMITS.MAX_FIELD_PATH_LENGTH)

    .refine(

      (value) => {

        const segments =
          value.split(".");

        return segments.every(

          (segment) =>

            /^[a-zA-Z0-9_-]+$/.test(segment) &&

            ![
              "__proto__",
              "prototype",
              "constructor",
            ].includes(segment)
        );
      },

      "Invalid or unsafe input field path."
    );

// Validate static recipient lists.

const recipientListSchema =
  z.array(emailAddressSchema)

    .max(EMAIL_LIMITS.MAX_RECIPIENTS)

    .default([]);

// Email subject configuration.

const subjectSchema =
  z.string()

    .trim()

    .max(EMAIL_LIMITS.MAX_SUBJECT_LENGTH)

    .refine(

      (value) =>
        !/[\r\n\0]/.test(value),

      "Email subject contains invalid characters."
    )

    .default("");

// Email message content.

const bodySchema =
  z.string()

    .max(EMAIL_LIMITS.MAX_BODY_LENGTH)

    .default("");

// Email content format.

export const emailFormatSchema =
  z.enum([

    "text",

    "html",

  ]);

// Main Email node configuration.

export const emailConfigSchema =
  z.object({

    // Required encrypted SMTP credential.

    credentialId:
      emailCredentialIdSchema,

    // Static recipients.

    to:
      recipientListSchema,

    cc:
      recipientListSchema,

    bcc:
      recipientListSchema,

    // Dynamic recipient mapping.

    toField:
      emailInputFieldSchema.optional(),

    // Static or dynamic email subject.

    subject:
      subjectSchema,

    subjectField:
      emailInputFieldSchema.optional(),

    // Static or dynamic message body.

    body:
      bodySchema,

    bodyField:
      emailInputFieldSchema.optional(),

    // Message content format.

    format:
      emailFormatSchema.default("text"),

    // SMTP timeout configuration.

    timeoutMs:
      z.number()

        .int()

        .min(EMAIL_LIMITS.MIN_TIMEOUT_MS)

        .max(EMAIL_LIMITS.MAX_TIMEOUT_MS)

        .default(
          EMAIL_LIMITS.DEFAULT_TIMEOUT_MS
        ),

  })

  .strict()

  .superRefine((config, ctx) => {

    // Require at least one primary recipient.

    if (

      config.to.length === 0 &&

      !config.toField

    ) {

      ctx.addIssue({

        code: "custom",

        path: ["to"],

        message:
          "At least one recipient or a recipient input field is required.",
      });
    }

    // Static and dynamic recipients are
    // mutually exclusive.

    if (

      config.to.length > 0 &&

      config.toField

    ) {

      ctx.addIssue({

        code: "custom",

        path: ["toField"],

        message:
          "Choose either static recipients or a dynamic recipient field.",
      });
    }

    // Require a subject.

    if (

      !config.subject.trim() &&

      !config.subjectField

    ) {

      ctx.addIssue({

        code: "custom",

        path: ["subject"],

        message:
          "An email subject or subject input field is required.",
      });
    }

    // Prevent ambiguous subject configuration.

    if (

      config.subject.trim() &&

      config.subjectField

    ) {

      ctx.addIssue({

        code: "custom",

        path: ["subjectField"],

        message:
          "Choose either a static subject or a dynamic subject field.",
      });
    }

    // Require a message body.

    if (

      !config.body.trim() &&

      !config.bodyField

    ) {

      ctx.addIssue({

        code: "custom",

        path: ["body"],

        message:
          "An email body or body input field is required.",
      });
    }

    // Prevent ambiguous body configuration.

    if (

      config.body.trim() &&

      config.bodyField

    ) {

      ctx.addIssue({

        code: "custom",

        path: ["bodyField"],

        message:
          "Choose either a static body or a dynamic body field.",
      });
    }

    // Limit the total number of static recipients.

    const recipientCount =

      config.to.length +

      config.cc.length +

      config.bcc.length;

    if (

      recipientCount >
      EMAIL_LIMITS.MAX_RECIPIENTS

    ) {

      ctx.addIssue({

        code: "custom",

        path: ["to"],

        message:
          `Maximum ${EMAIL_LIMITS.MAX_RECIPIENTS} recipients per email.`,
      });
    }

    // Reject duplicate recipients.

    const recipients = [

      ...config.to,

      ...config.cc,

      ...config.bcc,

    ].map(
      (address) =>
        address.toLowerCase()
    );

    if (

      new Set(recipients).size !==
      recipients.length

    ) {

      ctx.addIssue({

        code: "custom",

        path: ["to"],

        message:
          "Duplicate email recipients are not allowed.",
      });
    }

  });

// Export inferred types.

export type EmailConfig =
  z.infer<typeof emailConfigSchema>;

export type EmailFormat =
  z.infer<typeof emailFormatSchema>;

// Return a standardized validation result.

export const validateEmailConfig = (

  config: unknown

): {

  valid: boolean;

  errors: string[];

  warnings: string[];

} => {

  const result =
    emailConfigSchema.safeParse(config);

  if (result.success) {

    return {

      valid: true,

      errors: [],

      warnings: [],
    };
  }

  return {

    valid: false,

    errors: result.error.issues.map(

      (issue) =>

        `${issue.path.join(".") || "config"}: ${issue.message}`
    ),

    warnings: [],
  };
};