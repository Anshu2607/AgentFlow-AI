import mongoose from "mongoose";

import UserSettingsModel from
  "../models/user-settings.model.js";

import type {
  IUserSettings,
} from "../models/user-settings.model.js";

import { AppError } from
  "../middleware/error.middleware.js";

import {
  createDefaultUserSettings,
  DEFAULT_WORKSPACE_SETTINGS,
  DEFAULT_APPLICATION_PREFERENCES,
  DEFAULT_EXECUTION_PREFERENCES,
  DEFAULT_NOTIFICATION_PREFERENCES,
} from "../types/settings.types.js";

import type {
  UserSettingsResponse,
  AccountSettingsResponse,
} from "../types/settings.types.js";

import {
  updateSettingsSchema,
  updateWorkspaceSchema,
  updatePreferencesSchema,
  updateExecutionPreferencesSchema,
  updateNotificationPreferencesSchema,
  resetSettingsSchema,
} from "../validators/settings.validator.js";

import {
  validateProfileUserId,
  getActiveProfileUser,
  serializeUserProfile,
} from "./profile.service.js";

// ==========================================
// TYPES
// ==========================================

type SettingsDocument =
  mongoose.HydratedDocument<IUserSettings>;

type SettingsUpdateFields =
  Record<string, string | boolean>;

interface ValidationIssue {
  message: string;
}

// ==========================================
// VALIDATION ERROR HELPER
// ==========================================

const createValidationError = (
  issues: ReadonlyArray<ValidationIssue>
): AppError => {

  const message = issues
    .map((issue) => issue.message)
    .join("; ");

  return new AppError(
    400,
    message || "Invalid settings request"
  );
};

// ==========================================
// DUPLICATE KEY DETECTION
// ==========================================

const isDuplicateKeyError = (
  error: unknown
): boolean => {

  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    error.code === 11000
  );
};

// ==========================================
// SAFE SETTINGS SERIALIZATION
// ==========================================

export const serializeUserSettings = (
  document: SettingsDocument
): UserSettingsResponse => {

  const defaults =
    createDefaultUserSettings();

  return {

    id: String(document._id),

    workspace: {

      name:
        document.workspace?.name ??
        defaults.workspace.name,

      description:
        document.workspace?.description ??
        defaults.workspace.description,

      timezone:
        document.workspace?.timezone ??
        defaults.workspace.timezone,
    },

    preferences: {

      theme:
        document.preferences?.theme ??
        defaults.preferences.theme,

      dateFormat:
        document.preferences?.dateFormat ??
        defaults.preferences.dateFormat,

      timeFormat:
        document.preferences?.timeFormat ??
        defaults.preferences.timeFormat,

      defaultAnalyticsPeriod:
        document.preferences?.defaultAnalyticsPeriod ??
        defaults.preferences.defaultAnalyticsPeriod,

      workflowLayout:
        document.preferences?.workflowLayout ??
        defaults.preferences.workflowLayout,

      compactMode:
        document.preferences?.compactMode ??
        defaults.preferences.compactMode,

      showWelcomeMessage:
        document.preferences?.showWelcomeMessage ??
        defaults.preferences.showWelcomeMessage,
    },

    executionPreferences: {

      confirmManualExecution:
        document.executionPreferences
          ?.confirmManualExecution ??
        defaults.executionPreferences
          .confirmManualExecution,

      openExecutionDetails:
        document.executionPreferences
          ?.openExecutionDetails ??
        defaults.executionPreferences
          .openExecutionDetails,

      showRetryAttempts:
        document.executionPreferences
          ?.showRetryAttempts ??
        defaults.executionPreferences
          .showRetryAttempts,

      showSkippedNodes:
        document.executionPreferences
          ?.showSkippedNodes ??
        defaults.executionPreferences
          .showSkippedNodes,
    },

    notificationPreferences: {

      inAppEnabled:
        document.notificationPreferences
          ?.inAppEnabled ??
        defaults.notificationPreferences
          .inAppEnabled,

      workflowCompleted:
        document.notificationPreferences
          ?.workflowCompleted ??
        defaults.notificationPreferences
          .workflowCompleted,

      workflowFailed:
        document.notificationPreferences
          ?.workflowFailed ??
        defaults.notificationPreferences
          .workflowFailed,

      workflowRecovered:
        document.notificationPreferences
          ?.workflowRecovered ??
        defaults.notificationPreferences
          .workflowRecovered,

      retriesExhausted:
        document.notificationPreferences
          ?.retriesExhausted ??
        defaults.notificationPreferences
          .retriesExhausted,

      webhookFailed:
        document.notificationPreferences
          ?.webhookFailed ??
        defaults.notificationPreferences
          .webhookFailed,

      scheduleFailed:
        document.notificationPreferences
          ?.scheduleFailed ??
        defaults.notificationPreferences
          .scheduleFailed,

      emailEnabled:
        document.notificationPreferences
          ?.emailEnabled ??
        defaults.notificationPreferences
          .emailEnabled,
    },

    createdAt:
      document.createdAt.toISOString(),

    updatedAt:
      document.updatedAt.toISOString(),
  };
};

