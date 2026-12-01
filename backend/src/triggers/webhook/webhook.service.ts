import { Types } from "mongoose";

import Webhook, {
  type IWebhook,
} from "../../models/webhook.model.js";

import Workflow from "../../models/workflow.model.js";

import {
  encryptCredential,
} from "../../integrations/security/credential-encryption.js";

import {
  generateWebhookEndpointId,
  generateWebhookSecret,
  hashWebhookSecret,
} from "./webhook-security.js";

import {
  createWebhookSchema,
  updateWebhookSchema,
  webhookIdSchema,
  webhookListQuerySchema,
  webhookTriggerConfigSchema,
  type WebhookAuthentication,
} from "./webhook.validator.js";

// Standardized webhook management errors.

export class WebhookServiceError extends Error {

  constructor(
    public readonly statusCode: number,
    message: string
  ) {
    super(message);
    this.name = "WebhookServiceError";
  }
}

// Build encryption context for HMAC secrets.

export const buildWebhookSecretContext = (
  webhookId: string,
  ownerId: string
): string => {

  return [
    "agentflow",
    "webhook",
    "v1",
    webhookId.toLowerCase(),
    ownerId.toLowerCase(),
  ].join(":");
};

// Return public webhook metadata only.

const sanitizeWebhook = (
  webhook: IWebhook
) => {

  return {
    _id: String(webhook._id),

    ownerId: String(webhook.ownerId),

    workflowId: String(webhook.workflowId),

    name: webhook.name,

    description: webhook.description,

    endpointId: webhook.endpointId,

    endpointPath:
      `/api/webhooks/receive/${webhook.endpointId}`,

    authentication:
      webhook.authentication,

    isActive:
      webhook.isActive,

    requestCount:
      webhook.requestCount,

    lastTriggeredAt:
      webhook.lastTriggeredAt,

    createdAt:
      webhook.createdAt,

    updatedAt:
      webhook.updatedAt,
  };
};

// Check MongoDB duplicate key errors.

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

// Prepare webhook secret storage.

const prepareSecretStorage = (
  webhookId: string,
  ownerId: string,
  authentication: WebhookAuthentication,
  secret: string
) => {

  if (authentication === "secret_token") {

    return {
      secretHash:
        hashWebhookSecret(secret),
    };
  }

  return {
    encryptedSecret:
      encryptCredential(
        { secret },
        buildWebhookSecretContext(
          webhookId,
          ownerId
        )
      ),
  };
};

class WebhookService {

  // Validate webhook ID.

  private validateId(
    webhookId: string
  ): void {

    if (
      !webhookIdSchema.safeParse(
        webhookId
      ).success
    ) {
      throw new WebhookServiceError(
        400,
        "Invalid webhook ID."
      );
    }
  }

  // Retrieve an owned webhook.

  private async findOwnedWebhook(
    ownerId: string,
    webhookId: string
  ): Promise<IWebhook> {

    this.validateId(webhookId);

    const webhook =
      await Webhook.findOne({
        _id: webhookId,
        ownerId,
      });

    if (!webhook) {
      throw new WebhookServiceError(
        404,
        "Webhook not found."
      );
    }

    return webhook;
  }

  // Verify workflow ownership and trigger configuration.

  private async validateWorkflow(
    ownerId: string,
    workflowId: string,
    authentication: WebhookAuthentication,
    requireActive = false
  ): Promise<void> {

    const workflow =
      await Workflow.findOne({
        _id: workflowId,
        ownerId,
      });

    if (!workflow) {
      throw new WebhookServiceError(
        404,
        "Workflow not found."
      );
    }

    if (workflow.status === "archived") {

      throw new WebhookServiceError(
        400,
        "Archived workflows cannot use webhooks."
      );
    }

    const triggerNodes =
      workflow.nodes.filter(
        (node) =>
          String(node.type).endsWith("_trigger")
      );

    if (
      triggerNodes.length !== 1 ||
      String(triggerNodes[0]?.type) !==
        "webhook_trigger"
    ) {

      throw new WebhookServiceError(
        400,
        "Workflow must contain exactly one Webhook Trigger node."
      );
    }

    const triggerConfig =
      webhookTriggerConfigSchema.safeParse(
        triggerNodes[0].config
      );

    if (!triggerConfig.success) {

      throw new WebhookServiceError(
        400,
        "Invalid Webhook Trigger configuration."
      );
    }

    if (
      triggerConfig.data.authentication !==
      authentication
    ) {

      throw new WebhookServiceError(
        400,
        "Webhook authentication must match the trigger configuration."
      );
    }

    if (
      requireActive &&
      workflow.status !== "active"
    ) {

      throw new WebhookServiceError(
        400,
        "Activate the workflow before enabling its webhook."
      );
    }
  }

  // Create a webhook.

