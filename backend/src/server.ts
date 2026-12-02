import type { Server } from "node:http";

import app from "./app.js";

import { env } from "./config/env.js";

import {
  connectDatabase,
  disconnectDatabase,
} from "./config/database.js";

import {
  registerNodeHandlers,
} from "./workflows/register-handlers.js";

import Webhook from "./models/webhook.model.js";

import Notification from "./models/notification.model.js";

import {
  webhookEventService,
} from "./triggers/webhook/webhook-event.service.js";

import {
  scheduleService,
} from "./triggers/schedule/schedule.service.js";

import {
  schedulerWorker,
} from "./triggers/schedule/scheduler.worker.js";

// ==========================================
// SERVER CONFIGURATION
// ==========================================

const SHUTDOWN_TIMEOUT_MS = 90000;

let server: Server | undefined;

let isShuttingDown = false;

let exitCode = 0;

// ==========================================
// SAFE ERROR LOGGING
// ==========================================

function logError(
  message: string,
  error: unknown
): void {

  if (env.NODE_ENV === "development") {

    console.error(message, error);

    return;
  }

  console.error(message, {
    errorType:
      error instanceof Error
        ? error.name
        : "UnknownError",
  });
}

// ==========================================
// GRACEFUL SHUTDOWN
// ==========================================

async function shutdown(
  reason: string,
  requestedExitCode = 0
): Promise<void> {

  exitCode = Math.max(
    exitCode,
    requestedExitCode
  );

  if (isShuttingDown) {
    return;
  }

  isShuttingDown = true;

  console.log(
    `[Server] Shutdown initiated: ${reason}`
  );

  const forceShutdownTimer = setTimeout(() => {

    console.error(
      "[Server] Graceful shutdown timed out."
    );

    process.exit(1);

  }, SHUTDOWN_TIMEOUT_MS);

  forceShutdownTimer.unref();

  try {

    // Stop receiving new HTTP requests.

    const closeServer = new Promise<void>(
      (resolve, reject) => {

        if (!server || !server.listening) {
          resolve();
          return;
        }

        server.close((error) => {

          if (error) {
            reject(error);
            return;
          }

          resolve();
        });

        // Close idle keep-alive connections
        // without interrupting active workflows.

        server.closeIdleConnections();
      }
    );

    // Stop HTTP traffic and scheduling together.

    const results = await Promise.allSettled([
      closeServer,
      schedulerWorker.stop(),
    ]);

    for (const result of results) {

      if (result.status === "rejected") {

        exitCode = 1;

        logError(
          "[Server] Shutdown operation failed.",
          result.reason
        );
      }
    }

    // Disconnect only after active operations
    // have finished or reported failure.

    await disconnectDatabase();

    console.log(
      "[Server] Shutdown completed."
    );

  } catch (error) {

    exitCode = 1;

    logError(
      "[Server] Shutdown failed.",
      error
    );

  } finally {

    clearTimeout(forceShutdownTimer);

    process.exit(exitCode);
  }
}

// ==========================================
// START BACKEND
// ==========================================

async function startServer(): Promise<void> {

  try {

    // 1. Initialize database connection.

    await connectDatabase();

    if (isShuttingDown) return;

    // 2. Initialize required database indexes.

    await Webhook.createIndexes();

    await webhookEventService.initialize();

    console.log(
      "[Database] Webhook indexes initialized."
    );

    await scheduleService.initialize();

    console.log(
      "[Database] Schedule indexes initialized."
    );

    await Notification.createIndexes();

    console.log(
      "[Database] Notification indexes initialized."
    );

    if (isShuttingDown) return;

    // 3. Register workflow handlers.

    registerNodeHandlers();

    // 4. Start HTTP server.

    server = app.listen(env.PORT, () => {

      if (isShuttingDown) return;

      console.log(
        "----------------------------------------"
      );

      console.log(
        "AgentFlow AI Backend Started"
      );

      console.log(
        `Environment: ${env.NODE_ENV}`
      );

      console.log(
        `Port: ${env.PORT}`
      );

      console.log(
        `Health: http://localhost:${env.PORT}/api/health`
      );

      console.log(
        "----------------------------------------"
      );

      // Start automatic scheduling.

      schedulerWorker.start();
    });

    // HTTP request configuration.

    server.requestTimeout = 120000;

    server.headersTimeout = 60000;

    server.keepAliveTimeout = 5000;

    server.maxHeadersCount = 100;

    server.on("error", (error) => {

      logError(
        "[Server] HTTP server error.",
        error
      );

      void shutdown("SERVER_ERROR", 1);
    });

  } catch (error) {

    logError(
      "[Server] Startup failed.",
      error
    );

    await shutdown("STARTUP_FAILURE", 1);
  }
}

// ==========================================
// PROCESS SIGNALS
// ==========================================

process.once("SIGINT", () => {
  void shutdown("SIGINT");
});

process.once("SIGTERM", () => {
  void shutdown("SIGTERM");
});

// ==========================================
// FATAL PROCESS ERRORS
// ==========================================

process.on("unhandledRejection", (reason) => {

  logError(
    "[Server] Unhandled promise rejection.",
    reason
  );

  void shutdown("UNHANDLED_REJECTION", 1);
});

process.on("uncaughtException", (error) => {

  logError(
    "[Server] Uncaught exception.",
    error
  );

  void shutdown("UNCAUGHT_EXCEPTION", 1);
});

void startServer();