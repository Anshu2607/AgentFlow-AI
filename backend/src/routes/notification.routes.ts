import {
  Router,
} from "express";

import rateLimit from "express-rate-limit";

import {
  authenticate,
} from "../middleware/auth.middleware.js";

import {
  getNotifications,
  getNotificationById,
  getNotificationCounts,
  getUnreadNotificationCount,
  updateNotificationReadStatus,
  markAllNotificationsAsRead,
  deleteNotification,
  clearReadNotifications,
} from "../controllers/notification.controller.js";

const router = Router();

// ==========================================
// PREVENT CACHING
// ==========================================

router.use(
  (_request, response, next) => {
    response.setHeader(
      "Cache-Control",
      "private, no-store"
    );

    next();
  }
);

// ==========================================
// IP RATE LIMIT
// ==========================================

const notificationIpLimiter = rateLimit({
  windowMs: 60 * 1000,

  limit: 180,

  standardHeaders: true,

  legacyHeaders: false,

  message: {
    success: false,

    message:
      "Too many notification requests. Please try again shortly.",
  },
});

router.use(notificationIpLimiter);

// ==========================================
// AUTHENTICATION
// ==========================================

router.use(authenticate);

// ==========================================
// ACCOUNT RATE LIMIT
// ==========================================

const notificationAccountLimiter = rateLimit({
  windowMs: 60 * 1000,

  limit: 120,

  standardHeaders: true,

  legacyHeaders: false,

  keyGenerator: (request) =>
    `notifications:${
      request.user?.userId ??
      "unauthenticated"
    }`,

  message: {
    success: false,

    message:
      "Notification request limit exceeded.",
  },
});

router.use(notificationAccountLimiter);

// ==========================================
// MUTATION RATE LIMIT
// ==========================================

const notificationMutationLimiter = rateLimit({
  windowMs: 60 * 1000,

  limit: 60,

  standardHeaders: true,

  legacyHeaders: false,

  keyGenerator: (request) =>
    `notification-mutation:${
      request.user?.userId ??
      "unauthenticated"
    }`,

  message: {
    success: false,

    message:
      "Too many notification updates. Please try again shortly.",
  },
});

// ==========================================
// BULK ACTION RATE LIMIT
// ==========================================

const notificationBulkLimiter = rateLimit({
  windowMs: 60 * 1000,

  limit: 10,

  standardHeaders: true,

  legacyHeaders: false,

  keyGenerator: (request) =>
    `notification-bulk:${
      request.user?.userId ??
      "unauthenticated"
    }`,

  message: {
    success: false,

    message:
      "Too many bulk notification actions.",
  },
});

// ==========================================
// STATIC ROUTES
// ==========================================

// Static routes must be registered before
// dynamic notification ID routes.

router.get(
  "/",
  getNotifications
);

router.get(
  "/counts",
  getNotificationCounts
);

router.get(
  "/unread-count",
  getUnreadNotificationCount
);

router.patch(
  "/read-all",

  notificationMutationLimiter,

  notificationBulkLimiter,

  markAllNotificationsAsRead
);

router.post(
  "/clear-read",

  notificationMutationLimiter,

  notificationBulkLimiter,

  clearReadNotifications
);

// ==========================================
// INDIVIDUAL NOTIFICATION ROUTES
// ==========================================

router.get(
  "/:notificationId",
  getNotificationById
);

router.patch(
  "/:notificationId/read",

  notificationMutationLimiter,

  updateNotificationReadStatus
);

router.delete(
  "/:notificationId",

  notificationMutationLimiter,

  deleteNotification
);

export default router;