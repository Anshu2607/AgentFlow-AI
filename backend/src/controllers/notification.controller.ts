import type {
  Request,
  Response,
  NextFunction,
} from "express";

import {
  AppError,
} from "../middleware/error.middleware.js";

import {
  notificationService,
  NotificationServiceError,
} from "../services/notification.service.js";

import {
  listNotificationsSchema,
  notificationParamsSchema,
  updateNotificationReadSchema,
  clearReadNotificationsSchema,
  emptyNotificationBodySchema,
} from "../validators/notification.validator.js";

import type {
  NotificationQuery,
} from "../types/notification.types.js";

// ==========================================
// AUTHENTICATED ACCOUNT
// ==========================================

function getOwnerId(
  request: Request
): string {
  const ownerId = request.user?.userId;

  if (
    !ownerId ||
    !/^[a-fA-F0-9]{24}$/.test(ownerId)
  ) {
    throw new AppError(
      401,
      "Authentication required."
    );
  }

  return ownerId;
}

// ==========================================
// SUCCESS RESPONSE
// ==========================================

function sendResponse<T>(
  response: Response,
  message: string,
  data: T
): void {
  response.setHeader(
    "Cache-Control",
    "private, no-store"
  );

  response.status(200).json({
    success: true,
    message,
    data,
  });
}

// ==========================================
// VALIDATION ERROR MESSAGE
// ==========================================

function getValidationMessage(
  issues: ReadonlyArray<{
    message: string;
  }>
): string {
  return (
    issues
      .map((issue) => issue.message)
      .join("; ")
      .slice(0, 500) ||
    "Invalid notification request."
  );
}

// ==========================================
// SERVICE ERROR HANDLING
// ==========================================

function handleError(
  error: unknown,
  next: NextFunction
): void {
  if (
    error instanceof NotificationServiceError
  ) {
    next(
      new AppError(
        error.statusCode,
        error.message
      )
    );

    return;
  }

  next(error);
}

// ==========================================
// GET NOTIFICATION ID
// ==========================================

function getNotificationId(
  request: Request
): string {
  const parsed =
    notificationParamsSchema.safeParse(
      request.params
    );

  if (!parsed.success) {
    throw new AppError(
      400,
      getValidationMessage(
        parsed.error.issues
      )
    );
  }

  return parsed.data.notificationId;
}

// ==========================================
// GET ALL NOTIFICATIONS
// ==========================================

export const getNotifications = async (
  request: Request,
  response: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const ownerId = getOwnerId(request);

    const parsed =
      listNotificationsSchema.safeParse(
        request.query
      );

    if (!parsed.success) {
      throw new AppError(
        400,
        getValidationMessage(
          parsed.error.issues
        )
      );
    }

    const filters = parsed.data;

    const query: NotificationQuery = {
      ...(filters.page !== undefined
        ? { page: filters.page }
        : {}),

      ...(filters.limit !== undefined
        ? { limit: filters.limit }
        : {}),

      ...(filters.isRead !== undefined
        ? { isRead: filters.isRead }
        : {}),

      ...(filters.eventType !== undefined
        ? { eventType: filters.eventType }
        : {}),

      ...(filters.severity !== undefined
        ? { severity: filters.severity }
        : {}),

      ...(filters.source !== undefined
        ? { source: filters.source }
        : {}),
    };

    const result =
      await notificationService.getAll(
        ownerId,
        query
      );

    sendResponse(
      response,
      "Notifications retrieved successfully.",
      result
    );

  } catch (error) {
    handleError(error, next);
  }
};

// ==========================================
// GET INDIVIDUAL NOTIFICATION
// ==========================================

export const getNotificationById = async (
  request: Request,
  response: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const ownerId = getOwnerId(request);

    const notificationId =
      getNotificationId(request);

    const result =
      await notificationService.getById(
        ownerId,
        notificationId
      );

    sendResponse(
      response,
      "Notification retrieved successfully.",
      result
    );

  } catch (error) {
    handleError(error, next);
  }
};

// ==========================================
// GET NOTIFICATION COUNTS
// ==========================================

export const getNotificationCounts = async (
  request: Request,
  response: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const ownerId = getOwnerId(request);

    const result =
      await notificationService.getCounts(
        ownerId
      );

    sendResponse(
      response,
      "Notification counts retrieved successfully.",
      result
    );

  } catch (error) {
    handleError(error, next);
  }
};

// ==========================================
// GET UNREAD COUNT
// ==========================================

export const getUnreadNotificationCount = async (
  request: Request,
  response: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const ownerId = getOwnerId(request);

    const unreadCount =
      await notificationService.getUnreadCount(
        ownerId
      );

    sendResponse(
      response,
      "Unread notification count retrieved.",
      {
        unreadCount,
      }
    );

  } catch (error) {
    handleError(error, next);
  }
};

// ==========================================
// MARK NOTIFICATION AS READ OR UNREAD
// ==========================================

export const updateNotificationReadStatus = async (
  request: Request,
  response: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const ownerId = getOwnerId(request);

    const notificationId =
      getNotificationId(request);

    const parsed =
      updateNotificationReadSchema.safeParse(
        request.body
      );

    if (!parsed.success) {
      throw new AppError(
        400,
        getValidationMessage(
          parsed.error.issues
        )
      );
    }

    const result =
      await notificationService.setReadStatus(
        ownerId,
        notificationId,
        parsed.data.isRead
      );

    sendResponse(
      response,

      parsed.data.isRead
        ? "Notification marked as read."
        : "Notification marked as unread.",

      result
    );

  } catch (error) {
    handleError(error, next);
  }
};

// ==========================================
// MARK ALL NOTIFICATIONS AS READ
// ==========================================

export const markAllNotificationsAsRead = async (
  request: Request,
  response: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const ownerId = getOwnerId(request);

    const parsed =
      emptyNotificationBodySchema.safeParse(
        request.body ?? {}
      );

    if (!parsed.success) {
      throw new AppError(
        400,
        getValidationMessage(
          parsed.error.issues
        )
      );
    }

    const result =
      await notificationService.markAllAsRead(
        ownerId
      );

    sendResponse(
      response,
      "Notifications marked as read.",
      result
    );

  } catch (error) {
    handleError(error, next);
  }
};

// ==========================================
// DELETE INDIVIDUAL NOTIFICATION
// ==========================================

export const deleteNotification = async (
  request: Request,
  response: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const ownerId = getOwnerId(request);

    const notificationId =
      getNotificationId(request);

    const result =
      await notificationService.remove(
        ownerId,
        notificationId
      );

    sendResponse(
      response,
      "Notification deleted successfully.",
      result
    );

  } catch (error) {
    handleError(error, next);
  }
};

// ==========================================
// CLEAR READ NOTIFICATIONS
// ==========================================

export const clearReadNotifications = async (
  request: Request,
  response: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const ownerId = getOwnerId(request);

    const parsed =
      clearReadNotificationsSchema.safeParse(
        request.body
      );

    if (!parsed.success) {
      throw new AppError(
        400,
        getValidationMessage(
          parsed.error.issues
        )
      );
    }

    const result =
      await notificationService.clearRead(
        ownerId
      );

    sendResponse(
      response,
      "Read notifications cleared successfully.",
      result
    );

  } catch (error) {
    handleError(error, next);
  }
};