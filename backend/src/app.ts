import express from "express";
import cors from "cors";
import helmet from "helmet";
import morgan from "morgan";
import cookieParser from "cookie-parser";

import { env } from "./config/env.js";

import healthRoutes
  from "./routes/health.routes.js";

import authRoutes
  from "./routes/auth.routes.js";

import workflowRoutes
  from "./routes/workflow.routes.js";

import executionRoutes
  from "./routes/execution.routes.js";

import dashboardRoutes
  from "./routes/dashboard.routes.js";

import generationRoutes
  from "./routes/generation.routes.js";

import {
  notFoundHandler,
  errorHandler,
} from "./middleware/error.middleware.js";

const app = express();

app.use(helmet());

app.use(
  cors({
    origin: env.CLIENT_URL,
    credentials: true,
  })
);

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

app.use(
  morgan(
    env.NODE_ENV === "production"
      ? "combined"
      : "dev"
  )
);

app.get("/", (_req, res) => {

  res.status(200).json({

    success: true,

    message: "Welcome to AgentFlow AI API",

    version: "1.0.0",
  });
});

// API routes.

app.use("/api/health", healthRoutes);

app.use("/api/auth", authRoutes);

app.use("/api/workflows", workflowRoutes);

app.use("/api/executions", executionRoutes);

app.use("/api/dashboard", dashboardRoutes);

app.use("/api/ai", generationRoutes);

// Error handling.

app.use(notFoundHandler);

app.use(errorHandler);

export default app;