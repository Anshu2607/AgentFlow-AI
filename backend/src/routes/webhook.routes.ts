import { Router } from "express";

import rateLimit from "express-rate-limit";

import {
  authenticate,
} from "../middleware/auth.middleware.js";

import {
  createWebhook,
  getWebhooks,
  getWebhookById,
  updateWebhook,
  rotateWebhookSecret,
  deleteWebhook,
} from "../controllers/webhook.controller.js";

const router = Router();

// Protect all webhook management endpoints.

router.use(authenticate);

// Prevent caching of webhook information.

router.use((_req, res, next) => {

  res.setHeader(
    "Cache-Control",
    "no-store"
  );

  next();
});

// Limit webhook management requests.

const managementLimiter = rateLimit({

  windowMs: 60 * 1000,

  max: 60,

  standardHeaders: true,

  legacyHeaders: false,

  message: {
    success: false,
    message:
      "Too many webhook management requests. Please try again later.",
  },
});

// Apply stricter limits to secret generation.

const secretLimiter = rateLimit({

  windowMs: 60 * 1000,

  max: 10,

  standardHeaders: true,

  legacyHeaders: false,

  message: {
    success: false,
    message:
      "Too many webhook secret requests. Please try again later.",
  },
});

router.use(managementLimiter);

// Create webhook.

router.post(
  "/",
  secretLimiter,
  createWebhook
);

// List webhooks.

router.get(
  "/",
  getWebhooks
);

// Retrieve webhook.

router.get(
  "/:id",
  getWebhookById
);

// Update webhook.

router.patch(
  "/:id",
  updateWebhook
);

// Rotate webhook secret.

router.post(
  "/:id/rotate-secret",
  secretLimiter,
  rotateWebhookSecret
);

// Delete webhook.

router.delete(
  "/:id",
  deleteWebhook
);

export default router;