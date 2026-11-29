import type {
  Request,
  Response,
  NextFunction,
} from "express";

import {
  AppError,
} from "../middleware/error.middleware.js";

import {
  getDashboardStatistics,
} from "../services/dashboard.service.js";

export const getDashboard = async (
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

    const statistics =
      await getDashboardStatistics(
        req.user.userId
      );

    res.status(200).json({
      success: true,

      message:
        "Dashboard statistics retrieved successfully",

      data: statistics,
    });

  } catch (error) {

    next(error);

  }
};