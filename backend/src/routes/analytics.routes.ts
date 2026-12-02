import { Router } from "express";

import rateLimit from "express-rate-limit";

import {
  authenticate,
} from "../middleware/auth.middleware.js";

import {
  getAnalyticsDashboard,
} from "../controllers/analytics.controller.js";

// ==========================================
// ANALYTICS ROUTER
// ==========================================

const router = Router();

// All analytics endpoints require authentication.

router.use(authenticate);

// ==========================================
// ANALYTICS RATE LIMITER
// ==========================================

const analyticsLimiter = rateLimit({

  windowMs: 60 * 1000,

  limit: 20,

  standardHeaders: true,

  legacyHeaders: false,

  message: {

    success: false,

    message:
      "Too many analytics requests. Please try again later.",
  },
});

// ==========================================
// ANALYTICS DASHBOARD
// ==========================================

// GET /api/analytics/dashboard
//
// Supported filters:
// - period
// - startDate
// - endDate
// - workflowId
// - timezone
// - granularity

router.get(

  "/dashboard",

  analyticsLimiter,

  getAnalyticsDashboard
);

// ==========================================
// EXPORT ROUTER
// ==========================================

export default router;