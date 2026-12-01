import { request } from "node:https";
import { isIP } from "node:net";
import { checkServerIdentity } from "node:tls";
import { performance } from "node:perf_hooks";

import type {
  IntegrationHandler,
  IntegrationExecutionContext,
  IntegrationExecutionResult,
  IntegrationValidationResult,
} from "../../core/integration.types.js";

import {
  IntegrationError,
  normalizeIntegrationError,
} from "../../core/integration-error.js";

import {
  validateOutboundDestination,
  type ValidatedDestination,
} from "../../security/ssrf-protection.js";

import {
  httpRequestConfigSchema,
  type HttpRequestConfig,
} from "./http.validator.js";

import {
  prepareHttpAuthentication,
} from "./http-auth.js";

import {
  credentialService,
} from "../../../services/credential.service.js";

const MAX_REQUEST_BYTES = 1024 * 1024;
const MAX_RESPONSE_BYTES = 2 * 1024 * 1024;

interface RawHttpResponse {
  statusCode: number;
  contentType: string;
  body: string;
}

const createHttpError = (
  code: string,
  message: string,
  retryable = false,
  statusCode?: number
): IntegrationError => {
  return new IntegrationError({
    provider: "http",
    code,
    message,
    retryable,
    ...(statusCode !== undefined
      ? { statusCode }
      : {}),
  });
};

// Restrict destinations receiving stored credentials.

const validateCredentialOrigin = (
  destination: ValidatedDestination,
  credentialId?: string
): void => {
  if (!credentialId) return;

  const allowedOrigins = new Set(
    (process.env.HTTP_CREDENTIAL_ALLOWED_ORIGINS ?? "")
      .split(",")
      .map((value) => value.trim())
      .filter(Boolean)
  );

  if (!allowedOrigins.has(destination.url.origin)) {
    throw createHttpError(
      "CREDENTIAL_DESTINATION_BLOCKED",
      "This destination is not approved for authenticated requests."
    );
  }
};

// Check execution cancellation.

const checkCancellation = (
  signal?: AbortSignal
): void => {
  if (signal?.aborted) {
    throw createHttpError(
      "EXECUTION_ABORTED",
      "HTTP request execution was cancelled."
    );
  }
};

// Prepare the outbound request body.

const prepareRequestBody = (
  config: HttpRequestConfig,
  input: unknown
): Buffer | undefined => {
  if (config.method === "GET") {
    return undefined;
  }

  const value = config.useInputAsBody
    ? input
    : config.body;

  if (value === undefined) {
    return undefined;
  }

  let serialized: string | undefined;

  try {
    serialized = JSON.stringify(value);
  } catch {
    throw createHttpError(
      "INVALID_REQUEST_BODY",
      "Request body could not be serialized."
    );
  }

  if (serialized === undefined) {
    throw createHttpError(
      "INVALID_REQUEST_BODY",
      "Request body is not valid JSON."
    );
  }

  const body = Buffer.from(serialized, "utf8");

  if (body.length > MAX_REQUEST_BYTES) {
    throw createHttpError(
      "REQUEST_TOO_LARGE",
      "Request body exceeds the 1 MB limit."
    );
  }

  return body;
};

// Execute a pinned HTTPS request.