// ==========================================
// LAZY SETTINGS INITIALIZATION
// ==========================================

const getOrCreateSettingsDocument = async (
  userId: string
): Promise<SettingsDocument> => {

  const normalizedUserId =
    validateProfileUserId(userId);

  const existingSettings =
    await UserSettingsModel.findOne({
      ownerId: normalizedUserId,
    });

  if (existingSettings) {
    return existingSettings;
  }

  // Initialize settings for existing users
  // only when they are first required.

  try {

    const defaults =
      createDefaultUserSettings();

    return await UserSettingsModel.create({

      ownerId:
        new mongoose.Types.ObjectId(
          normalizedUserId
        ),

      ...defaults,
    });

  } catch (error) {

    // Two concurrent requests may attempt
    // to initialize settings simultaneously.
    //
    // The unique ownerId index ensures that
    // only one settings document is created.

    if (isDuplicateKeyError(error)) {

      const concurrentSettings =
        await UserSettingsModel.findOne({
          ownerId: normalizedUserId,
        });

      if (concurrentSettings) {
        return concurrentSettings;
      }
    }

    throw error;
  }
};

// ==========================================
// GET USER SETTINGS
// ==========================================

const getSettings = async (
  userId: string
): Promise<UserSettingsResponse> => {

  const normalizedUserId =
    validateProfileUserId(userId);

  await getActiveProfileUser(
    normalizedUserId
  );

  const settings =
    await getOrCreateSettingsDocument(
      normalizedUserId
    );

  return serializeUserSettings(settings);
};

// ==========================================
// GET COMPLETE ACCOUNT SETTINGS
// ==========================================

const getAccountSettings = async (
  userId: string
): Promise<AccountSettingsResponse> => {

  const normalizedUserId =
    validateProfileUserId(userId);

  const user =
    await getActiveProfileUser(
      normalizedUserId
    );

  const settings =
    await getOrCreateSettingsDocument(
      normalizedUserId
    );

  return {

    profile:
      serializeUserProfile(user),

    settings:
      serializeUserSettings(settings),
  };
};

// ==========================================
// BUILD ATOMIC SETTINGS UPDATE
// ==========================================

const appendSectionUpdates = (
  updates: SettingsUpdateFields,
  section: string,
  values: Record<string, unknown>,
  allowedFields: ReadonlyArray<string>
): void => {

  for (const field of allowedFields) {

    if (
      !Object.prototype.hasOwnProperty.call(
        values,
        field
      )
    ) {
      continue;
    }

    const value = values[field];

    if (
      typeof value !== "string" &&
      typeof value !== "boolean"
    ) {
      continue;
    }

    updates[`${section}.${field}`] =
      value;
  }
};

// ==========================================
// ALLOWED SETTINGS FIELDS
// ==========================================

