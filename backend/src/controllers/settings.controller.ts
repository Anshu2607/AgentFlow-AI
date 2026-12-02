import type {
  Request,
  Response,
  NextFunction,
} from "express";

import {
  AppError,
} from "../middleware/error.middleware.js";

import {
  settingsService,
} from "../services/settings.service.js";

import {
  profileService,
} from "../services/profile.service.js";

import {
  passwordService,
} from "../services/password.service.js";

import type {
  TokenPayload,
} from "../utils/jwt.js";

// ==========================================
// AUTHENTICATED USER HELPER
// ==========================================

const getAuthenticatedUser = (
  req: Request
): TokenPayload => {
  if (!req.user) {
    throw new AppError(
      401,
      "Authentication required"
    );
  }

  return req.user;
};

// ==========================================
// STANDARD SETTINGS RESPONSE
// ==========================================

const sendSettingsResponse = <T>(
  res: Response,
  message: string,
  data: T
): void => {
  res.setHeader(
    "Cache-Control",
    "private, no-store"
  );

  res.status(200).json({
    success: true,
    message,
    data,
  });
};

// ==========================================
// GET COMPLETE ACCOUNT SETTINGS
// GET /api/settings
// ==========================================

export const getAccountSettings = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const user = getAuthenticatedUser(req);

    const result =
      await settingsService.getAccountSettings(
        user.userId
      );

    sendSettingsResponse(
      res,
      "Account settings retrieved successfully",
      result
    );
  } catch (error) {
    next(error);
  }
};

// ==========================================
// GET USER PROFILE
// GET /api/settings/profile
// ==========================================

export const getProfile = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const user = getAuthenticatedUser(req);

    const profile =
      await profileService.getProfile(
        user.userId
      );

    sendSettingsResponse(
      res,
      "User profile retrieved successfully",
      profile
    );
  } catch (error) {
    next(error);
  }
};

// ==========================================
// UPDATE USER PROFILE
// PATCH /api/settings/profile
// ==========================================

export const updateProfile = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const user = getAuthenticatedUser(req);

    const profile =
      await profileService.updateProfile(
        user.userId,
        req.body
      );

    sendSettingsResponse(
      res,
      "Profile updated successfully",
      profile
    );
  } catch (error) {
    next(error);
  }
};

// ==========================================
// REMOVE PROFILE AVATAR
// DELETE /api/settings/profile/avatar
// ==========================================

export const removeAvatar = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const user = getAuthenticatedUser(req);

    const profile =
      await profileService.removeAvatar(
        user.userId
      );

    sendSettingsResponse(
      res,
      "Profile avatar removed successfully",
      profile
    );
  } catch (error) {
    next(error);
  }
};

// ==========================================
// UPDATE MULTIPLE SETTINGS SECTIONS
// PATCH /api/settings
// ==========================================

export const updateSettings = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const user = getAuthenticatedUser(req);

    const settings =
      await settingsService.updateSettings(
        user.userId,
        req.body
      );

    sendSettingsResponse(
      res,
      "Settings updated successfully",
      settings
    );
  } catch (error) {
    next(error);
  }
};

// ==========================================
// UPDATE WORKSPACE SETTINGS
// PATCH /api/settings/workspace
// ==========================================

export const updateWorkspace = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const user = getAuthenticatedUser(req);

    const settings =
      await settingsService.updateWorkspace(
        user.userId,
        req.body
      );

    sendSettingsResponse(
      res,
      "Workspace settings updated successfully",
      settings
    );
  } catch (error) {
    next(error);
  }
};

// ==========================================
// UPDATE APPLICATION PREFERENCES
// PATCH /api/settings/preferences
// ==========================================

export const updatePreferences = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const user = getAuthenticatedUser(req);

    const settings =
      await settingsService.updatePreferences(
        user.userId,
        req.body
      );

    sendSettingsResponse(
      res,
      "Application preferences updated successfully",
      settings
    );
  } catch (error) {
    next(error);
  }
};

// ==========================================
// UPDATE EXECUTION PREFERENCES
// PATCH /api/settings/execution
// ==========================================

export const updateExecutionPreferences =
  async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const user = getAuthenticatedUser(req);

      const settings =
        await settingsService.updateExecutionPreferences(
          user.userId,
          req.body
        );

      sendSettingsResponse(
        res,
        "Execution preferences updated successfully",
        settings
      );
    } catch (error) {
      next(error);
    }
  };

// ==========================================
// UPDATE NOTIFICATION PREFERENCES
// PATCH /api/settings/notifications
// ==========================================

export const updateNotificationPreferences =
  async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const user = getAuthenticatedUser(req);

      const settings =
        await settingsService.updateNotificationPreferences(
          user.userId,
          req.body
        );

      sendSettingsResponse(
        res,
        "Notification preferences updated successfully",
        settings
      );
    } catch (error) {
      next(error);
    }
  };

// ==========================================
// CHANGE ACCOUNT PASSWORD
// POST /api/settings/change-password
// ==========================================

export const changePassword = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const user = getAuthenticatedUser(req);

    const result =
      await passwordService.changePassword(
        user.userId,
        user.tokenVersion,
        req.body
      );

    sendSettingsResponse(
      res,
      "Password changed successfully. Please log in again.",
      result
    );
  } catch (error) {
    next(error);
  }
};

// ==========================================
// RESET SETTINGS TO DEFAULTS
// POST /api/settings/reset
// ==========================================

export const resetSettings = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const user = getAuthenticatedUser(req);

    const settings =
      await settingsService.resetSettings(
        user.userId,
        req.body
      );

    sendSettingsResponse(
      res,
      "Settings restored to defaults successfully",
      settings
    );
  } catch (error) {
    next(error);
  }
};