import type {
  Request,
  Response,
  NextFunction,
} from "express";

import mongoose from "mongoose";

import { ZodError } from "zod";

import { env } from "../config/env.js";

// ==========================================
// APPLICATION ERROR
// ==========================================

export class AppError extends Error {

  constructor(
    public statusCode: number,
    message: string
  ) {

    super(message);

    this.name = "AppError";

    Error.captureStackTrace?.(
      this,
      AppError
    );
  }
}

// ==========================================
// ERROR RESPONSE TYPE
// ==========================================

interface NormalizedError {
  statusCode: number;
  message: string;
}

// ==========================================
// ERROR NORMALIZATION
// ==========================================

function normalizeError(
  error: unknown
): NormalizedError {

  // Explicit application errors.

  if (error instanceof AppError) {

    const statusCode =
      Number.isInteger(error.statusCode) &&
      error.statusCode >= 400 &&
      error.statusCode <= 599
        ? error.statusCode
        : 500;

    return {
      statusCode,

      message:
        statusCode >= 500
          ? "Internal server error."
          : error.message,
    };
  }

  // Request validation errors.

  if (error instanceof ZodError) {

    return {
      statusCode: 400,
      message: "Invalid request data.",
    };
  }

  // Mongoose validation errors.

  if (
    error instanceof mongoose.Error.ValidationError
  ) {

    return {
      statusCode: 400,
      message: "Invalid resource data.",
    };
  }

  // Invalid MongoDB identifiers.

  if (
    error instanceof mongoose.Error.CastError
  ) {

    return {
      statusCode: 400,
      message: "Invalid resource identifier or value.",
    };
  }

  // Handle known infrastructure and body parser errors.

  if (
    typeof error === "object" &&
    error !== null
  ) {

    const details = error as {
      code?: unknown;
      type?: unknown;
      name?: unknown;
      statusCode?: unknown;
    };

    // Duplicate MongoDB records.

    if (details.code === 11000) {

      return {
        statusCode: 409,

        message:
          "A resource with the same unique value already exists.",
      };
    }

    // Invalid JSON request body.

    if (details.type === "entity.parse.failed") {

      return {
        statusCode: 400,
        message: "Invalid JSON request body.",
      };
    }

    // Request payload limit exceeded.

    if (details.type === "entity.too.large") {

      return {
        statusCode: 413,
        message: "Request payload is too large.",
      };
    }

    // Unsupported encoding.

    if (
      details.type === "encoding.unsupported" ||
      details.type === "charset.unsupported"
    ) {

      return {
        statusCode: 415,
        message: "Unsupported request encoding.",
      };
    }

    // Incomplete request body.

    if (
      details.type === "request.aborted" ||
      details.type === "request.size.invalid"
    ) {

      return {
        statusCode: 400,
        message: "Incomplete or invalid request body.",
      };
    }

    // Database temporarily unavailable.

    if (
      details.name === "MongoServerSelectionError" ||
      details.name === "MongooseServerSelectionError" ||
      details.name === "MongoNetworkError" ||
      details.name === "MongoNetworkTimeoutError" ||
      details.name === "MongoWaitQueueTimeoutError"
    ) {

      return {
        statusCode: 503,

        message:
          "Service temporarily unavailable. Please try again later.",
      };
    }

    // Webhook service errors forwarded by
    // the public receiver controller.

    if (
      error instanceof Error &&
      details.name === "WebhookServiceError" &&
      typeof details.statusCode === "number" &&
      Number.isInteger(details.statusCode) &&
      details.statusCode >= 400 &&
      details.statusCode <= 599
    ) {

      return {
        statusCode: details.statusCode,

        message:
          details.statusCode >= 500
            ? "Unable to process webhook event."
            : error.message,
      };
    }
  }

  // Unexpected errors.

  return {
    statusCode: 500,
    message: "Internal server error.",
  };
}

// ==========================================
// NOT FOUND HANDLER
// ==========================================

export const notFoundHandler = (
  _req: Request,
  _res: Response,
  next: NextFunction
): void => {

  next(
    new AppError(
      404,
      "Requested route was not found."
    )
  );
};

// ==========================================
// CENTRALIZED ERROR HANDLER
// ==========================================

export const errorHandler = (
  error: unknown,
  req: Request,
  res: Response,
  next: NextFunction
): void => {

  if (res.headersSent) {

    next(error);

    return;
  }

  const normalized =
    normalizeError(error);

  const {
    statusCode,
    message,
  } = normalized;

  // Log server errors without exposing
  // request bodies, authorization headers,
  // query parameters or webhook endpoints.

  if (statusCode >= 500) {

    console.error("[API] Request failed.", {
      method: req.method,

      statusCode,

      errorType:
        error instanceof Error
          ? error.name
          : "UnknownError",

      timestamp:
        new Date().toISOString(),
    });

    if (env.NODE_ENV === "development") {

      console.error(error);
    }
  }

  res.setHeader(
    "Cache-Control",
    "no-store"
  );

  res.status(statusCode).json({
    success: false,
    message,
  });
};