const executeHttpsRequest = (
  destination: ValidatedDestination,
  config: HttpRequestConfig,
  headers: Record<string, string>,
  body: Buffer | undefined,
  timeoutMs: number,
  signal?: AbortSignal
): Promise<RawHttpResponse> => {
  return new Promise((resolve, reject) => {
    checkCancellation(signal);

    let settled = false;

    let timeout:
      | ReturnType<typeof setTimeout>
      | undefined;

    const cleanup = () => {
      if (timeout !== undefined) {
        clearTimeout(timeout);
      }

      signal?.removeEventListener(
        "abort",
        handleAbort
      );
    };

    const fail = (error: IntegrationError) => {
      if (settled) return;

      settled = true;
      cleanup();
      reject(error);
    };

    const succeed = (result: RawHttpResponse) => {
      if (settled) return;

      settled = true;
      cleanup();
      resolve(result);
    };

    const requestHeaders = {
      ...headers,
      host: destination.url.host,
      "accept-encoding": "identity",
      connection: "close",
    };

    const req = request(
      {
        protocol: "https:",

        // Connect directly to the previously validated IP.
        // No second DNS resolution is required.

        hostname: destination.address,
        family: destination.family,
        port: 443,

        method: config.method,

        path:
          destination.url.pathname +
          destination.url.search,

        headers: requestHeaders,

        // Avoid reusing connections across destinations.

        agent: false,

        rejectUnauthorized: true,

        minVersion: "TLSv1.2",

        maxHeaderSize: 16 * 1024,

        // Preserve the original TLS hostname.

        servername:
          isIP(destination.hostname) === 0
            ? destination.hostname
            : "",

        checkServerIdentity: (_hostname, certificate) =>
          checkServerIdentity(
            destination.hostname,
            certificate
          ),
      },

      (response) => {
        const statusCode = response.statusCode ?? 0;

        // Do not follow redirects.

        if (statusCode >= 300 && statusCode < 400) {
          fail(
            createHttpError(
              "REDIRECT_BLOCKED",
              "HTTP redirects are not supported.",
              false,
              statusCode
            )
          );

          response.destroy();
          return;
        }

        // Reject compressed responses.
        // Prevent unexpected decompression overhead.

        const encoding =
          response.headers["content-encoding"];

        if (
          encoding &&
          encoding.toLowerCase() !== "identity"
        ) {
          fail(
            createHttpError(
              "UNSUPPORTED_CONTENT_ENCODING",
              "Compressed responses are not supported."
            )
          );

          response.destroy();
          return;
        }

        // Reject oversized responses early.

        const contentLength = Number(
          response.headers["content-length"] ?? 0
        );

        if (contentLength > MAX_RESPONSE_BYTES) {
          fail(
            createHttpError(
              "RESPONSE_TOO_LARGE",
              "Response exceeds the 2 MB limit."
            )
          );

          response.destroy();
          return;
        }

        const chunks: Buffer[] = [];
        let receivedBytes = 0;

        response.on("data", (chunk: Buffer) => {
          if (settled) return;

          const buffer = Buffer.isBuffer(chunk)
            ? chunk
            : Buffer.from(chunk);

          receivedBytes += buffer.length;

          if (receivedBytes > MAX_RESPONSE_BYTES) {
            fail(
              createHttpError(
                "RESPONSE_TOO_LARGE",
                "Response exceeds the 2 MB limit."
              )
            );

            response.destroy();
            return;
          }

          chunks.push(buffer);
        });

        response.on("end", () => {
          succeed({
            statusCode,

            contentType:
              response.headers["content-type"] ?? "",

            body: Buffer.concat(chunks).toString("utf8"),
          });
        });

        response.on("aborted", () => {
          fail(
            createHttpError(
              "RESPONSE_ABORTED",
              "External API response was interrupted."
            )
          );
        });

        response.on("error", () => {
          fail(
            createHttpError(
              "RESPONSE_ERROR",
              "Unable to read external API response."
            )
          );
        });

        response.on("close", () => {
          if (!response.complete) {
            fail(
              createHttpError(
                "RESPONSE_INCOMPLETE",
                "External API response was incomplete."
              )
            );
          }
        });
      }
    );

    function handleAbort() {
      fail(
        createHttpError(
          "EXECUTION_ABORTED",
          "HTTP request execution was cancelled."
        )
      );

      req.destroy();
    }

    // Enforce a total network request deadline.

    timeout = setTimeout(() => {
      fail(
        createHttpError(
          "REQUEST_TIMEOUT",
          "External HTTP request timed out."
        )
      );

      req.destroy();
    }, timeoutMs);

    signal?.addEventListener(
      "abort",
      handleAbort,
      { once: true }
    );

    req.on("error", () => {
      fail(
        createHttpError(
          "NETWORK_ERROR",
          "Unable to connect securely to the external API."
        )
      );
    });

    if (signal?.aborted) {
      handleAbort();
      return;
    }

    req.end(body);
  });
};

// Parse an external API response.

const parseResponseBody = (
  response: RawHttpResponse,
  config: HttpRequestConfig
): unknown => {
  if (!response.body.trim()) {
    return null;
  }

  if (config.responseType === "text") {
    return response.body;
  }

  try {
    return JSON.parse(response.body);
  } catch {
    throw createHttpError(
      "INVALID_JSON_RESPONSE",
      "External API returned invalid JSON.",
      false,
      response.statusCode
    );
  }
};

// HTTP integration provider.