  async create(
    ownerId: string,
    input: unknown
  ) {

    const parsed =
      createWebhookSchema.safeParse(input);

    if (!parsed.success) {

      throw new WebhookServiceError(
        400,
        "Invalid webhook configuration."
      );
    }

    const data = parsed.data;

    await this.validateWorkflow(
      ownerId,
      data.workflowId,
      data.authentication
    );

    const existing =
      await Webhook.exists({
        workflowId: data.workflowId,
      });

    if (existing) {

      throw new WebhookServiceError(
        409,
        "A webhook already exists for this workflow."
      );
    }

    const webhookId =
      new Types.ObjectId();

    const endpointId =
      generateWebhookEndpointId();

    const secret =
      generateWebhookSecret();

    const secretStorage =
      prepareSecretStorage(
        webhookId.toString(),
        ownerId,
        data.authentication,
        secret
      );

    try {

      const webhook =
        await Webhook.create({

          _id: webhookId,

          ownerId,

          workflowId:
            data.workflowId,

          name:
            data.name,

          description:
            data.description,

          authentication:
            data.authentication,

          endpointId,

          ...secretStorage,

          isActive: false,

          requestCount: 0,
        });

      return {
        webhook:
          sanitizeWebhook(webhook),

        // Returned only during creation.
        secret,
      };

    } catch (error) {

      if (isDuplicateKeyError(error)) {

        throw new WebhookServiceError(
          409,
          "A webhook already exists or its endpoint conflicts."
        );
      }

      throw error;
    }
  }

  // List owned webhooks.

  async getAll(
    ownerId: string,
    input: unknown
  ) {

    const parsed =
      webhookListQuerySchema.safeParse(
        input
      );

    if (!parsed.success) {

      throw new WebhookServiceError(
        400,
        "Invalid webhook query parameters."
      );
    }

    const query = parsed.data;

    const filter: {
      ownerId: string;
      workflowId?: string;
      isActive?: boolean;
    } = {
      ownerId,
    };

    if (query.workflowId) {
      filter.workflowId =
        query.workflowId;
    }

    if (query.isActive !== undefined) {
      filter.isActive =
        query.isActive;
    }

    const skip =
      (query.page - 1) *
      query.limit;

    const [webhooks, total] =
      await Promise.all([

        Webhook.find(filter)
          .sort({ createdAt: -1 })
          .skip(skip)
          .limit(query.limit),

        Webhook.countDocuments(filter),
      ]);

    const totalPages =
      Math.ceil(total / query.limit);

    return {

      webhooks:
        webhooks.map(sanitizeWebhook),

      pagination: {
        page: query.page,

        limit: query.limit,

        total,

        totalPages,

        hasNextPage:
          query.page < totalPages,

        hasPreviousPage:
          query.page > 1,
      },
    };
  }

  // Retrieve a webhook.

  async getById(
    ownerId: string,
    webhookId: string
  ) {

    const webhook =
      await this.findOwnedWebhook(
        ownerId,
        webhookId
      );

    return sanitizeWebhook(webhook);
  }

  // Update webhook metadata and status.

  async update(
    ownerId: string,
    webhookId: string,
    input: unknown
  ) {

    const webhook =
      await this.findOwnedWebhook(
        ownerId,
        webhookId
      );

    const parsed =
      updateWebhookSchema.safeParse(
        input
      );

    if (!parsed.success) {

      throw new WebhookServiceError(
        400,
        "Invalid webhook update."
      );
    }

    const data = parsed.data;

    if (data.isActive === true) {

      await this.validateWorkflow(
        ownerId,
        String(webhook.workflowId),
        webhook.authentication,
        true
      );
    }

    const updated =
      await Webhook.findOneAndUpdate(
        {
          _id: webhookId,
          ownerId,
        },
        {
          $set: data,
        },
        {
          new: true,
          runValidators: true,
        }
      );

    if (!updated) {

      throw new WebhookServiceError(
        404,
        "Webhook not found."
      );
    }

    return sanitizeWebhook(updated);
  }

  // Rotate webhook authentication secret.

  async rotateSecret(
    ownerId: string,
    webhookId: string
  ) {

    const webhook =
      await this.findOwnedWebhook(
        ownerId,
        webhookId
      );

    const secret =
      generateWebhookSecret();

    const secretStorage =
      prepareSecretStorage(
        webhookId,
        ownerId,
        webhook.authentication,
        secret
      );

    const updated =
      await Webhook.findOneAndUpdate(
        {
          _id: webhookId,
          ownerId,
        },
        {
          $set: secretStorage,
        },
        {
          new: true,
          runValidators: true,
        }
      );

    if (!updated) {

      throw new WebhookServiceError(
        404,
        "Webhook not found."
      );
    }

    return {

      webhook:
        sanitizeWebhook(updated),

      // Returned only during rotation.
      secret,
    };
  }

  // Delete an owned webhook.

  async remove(
    ownerId: string,
    webhookId: string
  ): Promise<void> {

    this.validateId(webhookId);

    const deleted =
      await Webhook.findOneAndDelete({
        _id: webhookId,
        ownerId,
      });

    if (!deleted) {

      throw new WebhookServiceError(
        404,
        "Webhook not found."
      );
    }
  }
}

export const webhookService =
  new WebhookService();