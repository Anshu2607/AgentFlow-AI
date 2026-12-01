import { z } from "zod";

import {
  CronExpressionParser,
} from "cron-parser";

// Default scheduling configuration.

export const DEFAULT_CRON_EXPRESSION =
  "0 9 * * *";

export const DEFAULT_TIMEZONE =
  "UTC";

// Validate MongoDB identifiers.

export const scheduleIdSchema = z.string()
  .regex(
    /^[a-fA-F0-9]{24}$/,
    "Invalid schedule ID."
  );

export const scheduleWorkflowIdSchema =
  z.string().regex(
    /^[a-fA-F0-9]{24}$/,
    "Invalid workflow ID."
  );

// Validate five-field cron expressions.

export const cronExpressionSchema =
  z.string()
    .trim()
    .min(1)
    .max(100)
    .superRefine((expression, ctx) => {

      const fields =
        expression.split(/\s+/);

      if (fields.length !== 5) {

        ctx.addIssue({

          code: "custom",

          message:
            "Cron expression must contain exactly five fields.",
        });

        return;
      }

      try {

        CronExpressionParser.parse(
          expression,
          {
            tz: "UTC",
          }
        );

      } catch {

        ctx.addIssue({

          code: "custom",

          message:
            "Invalid cron expression.",
        });
      }
    });

// Validate supported time zones.

export const timezoneSchema = z.string()
  .trim()
  .min(1)
  .max(100)
  .superRefine((timezone, ctx) => {

    try {

      new Intl.DateTimeFormat(
        "en-US",
        {
          timeZone: timezone,
        }
      ).format(new Date());

    } catch {

      ctx.addIssue({

        code: "custom",

        message:
          "Invalid or unsupported time zone.",
      });
    }
  });

// Scheduled workflow input.

export const scheduleInputSchema =
  z.record(
    z.string(),
    z.unknown()
  );

// Schedule Trigger node configuration.

export const scheduleTriggerConfigSchema =
  z.object({

    cronExpression:
      cronExpressionSchema.default(
        DEFAULT_CRON_EXPRESSION
      ),

    timezone:
      timezoneSchema.default(
        DEFAULT_TIMEZONE
      ),

    input:
      scheduleInputSchema.default({}),

  }).strict();

// Create schedule request.

export const createScheduleSchema =
  z.object({

    workflowId:
      scheduleWorkflowIdSchema,

    name:
      z.string()
        .trim()
        .min(1)
        .max(100),

    description:
      z.string()
        .trim()
        .max(500)
        .default(""),

    cronExpression:
      cronExpressionSchema,

    timezone:
      timezoneSchema.default(
        DEFAULT_TIMEZONE
      ),

    input:
      scheduleInputSchema.default({}),

  }).strict();

// Update schedule request.
//
// Cron expression, timezone and input
// remain synchronized with the saved workflow.

export const updateScheduleSchema =
  z.object({

    name:
      z.string()
        .trim()
        .min(1)
        .max(100)
        .optional(),

    description:
      z.string()
        .trim()
        .max(500)
        .optional(),

    isActive:
      z.boolean().optional(),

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

// Schedule list query parameters.

export const listScheduleQuerySchema =
  z.object({

    page:
      z.coerce.number()
        .int()
        .min(1)
        .default(1),

    limit:
      z.coerce.number()
        .int()
        .min(1)
        .max(100)
        .default(20),

    workflowId:
      scheduleWorkflowIdSchema.optional(),

    isActive:
      z.enum(["true", "false"])
        .transform(
          (value) => value === "true"
        )
        .optional(),

  }).strict();

// Preview upcoming scheduled executions.

export const previewScheduleSchema =
  z.object({

    cronExpression:
      cronExpressionSchema,

    timezone:
      timezoneSchema.default(
        DEFAULT_TIMEZONE
      ),

    count:
      z.coerce.number()
        .int()
        .min(1)
        .max(10)
        .default(5),

  }).strict();

// Export inferred TypeScript types.

export type ScheduleTriggerConfig =
  z.infer<typeof scheduleTriggerConfigSchema>;

export type CreateScheduleInput =
  z.infer<typeof createScheduleSchema>;

export type UpdateScheduleInput =
  z.infer<typeof updateScheduleSchema>;

export type ScheduleListQuery =
  z.infer<typeof listScheduleQuerySchema>;

export type PreviewScheduleInput =
  z.infer<typeof previewScheduleSchema>;

export type ScheduleInput =
  z.infer<typeof scheduleInputSchema>;