import { createHash } from "node:crypto";

import Session from "../models/session.model.js";
import User from "../models/user.model.js";

import { AppError } from "../middleware/error.middleware.js";

import {
  generateAccessToken,
  generateRefreshToken,
  verifyRefreshToken,
  type TokenPayload,
} from "../utils/jwt.js";

const SESSION_DURATION =
  7 * 24 * 60 * 60 * 1000;

const hashToken = (token: string): string => {
  return createHash("sha256")
    .update(token)
    .digest("hex");
};

// Create a new login session
export const createSession = async (
  payload: TokenPayload
) => {
  const accessToken =
    generateAccessToken(payload);

  const refreshToken =
    generateRefreshToken(payload);

  await Session.create({
    userId: payload.userId,
    tokenHash: hashToken(refreshToken),
    expiresAt: new Date(
      Date.now() + SESSION_DURATION
    ),
  });

  return {
    accessToken,
    refreshToken,
  };
};

// Refresh an existing session
export const refreshSession = async (
  refreshToken: string
) => {
  let payload: TokenPayload;

  try {
    payload = verifyRefreshToken(refreshToken);
  } catch {
    throw new AppError(
      401,
      "Invalid or expired refresh token"
    );
  }

  const user = await User.findById(
    payload.userId
  );

  if (!user || !user.isActive) {
    throw new AppError(
      401,
      "User account is unavailable"
    );
  }

  const newPayload: TokenPayload = {
    userId: user.id,
    role: user.role,
  };

  const newRefreshToken =
    generateRefreshToken(newPayload);

  const session = await Session.findOneAndUpdate(
    {
      userId: user.id,
      tokenHash: hashToken(refreshToken),
      expiresAt: { $gt: new Date() },
    },
    {
      $set: {
        tokenHash: hashToken(newRefreshToken),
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

  return {
    accessToken: generateAccessToken(newPayload),
    refreshToken: newRefreshToken,
  };
};

// Revoke a login session
export const revokeSession = async (
  refreshToken: string
): Promise<void> => {
  await Session.deleteOne({
    tokenHash: hashToken(refreshToken),
  });
};