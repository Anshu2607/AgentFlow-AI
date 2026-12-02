import { Router } from "express";
import rateLimit from "express-rate-limit";

import { authenticate } from
  "../middleware/auth.middleware.js";

import {
  getAccountSettings,
  getProfile,
  updateProfile,
  removeAvatar,
  updateSettings,
  updateWorkspace,
  updatePreferences,
  updateExecutionPreferences,
  updateNotificationPreferences,
  changePassword,
  resetSettings,
} from "../controllers/settings.controller.js";

const router = Router();

// ==========================================
// CACHE CONTROL
// ==========================================

router.use((_req, res, next) => {
  res.setHeader(
    "Cache-Control",
    "private, no-store"
  );

  next();
});

// ==========================================
// IP-LEVEL RATE LIMITING
// ==========================================

const settingsIpLimiter = rateLimit({
  windowMs: 60 * 1000,

  max: 120,

  standardHeaders: true,

  legacyHeaders: false,

  message: {
    success: false,
    message:
      "Too many settings requests. Please try again later.",
  },
});

// ==========================================
// ACCOUNT-LEVEL RATE LIMITING
// ==========================================

const settingsAccountLimiter = rateLimit({
  windowMs: 60 * 1000,

  max: 60,

  standardHeaders: true,

  legacyHeaders: false,

  keyGenerator: (req) =>
    req.user
      ? `settings:${req.user.userId}`
      : "settings:unauthenticated",

  message: {
    success: false,
    message:
      "Too many account settings requests. Please try again later.",
  },
});

// ==========================================
// PASSWORD CHANGE RATE LIMITING
// ==========================================

const passwordChangeLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,

  max: 5,

  standardHeaders: true,

  legacyHeaders: false,

  skipSuccessfulRequests: false,

  keyGenerator: (req) =>
    req.user
      ? `password-change:${req.user.userId}`
      : "password-change:unauthenticated",

  message: {
    success: false,
    message:
      "Too many password change attempts. Please try again after 15 minutes.",
  },
});

// ==========================================
// SETTINGS RESET RATE LIMITING
// ==========================================

const settingsResetLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,

  max: 10,

  standardHeaders: true,

  legacyHeaders: false,

  keyGenerator: (req) =>
    req.user
      ? `settings-reset:${req.user.userId}`
      : "settings-reset:unauthenticated",

  message: {
    success: false,
    message:
      "Too many settings reset requests. Please try again later.",
  },
});

// ==========================================
// GLOBAL ROUTE PROTECTION
// ==========================================

// Limit incoming requests before
// performing JWT verification.

router.use(settingsIpLimiter);

// Require authentication for every
// settings endpoint.

router.use(authenticate);

// Apply account-level rate limiting
// after authenticated identity is available.

router.use(settingsAccountLimiter);

// ==========================================
// ACCOUNT SETTINGS
// ==========================================

// GET /api/settings

router.get(
  "/",
  getAccountSettings
);

// PATCH /api/settings

router.patch(
  "/",
  updateSettings
);

// ==========================================
// USER PROFILE
// ==========================================

// GET /api/settings/profile

router.get(
  "/profile",
  getProfile
);

// PATCH /api/settings/profile

router.patch(
  "/profile",
  updateProfile
);

// DELETE /api/settings/profile/avatar

router.delete(
  "/profile/avatar",
  removeAvatar
);

// ==========================================
// WORKSPACE SETTINGS
// ==========================================

// PATCH /api/settings/workspace

router.patch(
  "/workspace",
  updateWorkspace
);

// ==========================================
// APPLICATION PREFERENCES
// ==========================================

// PATCH /api/settings/preferences

router.patch(
  "/preferences",
  updatePreferences
);

// ==========================================
// EXECUTION PREFERENCES
// ==========================================

// PATCH /api/settings/execution

router.patch(
  "/execution",
  updateExecutionPreferences
);

// ==========================================
// NOTIFICATION PREFERENCES
// ==========================================

// PATCH /api/settings/notifications

router.patch(
  "/notifications",
  updateNotificationPreferences
);

// ==========================================
// ACCOUNT SECURITY
// ==========================================

// POST /api/settings/change-password

router.post(
  "/change-password",
  passwordChangeLimiter,
  changePassword
);

// Email change is intentionally not exposed.
// New email ownership verification must
// be implemented before enabling that route.

// ==========================================
// RESET SETTINGS
// ==========================================

// POST /api/settings/reset

router.post(
  "/reset",
  settingsResetLimiter,
  resetSettings
);

// ==========================================
// EXPORT SETTINGS ROUTER
// ==========================================

export default router;