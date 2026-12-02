import User from "../models/user.model.js";
import Session from "../models/session.model.js";

import { AppError } from "../middleware/error.middleware.js";

import { comparePassword } from "../utils/password.js";

import { isValidTokenVersion } from "../utils/jwt.js";

import { changeEmailSchema } from "../validators/settings.validator.js";

import {
  validateProfileUserId,
  serializeUserProfile,
} from "./profile.service.js";

import {
  getCurrentTokenVersion,
} from "./session.service.js";

import {
  createTokenVersionFilter,
} from "./password.service.js";

import type {
  UserProfile,
} from "../types/settings.types.js";

// ==========================================
// RESPONSE TYPE
// ==========================================

export interface EmailChangeResult {
  emailChanged: boolean;
  requiresReauthentication: boolean;
  requiresEmailVerification: boolean;
  sessionsRevoked: number | null;
  sessionCleanupCompleted: boolean;
  changedAt: string;
  profile: UserProfile;
}

// ==========================================
// CONSTANTS
// ==========================================

const PROFILE_FIELDS =
  "_id name email avatar role isEmailVerified isActive lastLogin createdAt updatedAt";

// ==========================================
// DUPLICATE KEY ERROR DETECTION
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
// CHANGE ACCOUNT EMAIL
// ==========================================

const changeEmail = async (
  userId: string,
  authenticatedTokenVersion: number,
  input: unknown
): Promise<EmailChangeResult> => {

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
    changeEmailSchema.safeParse(input);

  if (!validation.success) {
    const message =
      validation.error.issues
        .map((issue) => issue.message)
        .join("; ");

    throw new AppError(
      400,
      message || "Invalid email change request"
    );
  }

  const {
    newEmail,
    currentPassword,
  } = validation.data;

  // Prevent bcrypt password truncation.

  if (
    Buffer.byteLength(
      currentPassword,
      "utf8"
    ) > 72
  ) {
    throw new AppError(
      400,
      "Invalid current password"
    );
  }

  // ========================================
  // RETRIEVE ACTIVE ACCOUNT
  // ========================================

  const user = await User.findOne({
    _id: normalizedUserId,
    isActive: true,
  }).select(
    "+password email tokenVersion isActive"
  );

  if (!user) {
    throw new AppError(
      401,
      "User account is unavailable"
    );
  }

  // ========================================
  // VERIFY TOKEN VERSION
  // ========================================

  const currentTokenVersion =
    getCurrentTokenVersion(
      user.tokenVersion
    );

  if (
    authenticatedTokenVersion !==
    currentTokenVersion
  ) {
    throw new AppError(
      401,
      "Your session has been invalidated. Please log in again."
    );
  }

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

  const passwordValid =
    await comparePassword(
      currentPassword,
      user.password
    );

  if (!passwordValid) {
    throw new AppError(
      400,
      "Current password is incorrect"
    );
  }

  // ========================================
  // PREVENT UNCHANGED EMAIL
  // ========================================

  if (
    user.email.trim().toLowerCase() ===
    newEmail
  ) {
    throw new AppError(
      400,
      "New email must be different from your current email"
    );
  }

  // ========================================
  // CHECK EMAIL AVAILABILITY
  // ========================================

  const existingUser =
    await User.exists({
      email: newEmail,

      _id: {
        $ne: normalizedUserId,
      },
    });

  if (existingUser) {
    throw new AppError(
      409,
      "This email address is unavailable"
    );
  }

  // ========================================
  // ATOMIC EMAIL UPDATE
  // ========================================

  const updatedUser = await (async () => {

    try {

      return await User.findOneAndUpdate(
        {
          _id: normalizedUserId,

          isActive: true,

          // Prevent concurrent email changes.

          email: user.email,

          // Ensure the verified password
          // has not changed concurrently.

          password: user.password,

          // Prevent stale authenticated
          // requests from changing the account.

          ...createTokenVersionFilter(
            currentTokenVersion
          ),
        },

        {
          $set: {
            email: newEmail,

            // Verification of the previous
            // address cannot transfer to
            // a different email address.

            isEmailVerified: false,
          },

          // Invalidate previously issued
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

      ).select(PROFILE_FIELDS);

    } catch (error) {

      // Handle another account claiming
      // the same address concurrently.

      if (isDuplicateKeyError(error)) {
        throw new AppError(
          409,
          "This email address is unavailable"
        );
      }

      throw error;
    }
  })();

  // ========================================
  // HANDLE CONCURRENT ACCOUNT MODIFICATION
  // ========================================

  if (!updatedUser) {
    throw new AppError(
      409,
      "Account security information changed during this request. Please authenticate again."
    );
  }

  // ========================================
  // CLEAN UP PREVIOUS REFRESH SESSIONS
  // ========================================

  let sessionsRevoked: number | null =
    null;

  let sessionCleanupCompleted =
    false;

  try {

    const result =
      await Session.deleteMany({
        userId: normalizedUserId,

        createdAt: {
          $lte: updatedUser.updatedAt,
        },
      });

    sessionsRevoked =
      result.deletedCount;

    sessionCleanupCompleted =
      true;

  } catch {

    // The email and token version have
    // already been updated atomically.
    //
    // Old tokens remain invalid even
    // if session record cleanup fails.

    console.warn(
      "[AccountSecurity] Old session cleanup failed after email change."
    );
  }

  // ========================================
  // RETURN SAFE RESPONSE
  // ========================================

  return {
    emailChanged: true,

    requiresReauthentication: true,

    requiresEmailVerification: true,

    sessionsRevoked,

    sessionCleanupCompleted,

    changedAt:
      updatedUser.updatedAt.toISOString(),

    profile:
      serializeUserProfile(
        updatedUser
      ),
  };
};

// ==========================================
// EXPORT EMAIL CHANGE SERVICE
// ==========================================

export const emailChangeService = {
  changeEmail,
};

export default emailChangeService;