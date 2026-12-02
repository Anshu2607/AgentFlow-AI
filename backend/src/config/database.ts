import mongoose from "mongoose";

import { env } from "./env.js";

// ==========================================
// DATABASE CONFIGURATION
// ==========================================

const isProduction =
  env.NODE_ENV === "production";

mongoose.set("strictQuery", true);

mongoose.set("bufferCommands", false);

// ==========================================
// SAFE ERROR LOGGING
// ==========================================

function logDatabaseError(
  message: string,
  error: unknown
): void {

  if (!isProduction) {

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
// CONNECT DATABASE
// ==========================================

export const connectDatabase =
  async (): Promise<void> => {

    if (mongoose.connection.readyState === 1) {
      return;
    }

    try {

      const connection = await mongoose.connect(
        env.MONGODB_URI,
        {
          serverSelectionTimeoutMS: 10000,

          connectTimeoutMS: 10000,

          socketTimeoutMS: 60000,

          waitQueueTimeoutMS: 10000,

          maxPoolSize: 10,

          minPoolSize: 0,

          maxIdleTimeMS: 60000,

          heartbeatFrequencyMS: 10000,

          autoIndex: true,
        }
      );

      console.log(
        "[Database] MongoDB connected successfully."
      );

      if (!isProduction) {

        console.log(
          `[Database] Name: ${connection.connection.name}`
        );

        console.log(
          `[Database] Host: ${connection.connection.host}`
        );
      }

    } catch (error) {

      logDatabaseError(
        "[Database] Connection failed.",
        error
      );

      throw error;
    }
  };

// ==========================================
// DISCONNECT DATABASE
// ==========================================

export const disconnectDatabase =
  async (): Promise<void> => {

    if (mongoose.connection.readyState === 0) {
      return;
    }

    await mongoose.disconnect();

    console.log(
      "[Database] MongoDB disconnected successfully."
    );
  };

// ==========================================
// DATABASE CONNECTION EVENTS
// ==========================================

mongoose.connection.on("disconnected", () => {

  console.warn(
    "[Database] MongoDB connection disconnected."
  );
});

mongoose.connection.on("reconnected", () => {

  console.log(
    "[Database] MongoDB connection restored."
  );
});

mongoose.connection.on("error", (error) => {

  logDatabaseError(
    "[Database] Connection error.",
    error
  );
});