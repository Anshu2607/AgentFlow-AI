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

import {
  webhookEventService,
} from "./triggers/webhook/webhook-event.service.js";

import {
  scheduleService,
} from "./triggers/schedule/schedule.service.js";

import {
  schedulerWorker,
} from "./triggers/schedule/scheduler.worker.js";

// Allow ongoing workflows to finish during shutdown.

const SHUTDOWN_TIMEOUT_MS = 90000;

const startServer = async (): Promise<void> => {

  try {

    // 1. Connect to MongoDB.

    await connectDatabase();

    // 2. Initialize webhook indexes.

    await Webhook.createIndexes();

    await webhookEventService.initialize();

    console.log(
      "Webhook database indexes initialized"
    );

    // 3. Initialize schedule indexes.

    await scheduleService.initialize();

    console.log(
      "Schedule database indexes initialized"
    );

    // 4. Register workflow handlers.

    registerNodeHandlers();

    // 5. Start HTTP server.

    const server = app.listen(

      env.PORT,

      () => {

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
          `Server: http://localhost:${env.PORT}`
        );

        console.log(
          `Health: http://localhost:${env.PORT}/api/health`
        );

        console.log(
          `Webhook receiver: http://localhost:${env.PORT}/api/webhooks/receive/:endpointId`
        );

        console.log(
          `Schedule management: http://localhost:${env.PORT}/api/schedules`
        );

        console.log(
          "----------------------------------------"
        );

        // 6. Start automatic scheduling.

        schedulerWorker.start();
      }
    );

    let isShuttingDown = false;

    // 7. Graceful shutdown.

    const shutdown = async (

      signal: string

    ): Promise<void> => {

      if (isShuttingDown) {

        return;
      }

      isShuttingDown = true;

      console.log(
        `${signal} received. Shutting down...`
      );

      // Force termination if shutdown hangs.

      const forceShutdownTimer = setTimeout(() => {

        console.error(
          "Graceful shutdown timed out."
        );

        process.exit(1);

      }, SHUTDOWN_TIMEOUT_MS);

      forceShutdownTimer.unref();

      try {

        // Stop accepting new HTTP requests.

        const closeServer = new Promise<void>(

          (resolve, reject) => {

            server.close((error) => {

              if (error) {

                reject(error);

                return;
              }

              resolve();
            });
          }
        );

        // Stop scheduler polling and wait for
        // already claimed workflow executions.

        await Promise.all([

          closeServer,

          schedulerWorker.stop(),
        ]);

        console.log(
          "HTTP server and scheduler stopped."
        );

        // Disconnect MongoDB only after executions finish.

        await disconnectDatabase();

        console.log(
          "Server closed successfully."
        );

        clearTimeout(forceShutdownTimer);

        process.exit(0);

      } catch (error) {

        console.error(
          "Shutdown error:",
          error
        );

        clearTimeout(forceShutdownTimer);

        process.exit(1);
      }
    };

    // Handle server startup errors.

    server.once("error", (error) => {

      console.error(
        "HTTP server error:",
        error
      );

      void shutdown("SERVER_ERROR");
    });

    // Handle termination signals.

    process.once(

      "SIGINT",

      () => {

        void shutdown("SIGINT");
      }
    );

    process.once(

      "SIGTERM",

      () => {

        void shutdown("SIGTERM");
      }
    );

  } catch (error) {

    console.error(
      "Failed to start server:",
      error
    );

    process.exit(1);
  }
};

void startServer();