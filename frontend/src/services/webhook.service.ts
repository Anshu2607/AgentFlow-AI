import api from "./api";

import type {
  Webhook,
  CreateWebhookInput,
  UpdateWebhookInput,
  WebhookQueryParams,
  WebhookListResponse,
  WebhookSecretResponse,
  WebhookApiResponse,
} from "../types/webhook.types";

export const webhookService = {

  // Create a new webhook endpoint.

  async create(
    input: CreateWebhookInput
  ): Promise<WebhookSecretResponse> {

    const response = await api.post<
      WebhookApiResponse<WebhookSecretResponse>
    >(
      "/webhooks",
      input
    );

    return response.data.data;
  },

  // Retrieve all registered webhooks.

  async getAll(
    params: WebhookQueryParams = {}
  ): Promise<WebhookListResponse> {

    const response = await api.get<
      WebhookApiResponse<WebhookListResponse>
    >(
      "/webhooks",
      {
        params,
      }
    );

    return response.data.data;
  },

  // Retrieve a specific webhook.

  async getById(
    webhookId: string
  ): Promise<Webhook> {

    const response = await api.get<
      WebhookApiResponse<Webhook>
    >(
      `/webhooks/${encodeURIComponent(webhookId)}`
    );

    return response.data.data;
  },

  // Retrieve webhook associated with a workflow.

  async getByWorkflowId(
    workflowId: string
  ): Promise<Webhook | null> {

    const response = await this.getAll({

      workflowId,

      page: 1,

      limit: 1,
    });

    return response.webhooks[0] ?? null;
  },

  // Update webhook information.

  async update(
    webhookId: string,
    input: UpdateWebhookInput
  ): Promise<Webhook> {

    const response = await api.patch<
      WebhookApiResponse<Webhook>
    >(
      `/webhooks/${encodeURIComponent(webhookId)}`,
      input
    );

    return response.data.data;
  },

  // Enable webhook endpoint.

  async activate(
    webhookId: string
  ): Promise<Webhook> {

    return this.update(
      webhookId,
      {
        isActive: true,
      }
    );
  },

  // Disable webhook endpoint.

  async deactivate(
    webhookId: string
  ): Promise<Webhook> {

    return this.update(
      webhookId,
      {
        isActive: false,
      }
    );
  },

  // Generate a new webhook secret.
  // The previous secret becomes invalid.

  async rotateSecret(
    webhookId: string
  ): Promise<WebhookSecretResponse> {

    const response = await api.post<
      WebhookApiResponse<WebhookSecretResponse>
    >(
      `/webhooks/${encodeURIComponent(webhookId)}/rotate-secret`
    );

    return response.data.data;
  },

  // Permanently delete a webhook endpoint.

  async remove(
    webhookId: string
  ): Promise<void> {

    await api.delete(
      `/webhooks/${encodeURIComponent(webhookId)}`
    );
  },

  // Construct the public webhook endpoint URL.

  getEndpointUrl(
    webhook: Webhook
  ): string {

    const baseUrl =
      api.defaults.baseURL ??
      "http://localhost:5000/api";

    const resolvedBase = new URL(
      baseUrl,
      window.location.origin
    );

    const endpointId = webhook.endpointId;

    if (!/^[a-f0-9]{64}$/.test(endpointId)) {

      throw new Error(
        "Invalid webhook endpoint identifier."
      );
    }

    const apiPath = resolvedBase.pathname
      .replace(/\/+$/, "");

    resolvedBase.pathname =
      `${apiPath}/webhooks/receive/${endpointId}`;

    resolvedBase.search = "";

    resolvedBase.hash = "";

    return resolvedBase.toString();
  },
};