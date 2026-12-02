import { create } from "zustand";
import axios from "axios";

import { settingsService } from "../services/settings.service";

import type {
  UserProfile,
  UserSettingsResponse,
  UpdateProfileInput,
  UpdateSettingsInput,
  UpdateWorkspaceInput,
  UpdatePreferencesInput,
  UpdateExecutionPreferencesInput,
  UpdateNotificationPreferencesInput,
  ChangePasswordInput,
  PasswordChangeResult,
  SettingsSection,
} from "../types/settings.types";

// ==========================================
// SETTINGS ACTION TYPES
// ==========================================

export type SettingsAction =
  | "profile"
  | "avatar"
  | "workspace"
  | "preferences"
  | "execution"
  | "notifications"
  | "password"
  | "reset"
  | "multiple";

// ==========================================
// SETTINGS STORE INTERFACE
// ==========================================

interface SettingsStore {
  ownerId: string | null;

  profile: UserProfile | null;

  settings: UserSettingsResponse | null;

  isLoading: boolean;

  isInitialized: boolean;

  isSaving: boolean;

  activeAction: SettingsAction | null;

  error: string | null;

  successMessage: string | null;

  lastUpdated: string | null;

  requiresReauthentication: boolean;

  initialize: (
    userId: string
  ) => Promise<void>;

  refresh: () => Promise<void>;

  updateProfile: (
    input: UpdateProfileInput
  ) => Promise<UserProfile>;

  removeAvatar: () => Promise<UserProfile>;

  updateSettings: (
    input: UpdateSettingsInput
  ) => Promise<UserSettingsResponse>;

  updateWorkspace: (
    input: UpdateWorkspaceInput
  ) => Promise<UserSettingsResponse>;

  updatePreferences: (
    input: UpdatePreferencesInput
  ) => Promise<UserSettingsResponse>;

  updateExecutionPreferences: (
    input: UpdateExecutionPreferencesInput
  ) => Promise<UserSettingsResponse>;

  updateNotificationPreferences: (
    input: UpdateNotificationPreferencesInput
  ) => Promise<UserSettingsResponse>;

  changePassword: (
    input: ChangePasswordInput
  ) => Promise<PasswordChangeResult>;

  resetSettings: (
    section: SettingsSection
  ) => Promise<UserSettingsResponse>;

  clearError: () => void;

  clearSuccessMessage: () => void;

  clearMessages: () => void;

  clearStore: () => void;
}

// ==========================================
// INITIAL STORE STATE
// ==========================================

const createInitialState = () => ({
  ownerId: null,

  profile: null,

  settings: null,

  isLoading: false,

  isInitialized: false,

  isSaving: false,

  activeAction: null,

  error: null,

  successMessage: null,

  lastUpdated: null,

  requiresReauthentication: false,
});

// ==========================================
// REQUEST LIFECYCLE MANAGEMENT
// ==========================================

// Prevent requests from a previous account
// from updating the current account's store.

let accountGeneration = 0;

let loadController: AbortController | null = null;

let initializationPromise: Promise<void> | null = null;

// ==========================================
// API ERROR HELPER
// ==========================================

export const getSettingsErrorMessage = (
  error: unknown
): string => {
  if (axios.isAxiosError(error)) {
    const response = error.response?.data;

    if (
      response &&
      typeof response.message === "string" &&
      response.message.trim()
    ) {
      return response.message;
    }

    if (error.response?.status === 401) {
      return "Your session has expired. Please log in again.";
    }

    if (error.response?.status === 429) {
      return "Too many requests. Please try again later.";
    }

    if (!error.response) {
      return "Unable to connect to the server.";
    }

    return "Unable to complete the settings request.";
  }

  if (error instanceof Error) {
    return error.message;
  }

  return "An unexpected error occurred.";
};

// ==========================================
// SETTINGS STORE
// ==========================================

