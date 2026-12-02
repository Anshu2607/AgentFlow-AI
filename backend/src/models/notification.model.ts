import mongoose, {
  Schema,
  type Document,
  type Types,
} from "mongoose";

import {
  NotificationEventType,
  NotificationSeverity,
  NotificationSource,
  NotificationChannel,
  NOTIFICATION_LIMITS,
} from "../types/notification.types.js";

import type {
  NotificationMetadata,
} from "../types/notification.types.js";

// ==========================================
// NOTIFICATION DOCUMENT INTERFACE
// ==========================================

export interface INotification extends Document {
  ownerId: Types.ObjectId;

  eventType: NotificationEventType;

  severity: NotificationSeverity;

  source: NotificationSource;

  channel: NotificationChannel;

  title: string;

  message: string;

  metadata: NotificationMetadata;

  deduplicationKey: string;

  isRead: boolean;

  readAt: Date | null;

  expiresAt: Date;

  createdAt: Date;

  updatedAt: Date;
}

// ==========================================
// RETENTION CONFIGURATION
// ==========================================

const NOTIFICATION_RETENTION_MS =
  NOTIFICATION_LIMITS.RETENTION_DAYS *
  24 *
  60 *
  60 *
  1000;

// ==========================================
// NOTIFICATION METADATA SCHEMA
// ==========================================

const notificationMetadataSchema =
  new Schema<NotificationMetadata>(
    {
      workflowId: {
        type: String,
        trim: true,
        maxlength: 100,
      },

      workflowName: {
        type: String,
        trim: true,
        maxlength: 150,
      },

      executionId: {
        type: String,
        trim: true,
        maxlength: 100,
      },

      nodeId: {
        type: String,
        trim: true,
        maxlength: 200,
      },

      nodeLabel: {
        type: String,
        trim: true,
        maxlength: 150,
      },

      webhookId: {
        type: String,
        trim: true,
        maxlength: 100,
      },

      scheduleId: {
        type: String,
        trim: true,
        maxlength: 100,
      },

      retryCount: {
        type: Number,
        min: 0,
        validate: Number.isSafeInteger,
      },

      recoveredNodes: {
        type: Number,
        min: 0,
        validate: Number.isSafeInteger,
      },

      exhaustedNodes: {
        type: Number,
        min: 0,
        validate: Number.isSafeInteger,
      },

      durationMs: {
        type: Number,
        min: 0,
        validate: Number.isFinite,
      },

      errorCode: {
        type: String,
        trim: true,
        maxlength: 100,
      },

      errorCategory: {
        type: String,
        trim: true,
        maxlength: 100,
      },
    },
    {
      _id: false,
      strict: "throw",
    }
  );

// ==========================================
// NOTIFICATION SCHEMA
// ==========================================

const notificationSchema =
  new Schema<INotification>(
    {
      // ====================================
      // NOTIFICATION OWNERSHIP
      // ====================================

      ownerId: {
        type: Schema.Types.ObjectId,
        ref: "User",
        required: true,
        immutable: true,
      },

      // ====================================
      // EVENT CLASSIFICATION
      // ====================================

      eventType: {
        type: String,
        enum: Object.values(
          NotificationEventType
        ),
        required: true,
        immutable: true,
      },

      severity: {
        type: String,
        enum: Object.values(
          NotificationSeverity
        ),
        required: true,
        immutable: true,
      },

      source: {
        type: String,
        enum: Object.values(
          NotificationSource
        ),
        required: true,
        immutable: true,
      },

      channel: {
        type: String,
        enum: Object.values(
          NotificationChannel
        ),
        default:
          NotificationChannel.IN_APP,
        required: true,
        immutable: true,
      },

      // ====================================
      // NOTIFICATION CONTENT
      // ====================================

      title: {
        type: String,
        required: true,
        trim: true,
        minlength: 1,
        maxlength:
          NOTIFICATION_LIMITS.MAX_TITLE_LENGTH,
      },

      message: {
        type: String,
        required: true,
        trim: true,
        minlength: 1,
        maxlength:
          NOTIFICATION_LIMITS.MAX_MESSAGE_LENGTH,
      },

      // ====================================
      // EVENT METADATA
      // ====================================

      metadata: {
        type: notificationMetadataSchema,
        default: () => ({}),
      },

      // ====================================
      // DUPLICATE PREVENTION
      // ====================================

      deduplicationKey: {
        type: String,
        required: true,
        trim: true,
        minlength: 1,
        maxlength:
          NOTIFICATION_LIMITS
            .MAX_DEDUPLICATION_KEY_LENGTH,
        immutable: true,
        select: false,
      },

      // ====================================
      // READ STATUS
      // ====================================

      isRead: {
        type: Boolean,
        default: false,
        required: true,
      },

      readAt: {
        type: Date,
        default: null,
      },

      // ====================================
      // AUTOMATIC EXPIRATION
      // ====================================

      expiresAt: {
        type: Date,
        required: true,
        immutable: true,

        default: () =>
          new Date(
            Date.now() +
              NOTIFICATION_RETENTION_MS
          ),
      },
    },
    {
      timestamps: true,

      collection: "notifications",

      strict: "throw",

      minimize: false,

      toJSON: {
        transform: (_document, result) => {
          Reflect.deleteProperty(
            result,
            "__v"
          );

          Reflect.deleteProperty(
            result,
            "deduplicationKey"
          );

          Reflect.deleteProperty(
            result,
            "ownerId"
          );

          Reflect.deleteProperty(
            result,
            "expiresAt"
          );

          return result;
        },
      },
    }
  );

// ==========================================
// INDEX 1 — USER NOTIFICATION HISTORY
// ==========================================

notificationSchema.index(
  {
    ownerId: 1,
    createdAt: -1,
    _id: -1,
  },
  {
    name: "notification_owner_history",
  }
);

// ==========================================
// INDEX 2 — UNREAD NOTIFICATIONS
// ==========================================

notificationSchema.index(
  {
    ownerId: 1,
    isRead: 1,
    createdAt: -1,
    _id: -1,
  },
  {
    name: "notification_owner_read_status",
  }
);

// ==========================================
// INDEX 3 — EVENT TYPE FILTERING
// ==========================================

notificationSchema.index(
  {
    ownerId: 1,
    eventType: 1,
    createdAt: -1,
    _id: -1,
  },
  {
    name: "notification_owner_event",
  }
);

// ==========================================
// INDEX 4 — SEVERITY FILTERING
// ==========================================

notificationSchema.index(
  {
    ownerId: 1,
    severity: 1,
    createdAt: -1,
    _id: -1,
  },
  {
    name: "notification_owner_severity",
  }
);

// ==========================================
// INDEX 5 — SOURCE FILTERING
// ==========================================

notificationSchema.index(
  {
    ownerId: 1,
    source: 1,
    createdAt: -1,
    _id: -1,
  },
  {
    name: "notification_owner_source",
  }
);

// ==========================================
// INDEX 6 — UNIQUE EVENT DEDUPLICATION
// ==========================================

notificationSchema.index(
  {
    ownerId: 1,
    deduplicationKey: 1,
  },
  {
    unique: true,

    name: "notification_unique_event",
  }
);

// ==========================================
// INDEX 7 — TTL AUTOMATIC CLEANUP
// ==========================================

notificationSchema.index(
  {
    expiresAt: 1,
  },
  {
    expireAfterSeconds: 0,

    name: "notification_expiration",
  }
);

// ==========================================
// CREATE MONGOOSE MODEL
// ==========================================

const Notification =
  mongoose.model<INotification>(
    "Notification",
    notificationSchema
  );

export default Notification;