const WORKSPACE_FIELDS = [

  "name",
  "description",
  "timezone",

] as const;

const APPLICATION_FIELDS = [

  "theme",
  "dateFormat",
  "timeFormat",
  "defaultAnalyticsPeriod",
  "workflowLayout",
  "compactMode",
  "showWelcomeMessage",

] as const;

const EXECUTION_FIELDS = [

  "confirmManualExecution",
  "openExecutionDetails",
  "showRetryAttempts",
  "showSkippedNodes",

] as const;

const NOTIFICATION_FIELDS = [

  "inAppEnabled",
  "workflowCompleted",
  "workflowFailed",
  "workflowRecovered",
  "retriesExhausted",
  "webhookFailed",
  "scheduleFailed",
  "emailEnabled",

] as const;

// ==========================================
// APPLY ATOMIC SETTINGS UPDATE
// ==========================================

const applySettingsUpdate = async (
  userId: string,
  updates: SettingsUpdateFields
): Promise<UserSettingsResponse> => {

  const normalizedUserId =
    validateProfileUserId(userId);

  if (Object.keys(updates).length === 0) {

    throw new AppError(
      400,
      "No settings fields were provided"
    );
  }

  await getActiveProfileUser(
    normalizedUserId
  );

  // Ensure existing accounts have a
  // settings document before updating.

  await getOrCreateSettingsDocument(
    normalizedUserId
  );

  const updatedSettings =
    await UserSettingsModel.findOneAndUpdate(

      {
        ownerId: normalizedUserId,
      },

      {
        $set: updates,
      },

      {
        new: true,

        runValidators: true,

        upsert: false,
      }
    );

  if (!updatedSettings) {

    throw new AppError(
      404,
      "User settings could not be found"
    );
  }

  return serializeUserSettings(
    updatedSettings
  );
};

// ==========================================
// UPDATE MULTIPLE SETTINGS SECTIONS
// ==========================================

const updateSettings = async (
  userId: string,
  input: unknown
): Promise<UserSettingsResponse> => {

  validateProfileUserId(userId);

  const validation =
    updateSettingsSchema.safeParse(input);

  if (!validation.success) {

    throw createValidationError(
      validation.error.issues
    );
  }

  const data = validation.data;

  const updates: SettingsUpdateFields = {};

  // ========================================
  // WORKSPACE SETTINGS
  // ========================================

  if (data.workspace) {

    appendSectionUpdates(

      updates,

      "workspace",

      data.workspace,

      WORKSPACE_FIELDS
    );
  }

  // ========================================
  // APPLICATION PREFERENCES
  // ========================================

  if (data.preferences) {

    appendSectionUpdates(

      updates,

      "preferences",

      data.preferences,

      APPLICATION_FIELDS
    );
  }

  // ========================================
  // EXECUTION PREFERENCES
  // ========================================

  if (data.executionPreferences) {

    appendSectionUpdates(

      updates,

      "executionPreferences",

      data.executionPreferences,

      EXECUTION_FIELDS
    );
  }

  // ========================================
  // NOTIFICATION PREFERENCES
  // ========================================

  if (data.notificationPreferences) {

    appendSectionUpdates(

      updates,

      "notificationPreferences",

      data.notificationPreferences,

      NOTIFICATION_FIELDS
    );
  }

  return applySettingsUpdate(
    userId,
    updates
  );
};

// ==========================================
// UPDATE WORKSPACE SETTINGS
// ==========================================

const updateWorkspace = async (
  userId: string,
  input: unknown
): Promise<UserSettingsResponse> => {

  const validation =
    updateWorkspaceSchema.safeParse(input);

  if (!validation.success) {

    throw createValidationError(
      validation.error.issues
    );
  }

  const updates: SettingsUpdateFields = {};

  appendSectionUpdates(

    updates,

    "workspace",

    validation.data,

    WORKSPACE_FIELDS
  );

  return applySettingsUpdate(
    userId,
    updates
  );
};

// ==========================================
// UPDATE APPLICATION PREFERENCES
// ==========================================

