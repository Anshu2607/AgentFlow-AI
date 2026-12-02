import mongoose, {
  Schema,
} from "mongoose";

import type {
  WorkspaceSettings,
  ApplicationPreferences,
  ExecutionPreferences,
  NotificationPreferences,
} from "../types/settings.types.js";

import {
  DEFAULT_WORKSPACE_SETTINGS,
  DEFAULT_APPLICATION_PREFERENCES,
  DEFAULT_EXECUTION_PREFERENCES,
  DEFAULT_NOTIFICATION_PREFERENCES,
} from "../types/settings.types.js";

// ==========================================
// SETTINGS DOCUMENT INTERFACE
// ==========================================

export interface IUserSettings {

  ownerId: mongoose.Types.ObjectId;

  workspace: WorkspaceSettings;

  preferences: ApplicationPreferences;

  executionPreferences:
    ExecutionPreferences;

  notificationPreferences:
    NotificationPreferences;

  createdAt: Date;

  updatedAt: Date;
}

// ==========================================
// TIMEZONE VALIDATION
// ==========================================

const isValidTimezone = (
  timezone: string
): boolean => {

  if (
    typeof timezone !== "string" ||
    !timezone.trim() ||
    timezone.length > 100
  ) {
    return false;
  }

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
};

// ==========================================
// WORKSPACE SETTINGS SCHEMA
// ==========================================

const workspaceSettingsSchema =
  new Schema<WorkspaceSettings>(

    {
      name: {

        type: String,

        required: true,

        trim: true,

        minlength: 2,

        maxlength: 100,

        default:
          DEFAULT_WORKSPACE_SETTINGS.name,
      },

      description: {

        type: String,

        trim: true,

        maxlength: 500,

        default:
          DEFAULT_WORKSPACE_SETTINGS.description,
      },

      timezone: {

        type: String,

        required: true,

        trim: true,

        maxlength: 100,

        default:
          DEFAULT_WORKSPACE_SETTINGS.timezone,

        validate: {

          validator:
            isValidTimezone,

          message:
            "Invalid workspace timezone",
        },
      },
    },

    {
      _id: false,

      strict: "throw",
    }
  );

// ==========================================
// APPLICATION PREFERENCES SCHEMA
// ==========================================

const applicationPreferencesSchema =
  new Schema<ApplicationPreferences>(

    {
      theme: {

        type: String,

        enum: [
          "dark",
          "light",
          "system",
        ],

        required: true,

        default:
          DEFAULT_APPLICATION_PREFERENCES.theme,
      },

      dateFormat: {

        type: String,

        enum: [
          "DD/MM/YYYY",
          "MM/DD/YYYY",
          "YYYY-MM-DD",
        ],

        required: true,

        default:
          DEFAULT_APPLICATION_PREFERENCES.dateFormat,
      },

      timeFormat: {

        type: String,

        enum: [
          "12h",
          "24h",
        ],

        required: true,

        default:
          DEFAULT_APPLICATION_PREFERENCES.timeFormat,
      },

      defaultAnalyticsPeriod: {

        type: String,

        enum: [
          "24h",
          "7d",
          "30d",
          "90d",
        ],

        required: true,

        default:
          DEFAULT_APPLICATION_PREFERENCES.defaultAnalyticsPeriod,
      },

      workflowLayout: {

        type: String,

        enum: [
          "horizontal",
          "vertical",
        ],

        required: true,

        default:
          DEFAULT_APPLICATION_PREFERENCES.workflowLayout,
      },

      compactMode: {

        type: Boolean,

        required: true,

        default:
          DEFAULT_APPLICATION_PREFERENCES.compactMode,
      },

      showWelcomeMessage: {

        type: Boolean,

        required: true,

        default:
          DEFAULT_APPLICATION_PREFERENCES.showWelcomeMessage,
      },
    },

    {
      _id: false,

      strict: "throw",
    }
  );

// ==========================================
// EXECUTION PREFERENCES SCHEMA
// ==========================================

