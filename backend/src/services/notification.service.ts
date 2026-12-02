import { Types } from "mongoose";

import Notification from "../models/notification.model.js";

import type {
  INotification,
} from "../models/notification.model.js";

import User from "../models/user.model.js";

import UserSettings from "../models/user-settings.model.js";

import {
  DEFAULT_NOTIFICATION_PREFERENCES,
} from "../types/settings.types.js";

import {
  NotificationEventType,
  NotificationSeverity,
  NotificationSource,
  NotificationChannel,
  NOTIFICATION_LIMITS,
  NOTIFICATION_PREFERENCE_MAP,
} from "../types/notification.types.js";

import type {
  CreateNotificationInput,
  NotificationMetadata,
  NotificationResponse,
  NotificationQuery,
  NotificationListResponse,
  NotificationCountResponse,
  NotificationUpdateResponse,
  NotificationDeleteResponse,
} from "../types/notification.types.js";

// ==========================================
// SERVICE ERROR
// ==========================================

export class NotificationServiceError extends Error {
  public readonly statusCode: number;

  constructor(
    message: string,
    statusCode = 400
  ) {
    super(message);

    this.name = "NotificationServiceError";
    this.statusCode = statusCode;
  }
}

// ==========================================
// VALIDATE OBJECT ID
// ==========================================

function validateObjectId(
  value: string,
  fieldName: string
): Types.ObjectId {

  if (
    typeof value !== "string" ||
    !/^[a-fA-F0-9]{24}$/.test(value)
  ) {
    throw new NotificationServiceError(
      `Invalid ${fieldName}.`
    );
  }

  return new Types.ObjectId(value);
}

// ==========================================
// ACTIVE NOTIFICATION FILTER
// ==========================================

function createOwnerFilter(
  ownerId: string
) {
  return {
    ownerId: validateObjectId(
      ownerId,
      "account ID"
    ),

    expiresAt: {
      $gt: new Date(),
    },
  };
}

// ==========================================
// VALIDATE REQUIRED TEXT
// ==========================================

function validateText(
  value: string,
  fieldName: string,
  maximumLength: number
): string {

  if (typeof value !== "string") {
    throw new NotificationServiceError(
      `${fieldName} must be a string.`
    );
  }

  const cleaned = value.trim();

  if (
    cleaned.length === 0 ||
    cleaned.length > maximumLength
  ) {
    throw new NotificationServiceError(
      `${fieldName} must contain 1–${maximumLength} characters.`
    );
  }

  return cleaned;
}

// ==========================================
// SANITIZE METADATA
// ==========================================

// Only explicitly permitted metadata fields
// are included in notification records.
//
// Raw workflow payloads, credentials and
// external response bodies are excluded.

function sanitizeMetadata(
  metadata?: NotificationMetadata
): NotificationMetadata {

  if (!metadata) {
    return {};
  }

  const result: NotificationMetadata = {};

  const stringFields = [
    ["workflowId", 100],
    ["workflowName", 150],
    ["executionId", 100],
    ["nodeId", 200],
    ["nodeLabel", 150],
    ["webhookId", 100],
    ["scheduleId", 100],
    ["errorCode", 100],
    ["errorCategory", 100],
  ] as const;

  for (const [field, maximum] of stringFields) {

    const value = metadata[field];

    if (
      typeof value === "string" &&
      value.trim()
    ) {
      result[field] =
        value.trim().slice(0, maximum);
    }
  }

  const integerFields = [
    "retryCount",
    "recoveredNodes",
    "exhaustedNodes",
  ] as const;

  for (const field of integerFields) {

    const value = metadata[field];

    if (
      typeof value === "number" &&
      Number.isSafeInteger(value) &&
      value >= 0
    ) {
      result[field] = value;
    }
  }

  if (
    typeof metadata.durationMs === "number" &&
    Number.isFinite(metadata.durationMs) &&
    metadata.durationMs >= 0
  ) {
    result.durationMs =
      metadata.durationMs;
  }

  return result;
}