class HttpIntegrationProvider
  implements IntegrationHandler {

  readonly definition: IntegrationHandler["definition"] = {
    provider: "http",
    name: "HTTP Request",

    description:
      "Execute secure HTTPS requests against external REST APIs.",

    category: "network",

    requiresCredential: false,

    supportedCredentialTypes: [
      "api_key",
      "bearer_token",
      "basic_auth",
    ],

    supportedOperations: [
      "GET",
      "POST",
      "PUT",
      "PATCH",
      "DELETE",
    ],

    enabled: true,
  };

  // Validate HTTP node configuration.

  validate(
    config: Record<string, unknown>
  ): IntegrationValidationResult {
    const result =
      httpRequestConfigSchema.safeParse(config);

    if (!result.success) {
      return {
        valid: false,

        errors: result.error.issues.map(
          (issue) =>
            `${issue.path.join(".") || "config"}: ${issue.message}`
        ),

        warnings: [],
      };
    }

    const warnings: string[] = [];

    if (
      result.data.method === "POST" ||
      result.data.method === "PATCH" ||
      result.data.method === "DELETE"
    ) {
      warnings.push(
        "This request may modify external data."
      );
    }

    return {
      valid: true,
      errors: [],
      warnings,
    };
  }

  // Execute an external HTTP request.

  async execute(
    context: IntegrationExecutionContext
  ): Promise<IntegrationExecutionResult> {
    const startedAt = performance.now();

    try {
      checkCancellation(context.signal);

      const parsed =
        httpRequestConfigSchema.safeParse(
          context.config
        );

      if (!parsed.success) {
        throw createHttpError(
          "INVALID_CONFIGURATION",
          "Invalid HTTP request configuration."
        );
      }

      const config = parsed.data;

      // Resolve credential references.

      if (
        context.credentialId &&
        config.credentialId &&
        context.credentialId !== config.credentialId
      ) {
        throw createHttpError(
          "CREDENTIAL_CONFLICT",
          "Conflicting credential references."
        );
      }

      const credentialId =
        config.credentialId ??
        context.credentialId;

      // Validate destination and resolve its IP.

      const destination =
        await validateOutboundDestination(
          config.url
        );

      checkCancellation(context.signal);

      validateCredentialOrigin(
        destination,
        credentialId
      );

      // Prepare request body.

      const requestBody = prepareRequestBody(
        config,
        context.input
      );

      // Prepare default headers.

      const headers: Record<string, string> = {
        accept:
          config.responseType === "json"
            ? "application/json"
            : "text/plain, */*",

        "user-agent": "AgentFlow-AI/1.0",
      };

      for (const [name, value] of Object.entries(
        config.headers
      )) {
        headers[name.toLowerCase()] = value;
      }

      if (requestBody !== undefined) {
        headers["content-type"] =
          headers["content-type"] ??
          "application/json";
      }

      // Resolve and inject encrypted credentials.

      const authentication =
        await prepareHttpAuthentication(
          context.userId,
          headers,
          credentialId
        );

      checkCancellation(context.signal);

      if (requestBody !== undefined) {
        authentication.headers["content-length"] =
          String(requestBody.length);
      }

      // Calculate remaining time after preparation.

      const remainingTimeout =
        config.timeoutMs -
        Math.ceil(performance.now() - startedAt);

      if (remainingTimeout <= 0) {
        throw createHttpError(
          "REQUEST_TIMEOUT",
          "HTTP request preparation timed out."
        );
      }

      // Execute the validated HTTPS request.

      const response = await executeHttpsRequest(
        destination,
        config,
        authentication.headers,
        requestBody,
        remainingTimeout,
        context.signal
      );

      const successful =
        response.statusCode >= 200 &&
        response.statusCode < 300;

      if (!successful && config.failOnHttpError) {
        throw createHttpError(
          "HTTP_STATUS_ERROR",
          `External API returned HTTP ${response.statusCode}.`,
          false,
          response.statusCode
        );
      }

      const responseData = parseResponseBody(
        response,
        config
      );

      // Track credential usage.
      // Do not fail a completed external request
      // because usage tracking failed.

      if (authentication.credentialId) {
        void credentialService
          .markUsed(
            context.userId,
            authentication.credentialId
          )
          .catch(() => undefined);
      }

      return {
        success: successful,

        data: {
          statusCode: response.statusCode,
          ok: successful,
          body: responseData,
        },

        metadata: {
          provider: "http",
          operation: config.method,

          durationMs: Math.round(
            performance.now() - startedAt
          ),

          statusCode: response.statusCode,
          executedAt: new Date().toISOString(),
        },
      };

    } catch (error) {
      throw normalizeIntegrationError(
        error,
        "http"
      );
    }
  }
}

export const httpIntegrationProvider =
  new HttpIntegrationProvider();