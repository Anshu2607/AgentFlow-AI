import app from "./app.js";
import { env } from "./config/env.js";

import {
  connectDatabase,
  disconnectDatabase,
} from "./config/database.js";

import {
  registerNodeHandlers,
} from "./workflows/register-handlers.js";

const startServer = async (): Promise<void> => {
  try {
    await connectDatabase();

    // Initialize workflow node handlers
    registerNodeHandlers();

    const server = app.listen(env.PORT, () => {
      console.log("----------------------------------------");
      console.log("AgentFlow AI Backend Started");
      console.log(`Environment: ${env.NODE_ENV}`);
      console.log(`Server: http://localhost:${env.PORT}`);
      console.log(`Health: http://localhost:${env.PORT}/api/health`);
      console.log("----------------------------------------");
    });

    let isShuttingDown = false;

    const shutdown = (signal: string): void => {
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