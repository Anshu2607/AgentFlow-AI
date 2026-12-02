import type {
  Request,
  Response,
  NextFunction,
} from "express";

import {
  analyticsService,
} from "../services/analytics.service.js";

import {
  validateAnalyticsQuery,
} from "../validators/analytics.validator.js";

import {
  AnalyticsValidationError,
} from "../utils/analytics.utils.js";

import {
  AppError,
} from "../middleware/error.middleware.js";

// ==========================================
// AUTHENTICATED USER
// ==========================================

const getUserId = (
  req: Request
): string => {

  if (
    !req.user ||
    typeof req.user.userId !== "string" ||
    !req.user.userId
  ) {

    throw new AppError(
      401,
      "Authentication required"
    );
  }

  return req.user.userId;
};

// ==========================================
// GET ANALYTICS DASHBOARD
// ==========================================

// GET /api/analytics/dashboard
//
// Supported query parameters:
//
// period:
//   24h | 7d | 30d | 90d | custom
//
// startDate:
//   ISO date or timestamp
//
// endDate:
//   ISO date or timestamp
//
// workflowId:
//   MongoDB ObjectId
//
// timezone:
//   Supported IANA timezone
//
// granularity:
//   hour | day | week

export const getAnalyticsDashboard = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {

  try {

    // ======================================
    // PREVENT CACHING OF PRIVATE ANALYTICS
    // ======================================

    res.setHeader(
      "Cache-Control",
      "private, no-store"
    );

    // ======================================
    // AUTHENTICATE REQUEST
    // ======================================

    const ownerId =
      getUserId(req);

    // ======================================
    // VALIDATE QUERY PARAMETERS
    // ======================================

    const query =
      validateAnalyticsQuery(
        req.query
      );

    // ======================================
    // RETRIEVE ANALYTICS
    // ======================================

    const dashboard =
      await analyticsService.getDashboard(
        ownerId,
        query
      );

    // ======================================
    // RETURN SUCCESS RESPONSE
    // ======================================

    res.status(200).json({

      success: true,

      message:
        "Analytics dashboard retrieved successfully",

      data: dashboard,
    });

  } catch (error) {

    // ======================================
    // ANALYTICS VALIDATION ERRORS
    // ======================================

    if (
      error instanceof
      AnalyticsValidationError
    ) {

      next(
        new AppError(
          400,
          error.message
        )
      );

      return;
    }

    // ======================================
    // DATABASE QUERY TIMEOUT
    // ======================================

    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      error.code === 50
    ) {

      next(
        new AppError(
          503,
          "Analytics query timed out. Try selecting a shorter date range."
        )
      );

      return;
    }

    // ======================================
    // CENTRALIZED ERROR HANDLING
    // ======================================

    next(error);
  }
};