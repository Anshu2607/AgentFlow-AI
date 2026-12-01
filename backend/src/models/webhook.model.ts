import mongoose, {
  Schema,
  type Document,
  type Types,
} from "mongoose";

import type {
  WebhookAuthentication,
} from "../triggers/webhook/webhook.validator.js";

import type {
  EncryptedCredential,
} from "../integrations/security/credential-encryption.js";

export interface IWebhook extends Document {

  ownerId: Types.ObjectId;

  workflowId: Types.ObjectId;

  name: string;

  description: string;

  endpointId: string;

  authentication: WebhookAuthentication;

  secretHash?: string;

  encryptedSecret?: EncryptedCredential;

  isActive: boolean;

  requestCount: number;

  lastTriggeredAt?: Date;

  createdAt: Date;

  updatedAt: Date;
}

// Encrypted secret storage.

const encryptedSecretSchema = new Schema(
  {
    version: {
      type: Number,
      required: true,
    },

    ciphertext: {
      type: String,
      required: true,
    },

    iv: {
      type: String,
      required: true,
    },

    authTag: {
      type: String,
      required: true,
    },
  },
  {
    _id: false,
  }
);

// Webhook document schema.

const webhookSchema = new Schema<IWebhook>(
  {

    ownerId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      immutable: true,
    },

    workflowId: {
      type: Schema.Types.ObjectId,
      ref: "Workflow",
      required: true,
      immutable: true,
    },

    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 100,
    },

    description: {
      type: String,
      trim: true,
      maxlength: 500,
      default: "",
    },

    endpointId: {
      type: String,
      required: true,
      unique: true,
      immutable: true,
      match: /^[a-f0-9]{64}$/,
    },

    authentication: {
      type: String,
      enum: [
        "secret_token",
        "hmac_sha256",
      ],
      required: true,
      default: "secret_token",
      immutable: true,
    },

    secretHash: {
      type: String,
      select: false,
      required: function (
        this: IWebhook
      ) {
        return (
          this.authentication === "secret_token"
        );
      },
    },

    encryptedSecret: {
      type: encryptedSecretSchema,
      select: false,
      required: function (
        this: IWebhook
      ) {
        return (
          this.authentication === "hmac_sha256"
        );
      },
    },

    isActive: {
      type: Boolean,
      default: false,
    },

    requestCount: {
      type: Number,
      default: 0,
      min: 0,
    },

    lastTriggeredAt: {
      type: Date,
    },

  },

  {
    timestamps: true,
    versionKey: false,

    toJSON: {
      transform: (_document, result) => {

        const sanitized =
          result as unknown as Record<
            string,
            unknown
          >;

        delete sanitized.secretHash;
        delete sanitized.encryptedSecret;

        return result;
      },
    },

    toObject: {
      transform: (_document, result) => {

        const sanitized =
          result as unknown as Record<
            string,
            unknown
          >;

        delete sanitized.secretHash;
        delete sanitized.encryptedSecret;

        return result;
      },
    },
  }
);

// Support efficient owner-based webhook queries.

webhookSchema.index({
  ownerId: 1,
  createdAt: -1,
});

// Allow one webhook registration per workflow.

webhookSchema.index(
  {
    workflowId: 1,
  },
  {
    unique: true,
  }
);

// Support active webhook queries.

webhookSchema.index({
  ownerId: 1,
  isActive: 1,
});

const Webhook = mongoose.model<IWebhook>(
  "Webhook",
  webhookSchema
);

export default Webhook;