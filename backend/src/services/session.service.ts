import { createHash } from "node:crypto";

import Session from "../models/session.model.js";
import User from "../models/user.model.js";

import { AppError } from "../middleware/error.middleware.js";

import {
  generateAccessToken,
  generateRefreshToken,
  verifyRefreshToken,
  isValidTokenVersion,
  type TokenPayload,
} from "../utils/jwt.js";

// ==========================================
// CONSTANTS
// ==========================================

const SESSION_DURATION =
  7 * 24 * 60 * 60 * 1000;

// ==========================================
// HASH REFRESH TOKEN
// ==========================================

const hashToken = (token: string): string => {
  return createHash("sha256")
    .update(token)
    .digest("hex");
};

// ==========================================
// VALIDATE CURRENT ACCOUNT VERSION
// ==========================================

export const getCurrentTokenVersion = (
  value: unknown
): number => {
  const version =
    value === undefined ? 0 : value;

  if (!isValidTokenVersion(version)) {
    throw new AppError(
      401,
      "Invalid account authentication state"
    );
  }

  return version;
};

// ==========================================
// VALIDATE ACCOUNT AUTHENTICATION STATE
// ==========================================

const validateSessionAccount = async (
  payload: TokenPayload
): Promise<TokenPayload> => {

  const user = await User.findById(
    payload.userId
  ).select("role isActive tokenVersion");

  if (!user || !user.isActive) {
    throw new AppError(
      401,
      "User account is unavailable"
    );
  }

  const currentVersion =
    getCurrentTokenVersion(
      user.tokenVersion
    );

  if (
    payload.tokenVersion !== currentVersion
  ) {
    throw new AppError(
      401,
      "Your session has been invalidated. Please log in again."
    );
  }

  return {
    userId: user.id,
    role: user.role,
    tokenVersion: currentVersion,
  };
};

// ==========================================
// CREATE A NEW LOGIN SESSION
// ==========================================

export const createSession = async (
  payload: TokenPayload
) => {

  // Confirm the account version still matches
  // the version used during authentication.

  const currentPayload =
    await validateSessionAccount(payload);

  const accessToken =
    generateAccessToken(currentPayload);

  const refreshToken =
    generateRefreshToken(currentPayload);

  const tokenHash =
    hashToken(refreshToken);

  await Session.create({
    userId: currentPayload.userId,

    tokenHash,

    expiresAt: new Date(
      Date.now() + SESSION_DURATION
    ),
  });

  // Check whether the account changed while
  // the new session was being created.

  try {

    await validateSessionAccount(
      currentPayload
    );

  } catch (error) {

    await Session.deleteOne({
      userId: currentPayload.userId,
      tokenHash,
    });

    throw error;
  }

  return {
    accessToken,
    refreshToken,
  };
};

// ==========================================
// REFRESH AN EXISTING SESSION
// ==========================================

export const refreshSession = async (
  refreshToken: string
) => {

  let payload: TokenPayload;

  // Verify signature, expiration, token type
  // and the tokenVersion claim.

  try {

    payload =
      verifyRefreshToken(refreshToken);

  } catch {

    throw new AppError(
      401,
      "Invalid or expired refresh token"
    );
  }

  // An old refresh token must never inherit
  // the latest account version automatically.

  const currentPayload =
    await validateSessionAccount(payload);

  const previousTokenHash =
    hashToken(refreshToken);

  const newRefreshToken =
    generateRefreshToken(currentPayload);

  const newAccessToken =
    generateAccessToken(currentPayload);

  const newTokenHash =
    hashToken(newRefreshToken);

  // Atomically rotate the refresh token.
  // Concurrent reuse of the same previous
  // refresh token will not succeed twice.

  const session =
    await Session.findOneAndUpdate(
      {
        userId: currentPayload.userId,

        tokenHash: previousTokenHash,

        expiresAt: {
          $gt: new Date(),
        },
      },

      {
        $set: {
          tokenHash: newTokenHash,

          expiresAt: new Date(
            Date.now() + SESSION_DURATION
          ),
        },
      },

      {
        new: true,
      }
    );

  if (!session) {
    throw new AppError(
      401,
      "Session expired or already revoked"
    );
  }

  // Recheck the account after token rotation
  // to detect concurrent password changes.

  try {

    await validateSessionAccount(
      currentPayload
    );

  } catch (error) {

    await Session.deleteOne({
      _id: session._id,

      userId: currentPayload.userId,

      tokenHash: newTokenHash,
    });

    throw error;
  }

  return {
    accessToken: newAccessToken,
    refreshToken: newRefreshToken,
  };
};

// ==========================================
// REVOKE A SINGLE LOGIN SESSION
// ==========================================

export const revokeSession = async (
  refreshToken: string
): Promise<void> => {

  await Session.deleteOne({
    tokenHash: hashToken(refreshToken),
  });
};

// ==========================================
// REVOKE ALL USER REFRESH SESSIONS
// ==========================================

export const revokeAllUserSessions = async (
  userId: string
): Promise<number> => {

  if (
    typeof userId !== "string" ||
    !/^[a-fA-F0-9]{24}$/.test(userId)
  ) {
    throw new AppError(
      400,
      "Invalid user identity"
    );
  }

  const result =
    await Session.deleteMany({
      userId,
    });

  return result.deletedCount;
};

// ==========================================
// COUNT ACTIVE REFRESH SESSIONS
// ==========================================

export const countActiveUserSessions = async (
  userId: string
): Promise<number> => {

  if (
    typeof userId !== "string" ||
    !/^[a-fA-F0-9]{24}$/.test(userId)
  ) {
    throw new AppError(
      400,
      "Invalid user identity"
    );
  }

  return Session.countDocuments({
    userId,

    expiresAt: {
      $gt: new Date(),
    },
  });
};