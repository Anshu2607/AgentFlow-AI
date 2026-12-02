import api from "./api";

import type {
  ApiResponse,
} from "../types/workflow.types";

import type {
  UserProfile,
  UserSettingsResponse,
  AccountSettingsResponse,
  UpdateProfileInput,
  UpdateSettingsInput,
  UpdateWorkspaceInput,
  UpdatePreferencesInput,
  UpdateExecutionPreferencesInput,
  UpdateNotificationPreferencesInput,
  ChangePasswordInput,
  PasswordChangeResult,
  ResetSettingsInput,
} from "../types/settings.types";

// ==========================================
// SETTINGS API SERVICE
// ==========================================

export const settingsService = {

  // ========================================
  // GET COMPLETE ACCOUNT SETTINGS
  // ========================================

  async getAccountSettings(
    signal?: AbortSignal
  ): Promise<AccountSettingsResponse> {

    const response = await api.get<
      ApiResponse<AccountSettingsResponse>
    >(
      "/settings",
      {
        ...(signal ? { signal } : {}),
      }
    );

    return response.data.data;
  },

  // ========================================
  // GET USER PROFILE
  // ========================================

  async getProfile(
    signal?: AbortSignal
  ): Promise<UserProfile> {

    const response = await api.get<
      ApiResponse<UserProfile>
    >(
      "/settings/profile",
      {
        ...(signal ? { signal } : {}),
      }
    );

    return response.data.data;
  },

  // ========================================
  // UPDATE USER PROFILE
  // ========================================

  async updateProfile(
    input: UpdateProfileInput
  ): Promise<UserProfile> {

    const response = await api.patch<
      ApiResponse<UserProfile>
    >(
      "/settings/profile",
      input
    );

    return response.data.data;
  },

  // ========================================
  // REMOVE PROFILE AVATAR
  // ========================================

  async removeAvatar(): Promise<UserProfile> {

    const response = await api.delete<
      ApiResponse<UserProfile>
    >(
      "/settings/profile/avatar"
    );

    return response.data.data;
  },

  // ========================================
  // UPDATE MULTIPLE SETTINGS SECTIONS
  // ========================================

  async updateSettings(
    input: UpdateSettingsInput
  ): Promise<UserSettingsResponse> {

    const response = await api.patch<
      ApiResponse<UserSettingsResponse>
    >(
      "/settings",
      input
    );

    return response.data.data;
  },

  // ========================================
  // UPDATE WORKSPACE SETTINGS
  // ========================================

  async updateWorkspace(
    input: UpdateWorkspaceInput
  ): Promise<UserSettingsResponse> {

    const response = await api.patch<
      ApiResponse<UserSettingsResponse>
    >(
      "/settings/workspace",
      input
    );

    return response.data.data;
  },

  // ========================================
  // UPDATE APPLICATION PREFERENCES
  // ========================================

  async updatePreferences(
    input: UpdatePreferencesInput
  ): Promise<UserSettingsResponse> {

    const response = await api.patch<
      ApiResponse<UserSettingsResponse>
    >(
      "/settings/preferences",
      input
    );

    return response.data.data;
  },

  // ========================================
  // UPDATE EXECUTION PREFERENCES
  // ========================================

  async updateExecutionPreferences(
    input: UpdateExecutionPreferencesInput
  ): Promise<UserSettingsResponse> {

    const response = await api.patch<
      ApiResponse<UserSettingsResponse>
    >(
      "/settings/execution",
      input
    );

    return response.data.data;
  },

  // ========================================
  // UPDATE NOTIFICATION PREFERENCES
  // ========================================

  async updateNotificationPreferences(
    input: UpdateNotificationPreferencesInput
  ): Promise<UserSettingsResponse> {

    const response = await api.patch<
      ApiResponse<UserSettingsResponse>
    >(
      "/settings/notifications",
      input
    );

    return response.data.data;
  },

  // ========================================
  // CHANGE ACCOUNT PASSWORD
  // ========================================

  async changePassword(
    input: ChangePasswordInput
  ): Promise<PasswordChangeResult> {

    const response = await api.post<
      ApiResponse<PasswordChangeResult>
    >(
      "/settings/change-password",
      input
    );

    return response.data.data;
  },

  // ========================================
  // RESET SETTINGS TO DEFAULTS
  // ========================================

  async resetSettings(
    input: ResetSettingsInput
  ): Promise<UserSettingsResponse> {

    const response = await api.post<
      ApiResponse<UserSettingsResponse>
    >(
      "/settings/reset",
      input
    );

    return response.data.data;
  },
};

export default settingsService;