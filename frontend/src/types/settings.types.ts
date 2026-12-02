// ==========================================
// SETTINGS ENUM TYPES
// ==========================================

export type SettingsUserRole =
  | "user"
  | "admin";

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

export type SettingsSection =
  | "workspace"
  | "preferences"
  | "executionPreferences"
  | "notificationPreferences"
  | "all";

// ==========================================
// USER PROFILE
// ==========================================

export interface UserProfile {
  id: string;
  name: string;
  email: string;
  avatar: string | null;
  role: SettingsUserRole;
  isEmailVerified: boolean;
  isActive: boolean;
  lastLogin: string | null;
  createdAt: string;
  updatedAt: string;
}

// ==========================================
// PROFILE UPDATE INPUT
// ==========================================

export interface UpdateProfileInput {
  name?: string;
  avatar?: string | null;
}

// ==========================================
// PASSWORD CHANGE
// ==========================================

export interface ChangePasswordInput {
  currentPassword: string;
  newPassword: string;
  confirmPassword: string;
}

export interface PasswordChangeResult {
  passwordChanged: boolean;
  requiresReauthentication: boolean;
  sessionsRevoked: number | null;
  sessionCleanupCompleted: boolean;
  changedAt: string;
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
  defaultAnalyticsPeriod: DefaultAnalyticsPeriod;
  workflowLayout: WorkflowLayoutDirection;
  compactMode: boolean;
  showWelcomeMessage: boolean;
}

// ==========================================
// EXECUTION PREFERENCES
// ==========================================

export interface ExecutionPreferences {
  confirmManualExecution: boolean;
  openExecutionDetails: boolean;
  showRetryAttempts: boolean;
  showSkippedNodes: boolean;
}

// ==========================================
// NOTIFICATION PREFERENCES
// ==========================================

export interface NotificationPreferences {
  inAppEnabled: boolean;
  workflowCompleted: boolean;
  workflowFailed: boolean;
  workflowRecovered: boolean;
  retriesExhausted: boolean;
  webhookFailed: boolean;
  scheduleFailed: boolean;
  emailEnabled: boolean;
}

// ==========================================
// COMPLETE USER SETTINGS
// ==========================================

export interface UserSettings {
  workspace: WorkspaceSettings;
  preferences: ApplicationPreferences;
  executionPreferences: ExecutionPreferences;
  notificationPreferences: NotificationPreferences;
}

export interface UserSettingsResponse
  extends UserSettings {

  id: string;
  createdAt: string;
  updatedAt: string;
}

// ==========================================
// COMPLETE ACCOUNT RESPONSE
// ==========================================

export interface AccountSettingsResponse {
  profile: UserProfile;
  settings: UserSettingsResponse;
}

// ==========================================
// PARTIAL UPDATE TYPES
// ==========================================

export type UpdateWorkspaceInput =
  Partial<WorkspaceSettings>;

export type UpdatePreferencesInput =
  Partial<ApplicationPreferences>;

export type UpdateExecutionPreferencesInput =
  Partial<ExecutionPreferences>;

export type UpdateNotificationPreferencesInput =
  Partial<NotificationPreferences>;

export interface UpdateSettingsInput {
  workspace?: UpdateWorkspaceInput;
  preferences?: UpdatePreferencesInput;
  executionPreferences?: UpdateExecutionPreferencesInput;
  notificationPreferences?: UpdateNotificationPreferencesInput;
}

// ==========================================
// RESET SETTINGS REQUEST
// ==========================================

export interface ResetSettingsInput {
  section: SettingsSection;
  confirm: true;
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
// CREATE DEFAULT SETTINGS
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