import type {
  Request,
  Response,
  NextFunction,
} from "express";

import mongoose from "mongoose";

import {
  verifyAccessToken,
  isValidTokenVersion,
} from "../utils/jwt.js";

import type {
  TokenPayload,
} from "../utils/jwt.js";

import { AppError } from "./error.middleware.js";

import User from "../models/user.model.js";

// ==========================================
// AUTHENTICATION MIDDLEWARE
// ==========================================

export const authenticate = async (
  req: Request,
  _res: Response,
  next: NextFunction
): Promise<void> => {

  // ========================================
  // EXTRACT AUTHORIZATION HEADER
  // ========================================

  const authHeader =
    req.headers.authorization;

  if (
    !authHeader ||
    !authHeader.startsWith("Bearer ")
  ) {
    next(
      new AppError(
        401,
        "Authentication required"
      )
    );

    return;
  }

  const token = authHeader
    .substring(7)
    .trim();

  if (!token) {
    next(
      new AppError(
        401,
        "Authentication required"
      )
    );

    return;
  }

  // ========================================
  // VERIFY ACCESS TOKEN
  // ========================================

  let payload: TokenPayload;

  try {

    payload = verifyAccessToken(token);

  } catch {

    next(
      new AppError(
        401,
        "Invalid or expired access token"
      )
    );

    return;
  }

  // ========================================
  // VALIDATE USER ID
  // ========================================

  if (
    !mongoose.isValidObjectId(payload.userId)
  ) {
    next(
      new AppError(
        401,
        "Invalid access token"
      )
    );

    return;
  }

  // ========================================
  // VERIFY CURRENT ACCOUNT STATE
  // ========================================

  try {

    const user = await User.findById(
      payload.userId
    ).select(
      "role isActive tokenVersion"
    );

    if (!user || !user.isActive) {

      next(
        new AppError(
          401,
          "User account is unavailable"
        )
      );

      return;
    }

    // Existing user documents may not have
    // a persisted tokenVersion field yet.

    const currentTokenVersion =
      user.tokenVersion === undefined
        ? 0
        : user.tokenVersion;

    if (
      !isValidTokenVersion(
        currentTokenVersion
      )
    ) {

      next(
        new AppError(
          401,
          "Invalid account authentication state"
        )
      );

      return;
    }

    // ======================================
    // VERIFY TOKEN VERSION
    // ======================================

    if (
      payload.tokenVersion !==
      currentTokenVersion
    ) {

      next(
        new AppError(
          401,
          "Your session has been invalidated. Please log in again."
        )
      );

      return;
    }

    // ======================================
    // ATTACH AUTHENTICATED USER
    // ======================================

    // Use current database role rather than
    // trusting a potentially outdated JWT role.

    req.user = {
      userId: user.id,
      role: user.role,
      tokenVersion: currentTokenVersion,
    };

    next();

  } catch (error) {

    next(error);
  }
};