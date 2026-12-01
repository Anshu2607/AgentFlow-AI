import {
  credentialService,
} from "../../../services/credential.service.js";

import {
  IntegrationError,
} from "../../core/integration-error.js";

import type {
  CredentialType,
} from "../../core/integration.types.js";

export interface HttpAuthenticationResult {
  headers: Record<string, string>;
  credentialId?: string;
}

const SUPPORTED_CREDENTIAL_TYPES: CredentialType[] = [
  "api_key",
  "bearer_token",
  "basic_auth",
];

const BLOCKED_HEADERS = new Set([
  "host",
  "content-length",
  "transfer-encoding",
  "connection",
  "proxy-authorization",
  "proxy-connection",
  "upgrade",
  "te",
  "trailer",
  "cookie",
  "set-cookie",
  "accept-encoding",
  "forwarded",
]);

// Create standardized authentication errors.

const createAuthError = (
  code: string,
  message: string
): IntegrationError => {
  return new IntegrationError({
    provider: "http",
    code,
    message,
    retryable: false,
  });
};

// Safely retrieve a credential field.

const getRequiredString = (
  data: Record<string, unknown>,
  field: string
): string => {
  const value = data[field];

  if (
    typeof value !== "string" ||
    value.length === 0
  ) {
    throw createAuthError(
      "INVALID_CREDENTIAL_DATA",
      "Required credential information is missing."
    );
  }

  return value;
};

// Validate outgoing header names.

const validateHeaderName = (
  name: string
): void => {
  const normalized = name.toLowerCase();

  if (
    !/^[!#$%&'*+\-.^_`|~0-9A-Za-z]+$/.test(name) ||
    BLOCKED_HEADERS.has(normalized) ||
    normalized.startsWith("x-forwarded-")
  ) {
    throw createAuthError(
      "INVALID_AUTH_HEADER",
      "The authentication header is not allowed."
    );
  }
};

// Validate authentication header values.

const validateHeaderValue = (
  value: string
): void => {
  if (
    value.length > 16384 ||
    /[\x00-\x1F\x7F]/.test(value)
  ) {
    throw createAuthError(
      "INVALID_AUTH_VALUE",
      "Invalid authentication header value."
    );
  }
};

// Add a header without allowing conflicts.

const setAuthenticationHeader = (
  headers: Record<string, string>,
  name: string,
  value: string
): void => {
  validateHeaderName(name);
  validateHeaderValue(value);

  const normalized = name.toLowerCase();

  const existingHeader = Object.keys(headers).find(
    (header) =>
      header.toLowerCase() === normalized
  );

  if (existingHeader !== undefined) {
    throw createAuthError(
      "AUTH_HEADER_CONFLICT",
      "A request header conflicts with the selected credential."
    );
  }

  headers[normalized] = value;
};

// Resolve and inject HTTP authentication.

export const prepareHttpAuthentication = async (
  ownerId: string,
  requestHeaders: Record<string, string>,
  credentialId?: string
): Promise<HttpAuthenticationResult> => {
  const headers: Record<string, string> =
    Object.create(null);

  // Copy and normalize request headers.

  for (const [name, value] of Object.entries(
    requestHeaders
  )) {
    validateHeaderName(name);
    validateHeaderValue(value);

    const normalized = name.toLowerCase();

    if (
      normalized === "authorization" ||
      normalized === "x-api-key"
    ) {
      throw createAuthError(
        "DIRECT_AUTH_HEADER_BLOCKED",
        "Use a stored credential for request authentication."
      );
    }

    if (
      Object.prototype.hasOwnProperty.call(
        headers,
        normalized
      )
    ) {
      throw createAuthError(
        "DUPLICATE_HEADER",
        "Duplicate request headers are not allowed."
      );
    }

    headers[normalized] = value;
  }

  // Public API request without credentials.

  if (credentialId === undefined) {
    return { headers };
  }

  if (!credentialId.trim()) {
    throw createAuthError(
      "INVALID_CREDENTIAL_ID",
      "Invalid credential reference."
    );
  }

  // Resolve an active, owned and compatible credential.

  let credential: Awaited<
    ReturnType<
      typeof credentialService.resolveForExecution
    >
  >;

  try {
    credential =
      await credentialService.resolveForExecution(
        ownerId,
        credentialId,
        SUPPORTED_CREDENTIAL_TYPES
      );

  } catch {
    throw createAuthError(
      "CREDENTIAL_UNAVAILABLE",
      "An active compatible credential could not be resolved."
    );
  }

  // Inject the appropriate authentication header.

  switch (credential.type) {
    case "api_key": {
      const apiKey = getRequiredString(
        credential.data,
        "apiKey"
      );

      const headerName =
        typeof credential.data.headerName === "string"
          ? credential.data.headerName
          : "X-API-Key";

      setAuthenticationHeader(
        headers,
        headerName,
        apiKey
      );

      break;
    }

    case "bearer_token": {
      const token = getRequiredString(
        credential.data,
        "token"
      );

      setAuthenticationHeader(
        headers,
        "Authorization",
        `Bearer ${token}`
      );

      break;
    }

    case "basic_auth": {
      const username = getRequiredString(
        credential.data,
        "username"
      );

      const password = getRequiredString(
        credential.data,
        "password"
      );

      const encoded = Buffer.from(
        `${username}:${password}`,
        "utf8"
      ).toString("base64");

      setAuthenticationHeader(
        headers,
        "Authorization",
        `Basic ${encoded}`
      );

      break;
    }

    default:
      throw createAuthError(
        "UNSUPPORTED_CREDENTIAL_TYPE",
        "This credential type is not supported by HTTP requests."
      );
  }

  return {
    headers,
    credentialId: credential.id,
  };
};