// ==========================================
// SERIALIZE NOTIFICATION
// ==========================================

function serializeNotification(
  document: INotification
): NotificationResponse {

  return {
    id: String(document._id),

    eventType: document.eventType,

    severity: document.severity,

    source: document.source,

    channel: document.channel,

    title: document.title,

    message: document.message,

    metadata: sanitizeMetadata(
      document.metadata
    ),

    isRead: document.isRead,

    readAt:
      document.readAt?.toISOString() ??
      null,

    createdAt:
      document.createdAt.toISOString(),

    updatedAt:
      document.updatedAt.toISOString(),
  };
}

// ==========================================
// VALIDATE EVENT CLASSIFICATION
// ==========================================

function validateEvent(
  input: CreateNotificationInput
): void {

  if (
    !Object.values(
      NotificationEventType
    ).includes(input.eventType)
  ) {
    throw new NotificationServiceError(
      "Invalid notification event type."
    );
  }

  if (
    !Object.values(
      NotificationSeverity
    ).includes(input.severity)
  ) {
    throw new NotificationServiceError(
      "Invalid notification severity."
    );
  }

  if (
    !Object.values(
      NotificationSource
    ).includes(input.source)
  ) {
    throw new NotificationServiceError(
      "Invalid notification source."
    );
  }
}

// ==========================================
// CHECK ACCOUNT NOTIFICATION PREFERENCES
// ==========================================

async function canDeliverNotification(
  ownerId: Types.ObjectId,
  eventType: NotificationEventType
): Promise<boolean> {

  const user = await User.exists({
    _id: ownerId,
    isActive: true,
  });

  if (!user) {
    return false;
  }

  const settings =
    await UserSettings.findOne({
      ownerId,
    })
      .select("notificationPreferences")
      .lean();

  const preferences = {
    ...DEFAULT_NOTIFICATION_PREFERENCES,

    ...(settings?.notificationPreferences ??
      {}),
  };

  // Global in-app notification switch.

  if (!preferences.inAppEnabled) {
    return false;
  }

  const preferenceKey =
    NOTIFICATION_PREFERENCE_MAP[eventType];

  // Unknown events must not be delivered.

  if (!preferenceKey) {
    return false;
  }

  return preferences[preferenceKey] === true;
}

// ==========================================
// DUPLICATE KEY DETECTION
// ==========================================

function isDuplicateKeyError(
  error: unknown
): boolean {

  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    error.code === 11000
  );
}

// ==========================================
// PAGINATION VALIDATION
// ==========================================

function normalizePagination(
  query: NotificationQuery
) {

  const page = query.page ?? 1;

  const limit =
    query.limit ??
    NOTIFICATION_LIMITS.DEFAULT_PAGE_SIZE;

  if (
    !Number.isSafeInteger(page) ||
    page < 1
  ) {
    throw new NotificationServiceError(
      "Page must be a positive integer."
    );
  }

  if (
    !Number.isSafeInteger(limit) ||
    limit < 1 ||
    limit > NOTIFICATION_LIMITS.MAX_PAGE_SIZE
  ) {
    throw new NotificationServiceError(
      `Limit must be between 1 and ${NOTIFICATION_LIMITS.MAX_PAGE_SIZE}.`
    );
  }

  const skip = (page - 1) * limit;

  // Prevent excessively expensive
  // offset-based pagination queries.

  if (
    !Number.isSafeInteger(skip) ||
    skip > 100000
  ) {
    throw new NotificationServiceError(
      "Requested notification page is too large."
    );
  }

  return {
    page,
    limit,
    skip,
  };
}

// ==========================================
// VALIDATE QUERY FILTERS
// ==========================================

