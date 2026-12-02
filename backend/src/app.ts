import express from "express";

import type {
  Request,
  Response,
  NextFunction,
} from "express";

import cors from "cors";
import helmet from "helmet";
import morgan from "morgan";
import cookieParser from "cookie-parser";

import {
  rateLimit,
} from "express-rate-limit";

import {
  randomUUID,
} from "node:crypto";

import { env } from "./config/env.js";

// ==========================================
// APPLICATION ROUTES
// ==========================================

import healthRoutes from "./routes/health.routes.js";
import authRoutes from "./routes/auth.routes.js";
import workflowRoutes from "./routes/workflow.routes.js";
import executionRoutes from "./routes/execution.routes.js";
import dashboardRoutes from "./routes/dashboard.routes.js";
import generationRoutes from "./routes/generation.routes.js";
import credentialRoutes from "./routes/credential.routes.js";
import webhookRoutes from "./routes/webhook.routes.js";
import webhookPublicRoutes from "./routes/webhook-public.routes.js";
import scheduleRoutes from "./routes/schedule.routes.js";
import analyticsRoutes from "./routes/analytics.routes.js";
import settingsRoutes from "./routes/settings.routes.js";
import notificationRoutes from "./routes/notification.routes.js";

import {
  validateEncryptionConfiguration,
} from "./integrations/security/credential-encryption.js";

import {
  AppError,
  notFoundHandler,
  errorHandler,
} from "./middleware/error.middleware.js";

// ==========================================
// VALIDATE ENCRYPTION CONFIGURATION
// ==========================================

validateEncryptionConfiguration();

// ==========================================
// EXPRESS APPLICATION
// ==========================================

const app = express();

const isProduction =
  env.NODE_ENV === "production";

app.disable("x-powered-by");

app.set("etag", false);

// Enable proxy trust only when explicitly
// configured for the deployment environment.

app.set(
  "trust proxy",
  env.TRUST_PROXY_HOPS > 0
    ? env.TRUST_PROXY_HOPS
    : false
);

// ==========================================
// SECURITY HEADERS
// ==========================================

app.use(
  helmet({
    crossOriginResourcePolicy: {
      policy: "same-site",
    },

    strictTransportSecurity: isProduction
      ? {
          maxAge: 31536000,
          includeSubDomains: false,
        }
      : false,
  })
);

// ==========================================
// REQUEST IDENTIFICATION
// ==========================================

app.use(
  (
    _req: Request,
    res: Response,
    next: NextFunction
  ): void => {

    const requestId = randomUUID();

    res.locals.requestId = requestId;

    res.setHeader(
      "X-Request-ID",
      requestId
    );

    next();
  }
);

// ==========================================
// SAFE REQUEST LOGGING
// ==========================================

// Avoid logging request URLs because webhook
// endpoint identifiers may be sensitive.

morgan.token(
  "request-id",
  (_req, res) =>
    String(
      res.getHeader("X-Request-ID") ?? "-"
    )
);

app.use(
  morgan(
    ":method :status :response-time ms request-id=:request-id",
    {
      skip: (req) =>
        req.path === "/api/health",
    }
  )
);

// ==========================================
// CORS CONFIGURATION
// ==========================================

app.use(
  cors({
    origin: (origin, callback) => {

      if (!origin) {

        callback(null, false);

        return;
      }

      callback(
        null,
        origin === env.CLIENT_URL
      );
    },

    credentials: true,

    methods: [
      "GET",
      "POST",
      "PUT",
      "PATCH",
      "DELETE",
      "OPTIONS",
    ],

    allowedHeaders: [
      "Content-Type",
      "Authorization",
      "X-Requested-With",
    ],

    exposedHeaders: [
      "X-Request-ID",
      "RateLimit",
      "RateLimit-Policy",
      "Retry-After",
    ],

    maxAge: 600,
  })
);

// ==========================================
// API CACHE PROTECTION
// ==========================================

app.use(
  "/api",
  (_req, res, next) => {

    res.setHeader(
      "Cache-Control",
      "no-store"
    );

    next();
  }
);

// ==========================================
// WEBHOOK RATE LIMITING
// ==========================================

const webhookIngressLimiter = rateLimit({

  windowMs: 60000,

  limit: 120,

  standardHeaders: "draft-8",

  legacyHeaders: false,

  message: {
    success: false,

    message:
      "Too many webhook requests. Retry later.",
  },
});

app.use(
  "/api/webhooks/receive",
  webhookIngressLimiter
);

// ==========================================
// PUBLIC WEBHOOK ROUTES
// ==========================================

// Mount before standard JSON parsing.
// HMAC verification requires original bytes.

app.use(
  "/api/webhooks",
  webhookPublicRoutes
);

// ==========================================
// GLOBAL API RATE LIMITING
// ==========================================

const apiLimiter = rateLimit({

  windowMs:
    env.API_RATE_LIMIT_WINDOW_MS,

  limit:
    env.API_RATE_LIMIT_MAX,

  standardHeaders: "draft-8",

  legacyHeaders: false,

  skip: (req) =>
    req.path === "/health" ||
    req.method === "OPTIONS",

  message: {
    success: false,

    message:
      "Too many requests. Please try again later.",
  },
});

app.use("/api", apiLimiter);

// ==========================================
// BROWSER ORIGIN PROTECTION
// ==========================================

// CORS alone does not prevent cross-origin
// requests from reaching the backend.
//
// Reject state-changing browser requests
// originating outside the configured frontend.

const stateChangingMethods = new Set([
  "POST",
  "PUT",
  "PATCH",
  "DELETE",
]);

app.use(
  "/api",
  (
    req: Request,
    _res: Response,
    next: NextFunction
  ): void => {

    if (!stateChangingMethods.has(req.method)) {

      next();

      return;
    }

    const origin = req.get("Origin");

    if (
      origin &&
      origin !== env.CLIENT_URL
    ) {

      next(
        new AppError(
          403,
          "Request origin is not permitted."
        )
      );

      return;
    }

    // Additional protection for browser
    // requests originating from another site.

    if (
      !origin &&
      req.get("Sec-Fetch-Site") === "cross-site"
    ) {

      next(
        new AppError(
          403,
          "Cross-site request is not permitted."
        )
      );

      return;
    }

    next();
  }
);

// ==========================================
// STANDARD REQUEST PARSING
// ==========================================

app.use(
  express.json({
    limit: "1mb",
    strict: true,
  })
);

app.use(
  express.urlencoded({
    extended: true,

    limit: "1mb",

    parameterLimit: 100,
  })
);

app.use(cookieParser());

// ==========================================
// ROOT ENDPOINT
// ==========================================

app.get("/", (_req, res) => {

  res.status(200).json({
    success: true,

    message: "AgentFlow AI API",

    version: "1.0.0",
  });
});

// ==========================================
// API ROUTES
// ==========================================

app.use("/api/health", healthRoutes);

app.use("/api/auth", authRoutes);

app.use("/api/workflows", workflowRoutes);

app.use("/api/executions", executionRoutes);

app.use("/api/dashboard", dashboardRoutes);

app.use("/api/ai", generationRoutes);

app.use("/api/credentials", credentialRoutes);

app.use("/api/webhooks", webhookRoutes);

app.use("/api/schedules", scheduleRoutes);

app.use("/api/analytics", analyticsRoutes);

app.use("/api/settings", settingsRoutes);

app.use("/api/notifications", notificationRoutes);

// ==========================================
// GLOBAL ERROR HANDLING
// ==========================================

app.use(notFoundHandler);

app.use(errorHandler);

// ==========================================
// EXPORT APPLICATION
// ==========================================

export default app;