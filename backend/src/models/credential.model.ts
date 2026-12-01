import mongoose, {
  Schema,
  type Document,
  type Types,
} from "mongoose";

import type {
  CredentialType,
} from "../integrations/core/integration.types.js";

import type {
  EncryptedCredential,
} from "../integrations/security/credential-encryption.js";

export interface ICredential extends Document {
  ownerId: Types.ObjectId;
  name: string;
  description: string;
  type: CredentialType;
  encryptedData: EncryptedCredential;
  isActive: boolean;
  lastUsedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

const encryptedDataSchema = new Schema<EncryptedCredential>(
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

const credentialSchema = new Schema<ICredential>(
  {
    ownerId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      immutable: true,
    },

    name: {
      type: String,
      required: true,
      trim: true,
      minlength: 1,
      maxlength: 100,
    },

    description: {
      type: String,
      trim: true,
      maxlength: 500,
      default: "",
    },

    type: {
      type: String,
      enum: [
        "api_key",
        "bearer_token",
        "basic_auth",
        "smtp",
        "slack_token",
      ],
      required: true,
      immutable: true,
    },

    encryptedData: {
      type: encryptedDataSchema,
      required: true,
      select: false,
    },

    isActive: {
      type: Boolean,
      default: true,
    },

    lastUsedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,

    toJSON: {
      transform: (_doc, ret) => {
        Reflect.deleteProperty(ret, "encryptedData");
        Reflect.deleteProperty(ret, "__v");

        return ret;
      },
    },

    toObject: {
      transform: (_doc, ret) => {
        Reflect.deleteProperty(ret, "encryptedData");
        Reflect.deleteProperty(ret, "__v");

        return ret;
      },
    },
  }
);

// Prevent duplicate credential names for the same owner.

credentialSchema.index(
  {
    ownerId: 1,
    name: 1,
  },
  {
    unique: true,
  }
);

// Optimize owner-specific credential queries.

credentialSchema.index({
  ownerId: 1,
  type: 1,
  isActive: 1,
});

credentialSchema.index({
  ownerId: 1,
  createdAt: -1,
});

const Credential = mongoose.model<ICredential>(
  "Credential",
  credentialSchema
);

export default Credential;