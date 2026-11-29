import {
  Router,
  type Request,
  type Response,
  type NextFunction,
} from "express";

import rateLimit from "express-rate-limit";

import {
  register,
  login,
  refresh,
  logout,
  me,
} from "../controllers/auth.controller.js";

import {
  authenticate,
} from "../middleware/auth.middleware.js";

import {
  authorize,
} from "../middleware/role.middleware.js";

import {
  UserRole,
} from "../models/user.model.js";

import {
  AppError,
} from "../middleware/error.middleware.js";

import { env } from "../config/env.js";

const router = Router();

// Validate browser request origin
const validateOrigin = (
  req: Request,
  res: Response,
  next: NextFunction
): void => {
  const origin = req.headers.origin;

  if (origin && origin !== env.CLIENT_URL) {
    next(
      new AppError(
        403,
        "Request origin is not allowed"
      )
    );

    return;
  }

  next();
};

const registerLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: true,
  legacyHeaders: false,

  message: {
    success: false,
    message:
      "Too many registration attempts. Try again later.",
  },
});

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: true,
  legacyHeaders: false,
  skipSuccessfulRequests: true,

  message: {
    success: false,
    message:
      "Too many login attempts. Try again later.",
  },
});

const refreshLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 30,
  standardHeaders: true,
  legacyHeaders: false,

  message: {
    success: false,
    message:
      "Too many refresh requests",
  },
});

// Public authentication routes
router.post(
  "/register",
  validateOrigin,
  registerLimiter,
  register
);

router.post(
  "/login",
  validateOrigin,
  loginLimiter,
  login
);

// Session routes
router.post(
  "/refresh",
  validateOrigin,
  refreshLimiter,
  refresh
);

router.post(
  "/logout",
  validateOrigin,
  logout
);

// Protected profile
router.get(
  "/me",
  authenticate,
  me
);

// Admin-only test route
router.get(
  "/admin",
  authenticate,
  authorize(UserRole.ADMIN),
  (req, res) => {
    res.status(200).json({
      success: true,
      message: "Admin access granted",
    });
  }
);

export default router;