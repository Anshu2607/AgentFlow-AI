import { Types } from "mongoose";

import Credential, {
  type ICredential,
} from "../models/credential.model.js";

import {
  encryptCredential,
  decryptCredential,
} from "../integrations/security/credential-encryption.js";

import {
  createCredentialSchema,
  updateCredentialSchema,
  listCredentialQuerySchema,
  validateCredentialData,
  credentialIdSchema,
} from "../integrations/validators/credential.validator.js";

import type {
  CredentialType,
} from "../integrations/core/integration.types.js";

import { AppError } from "../middleware/error.middleware.js";

// Public credential representation.
// Never include encrypted or decrypted secrets.

export interface CredentialMetadata {
  _id: string;
  ownerId: string;
  name: string;
  description: string;
  type: CredentialType;
  isActive: boolean;
  lastUsedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

// Internal execution representation.
// Must never be returned by public controllers.

export interface ResolvedCredential {
  id: string;
  type: CredentialType;
  data: Record<string, unknown>;
}

// Validate MongoDB identifiers.

const validateObjectId = (
  value: string,
  field: string
): void => {
  if (!credentialIdSchema.safeParse(value).success) {
    throw new AppError(400, `Invalid ${field}.`);
  }
};

// Bind encryption to credential identity,
// owner identity and credential type.

const createEncryptionContext = (
  credentialId: string,
  ownerId: string,
  type: CredentialType
): string => {
  return [
    "agentflow",
    "credential",
    "v1",
    credentialId.toLowerCase(),
    ownerId.toLowerCase(),
    type,
  ].join(":");
};

// Explicitly expose safe metadata only.

const toMetadata = (
  credential: ICredential
): CredentialMetadata => {
  return {
    _id: String(credential._id),
    ownerId: String(credential.ownerId),
    name: credential.name,
    description: credential.description,
    type: credential.type,
    isActive: credential.isActive,
    lastUsedAt: credential.lastUsedAt,
    createdAt: credential.createdAt,
    updatedAt: credential.updatedAt,
  };
};

// Prevent regular expression injection in search.

const escapeRegex = (value: string): string => {
  return value.replace(
    /[.*+?^${}()|[\]\\]/g,
    "\\$&"
  );
};

// Detect duplicate MongoDB records.

const isDuplicateKeyError = (
  error: unknown
): boolean => {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    error.code === 11000
  );
};

class CredentialService {

  // Create encrypted credential.

  async create(
    ownerId: string,
    input: unknown
  ): Promise<CredentialMetadata> {
    validateObjectId(ownerId, "owner ID");

    const parsed =
      createCredentialSchema.safeParse(input);

    if (!parsed.success) {
      throw new AppError(
        400,
        "Invalid credential configuration."
      );
    }

    const data = parsed.data;

    const credentialId = new Types.ObjectId();

    const context = createEncryptionContext(
      credentialId.toString(),
      ownerId,
      data.type
    );

    const encryptedData = encryptCredential(
      data.data,
      context
    );

    try {
      const credential = await Credential.create({
        _id: credentialId,
        ownerId: new Types.ObjectId(ownerId),
        name: data.name,
        description: data.description,
        type: data.type,
        encryptedData,
        isActive: true,
        lastUsedAt: null,
      });

      return toMetadata(credential);

    } catch (error) {
      if (isDuplicateKeyError(error)) {
        throw new AppError(
          409,
          "A credential with this name already exists."
        );
      }

      throw error;
    }
  }

  // Retrieve all credentials belonging to a user.

  async getAll(
    ownerId: string,
    query: unknown = {}
  ) {
    validateObjectId(ownerId, "owner ID");

    const parsed =
      listCredentialQuerySchema.safeParse(query);

    if (!parsed.success) {
      throw new AppError(
        400,
        "Invalid credential query."
      );
    }

    const {
      page,
      limit,
      search,
      type,
      isActive,
    } = parsed.data;

    const filter: Record<string, unknown> = {
      ownerId: new Types.ObjectId(ownerId),
    };

    if (type) {
      filter.type = type;
    }

    if (isActive !== undefined) {
      filter.isActive = isActive;
    }

    if (search) {
      const pattern = escapeRegex(search);

      filter.$or = [
        {
          name: {
            $regex: pattern,
            $options: "i",
          },
        },
        {
          description: {
            $regex: pattern,
            $options: "i",
          },
        },
      ];
    }

    const skip = (page - 1) * limit;

    const [credentials, total] = await Promise.all([
      Credential.find(filter)
        .sort({ createdAt: -1, _id: -1 })
        .skip(skip)
        .limit(limit)
        .exec(),

      Credential.countDocuments(filter),
    ]);

    const totalPages = Math.ceil(total / limit);

    return {
      credentials: credentials.map(toMetadata),

      pagination: {
        page,
        limit,
        total,
        totalPages,
        hasNextPage: page < totalPages,
        hasPreviousPage: page > 1,
      },
    };
  }

