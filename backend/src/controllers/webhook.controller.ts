import type {
  Request,
  Response,
  NextFunction,
} from "express";

import {
  webhookService,
  WebhookServiceError,
} from "../triggers/webhook/webhook.service.js";

// Retrieve authenticated user ID.

const getOwnerId = (
  req: Request
): string => {

  const ownerId =
    req.user?.userId;

  if (!ownerId) {

    throw new WebhookServiceError(
      401,
      "Authentication required."
    );
  }

  return ownerId;
};

// Handle webhook-specific service errors.

const handleError = (
  error: unknown,
  res: Response,
  next: NextFunction
): void => {

  if (
    error instanceof WebhookServiceError
  ) {

    res.status(error.statusCode).json({
      success: false,
      message: error.message,
    });

    return;
  }

  next(error);
};

// Create webhook.

export const createWebhook = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {

  try {

    const result =
      await webhookService.create(
        getOwnerId(req),
        req.body
      );

    res.setHeader(
      "Cache-Control",
      "no-store"
    );

    res.status(201).json({

      success: true,

      message:
        "Webhook created successfully. Save the secret securely.",

      data: result,
    });

  } catch (error) {

    handleError(
      error,
      res,
      next
    );
  }
};

// List webhooks.

export const getWebhooks = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {

  try {

    const result =
      await webhookService.getAll(
        getOwnerId(req),
        req.query
      );

    res.status(200).json({

      success: true,

      message:
        "Webhooks retrieved successfully.",

      data: result,
    });

  } catch (error) {

    handleError(
      error,
      res,
      next
    );
  }
};

// Retrieve webhook.

export const getWebhookById = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {

  try {

    const result =
      await webhookService.getById(
        getOwnerId(req),
        String(req.params.id)
      );

    res.status(200).json({

      success: true,

      message:
        "Webhook retrieved successfully.",

      data: result,
    });

  } catch (error) {

    handleError(
      error,
      res,
      next
    );
  }
};

// Update webhook.

export const updateWebhook = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {

  try {

    const result =
      await webhookService.update(
        getOwnerId(req),
        String(req.params.id),
        req.body
      );

    res.status(200).json({

      success: true,

      message:
        "Webhook updated successfully.",

      data: result,
    });

  } catch (error) {

    handleError(
      error,
      res,
      next
    );
  }
};

// Rotate webhook secret.

export const rotateWebhookSecret = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {

  try {

    const result =
      await webhookService.rotateSecret(
        getOwnerId(req),
        String(req.params.id)
      );

    res.setHeader(
      "Cache-Control",
      "no-store"
    );

    res.status(200).json({

      success: true,

      message:
        "Webhook secret rotated successfully. Save the new secret securely.",

      data: result,
    });

  } catch (error) {

    handleError(
      error,
      res,
      next
    );
  }
};

// Delete webhook.

export const deleteWebhook = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {

  try {

    await webhookService.remove(
      getOwnerId(req),
      String(req.params.id)
    );

    res.status(200).json({

      success: true,

      message:
        "Webhook deleted successfully.",
    });

  } catch (error) {

    handleError(
      error,
      res,
      next
    );
  }
};