import { Router } from "express";

import rateLimit from "express-rate-limit";

import {
  authenticate,
} from "../middleware/auth.middleware.js";

import {
  generate,
  list,
  getById,
} from "../controllers/generation.controller.js";

import {
  approve,
  reject,
} from "../controllers/generation-approval.controller.js";

const router = Router();

router.use(authenticate);

const generationLimiter = rateLimit({

  windowMs: 60 * 1000,

  limit: 5,

  standardHeaders: true,

  legacyHeaders: false,

  message: {
    success: false,

    message:
      "Too many AI generation requests. Try again later.",
  },
});

// AI workflow generation.

router.post(
  "/generate",
  generationLimiter,
  generate
);

// Generation history.

router.get(
  "/generations",
  list
);

// Individual proposal.

router.get(
  "/generations/:id",
  getById
);

// Human approval.

router.post(
  "/generations/:id/approve",
  approve
);

// Human rejection.

router.post(
  "/generations/:id/reject",
  reject
);

export default router;