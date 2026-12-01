export type WebhookAuthentication =
  | "secret_token"
  | "hmac_sha256";

export interface Webhook {

  _id: string;

  ownerId: string;

  workflowId: string;

  name: string;

  description: string;

  endpointId: string;

  endpointPath: string;

  authentication: WebhookAuthentication;

  isActive: boolean;

  requestCount: number;

  lastTriggeredAt?: string | null;

  createdAt: string;

  updatedAt: string;
}

export interface CreateWebhookInput {

  workflowId: string;

  name: string;

  description?: string;

  authentication: WebhookAuthentication;
}

export interface UpdateWebhookInput {

  name?: string;

  description?: string;

  isActive?: boolean;
}

export interface WebhookQueryParams {

  page?: number;

  limit?: number;

  workflowId?: string;

  isActive?: boolean;
}

export interface WebhookPagination {

  page: number;

  limit: number;

  total: number;

  totalPages: number;

  hasNextPage: boolean;

  hasPreviousPage: boolean;
}

export interface WebhookListResponse {

  webhooks: Webhook[];

  pagination: WebhookPagination;
}

export interface WebhookSecretResponse {

  webhook: Webhook;

  secret: string;
}

export interface WebhookApiResponse<T> {

  success: boolean;

  message: string;

  data: T;
}

export interface WebhookFormState {

  name: string;

  description: string;

  workflowId: string;

  authentication: WebhookAuthentication;
}