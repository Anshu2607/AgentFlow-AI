import { z } from "zod";

// ==========================================
// COMMON VALIDATORS
// ==========================================

const nameSchema = z
  .string()
  .trim()
  .min(2, "Name must contain at least 2 characters.")
  .max(100, "Name cannot exceed 100 characters.");

const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .max(254, "Email address is too long.")
  .email("Enter a valid email address.");

const currentPasswordSchema = z
  .string()
  .min(1, "Current password is required.")
  .max(1024, "Password is too long.");

// ==========================================
// TIMEZONE VALIDATION
// ==========================================

export const settingsTimezoneSchema = z
  .string()
  .trim()
  .min(1, "Timezone is required.")
  .max(100, "Timezone is too long.")
  .refine(
    (timezone) => {

      try {

        new Intl.DateTimeFormat(
          "en-US",
          {
            timeZone: timezone,
          }
        );

        return true;

      } catch {

        return false;
      }
    },
    {
      message: "Invalid timezone.",
    }
  )
  .transform(
    (timezone) => {

      return new Intl.DateTimeFormat(
        "en-US",
        {
          timeZone: timezone,
        }
      ).resolvedOptions().timeZone;
    }
  );

// ==========================================
// AVATAR VALIDATION
// ==========================================

// Only HTTPS avatar URLs are permitted.
// The backend will not fetch these URLs.

const avatarSchema = z
  .string()
  .trim()
  .max(2048, "Avatar URL is too long.")
  .url("Enter a valid avatar URL.")
  .refine(
    (value) => {

      try {

        const url = new URL(value);

        return (
          url.protocol === "https:" &&
          url.username === "" &&
          url.password === ""
        );

      } catch {

        return false;
      }
    },
    {
      message:
        "Avatar must use a valid HTTPS URL without embedded credentials.",
    }
  )
  .nullable();

// ==========================================
// PROFILE UPDATE SCHEMA
// ==========================================

export const updateProfileSchema = z
  .object({

    name:
      nameSchema.optional(),

    avatar:
      avatarSchema.optional(),

  })
  .strict()
  .refine(
    (input) =>
      Object.values(input).some(
        (value) => value !== undefined
      ),
    {
      message:
        "Provide at least one profile field to update.",
    }
  );

// ==========================================
// EMAIL CHANGE SCHEMA
// ==========================================

export const changeEmailSchema = z
  .object({

    newEmail:
      emailSchema,

    currentPassword:
      currentPasswordSchema,

  })
  .strict();

// ==========================================
// WORKSPACE SETTINGS SCHEMA
// ==========================================

export const updateWorkspaceSchema = z
  .object({

    name:
      nameSchema.optional(),

    description:
      z.string()
        .trim()
        .max(
          500,
          "Workspace description cannot exceed 500 characters."
        )
        .optional(),

    timezone:
      settingsTimezoneSchema.optional(),

  })
  .strict()
  .refine(
    (input) =>
      Object.values(input).some(
        (value) => value !== undefined
      ),
    {
      message:
        "Provide at least one workspace setting to update.",
    }
  );

// ==========================================
// APPLICATION PREFERENCE ENUMS
// ==========================================

export const interfaceThemeSchema = z.enum([
  "dark",
  "light",
  "system",
]);

export const dateFormatSchema = z.enum([
  "DD/MM/YYYY",
  "MM/DD/YYYY",
  "YYYY-MM-DD",
]);

export const timeFormatSchema = z.enum([
  "12h",
  "24h",
]);

export const defaultAnalyticsPeriodSchema =
  z.enum([
    "24h",
    "7d",
    "30d",
    "90d",
  ]);

export const workflowLayoutSchema = z.enum([
  "horizontal",
  "vertical",
]);

// ==========================================
// APPLICATION PREFERENCES SCHEMA
// ==========================================

