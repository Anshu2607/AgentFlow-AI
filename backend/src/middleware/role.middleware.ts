import type {
  Request,
  Response,
  NextFunction,
} from "express";

import {
  UserRole,
} from "../models/user.model.js";

import {
  AppError,
} from "./error.middleware.js";

export const authorize = (
  ...allowedRoles: UserRole[]
) => {
  return (
    req: Request,
    res: Response,
    next: NextFunction
  ): void => {
    if (!req.user) {
      next(
        new AppError(
          401,
          "Authentication required"
        )
      );

      return;
    }

    if (
      !allowedRoles.includes(req.user.role)
    ) {
      next(
        new AppError(
          403,
          "You do not have permission"
        )
      );

      return;
    }

    next();
  };
};