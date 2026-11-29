import jwt from "jsonwebtoken";
import { randomUUID } from "node:crypto";

import { env } from "../config/env.js";
import { UserRole } from "../models/user.model.js";

export interface TokenPayload {
  userId: string;
  role: UserRole;
}

export const generateAccessToken = (
  payload: TokenPayload
): string => {
  return jwt.sign(
    {
      ...payload,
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

export const generateRefreshToken = (
  payload: TokenPayload
): string => {
  return jwt.sign(
    {
      ...payload,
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

  if (
    typeof decoded === "string" ||
    decoded.type !== "access" ||
    typeof decoded.userId !== "string" ||
    !Object.values(UserRole).includes(decoded.role)
  ) {
    throw new Error("Invalid access token");
  }

  return {
    userId: decoded.userId,
    role: decoded.role,
  };
};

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

  if (
    typeof decoded === "string" ||
    decoded.type !== "refresh" ||
    typeof decoded.userId !== "string" ||
    !Object.values(UserRole).includes(decoded.role)
  ) {
    throw new Error("Invalid refresh token");
  }

  return {
    userId: decoded.userId,
    role: decoded.role,
  };
};