export const updatePreferencesSchema = z
  .object({

    theme:
      interfaceThemeSchema.optional(),

    dateFormat:
      dateFormatSchema.optional(),

    timeFormat:
      timeFormatSchema.optional(),

    defaultAnalyticsPeriod:
      defaultAnalyticsPeriodSchema.optional(),

    workflowLayout:
      workflowLayoutSchema.optional(),

    compactMode:
      z.boolean().optional(),

    showWelcomeMessage:
      z.boolean().optional(),

  })
  .strict()
  .refine(
    (input) =>
      Object.values(input).some(
        (value) => value !== undefined
      ),
    {
      message:
        "Provide at least one application preference to update.",
    }
  );

// ==========================================
// EXECUTION PREFERENCES SCHEMA
// ==========================================

export const updateExecutionPreferencesSchema =
  z
    .object({

      confirmManualExecution:
        z.boolean().optional(),

      openExecutionDetails:
        z.boolean().optional(),

      showRetryAttempts:
        z.boolean().optional(),

      showSkippedNodes:
        z.boolean().optional(),

    })
    .strict()
    .refine(
      (input) =>
        Object.values(input).some(
          (value) => value !== undefined
        ),
      {
        message:
          "Provide at least one execution preference to update.",
      }
    );

// ==========================================
// NOTIFICATION PREFERENCES SCHEMA
// ==========================================

export const updateNotificationPreferencesSchema =
  z
    .object({

      inAppEnabled:
        z.boolean().optional(),

      workflowCompleted:
        z.boolean().optional(),

      workflowFailed:
        z.boolean().optional(),

      workflowRecovered:
        z.boolean().optional(),

      retriesExhausted:
        z.boolean().optional(),

      webhookFailed:
        z.boolean().optional(),

      scheduleFailed:
        z.boolean().optional(),

      emailEnabled:
        z.boolean().optional(),

    })
    .strict()
    .refine(
      (input) =>
        Object.values(input).some(
          (value) => value !== undefined
        ),
      {
        message:
          "Provide at least one notification preference to update.",
      }
    );

// ==========================================
// COMBINED SETTINGS UPDATE SCHEMA
// ==========================================

export const updateSettingsSchema = z
  .object({

    workspace:
      updateWorkspaceSchema.optional(),

    preferences:
      updatePreferencesSchema.optional(),

    executionPreferences:
      updateExecutionPreferencesSchema.optional(),

    notificationPreferences:
      updateNotificationPreferencesSchema.optional(),

  })
  .strict()
  .refine(
    (input) =>
      Object.values(input).some(
        (value) => value !== undefined
      ),
    {
      message:
        "Provide at least one settings section to update.",
    }
  );

// ==========================================
// RESET SETTINGS SCHEMA
// ==========================================

export const settingsSectionSchema = z.enum([
  "workspace",
  "preferences",
  "executionPreferences",
  "notificationPreferences",
  "all",
]);

export const resetSettingsSchema = z
  .object({

    section:
      settingsSectionSchema,

    confirm:
      z.literal(true),

  })
  .strict();

// ==========================================
// INFERRED REQUEST TYPES
// ==========================================

export type ValidatedUpdateProfileInput =
  z.infer<typeof updateProfileSchema>;

export type ValidatedChangeEmailInput =
  z.infer<typeof changeEmailSchema>;

export type ValidatedUpdateWorkspaceInput =
  z.infer<typeof updateWorkspaceSchema>;

export type ValidatedUpdatePreferencesInput =
  z.infer<typeof updatePreferencesSchema>;

export type ValidatedUpdateExecutionPreferencesInput =
  z.infer<
    typeof updateExecutionPreferencesSchema
  >;

export type ValidatedUpdateNotificationPreferencesInput =
  z.infer<
    typeof updateNotificationPreferencesSchema
  >;

export type ValidatedUpdateSettingsInput =
  z.infer<typeof updateSettingsSchema>;

export type ValidatedResetSettingsInput =
  z.infer<typeof resetSettingsSchema>;

export type SettingsSection =
  z.infer<typeof settingsSectionSchema>;