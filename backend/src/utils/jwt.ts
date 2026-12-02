import jwt from "jsonwebtoken";
import { randomUUID } from "node:crypto";

import { env } from "../config/env.js";
import { UserRole } from "../models/user.model.js";

// ==========================================
// TOKEN PAYLOAD
// ==========================================

export interface TokenPayload {
  userId: string;
  role: UserRole;
  tokenVersion: number;
}

type TokenType = "access" | "refresh";

// ==========================================
// TOKEN VERSION VALIDATION
// ==========================================

export const isValidTokenVersion = (
  value: unknown
): value is number => {

  return (
    typeof value === "number" &&
    Number.isSafeInteger(value) &&
    value >= 0
  );
};

// ==========================================
// VALIDATE TOKEN PAYLOAD
// ==========================================

const validateTokenPayload = (
  decoded: string | jwt.JwtPayload,
  expectedType: TokenType
): TokenPayload => {

  if (
    typeof decoded === "string" ||
    decoded.type !== expectedType ||
    typeof decoded.userId !== "string" ||
    !/^[a-fA-F0-9]{24}$/.test(decoded.userId) ||
    !Object.values(UserRole).includes(decoded.role)
  ) {
    throw new Error(
      `Invalid ${expectedType} token`
    );
  }

  // Require valid expiration and issuance claims.

  if (
    typeof decoded.exp !== "number" ||
    !Number.isFinite(decoded.exp) ||
    typeof decoded.iat !== "number" ||
    !Number.isFinite(decoded.iat)
  ) {
    throw new Error(
      `Invalid ${expectedType} token timestamps`
    );
  }

  // Require an explicit token version.
  // Legacy tokens without this claim must
  // authenticate again.

  if (!isValidTokenVersion(decoded.tokenVersion)) {
    throw new Error(
      `Invalid ${expectedType} token version`
    );
  }

  return {
    userId: decoded.userId.toLowerCase(),
    role: decoded.role,
    tokenVersion: decoded.tokenVersion,
  };
};

// ==========================================
// VALIDATE PAYLOAD BEFORE SIGNING
// ==========================================

const validateSigningPayload = (
  payload: TokenPayload
): void => {

  if (
    typeof payload.userId !== "string" ||
    !/^[a-fA-F0-9]{24}$/.test(payload.userId) ||
    !Object.values(UserRole).includes(payload.role) ||
    !isValidTokenVersion(payload.tokenVersion)
  ) {
    throw new Error(
      "Invalid token signing payload"
    );
  }
};

// ==========================================
// GENERATE ACCESS TOKEN
// ==========================================

export const generateAccessToken = (
  payload: TokenPayload
): string => {

  validateSigningPayload(payload);

  return jwt.sign(
    {
      userId: payload.userId,
      role: payload.role,
      tokenVersion: payload.tokenVersion,
      type: "access",
    },

    env.JWT_ACCESS_SECRET,

    {
      algorithm: "HS256",
      expiresIn: env.JWT_ACCESS_EXPIRES_IN,
      jwtid: randomUUID(),
    }
  );
};

// ==========================================
// GENERATE REFRESH TOKEN
// ==========================================

export const generateRefreshToken = (
  payload: TokenPayload
): string => {

  validateSigningPayload(payload);

  return jwt.sign(
    {
      userId: payload.userId,
      role: payload.role,
      tokenVersion: payload.tokenVersion,
      type: "refresh",
    },

    env.JWT_REFRESH_SECRET,

    {
      algorithm: "HS256",
      expiresIn: env.JWT_REFRESH_EXPIRES_IN,
      jwtid: randomUUID(),
    }
  );
};

// ==========================================
// VERIFY ACCESS TOKEN
// ==========================================

export const verifyAccessToken = (
  token: string
): TokenPayload => {

  const decoded = jwt.verify(
    token,

    env.JWT_ACCESS_SECRET,

    {
      algorithms: ["HS256"],
    }
  );

  return validateTokenPayload(
    decoded,
    "access"
  );
};

// ==========================================
// VERIFY REFRESH TOKEN
// ==========================================

export const verifyRefreshToken = (
  token: string
): TokenPayload => {

  const decoded = jwt.verify(
    token,

    env.JWT_REFRESH_SECRET,

    {
      algorithms: ["HS256"],
    }
  );

  return validateTokenPayload(
    decoded,
    "refresh"
  );
};