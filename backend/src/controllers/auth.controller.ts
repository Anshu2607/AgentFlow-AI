import type {
  Request,
  Response,
  NextFunction,
} from "express";

import {
  registerSchema,
  loginSchema,
} from "../validators/auth.validator.js";

import {
  registerUser,
  loginUser,
  getCurrentUser,
} from "../services/auth.service.js";

import {
  refreshSession,
  revokeSession,
} from "../services/session.service.js";

import {
  setRefreshCookie,
  clearRefreshCookie,
} from "../utils/cookie.js";

import { AppError } from "../middleware/error.middleware.js";

// Register
export const register = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const validation =
      registerSchema.safeParse(req.body);

    if (!validation.success) {
      res.status(400).json({
        success: false,
        message: "Validation failed",
        errors: validation.error.issues.map(
          (issue) => ({
            field: issue.path.join("."),
            message: issue.message,
          })
        ),
      });

      return;
    }

    const result = await registerUser(
      validation.data
    );

    setRefreshCookie(
      res,
      result.refreshToken
    );

    res.status(201).json({
      success: true,
      message: "User registered successfully",
      data: {
        user: result.user,
        accessToken: result.accessToken,
      },
    });

  } catch (error) {
    next(error);
  }
};

// Login
export const login = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const validation =
      loginSchema.safeParse(req.body);

    if (!validation.success) {
      res.status(400).json({
        success: false,
        message: "Validation failed",
        errors: validation.error.issues.map(
          (issue) => ({
            field: issue.path.join("."),
            message: issue.message,
          })
        ),
      });

      return;
    }

    const result = await loginUser(
      validation.data
    );

    setRefreshCookie(
      res,
      result.refreshToken
    );

    res.status(200).json({
      success: true,
      message: "Login successful",
      data: {
        user: result.user,
        accessToken: result.accessToken,
      },
    });

  } catch (error) {
    next(error);
  }
};

// Refresh access token
export const refresh = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const refreshToken =
      req.cookies?.refreshToken;

    if (
      typeof refreshToken !== "string" ||
      !refreshToken
    ) {
      throw new AppError(
        401,
        "Refresh token is required"
      );
    }

    const tokens = await refreshSession(
      refreshToken
    );

    setRefreshCookie(
      res,
      tokens.refreshToken
    );

    res.status(200).json({
      success: true,
      message: "Token refreshed successfully",
      data: {
        accessToken: tokens.accessToken,
      },
    });

  } catch (error) {
    next(error);
  }
};

// Logout
export const logout = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const refreshToken =
      req.cookies?.refreshToken;

    if (
      typeof refreshToken === "string" &&
      refreshToken
    ) {
      await revokeSession(refreshToken);
    }

    clearRefreshCookie(res);

    res.status(200).json({
      success: true,
      message: "Logout successful",
    });

  } catch (error) {
    next(error);
  }
};

// Current user profile
export const me = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    if (!req.user) {
      throw new AppError(
        401,
        "Authentication required"
      );
    }

    const user = await getCurrentUser(
      req.user.userId
    );

    res.status(200).json({
      success: true,
      message: "User profile retrieved",
      data: user,
    });

  } catch (error) {
    next(error);
  }
};