export const useSettingsStore =
  create<SettingsStore>((set, get) => {

    // ======================================
    // EXECUTE SETTINGS MUTATION
    // ======================================

    const executeMutation = async <T>(
      action: SettingsAction,

      operation: () => Promise<T>,

      applyResult: (result: T) => void,

      successMessage: string
    ): Promise<T> => {

      const state = get();

      if (
        !state.ownerId ||
        !state.isInitialized
      ) {
        throw new Error(
          "Account settings are not initialized."
        );
      }

      if (
        state.requiresReauthentication
      ) {
        throw new Error(
          "Please log in again."
        );
      }

      if (
        state.isSaving ||
        state.isLoading
      ) {
        throw new Error(
          "Another settings request is in progress."
        );
      }

      const generation =
        accountGeneration;

      const ownerId =
        state.ownerId;

      set({
        isSaving: true,

        activeAction: action,

        error: null,

        successMessage: null,
      });

      try {
        const result =
          await operation();

        if (
          generation !== accountGeneration ||
          get().ownerId !== ownerId
        ) {
          throw new Error(
            "The authenticated account has changed."
          );
        }

        applyResult(result);

        set({
          successMessage,

          lastUpdated:
            new Date().toISOString(),
        });

        return result;

      } catch (error) {

        if (
          generation === accountGeneration &&
          get().ownerId === ownerId
        ) {
          set({
            error:
              getSettingsErrorMessage(error),
          });
        }

        throw error;

      } finally {

        if (
          generation === accountGeneration &&
          get().ownerId === ownerId
        ) {
          set({
            isSaving: false,

            activeAction: null,
          });
        }
      }
    };

    // ======================================
    // APPLY SETTINGS RESPONSE
    // ======================================

    const applySettings = (
      settings: UserSettingsResponse
    ): void => {
      set({ settings });
    };

    // ======================================
    // APPLY PROFILE RESPONSE
    // ======================================

    const applyProfile = (
      profile: UserProfile
    ): void => {
      if (profile.id !== get().ownerId) {
        throw new Error(
          "Unexpected account profile received."
        );
      }

      set({ profile });
    };

    // ======================================
    // STORE STATE AND ACTIONS
    // ======================================

    return {

      ...createInitialState(),

      // ====================================
      // INITIALIZE SETTINGS
      // ====================================

      initialize: async (userId) => {

        if (!userId?.trim()) {
          get().clearStore();
          return;
        }

        const state = get();

        if (state.ownerId === userId) {

          if (state.isInitialized) {
            return;
          }

          if (initializationPromise) {
            return initializationPromise;
          }
        } else {

          get().clearStore();

          set({
            ownerId: userId,
          });
        }

        if (
          get().requiresReauthentication
        ) {
          return;
        }

        const generation =
          accountGeneration;

        const controller =
          new AbortController();

        loadController = controller;

        set({
          isLoading: true,

          error: null,

          successMessage: null,
        });

        const request = (async () => {

          try {

            const response =
              await settingsService
                .getAccountSettings(
                  controller.signal
                );

            if (
              controller.signal.aborted ||
              generation !== accountGeneration ||
              get().ownerId !== userId
            ) {
              return;
            }

            if (
              response.profile.id !== userId
            ) {
              throw new Error(
                "Unexpected account settings received."
              );
            }

            set({
              profile: response.profile,

              settings: response.settings,

              isInitialized: true,

              lastUpdated:
                new Date().toISOString(),

              error: null,
            });

          } catch (error) {

            if (
              controller.signal.aborted ||
              axios.isCancel(error) ||
              generation !== accountGeneration
            ) {
              return;
            }

            set({
              error:
                getSettingsErrorMessage(error),
            });

            throw error;

          } finally {

            if (
              generation === accountGeneration &&
              loadController === controller
            ) {
              loadController = null;

              initializationPromise = null;

              set({
                isLoading: false,
              });
            }
          }

        })();

        initializationPromise = request;

        return request;
      },

      // ====================================
      // REFRESH SETTINGS
      // ====================================

      refresh: async () => {

        const state = get();

        if (
          !state.ownerId ||
          state.isSaving ||
          state.requiresReauthentication
        ) {
          return;
        }

        if (initializationPromise) {
          return initializationPromise;
        }

        set({
          isInitialized: false,
        });

        return get().initialize(
          state.ownerId
        );
      },

      // ====================================
      // UPDATE PROFILE
      // ====================================

      updateProfile: (input) =>
        executeMutation(

          "profile",

          () =>
            settingsService.updateProfile(
              input
            ),

          applyProfile,

          "Profile updated successfully."
        ),

      // ====================================
      // REMOVE AVATAR
      // ====================================

      removeAvatar: () =>
        executeMutation(

          "avatar",

          () =>
            settingsService.removeAvatar(),

          applyProfile,

          "Profile avatar removed successfully."
        ),

      // ====================================
      // UPDATE MULTIPLE SETTINGS SECTIONS
      // ====================================

      updateSettings: (input) =>
        executeMutation(

          "multiple",

          () =>
            settingsService.updateSettings(
              input
            ),

          applySettings,

          "Settings updated successfully."
        ),

      // ====================================
      // UPDATE WORKSPACE
      // ====================================

      updateWorkspace: (input) =>
        executeMutation(

          "workspace",

          () =>
            settingsService.updateWorkspace(
              input
            ),

          applySettings,

          "Workspace settings saved successfully."
        ),

      // ====================================
      // UPDATE APPLICATION PREFERENCES
      // ====================================

      updatePreferences: (input) =>
        executeMutation(

          "preferences",

          () =>
            settingsService.updatePreferences(
              input
            ),

          applySettings,

          "Application preferences saved successfully."
        ),

      // ====================================
      // UPDATE EXECUTION PREFERENCES
      // ====================================

      updateExecutionPreferences: (input) =>
        executeMutation(

          "execution",

          () =>
            settingsService
              .updateExecutionPreferences(
                input
              ),

          applySettings,

          "Execution preferences saved successfully."
        ),

      // ====================================
      // UPDATE NOTIFICATION PREFERENCES
      // ====================================

      updateNotificationPreferences: (input) =>
        executeMutation(

          "notifications",

          () =>
            settingsService
              .updateNotificationPreferences(
                input
              ),

          applySettings,

          "Notification preferences saved successfully."
        ),

      // ====================================
      // CHANGE ACCOUNT PASSWORD
      // ====================================

      changePassword: (input) =>
        executeMutation(

          "password",

          () =>
            settingsService.changePassword(
              input
            ),

          (result) => {

            set({
              requiresReauthentication:
                result.requiresReauthentication,
            });
          },

          "Password changed successfully. Please log in again."
        ),

      // ====================================
      // RESET SETTINGS
      // ====================================

      resetSettings: (section) =>
        executeMutation(

          "reset",

          () =>
            settingsService.resetSettings({
              section,

              confirm: true,
            }),

          applySettings,

          "Settings restored to defaults."
        ),

      // ====================================
      // CLEAR ERROR
      // ====================================

      clearError: () =>
        set({
          error: null,
        }),

      // ====================================
      // CLEAR SUCCESS MESSAGE
      // ====================================

      clearSuccessMessage: () =>
        set({
          successMessage: null,
        }),

      // ====================================
      // CLEAR ALL MESSAGES
      // ====================================

      clearMessages: () =>
        set({
          error: null,

          successMessage: null,
        }),

      // ====================================
      // CLEAR SETTINGS ON ACCOUNT CHANGE
      // ====================================

      clearStore: () => {

        accountGeneration += 1;

        loadController?.abort();

        loadController = null;

        initializationPromise = null;

        set(createInitialState());
      },
    };
  });

export default useSettingsStore;