const updatePreferences = async (
  userId: string,
  input: unknown
): Promise<UserSettingsResponse> => {

  const validation =
    updatePreferencesSchema.safeParse(input);

  if (!validation.success) {

    throw createValidationError(
      validation.error.issues
    );
  }

  const updates: SettingsUpdateFields = {};

  appendSectionUpdates(

    updates,

    "preferences",

    validation.data,

    APPLICATION_FIELDS
  );

  return applySettingsUpdate(
    userId,
    updates
  );
};

// ==========================================
// UPDATE EXECUTION PREFERENCES
// ==========================================

const updateExecutionPreferences = async (
  userId: string,
  input: unknown
): Promise<UserSettingsResponse> => {

  const validation =
    updateExecutionPreferencesSchema.safeParse(
      input
    );

  if (!validation.success) {

    throw createValidationError(
      validation.error.issues
    );
  }

  const updates: SettingsUpdateFields = {};

  appendSectionUpdates(

    updates,

    "executionPreferences",

    validation.data,

    EXECUTION_FIELDS
  );

  return applySettingsUpdate(
    userId,
    updates
  );
};

// ==========================================
// UPDATE NOTIFICATION PREFERENCES
// ==========================================

const updateNotificationPreferences = async (
  userId: string,
  input: unknown
): Promise<UserSettingsResponse> => {

  const validation =
    updateNotificationPreferencesSchema.safeParse(
      input
    );

  if (!validation.success) {

    throw createValidationError(
      validation.error.issues
    );
  }

  const updates: SettingsUpdateFields = {};

  appendSectionUpdates(

    updates,

    "notificationPreferences",

    validation.data,

    NOTIFICATION_FIELDS
  );

  return applySettingsUpdate(
    userId,
    updates
  );
};

// ==========================================
// RESET SETTINGS TO DEFAULTS
// ==========================================

const resetSettings = async (
  userId: string,
  input: unknown
): Promise<UserSettingsResponse> => {

  validateProfileUserId(userId);

  const validation =
    resetSettingsSchema.safeParse(input);

  if (!validation.success) {

    throw createValidationError(
      validation.error.issues
    );
  }

  const { section } =
    validation.data;

  const updates: SettingsUpdateFields = {};

  // ========================================
  // RESET WORKSPACE
  // ========================================

  if (
    section === "workspace" ||
    section === "all"
  ) {

    appendSectionUpdates(

      updates,

      "workspace",

      { ...DEFAULT_WORKSPACE_SETTINGS },

      WORKSPACE_FIELDS
    );
  }

  // ========================================
  // RESET APPLICATION PREFERENCES
  // ========================================

  if (
    section === "preferences" ||
    section === "all"
  ) {

    appendSectionUpdates(

      updates,

      "preferences",

      { ...DEFAULT_APPLICATION_PREFERENCES },

      APPLICATION_FIELDS
    );
  }

  // ========================================
  // RESET EXECUTION PREFERENCES
  // ========================================

  if (
    section === "executionPreferences" ||
    section === "all"
  ) {

    appendSectionUpdates(

      updates,

      "executionPreferences",

      { ...DEFAULT_EXECUTION_PREFERENCES },

      EXECUTION_FIELDS
    );
  }

  // ========================================
  // RESET NOTIFICATION PREFERENCES
  // ========================================

  if (
    section === "notificationPreferences" ||
    section === "all"
  ) {

    appendSectionUpdates(

      updates,

      "notificationPreferences",

      { ...DEFAULT_NOTIFICATION_PREFERENCES },

      NOTIFICATION_FIELDS
    );
  }

  return applySettingsUpdate(
    userId,
    updates
  );
};

// ==========================================
// EXPORT SETTINGS SERVICE
// ==========================================

export const settingsService = {

  getSettings,

  getAccountSettings,

  updateSettings,

  updateWorkspace,

  updatePreferences,

  updateExecutionPreferences,

  updateNotificationPreferences,

  resetSettings,
};

export default settingsService;