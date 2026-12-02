import User from "../models/user.model.js";

import Session from "../models/session.model.js";

import { AppError } from "../middleware/error.middleware.js";

import {
  hashPassword,
  comparePassword,
} from "../utils/password.js";

import {
  changePasswordSchema,
} from "../validators/password-change.validator.js";

import {
  validateProfileUserId,
} from "./profile.service.js";

import {
  getCurrentTokenVersion,
} from "./session.service.js";

import {
  isValidTokenVersion,
} from "../utils/jwt.js";

// ==========================================
// RESPONSE TYPE
// ==========================================

export interface PasswordChangeResult {
  passwordChanged: boolean;

  requiresReauthentication: boolean;

  sessionsRevoked: number | null;

  sessionCleanupCompleted: boolean;

  changedAt: string;
}

// ==========================================
// TOKEN VERSION FILTER
// ==========================================

export const createTokenVersionFilter = (
  tokenVersion: number
) => {

  if (tokenVersion === 0) {

    return {
      $or: [
        {
          tokenVersion: 0,
        },
        {
          tokenVersion: {
            $exists: false,
          },
        },
      ],
    };
  }

  return {
    tokenVersion,
  };
};

// ==========================================
// CHANGE ACCOUNT PASSWORD
// ==========================================

const changePassword = async (
  userId: string,
  authenticatedTokenVersion: number,
  input: unknown
): Promise<PasswordChangeResult> => {

  // ========================================
  // VALIDATE AUTHENTICATED IDENTITY
  // ========================================

  const normalizedUserId =
    validateProfileUserId(userId);

  if (
    !isValidTokenVersion(
      authenticatedTokenVersion
    )
  ) {
    throw new AppError(
      401,
      "Invalid authentication state"
    );
  }

  // ========================================
  // VALIDATE REQUEST BODY
  // ========================================

  const validation =
    changePasswordSchema.safeParse(input);

  if (!validation.success) {

    const message =
      validation.error.issues
        .map((issue) => issue.message)
        .join("; ");

    throw new AppError(
      400,
      message || "Invalid password change request"
    );
  }

  const {
    currentPassword,
    newPassword,
  } = validation.data;

  // ========================================
  // RETRIEVE ACTIVE ACCOUNT
  // ========================================

  const user = await User.findOne({
    _id: normalizedUserId,

    isActive: true,

  }).select(
    "+password tokenVersion isActive"
  );

  if (!user) {

    throw new AppError(
      401,
      "User account is unavailable"
    );
  }

  const currentTokenVersion =
    getCurrentTokenVersion(
      user.tokenVersion
    );

  // ========================================
  // CHECK REQUEST AUTHENTICATION VERSION
  // ========================================

  if (
    authenticatedTokenVersion !==
    currentTokenVersion
  ) {

    throw new AppError(
      401,
      "Your session has been invalidated. Please log in again."
    );
  }

  // Prevent integer overflow when
  // incrementing the account version.

  if (
    currentTokenVersion >=
    Number.MAX_SAFE_INTEGER
  ) {

    throw new AppError(
      500,
      "Unable to update account authentication state"
    );
  }

  // ========================================
  // VERIFY CURRENT PASSWORD
  // ========================================

  const currentPasswordValid =
    await comparePassword(
      currentPassword,
      user.password
    );

  if (!currentPasswordValid) {

    throw new AppError(
      400,
      "Current password is incorrect"
    );
  }

  // ========================================
  // PREVENT PASSWORD REUSE
  // ========================================

  const passwordAlreadyUsed =
    await comparePassword(
      newPassword,
      user.password
    );

  if (passwordAlreadyUsed) {

    throw new AppError(
      400,
      "New password must be different from your current password"
    );
  }

  // ========================================
  // HASH NEW PASSWORD
  // ========================================

  const newPasswordHash =
    await hashPassword(newPassword);

  // ========================================
  // ATOMIC PASSWORD UPDATE
  // ========================================

  const updatedUser =
    await User.findOneAndUpdate(

      {
        _id: normalizedUserId,

        isActive: true,

        // Ensure the password verified above
        // has not changed concurrently.

        password: user.password,

        // Ensure the authentication state
        // has not changed concurrently.

        ...createTokenVersionFilter(
          currentTokenVersion
        ),
      },

      {
        $set: {
          password: newPasswordHash,
        },

        // Invalidate all previously issued
        // access and refresh tokens.

        $inc: {
          tokenVersion: 1,
        },
      },

      {
        new: true,

        runValidators: true,

        upsert: false,
      }

    ).select(
      "_id tokenVersion updatedAt"
    );

  // ========================================
  // HANDLE CONCURRENT ACCOUNT CHANGES
  // ========================================

  if (!updatedUser) {

    throw new AppError(
      409,
      "Account security information changed during this request. Please authenticate again."
    );
  }

  // ========================================
  // CLEAN UP OLD REFRESH SESSIONS
  // ========================================

  let sessionsRevoked: number | null = null;

  let sessionCleanupCompleted = false;

  try {

    // Delete sessions created before the
    // password change. Avoid unnecessarily
    // deleting fresh sessions created later.

    const result =
      await Session.deleteMany({

        userId: normalizedUserId,

        createdAt: {
          $lte: updatedUser.updatedAt,
        },
      });

    sessionsRevoked =
      result.deletedCount;

    sessionCleanupCompleted = true;

  } catch {

    // Password and tokenVersion have already
    // been updated successfully.
    //
    // Old tokens remain invalid because both
    // authentication and refresh services
    // enforce token version validation.
    //
    // Do not report the entire password
    // change as failed because session
    // record cleanup failed.

    console.warn(
      "[AccountSecurity] Old session cleanup failed after password change."
    );
  }

  // ========================================
  // RETURN SAFE RESPONSE
  // ========================================

  return {

    passwordChanged: true,

    requiresReauthentication: true,

    sessionsRevoked,

    sessionCleanupCompleted,

    changedAt:
      updatedUser.updatedAt.toISOString(),
  };
};

// ==========================================
// EXPORT PASSWORD SERVICE
// ==========================================

export const passwordService = {
  changePassword,
};

export default passwordService;