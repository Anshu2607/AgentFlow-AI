import express, { Router } from "express";

import rateLimit from "express-rate-limit";

import {
  receiveWebhook,
} from "../controllers/webhook-receiver.controller.js";

const router = Router();

// Limit incoming public webhook requests.

const webhookLimiter = rateLimit({

  windowMs: 60 * 1000,

  max: 30,

  standardHeaders: true,

  legacyHeaders: false,

  message: {

    success: false,

    message:
      "Too many webhook requests. Please try again later.",
  },
});

// Preserve the exact original request body
// for HMAC signature verification.

const rawBodyParser = express.raw({

  type: "application/json",

  limit: "256kb",

  inflate: false,
});

// Public webhook receiver.
//
// JWT authentication is intentionally not used.
// Authentication is performed by the receiver service.

router.post(

  "/receive/:endpointId",

  webhookLimiter,

  rawBodyParser,

  receiveWebhook
);

export default router;