import type {
  Request,
  Response,
  NextFunction,
} from "express";

import mongoose from "mongoose";

import { verifyAccessToken } from "../utils/jwt.js";
import { AppError } from "./error.middleware.js";
import User from "../models/user.model.js";

export const authenticate = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  const authHeader = req.headers.authorization;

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

  let payload;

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

  if (!mongoose.isValidObjectId(payload.userId)) {
    next(
      new AppError(401, "Invalid access token")
    );

    return;
  }

  try {
    const user = await User.findById(
      payload.userId
    ).select("role isActive");

    if (!user || !user.isActive) {
      next(
        new AppError(
          401,
          "User account is unavailable"
        )
      );

      return;
    }

    req.user = {
      userId: user.id,
      role: user.role,
    };

    next();

  } catch (error) {
    next(error);
  }
};