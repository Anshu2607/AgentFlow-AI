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

const startServer = async (): Promise<void> => {

  try {

    // Connect to MongoDB.

    await connectDatabase();

    // Initialize webhook database indexes.

    await Webhook.createIndexes();

    // Initialize replay protection indexes.

    await webhookEventService.initialize();

    console.log(
      "Webhook database indexes initialized"
    );

    // Initialize workflow node handlers.

    registerNodeHandlers();

    // Start HTTP server.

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
          "----------------------------------------"
        );
      }
    );

    let isShuttingDown = false;

    const shutdown = (
      signal: string
    ): void => {

      if (isShuttingDown) return;

      isShuttingDown = true;

      console.log(
        `${signal} received. Shutting down...`
      );

      server.close(async () => {

        try {

          await disconnectDatabase();

          console.log(
            "Server closed successfully"
          );

          process.exit(0);

        } catch (error) {

          console.error(
            "Shutdown error:",
            error
          );

          process.exit(1);
        }
      });

      setTimeout(() => {

        process.exit(1);

      }, 10000).unref();
    };

    process.once(
      "SIGINT",
      () => shutdown("SIGINT")
    );

    process.once(
      "SIGTERM",
      () => shutdown("SIGTERM")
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