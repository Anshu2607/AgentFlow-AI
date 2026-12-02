import express from "express";
import cors from "cors";
import helmet from "helmet";
import morgan from "morgan";
import cookieParser from "cookie-parser";

import { env } from "./config/env.js";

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

import {
  validateEncryptionConfiguration,
} from "./integrations/security/credential-encryption.js";

import {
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

// ==========================================
// SECURITY MIDDLEWARE
// ==========================================

app.use(helmet());

app.use(
  cors({
    origin: env.CLIENT_URL,
    credentials: true,
  })
);

// ==========================================
// PUBLIC WEBHOOK ROUTES
// ==========================================

// Mount before express.json() to preserve
// the original raw webhook payload.

app.use(
  "/api/webhooks",
  webhookPublicRoutes
);

// ==========================================
// STANDARD REQUEST PARSING
// ==========================================

app.use(
  express.json({
    limit: "1mb",
  })
);

app.use(
  express.urlencoded({
    extended: true,
    limit: "1mb",
  })
);

app.use(cookieParser());

// ==========================================
// REQUEST LOGGING
// ==========================================

app.use(
  morgan(
    env.NODE_ENV === "production"
      ? "combined"
      : "dev"
  )
);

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
// HEALTH ROUTES
// ==========================================

app.use(
  "/api/health",
  healthRoutes
);

// ==========================================
// AUTHENTICATION ROUTES
// ==========================================

app.use(
  "/api/auth",
  authRoutes
);

// ==========================================
// WORKFLOW ROUTES
// ==========================================

app.use(
  "/api/workflows",
  workflowRoutes
);

// ==========================================
// EXECUTION ROUTES
// ==========================================

app.use(
  "/api/executions",
  executionRoutes
);

// ==========================================
// DASHBOARD ROUTES
// ==========================================

app.use(
  "/api/dashboard",
  dashboardRoutes
);

// ==========================================
// AI GENERATION ROUTES
// ==========================================

app.use(
  "/api/ai",
  generationRoutes
);

// ==========================================
// CREDENTIAL MANAGEMENT ROUTES
// ==========================================

app.use(
  "/api/credentials",
  credentialRoutes
);

// ==========================================
// PROTECTED WEBHOOK MANAGEMENT ROUTES
// ==========================================

app.use(
  "/api/webhooks",
  webhookRoutes
);

// ==========================================
// PROTECTED SCHEDULE MANAGEMENT ROUTES
// ==========================================

app.use(
  "/api/schedules",
  scheduleRoutes
);

// ==========================================
// PROTECTED ANALYTICS ROUTES
// ==========================================

app.use(
  "/api/analytics",
  analyticsRoutes
);

// ==========================================
// GLOBAL ERROR HANDLING
// ==========================================

app.use(notFoundHandler);

app.use(errorHandler);

// ==========================================
// EXPORT APPLICATION
// ==========================================

export default app;