const executionPreferencesSchema =
  new Schema<ExecutionPreferences>(

    {
      confirmManualExecution: {

        type: Boolean,

        required: true,

        default:
          DEFAULT_EXECUTION_PREFERENCES.confirmManualExecution,
      },

      openExecutionDetails: {

        type: Boolean,

        required: true,

        default:
          DEFAULT_EXECUTION_PREFERENCES.openExecutionDetails,
      },

      showRetryAttempts: {

        type: Boolean,

        required: true,

        default:
          DEFAULT_EXECUTION_PREFERENCES.showRetryAttempts,
      },

      showSkippedNodes: {

        type: Boolean,

        required: true,

        default:
          DEFAULT_EXECUTION_PREFERENCES.showSkippedNodes,
      },
    },

    {
      _id: false,

      strict: "throw",
    }
  );

// ==========================================
// NOTIFICATION PREFERENCES SCHEMA
// ==========================================

const notificationPreferencesSchema =
  new Schema<NotificationPreferences>(

    {
      inAppEnabled: {

        type: Boolean,

        required: true,

        default:
          DEFAULT_NOTIFICATION_PREFERENCES.inAppEnabled,
      },

      workflowCompleted: {

        type: Boolean,

        required: true,

        default:
          DEFAULT_NOTIFICATION_PREFERENCES.workflowCompleted,
      },

      workflowFailed: {

        type: Boolean,

        required: true,

        default:
          DEFAULT_NOTIFICATION_PREFERENCES.workflowFailed,
      },

      workflowRecovered: {

        type: Boolean,

        required: true,

        default:
          DEFAULT_NOTIFICATION_PREFERENCES.workflowRecovered,
      },

      retriesExhausted: {

        type: Boolean,

        required: true,

        default:
          DEFAULT_NOTIFICATION_PREFERENCES.retriesExhausted,
      },

      webhookFailed: {

        type: Boolean,

        required: true,

        default:
          DEFAULT_NOTIFICATION_PREFERENCES.webhookFailed,
      },

      scheduleFailed: {

        type: Boolean,

        required: true,

        default:
          DEFAULT_NOTIFICATION_PREFERENCES.scheduleFailed,
      },

      emailEnabled: {

        type: Boolean,

        required: true,

        default:
          DEFAULT_NOTIFICATION_PREFERENCES.emailEnabled,
      },
    },

    {
      _id: false,

      strict: "throw",
    }
  );

// ==========================================
// MAIN USER SETTINGS SCHEMA
// ==========================================

const userSettingsSchema =
  new Schema<IUserSettings>(

    {
      ownerId: {

        type: Schema.Types.ObjectId,

        ref: "User",

        required: true,

        unique: true,

        immutable: true,
      },

      workspace: {

        type: workspaceSettingsSchema,

        required: true,

        default: () => ({

          ...DEFAULT_WORKSPACE_SETTINGS,
        }),
      },

      preferences: {

        type: applicationPreferencesSchema,

        required: true,

        default: () => ({

          ...DEFAULT_APPLICATION_PREFERENCES,
        }),
      },

      executionPreferences: {

        type: executionPreferencesSchema,

        required: true,

        default: () => ({

          ...DEFAULT_EXECUTION_PREFERENCES,
        }),
      },

      notificationPreferences: {

        type: notificationPreferencesSchema,

        required: true,

        default: () => ({

          ...DEFAULT_NOTIFICATION_PREFERENCES,
        }),
      },
    },

    {
      timestamps: true,

      minimize: false,

      strict: "throw",

      collection: "user_settings",

      toJSON: {

        transform(_doc, ret) {

          Reflect.deleteProperty(
            ret,
            "__v"
          );

          return ret;
        },
      },
    }
  );

// ==========================================
// EXPORT SETTINGS MODEL
// ==========================================

const UserSettings = mongoose.model<IUserSettings>(
  "UserSettings",
  userSettingsSchema
);

export default UserSettings;