  // Retrieve a single owned credential.

  async getById(
    ownerId: string,
    credentialId: string
  ): Promise<CredentialMetadata> {
    validateObjectId(ownerId, "owner ID");
    validateObjectId(credentialId, "credential ID");

    const credential = await Credential.findOne({
      _id: credentialId,
      ownerId,
    });

    if (!credential) {
      throw new AppError(
        404,
        "Credential not found."
      );
    }

    return toMetadata(credential);
  }

  // Update credential metadata or replace secrets.

  async update(
    ownerId: string,
    credentialId: string,
    input: unknown
  ): Promise<CredentialMetadata> {
    validateObjectId(ownerId, "owner ID");
    validateObjectId(credentialId, "credential ID");

    const parsed =
      updateCredentialSchema.safeParse(input);

    if (!parsed.success) {
      throw new AppError(
        400,
        "Invalid credential update."
      );
    }

    const credential = await Credential.findOne({
      _id: credentialId,
      ownerId,
    });

    if (!credential) {
      throw new AppError(
        404,
        "Credential not found."
      );
    }

    const inputData = parsed.data;

    const updates: Record<string, unknown> = {};

    if (inputData.name !== undefined) {
      updates.name = inputData.name;
    }

    if (inputData.description !== undefined) {
      updates.description = inputData.description;
    }

    if (inputData.isActive !== undefined) {
      updates.isActive = inputData.isActive;
    }

    // Replace the complete secret payload.
    // Revalidate against the stored credential type.

    if (inputData.data !== undefined) {
      let validatedData: Record<string, unknown>;

      try {
        validatedData = validateCredentialData(
          credential.type,
          inputData.data
        );

      } catch {
        throw new AppError(
          400,
          "Invalid data for this credential type."
        );
      }

      const context = createEncryptionContext(
        credentialId,
        ownerId,
        credential.type
      );

      updates.encryptedData = encryptCredential(
        validatedData,
        context
      );
    }

    try {
      const updatedCredential =
        await Credential.findOneAndUpdate(
          {
            _id: credentialId,
            ownerId,
          },
          {
            $set: updates,
          },
          {
            new: true,
            runValidators: true,
          }
        );

      if (!updatedCredential) {
        throw new AppError(
          404,
          "Credential not found."
        );
      }

      return toMetadata(updatedCredential);

    } catch (error) {
      if (isDuplicateKeyError(error)) {
        throw new AppError(
          409,
          "A credential with this name already exists."
        );
      }

      throw error;
    }
  }

  // Delete an owned credential.

  async remove(
    ownerId: string,
    credentialId: string
  ): Promise<void> {
    validateObjectId(ownerId, "owner ID");
    validateObjectId(credentialId, "credential ID");

    const credential =
      await Credential.findOneAndDelete({
        _id: credentialId,
        ownerId,
      });

    if (!credential) {
      throw new AppError(
        404,
        "Credential not found."
      );
    }
  }

  // Resolve credentials for internal workflow execution.
  //
  // SECURITY:
  // Never expose this method through public REST APIs.
  // Never log or persist its returned data.

  async resolveForExecution(
    ownerId: string,
    credentialId: string,
    allowedTypes: CredentialType[]
  ): Promise<ResolvedCredential> {
    validateObjectId(ownerId, "owner ID");
    validateObjectId(credentialId, "credential ID");

    if (allowedTypes.length === 0) {
      throw new AppError(
        400,
        "No supported credential types specified."
      );
    }

    const credential = await Credential.findOne({
      _id: credentialId,
      ownerId,
      isActive: true,
      type: {
        $in: allowedTypes,
      },
    }).select("+encryptedData");

    if (!credential) {
      throw new AppError(
        404,
        "An active compatible credential was not found."
      );
    }

    if (!credential.encryptedData) {
      throw new AppError(
        500,
        "Credential data is unavailable."
      );
    }

    const context = createEncryptionContext(
      credentialId,
      ownerId,
      credential.type
    );

    let validatedData: Record<string, unknown>;

    try {
      const decryptedData = decryptCredential(
        credential.encryptedData,
        context
      );

      validatedData = validateCredentialData(
        credential.type,
        decryptedData
      );

    } catch {
      throw new AppError(
        500,
        "Unable to resolve credential securely."
      );
    }

    return {
      id: String(credential._id),
      type: credential.type,
      data: validatedData,
    };
  }

  // Record successful credential usage.

  async markUsed(
    ownerId: string,
    credentialId: string
  ): Promise<void> {
    validateObjectId(ownerId, "owner ID");
    validateObjectId(credentialId, "credential ID");

    await Credential.updateOne(
      {
        _id: credentialId,
        ownerId,
      },
      {
        $max: {
          lastUsedAt: new Date(),
        },
      }
    );
  }
}

export const credentialService =
  new CredentialService();
