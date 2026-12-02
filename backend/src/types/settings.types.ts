import type {
  UserRole,
} from "../models/user.model.js";

// ==========================================
// APPLICATION PREFERENCE TYPES
// ==========================================

export type InterfaceTheme =
  | "dark"
  | "light"
  | "system";

export type DateFormat =
  | "DD/MM/YYYY"
  | "MM/DD/YYYY"
  | "YYYY-MM-DD";

export type TimeFormat =
  | "12h"
  | "24h";

export type DefaultAnalyticsPeriod =
  | "24h"
  | "7d"
  | "30d"
  | "90d";

export type WorkflowLayoutDirection =
  | "horizontal"
  | "vertical";

// ==========================================
// USER PROFILE
// ==========================================

export interface UserProfile {
  id: string;

  name: string;

  email: string;

  avatar: string | null;

  role: UserRole;

  isEmailVerified: boolean;

  isActive: boolean;

  lastLogin: string | null;

  createdAt: string;

  updatedAt: string;
}

// ==========================================
// UPDATE PROFILE INPUT
// ==========================================

export interface UpdateProfileInput {
  name?: string;

  avatar?: string | null;
}

// ==========================================
// CHANGE EMAIL INPUT
// ==========================================

export interface ChangeEmailInput {
  newEmail: string;

  currentPassword: string;
}

// ==========================================
// CHANGE PASSWORD INPUT
// ==========================================

export interface ChangePasswordInput {
  currentPassword: string;

  newPassword: string;

  confirmPassword: string;
}

// ==========================================
// WORKSPACE SETTINGS
// ==========================================

export interface WorkspaceSettings {
  name: string;

  description: string;

  timezone: string;
}

// ==========================================
// APPLICATION PREFERENCES
// ==========================================

export interface ApplicationPreferences {
  theme: InterfaceTheme;

  dateFormat: DateFormat;

  timeFormat: TimeFormat;

  defaultAnalyticsPeriod:
    DefaultAnalyticsPeriod;

  workflowLayout:
    WorkflowLayoutDirection;

  compactMode: boolean;

  showWelcomeMessage: boolean;
}

// ==========================================
// EXECUTION PREFERENCES
// ==========================================

export interface ExecutionPreferences {

  // Request confirmation before executing
  // workflows manually from the interface.

  confirmManualExecution: boolean;

  // Open execution details after a manual
  // workflow execution finishes.

  openExecutionDetails: boolean;

  // Display individual retry attempts
  // inside execution details.

  showRetryAttempts: boolean;

  // Include skipped nodes in execution
  // history details.

  showSkippedNodes: boolean;
}

// ==========================================
// NOTIFICATION PREFERENCES
// ==========================================

export interface NotificationPreferences {

  // In-app notification preferences.

  inAppEnabled: boolean;

  workflowCompleted: boolean;

  workflowFailed: boolean;

  workflowRecovered: boolean;

  retriesExhausted: boolean;

  webhookFailed: boolean;

  scheduleFailed: boolean;

  // Email delivery is disabled by default.
  // Requires a notification delivery service.

  emailEnabled: boolean;
}

// ==========================================
// COMPLETE USER SETTINGS
// ==========================================

export interface UserSettings {
  workspace: WorkspaceSettings;

  preferences: ApplicationPreferences;

  executionPreferences:
    ExecutionPreferences;

  notificationPreferences:
    NotificationPreferences;
}

// ==========================================
// SETTINGS RESPONSE
// ==========================================

export interface UserSettingsResponse
  extends UserSettings {

  id: string;

  createdAt: string;

  updatedAt: string;
}

// ==========================================
// SETTINGS UPDATE INPUTS
// ==========================================

export type UpdateWorkspaceInput =
  Partial<WorkspaceSettings>;

export type UpdatePreferencesInput =
  Partial<ApplicationPreferences>;

export type UpdateExecutionPreferencesInput =
  Partial<ExecutionPreferences>;

export type UpdateNotificationPreferencesInput =
  Partial<NotificationPreferences>;

// ==========================================
// COMPLETE SETTINGS UPDATE
// ==========================================

export interface UpdateSettingsInput {
  workspace?: UpdateWorkspaceInput;

  preferences?: UpdatePreferencesInput;

  executionPreferences?:
    UpdateExecutionPreferencesInput;

  notificationPreferences?:
    UpdateNotificationPreferencesInput;
}

// ==========================================
// ACCOUNT SETTINGS RESPONSE
// ==========================================

export interface AccountSettingsResponse {
  profile: UserProfile;

  settings: UserSettingsResponse;
}

// ==========================================
// DEFAULT WORKSPACE SETTINGS
// ==========================================

export const DEFAULT_WORKSPACE_SETTINGS:
  Readonly<WorkspaceSettings> =
    Object.freeze({

      name: "My Workspace",

      description: "",

      timezone: "UTC",
    });

// ==========================================
// DEFAULT APPLICATION PREFERENCES
// ==========================================

export const DEFAULT_APPLICATION_PREFERENCES:
  Readonly<ApplicationPreferences> =
    Object.freeze({

      theme: "dark",

      dateFormat: "DD/MM/YYYY",

      timeFormat: "24h",

      defaultAnalyticsPeriod: "7d",

      workflowLayout: "horizontal",

      compactMode: false,

      showWelcomeMessage: true,
    });

// ==========================================
// DEFAULT EXECUTION PREFERENCES
// ==========================================

export const DEFAULT_EXECUTION_PREFERENCES:
  Readonly<ExecutionPreferences> =
    Object.freeze({

      confirmManualExecution: true,

      openExecutionDetails: true,

      showRetryAttempts: true,

      showSkippedNodes: true,
    });

// ==========================================
// DEFAULT NOTIFICATION PREFERENCES
// ==========================================

export const DEFAULT_NOTIFICATION_PREFERENCES:
  Readonly<NotificationPreferences> =
    Object.freeze({

      inAppEnabled: true,

      workflowCompleted: false,

      workflowFailed: true,

      workflowRecovered: true,

      retriesExhausted: true,

      webhookFailed: true,

      scheduleFailed: true,

      emailEnabled: false,
    });

// ==========================================
// CREATE DEFAULT USER SETTINGS
// ==========================================

export const createDefaultUserSettings =
  (): UserSettings => {

    return {

      workspace: {
        ...DEFAULT_WORKSPACE_SETTINGS,
      },

      preferences: {
        ...DEFAULT_APPLICATION_PREFERENCES,
      },

      executionPreferences: {
        ...DEFAULT_EXECUTION_PREFERENCES,
      },

      notificationPreferences: {
        ...DEFAULT_NOTIFICATION_PREFERENCES,
      },
    };
  };