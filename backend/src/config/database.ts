import mongoose from "mongoose";
import { env } from "./env.js";

export const connectDatabase = async (): Promise<void> => {
  try {
    const connection = await mongoose.connect(
      env.MONGODB_URI,
      {
        serverSelectionTimeoutMS: 5000,
        maxPoolSize: 10,
      }
    );

    console.log("MongoDB connected successfully");
    console.log(`Database: ${connection.connection.name}`);
    console.log(`Host: ${connection.connection.host}`);

  } catch (error) {
    console.error("MongoDB connection failed:", error);
    throw error;
  }
};

export const disconnectDatabase = async (): Promise<void> => {
  await mongoose.disconnect();
  console.log("MongoDB disconnected successfully");
};

mongoose.connection.on("disconnected", () => {
  console.warn("MongoDB connection disconnected");
});

mongoose.connection.on("error", (error) => {
  console.error("MongoDB connection error:", error);
});