function createListFilter(
  ownerId: string,
  query: NotificationQuery
) {

  const baseFilter =
    createOwnerFilter(ownerId);

  if (
    query.isRead !== undefined &&
    typeof query.isRead !== "boolean"
  ) {
    throw new NotificationServiceError(
      "Invalid notification read status."
    );
  }

  if (
    query.eventType !== undefined &&
    !Object.values(
      NotificationEventType
    ).includes(query.eventType)
  ) {
    throw new NotificationServiceError(
      "Invalid notification event filter."
    );
  }

  if (
    query.severity !== undefined &&
    !Object.values(
      NotificationSeverity
    ).includes(query.severity)
  ) {
    throw new NotificationServiceError(
      "Invalid notification severity filter."
    );
  }

  if (
    query.source !== undefined &&
    !Object.values(
      NotificationSource
    ).includes(query.source)
  ) {
    throw new NotificationServiceError(
      "Invalid notification source filter."
    );
  }

  return {
    ...baseFilter,

    ...(query.isRead !== undefined
      ? { isRead: query.isRead }
      : {}),

    ...(query.eventType !== undefined
      ? { eventType: query.eventType }
      : {}),

    ...(query.severity !== undefined
      ? { severity: query.severity }
      : {}),

    ...(query.source !== undefined
      ? { source: query.source }
      : {}),
  };
}

// ==========================================
// INTERNAL UNREAD COUNT
// ==========================================

async function countUnread(
  ownerId: string
): Promise<number> {

  return Notification.countDocuments({
    ...createOwnerFilter(ownerId),

    isRead: false,
  });
}

// ==========================================
// NOTIFICATION SERVICE
// ==========================================

