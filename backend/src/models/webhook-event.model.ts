import mongoose, {
  Schema,
  type Document,
  type Types,
} from "mongoose";

export enum WebhookEventStatus {
  RECEIVED = "received",
  PROCESSING = "processing",
  COMPLETED = "completed",
  FAILED = "failed",
}

export interface IWebhookEvent extends Document {

  webhookId: Types.ObjectId;

  workflowId: Types.ObjectId;

  ownerId: Types.ObjectId;

  eventId: string;

  status: WebhookEventStatus;

  executionId?: Types.ObjectId;

  receivedAt: Date;

  completedAt?: Date;

  expiresAt: Date;

  createdAt: Date;

  updatedAt: Date;
}

const webhookEventSchema =
  new Schema<IWebhookEvent>(
    {

      webhookId: {
        type: Schema.Types.ObjectId,
        ref: "Webhook",
        required: true,
        immutable: true,
      },

      workflowId: {
        type: Schema.Types.ObjectId,
        ref: "Workflow",
        required: true,
        immutable: true,
      },

      ownerId: {
        type: Schema.Types.ObjectId,
        ref: "User",
        required: true,
        immutable: true,
      },

      eventId: {
        type: String,
        required: true,
        immutable: true,
        maxlength: 128,
        match: /^[a-zA-Z0-9_-]{1,128}$/,
      },

      status: {
        type: String,
        enum: Object.values(
          WebhookEventStatus
        ),
        default: WebhookEventStatus.RECEIVED,
        required: true,
      },

      executionId: {
        type: Schema.Types.ObjectId,
        ref: "Execution",
      },

      receivedAt: {
        type: Date,
        default: Date.now,
        required: true,
        immutable: true,
      },

      completedAt: {
        type: Date,
      },

      expiresAt: {
        type: Date,
        required: true,
      },

    },

    {
      timestamps: true,

      versionKey: false,
    }
  );

// Prevent duplicate events for the same webhook.

webhookEventSchema.index(
  {
    webhookId: 1,
    eventId: 1,
  },
  {
    unique: true,
  }
);

// Automatically remove expired event records.

webhookEventSchema.index(
  {
    expiresAt: 1,
  },
  {
    expireAfterSeconds: 0,
  }
);

// Efficient workflow event history queries.

webhookEventSchema.index({
  workflowId: 1,
  receivedAt: -1,
});

// Efficient owner-specific event queries.

webhookEventSchema.index({
  ownerId: 1,
  receivedAt: -1,
});

const WebhookEvent =
  mongoose.model<IWebhookEvent>(
    "WebhookEvent",
    webhookEventSchema
  );

export default WebhookEvent;