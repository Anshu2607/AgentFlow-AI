export type CredentialType =
  | "api_key"
  | "bearer_token"
  | "basic_auth"
  | "smtp"
  | "slack_token";

export interface Credential {
  _id: string;
  ownerId: string;
  name: string;
  description: string;
  type: CredentialType;
  isActive: boolean;
  lastUsedAt?: string | null;
  createdAt: string;
  updatedAt: string;
}

// API Key Authentication

export interface ApiKeyCredentialData {
  apiKey: string;
  headerName: string;
}

// Bearer Token Authentication

export interface BearerTokenCredentialData {
  token: string;
}

// Basic Authentication

export interface BasicAuthCredentialData {
  username: string;
  password: string;
}

// SMTP Authentication

export interface SmtpCredentialData {
  host: string;
  port: number;
  secure: boolean;
  username: string;
  password: string;
  fromEmail: string;
  fromName?: string;
}

// Slack Authentication

export interface SlackCredentialData {
  token: string;
}

export interface CredentialDataMap {
  api_key: ApiKeyCredentialData;
  bearer_token: BearerTokenCredentialData;
  basic_auth: BasicAuthCredentialData;
  smtp: SmtpCredentialData;
  slack_token: SlackCredentialData;
}

export type CredentialData =
  CredentialDataMap[CredentialType];

// Create Credential Request

export type CreateCredentialInput = {
  [T in CredentialType]: {
    name: string;
    description?: string;
    type: T;
    data: CredentialDataMap[T];
  };
}[CredentialType];

// Update Credential Request

export interface UpdateCredentialInput {
  name?: string;
  description?: string;
  isActive?: boolean;
  data?: CredentialData;
}

// Credential Filters

export interface CredentialQueryParams {
  page?: number;
  limit?: number;
  search?: string;
  type?: CredentialType;
  isActive?: boolean;
}

export interface CredentialPagination {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  hasNextPage?: boolean;
  hasPreviousPage?: boolean;
}

export interface CredentialListResponse {
  credentials: Credential[];
  pagination: CredentialPagination;
}

export interface CredentialApiResponse<T> {
  success: boolean;
  message: string;
  data: T;
}

export interface CredentialTypeDefinition {
  type: CredentialType;
  label: string;
  description: string;
  color: string;
}

export const credentialTypeDefinitions:
  CredentialTypeDefinition[] = [
    {
      type: "api_key",
      label: "API Key",
      description:
        "Authenticate external services using API keys.",
      color: "#38bdf8",
    },
    {
      type: "bearer_token",
      label: "Bearer Token",
      description:
        "Authenticate APIs using access tokens.",
      color: "#a78bfa",
    },
    {
      type: "basic_auth",
      label: "Basic Authentication",
      description:
        "Authenticate services using a username and password.",
      color: "#f59e0b",
    },
    {
      type: "smtp",
      label: "SMTP Email",
      description:
        "Send automated emails using SMTP credentials.",
      color: "#14b8a6",
    },
    {
      type: "slack_token",
      label: "Slack Bot Token",
      description:
        "Send notifications and automated messages to Slack.",
      color: "#c084fc",
    },
  ];

export const getCredentialTypeDefinition = (
  type: CredentialType
): CredentialTypeDefinition | undefined => {
  return credentialTypeDefinitions.find(
    (definition) => definition.type === type
  );
};