export const notificationService = {

  // ========================================
  // CREATE NOTIFICATION
  // ========================================

  async create(
    input: CreateNotificationInput
  ): Promise<NotificationResponse | null> {

    const ownerId = validateObjectId(
      input.ownerId,
      "account ID"
    );

    validateEvent(input);

    const title = validateText(
      input.title,
      "Notification title",
      NOTIFICATION_LIMITS.MAX_TITLE_LENGTH
    );

    const message = validateText(
      input.message,
      "Notification message",
      NOTIFICATION_LIMITS.MAX_MESSAGE_LENGTH
    );

    const deduplicationKey = validateText(
      input.deduplicationKey,
      "Deduplication key",
      NOTIFICATION_LIMITS
        .MAX_DEDUPLICATION_KEY_LENGTH
    );

    const metadata =
      sanitizeMetadata(input.metadata);

    // Respect saved account preferences.

    const deliveryAllowed =
      await canDeliverNotification(
        ownerId,
        input.eventType
      );

    if (!deliveryAllowed) {
      return null;
    }

    try {

      const notification =
        await Notification.create({
          ownerId,

          eventType: input.eventType,

          severity: input.severity,

          source: input.source,

          channel:
            NotificationChannel.IN_APP,

          title,

          message,

          metadata,

          deduplicationKey,

          isRead: false,

          readAt: null,
        });

      return serializeNotification(
        notification
      );

    } catch (error) {

      // The unique database index protects
      // against concurrent duplicate events.

      if (isDuplicateKeyError(error)) {
        return null;
      }

      throw error;
    }
  },

  // ========================================
  // LIST NOTIFICATIONS
  // ========================================

  async getAll(
    ownerId: string,
    query: NotificationQuery = {}
  ): Promise<NotificationListResponse> {

    const {
      page,
      limit,
      skip,
    } = normalizePagination(query);

    const filter =
      createListFilter(ownerId, query);

    const [
      notifications,
      total,
      unreadCount,
    ] = await Promise.all([

      Notification.find(filter)
        .sort({
          createdAt: -1,
          _id: -1,
        })
        .skip(skip)
        .limit(limit),

      Notification.countDocuments(filter),

      countUnread(ownerId),
    ]);

    const totalPages =
      Math.ceil(total / limit);

    return {
      notifications:
        notifications.map(
          serializeNotification
        ),

      pagination: {
        page,

        limit,

        total,

        totalPages,

        hasNextPage:
          page < totalPages,

        hasPreviousPage:
          page > 1 && totalPages > 0,
      },

      unreadCount,
    };
  },

  // ========================================
  // GET INDIVIDUAL NOTIFICATION
  // ========================================

  async getById(
    ownerId: string,
    notificationId: string
  ): Promise<NotificationResponse> {

    const notification =
      await Notification.findOne({
        ...createOwnerFilter(ownerId),

        _id: validateObjectId(
          notificationId,
          "notification ID"
        ),
      });

    if (!notification) {
      throw new NotificationServiceError(
        "Notification not found.",
        404
      );
    }

    return serializeNotification(
      notification
    );
  },

  // ========================================
  // GET NOTIFICATION COUNTS
  // ========================================

  async getCounts(
    ownerId: string
  ): Promise<NotificationCountResponse> {

    const filter =
      createOwnerFilter(ownerId);

    const [
      totalCount,
      unreadCount,
    ] = await Promise.all([

      Notification.countDocuments(
        filter
      ),

      Notification.countDocuments({
        ...filter,

        isRead: false,
      }),
    ]);

    return {
      totalCount,
      unreadCount,
    };
  },

  // ========================================
  // GET UNREAD COUNT
  // ========================================

  async getUnreadCount(
    ownerId: string
  ): Promise<number> {

    return countUnread(ownerId);
  },

  // ========================================
  // UPDATE READ STATUS
  // ========================================

  async setReadStatus(
    ownerId: string,
    notificationId: string,
    isRead: boolean
  ): Promise<NotificationUpdateResponse> {

    if (typeof isRead !== "boolean") {
      throw new NotificationServiceError(
        "Read status must be a boolean."
      );
    }

    const filter = {
      ...createOwnerFilter(ownerId),

      _id: validateObjectId(
        notificationId,
        "notification ID"
      ),
    };

    const result =
      await Notification.updateOne(
        {
          ...filter,

          isRead: !isRead,
        },
        {
          $set: {
            isRead,

            readAt:
              isRead
                ? new Date()
                : null,
          },
        },
        {
          runValidators: true,
        }
      );

    let matchedCount =
      result.matchedCount;

    // Repeating the same status update
    // is treated as a successful no-op.

    if (matchedCount === 0) {

      const exists =
        await Notification.exists(
          filter
        );

      if (!exists) {
        throw new NotificationServiceError(
          "Notification not found.",
          404
        );
      }

      matchedCount = 1;
    }

    return {
      matchedCount,

      modifiedCount:
        result.modifiedCount,

      unreadCount:
        await countUnread(ownerId),
    };
  },

  // ========================================
  // MARK ALL NOTIFICATIONS AS READ
  // ========================================

  async markAllAsRead(
    ownerId: string
  ): Promise<NotificationUpdateResponse> {

    const result =
      await Notification.updateMany(
        {
          ...createOwnerFilter(ownerId),

          isRead: false,
        },
        {
          $set: {
            isRead: true,

            readAt: new Date(),
          },
        },
        {
          runValidators: true,
        }
      );

    return {
      matchedCount:
        result.matchedCount,

      modifiedCount:
        result.modifiedCount,

      unreadCount:
        await countUnread(ownerId),
    };
  },

  // ========================================
  // DELETE INDIVIDUAL NOTIFICATION
  // ========================================

  async remove(
    ownerId: string,
    notificationId: string
  ): Promise<NotificationDeleteResponse> {

    const result =
      await Notification.deleteOne({
        ...createOwnerFilter(ownerId),

        _id: validateObjectId(
          notificationId,
          "notification ID"
        ),
      });

    if (result.deletedCount === 0) {
      throw new NotificationServiceError(
        "Notification not found.",
        404
      );
    }

    return {
      deletedCount:
        result.deletedCount,

      unreadCount:
        await countUnread(ownerId),
    };
  },

  // ========================================
  // CLEAR READ NOTIFICATIONS
  // ========================================

  async clearRead(
    ownerId: string
  ): Promise<NotificationDeleteResponse> {

    const result =
      await Notification.deleteMany({
        ...createOwnerFilter(ownerId),

        isRead: true,
      });

    return {
      deletedCount:
        result.deletedCount,

      unreadCount:
        await countUnread(ownerId),
    };
  },
};

export default notificationService;