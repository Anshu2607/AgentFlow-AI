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

import {
  validateEncryptionConfiguration,
} from "./integrations/security/credential-encryption.js";

import {
  notFoundHandler,
  errorHandler,
} from "./middleware/error.middleware.js";

// Validate encryption configuration.

validateEncryptionConfiguration();

const app = express();

// Security middleware.

app.use(helmet());

app.use(
  cors({
    origin: env.CLIENT_URL,
    credentials: true,
  })
);

// Public webhook routes.
//
// Mount before express.json() to preserve
// the original raw webhook payload.

app.use(
  "/api/webhooks",
  webhookPublicRoutes
);

// Standard request parsing.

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

// Request logging.

app.use(
  morgan(
    env.NODE_ENV === "production"
      ? "combined"
      : "dev"
  )
);

// Root endpoint.

app.get("/", (_req, res) => {

  res.status(200).json({

    success: true,

    message: "AgentFlow AI API",

    version: "1.0.0",
  });
});

// Existing API routes.

app.use(
  "/api/health",
  healthRoutes
);

app.use(
  "/api/auth",
  authRoutes
);

app.use(
  "/api/workflows",
  workflowRoutes
);

app.use(
  "/api/executions",
  executionRoutes
);

app.use(
  "/api/dashboard",
  dashboardRoutes
);

app.use(
  "/api/ai",
  generationRoutes
);

app.use(
  "/api/credentials",
  credentialRoutes
);

// Protected webhook management routes.

app.use(
  "/api/webhooks",
  webhookRoutes
);

// Protected schedule management routes.

app.use(
  "/api/schedules",
  scheduleRoutes
);

// Global error handling.

app.use(notFoundHandler);

app.use(errorHandler);

export default app;