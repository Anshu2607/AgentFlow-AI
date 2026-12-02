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

import {
  RETRYABLE_HTTP_STATUS_CODES,
  RETRYABLE_NETWORK_ERROR_CODES,
} from "../../../workflows/retry/retry.constants.js";

// ==========================================
// HTTP SECURITY LIMITS
// ==========================================

const MAX_REQUEST_BYTES =
  1024 * 1024;

const MAX_RESPONSE_BYTES =
  2 * 1024 * 1024;

// ==========================================
// RAW HTTP RESPONSE
// ==========================================

interface RawHttpResponse {

  statusCode: number;

  contentType: string;

  body: string;

  retryAfterMs?: number;
}

// ==========================================
// HTTP ERROR OPTIONS
// ==========================================

interface HttpErrorOptions {

  retryable?: boolean;

  statusCode?: number;

  retryAfterMs?: number;

  deliveryUncertain?: boolean;
}

// ==========================================
// CREATE STRUCTURED HTTP ERROR
// ==========================================

const createHttpError = (

  code: string,

  message: string,

  options: HttpErrorOptions = {}

): IntegrationError => {

  return new IntegrationError({

    provider: "http",

    code,

    message,

    retryable:
      options.retryable ?? false,

    ...(options.statusCode !== undefined
      ? {
          statusCode:
            options.statusCode,
        }
      : {}),

    ...(options.retryAfterMs !== undefined
      ? {
          retryAfterMs:
            options.retryAfterMs,
        }
      : {}),

    deliveryUncertain:
      options.deliveryUncertain ?? true,
  });
};

// ==========================================
// RETRY-AFTER HEADER PARSER
// ==========================================

export const parseRetryAfterHeader = (

  value: string | string[] | undefined,

  now = Date.now()

): number | undefined => {

  if (typeof value !== "string") {

    return undefined;
  }

  const normalized =
    value.trim();

  if (!normalized) {

    return undefined;
  }

  // Retry-After expressed as seconds.

  if (/^\d+$/.test(normalized)) {

    const seconds =
      Number(normalized);

    if (
      !Number.isFinite(seconds) ||
      seconds >
        Number.MAX_SAFE_INTEGER / 1000
    ) {

      return Number.MAX_SAFE_INTEGER;
    }

    return seconds * 1000;
  }

  // Reject malformed numeric values.

  if (/^[+-]?\d+(\.\d+)?$/.test(normalized)) {

    return undefined;
  }

  // Retry-After expressed as an HTTP date.

  const retryDate =
    Date.parse(normalized);

  if (!Number.isFinite(retryDate)) {

    return undefined;
  }

  return Math.max(

    0,

    Math.ceil(retryDate - now)
  );
};

// ==========================================
// NETWORK ERROR CLASSIFICATION
// ==========================================

const transientResponseCodes = new Set([

  "ECONNRESET",

  "EPIPE",

  "ETIMEDOUT",

  "ERR_STREAM_PREMATURE_CLOSE",
]);

const getNetworkErrorCode = (

  error: unknown

): string => {

  if (
    typeof error !== "object" ||
    error === null
  ) {

    return "";
  }

  const candidate = error as {

    code?: unknown;

    cause?: {
      code?: unknown;
    };
  };

  if (typeof candidate.code === "string") {

    return candidate.code
      .trim()
      .toUpperCase();
  }

  if (
    typeof candidate.cause?.code ===
    "string"
  ) {

    return candidate.cause.code
      .trim()
      .toUpperCase();
  }

  return "";
};

const createNetworkError = (

  error: unknown

): IntegrationError => {

  const code =
    getNetworkErrorCode(error);

  // Only known transient network errors
  // are eligible for automatic retries.

  if (
    RETRYABLE_NETWORK_ERROR_CODES.has(code) ||
    transientResponseCodes.has(code)
  ) {

    if (code === "ETIMEDOUT") {

      return createHttpError(

        "REQUEST_TIMEOUT",

        "External HTTP request timed out.",

        {
          retryable: true,
        }
      );
    }

    return createHttpError(

      code === "ERR_STREAM_PREMATURE_CLOSE"
        ? "ECONNRESET"
        : code,

      "A temporary external network failure occurred.",

      {
        retryable: true,
      }
    );
  }

  // Unknown errors, TLS failures and
  // certificate validation failures
  // remain non-retryable.

  return createHttpError(

    "NETWORK_ERROR",

    "Unable to connect securely to the external API.",

    {
      retryable: false,
    }
  );
};

// ==========================================
// VALIDATE CREDENTIAL DESTINATION
// ==========================================

const validateCredentialOrigin = (

  destination: ValidatedDestination,

  credentialId?: string

): void => {

  if (!credentialId) {

    return;
  }

  const allowedOrigins = new Set(

    (
      process.env
        .HTTP_CREDENTIAL_ALLOWED_ORIGINS ??
      ""
    )

      .split(",")

      .map(
        (value) => value.trim()
      )

      .filter(Boolean)
  );

  if (
    !allowedOrigins.has(
      destination.url.origin
    )
  ) {

    throw createHttpError(

      "CREDENTIAL_DESTINATION_BLOCKED",

      "This destination is not approved for authenticated requests.",

      {
        deliveryUncertain: false,
      }
    );
  }
};

// ==========================================
// CHECK EXECUTION CANCELLATION
// ==========================================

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

// ==========================================
// PREPARE REQUEST BODY
// ==========================================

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

  let serialized:
    string | undefined;

  try {

    serialized =
      JSON.stringify(value);

  } catch {

    throw createHttpError(

      "INVALID_REQUEST_BODY",

      "Request body could not be serialized.",

      {
        deliveryUncertain: false,
      }
    );
  }

  if (serialized === undefined) {

    throw createHttpError(

      "INVALID_REQUEST_BODY",

      "Request body is not valid JSON.",

      {
        deliveryUncertain: false,
      }
    );
  }

  const body =
    Buffer.from(
      serialized,
      "utf8"
    );

  if (
    body.length >
    MAX_REQUEST_BYTES
  ) {

    throw createHttpError(

      "REQUEST_TOO_LARGE",

      "Request body exceeds the 1 MB limit.",

      {
        deliveryUncertain: false,
      }
    );
  }

  return body;
};

// ==========================================
// EXECUTE PINNED HTTPS REQUEST
// ==========================================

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

    // Remove timeout and cancellation listeners.

    const cleanup = () => {

      if (timeout !== undefined) {

        clearTimeout(timeout);
      }

      signal?.removeEventListener(

        "abort",

        handleAbort
      );
    };

    // Reject the request only once.

    const fail = (
      error: IntegrationError
    ) => {

      if (settled) {

        return;
      }

      settled = true;

      cleanup();

      reject(error);
    };

    // Resolve the request only once.

    const succeed = (
      result: RawHttpResponse
    ) => {

      if (settled) {

        return;
      }

      settled = true;

      cleanup();

      resolve(result);
    };

    // Preserve the validated destination
    // and existing request restrictions.

    const requestHeaders = {

      ...headers,

      host: destination.url.host,

      "accept-encoding": "identity",

      connection: "close",
    };

    const req = request(

      {

        protocol: "https:",

        // Connect to the validated IP directly.
        // Prevent a second DNS resolution.

        hostname:
          destination.address,

        family:
          destination.family,

        port: 443,

        method:
          config.method,

        path:

          destination.url.pathname +

          destination.url.search,

        headers:
          requestHeaders,

        // Disable connection reuse.

        agent: false,

        rejectUnauthorized: true,

        minVersion: "TLSv1.2",

        maxHeaderSize:
          16 * 1024,

        servername:

          isIP(destination.hostname) === 0

            ? destination.hostname

            : "",

        // Validate the certificate against
        // the original destination hostname.

        checkServerIdentity:
          (_hostname, certificate) =>

            checkServerIdentity(

              destination.hostname,

              certificate
            ),
      },

      (response) => {

        const statusCode =
          response.statusCode ?? 0;

        // ==================================
        // BLOCK HTTP REDIRECTS
        // ==================================

        if (
          statusCode >= 300 &&
          statusCode < 400
        ) {

          fail(

            createHttpError(

              "REDIRECT_BLOCKED",

              "HTTP redirects are not supported.",

              {
                statusCode,

                retryable: false,
              }
            )
          );

          response.destroy();

          return;
        }

        // ==================================
        // READ RETRY-AFTER METADATA
        // ==================================

        const retryAfterMs =
          parseRetryAfterHeader(

            response.headers["retry-after"]
          );

        // ==================================
        // HANDLE UNSUCCESSFUL HTTP STATUS
        // ==================================

        // Classify HTTP errors before parsing
        // or buffering their response body.

        if (
          config.failOnHttpError &&
          (
            statusCode < 200 ||
            statusCode >= 300
          )
        ) {

          const retryable =
            RETRYABLE_HTTP_STATUS_CODES.has(
              statusCode
            );

          fail(

            createHttpError(

              "HTTP_STATUS_ERROR",

              `External API returned HTTP ${statusCode}.`,

              {

                statusCode,

                retryable,

                ...(retryAfterMs !== undefined
                  ? { retryAfterMs }
                  : {}),
              }
            )
          );

          response.destroy();

          return;
        }

        // ==================================
        // BLOCK COMPRESSED RESPONSES
        // ==================================

        const encoding =
          response.headers[
            "content-encoding"
          ];

        if (
          encoding &&
          encoding.toLowerCase() !==
            "identity"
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

        // ==================================
        // ENFORCE RESPONSE SIZE
        // ==================================

        const contentLength =
          Number(

            response.headers[
              "content-length"
            ] ?? 0
          );

        if (
          contentLength >
          MAX_RESPONSE_BYTES
        ) {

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

        response.on(

          "data",

          (chunk: Buffer) => {

            if (settled) {

              return;
            }

            const buffer =
              Buffer.isBuffer(chunk)

                ? chunk

                : Buffer.from(chunk);

            receivedBytes +=
              buffer.length;

            if (
              receivedBytes >
              MAX_RESPONSE_BYTES
            ) {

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
          }
        );

        // ==================================
        // COMPLETE RESPONSE
        // ==================================

        response.on("end", () => {

          succeed({

            statusCode,

            contentType:

              response.headers[
                "content-type"
              ] ?? "",

            body:

              Buffer.concat(chunks)
                .toString("utf8"),

            ...(retryAfterMs !== undefined
              ? { retryAfterMs }
              : {}),
          });
        });

        // ==================================
        // INTERRUPTED RESPONSE
        // ==================================

        response.on("aborted", () => {

          fail(

            createHttpError(

              "ECONNRESET",

              "External API response was interrupted.",

              {
                retryable: true,
              }
            )
          );
        });

        // ==================================
        // RESPONSE NETWORK FAILURE
        // ==================================

        response.on(

          "error",

          (error) => {

            fail(
              createNetworkError(error)
            );
          }
        );

        // ==================================
        // INCOMPLETE RESPONSE
        // ==================================

        response.on("close", () => {

          if (!response.complete) {

            fail(

              createHttpError(

                "ECONNRESET",

                "External API response was incomplete.",

                {
                  retryable: true,
                }
              )
            );
          }
        });
      }
    );

    // ======================================
    // HANDLE WORKFLOW CANCELLATION
    // ======================================

    function handleAbort() {

      fail(

        createHttpError(

          "EXECUTION_ABORTED",

          "HTTP request execution was cancelled.",

          {
            retryable: false,
          }
        )
      );

      req.destroy();
    }

    // ======================================
    // ENFORCE REQUEST DEADLINE
    // ======================================

    timeout = setTimeout(() => {

      fail(

        createHttpError(

          "REQUEST_TIMEOUT",

          "External HTTP request timed out.",

          {
            retryable: true,
          }
        )
      );

      req.destroy();

    }, timeoutMs);

    signal?.addEventListener(

      "abort",

      handleAbort,

      {
        once: true,
      }
    );

    // ======================================
    // REQUEST NETWORK ERROR
    // ======================================

    req.on(

      "error",

      (error) => {

        fail(
          createNetworkError(error)
        );
      }
    );

    if (signal?.aborted) {

      handleAbort();

      return;
    }

    req.end(body);
  });
};

// ==========================================
// PARSE RESPONSE BODY
// ==========================================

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

    return JSON.parse(
      response.body
    );

  } catch {

    throw createHttpError(

      "INVALID_JSON_RESPONSE",

      "External API returned invalid JSON.",

      {

        statusCode:
          response.statusCode,

        retryable: false,
      }
    );
  }
};

// ==========================================
// HTTP INTEGRATION PROVIDER
// ==========================================

class HttpIntegrationProvider

  implements IntegrationHandler {

  readonly definition:

    IntegrationHandler["definition"] = {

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

  // ========================================
  // VALIDATE HTTP CONFIGURATION
  // ========================================

  validate(

    config: Record<string, unknown>

  ): IntegrationValidationResult {

    const result =
      httpRequestConfigSchema.safeParse(
        config
      );

    if (!result.success) {

      return {

        valid: false,

        errors:

          result.error.issues.map(

            (issue) =>

              `${issue.path.join(".") || "config"}: ${issue.message}`
          ),

        warnings: [],
      };
    }

    const warnings: string[] = [];

    if (result.data.method !== "GET") {

      warnings.push(

        "This request may modify external data. Automatic retries are disabled."
      );
    }

    return {

      valid: true,

      errors: [],

      warnings,
    };
  }

  // ========================================
  // EXECUTE HTTP INTEGRATION
  // ========================================

  async execute(

    context: IntegrationExecutionContext

  ): Promise<IntegrationExecutionResult> {

    const startedAt =
      performance.now();

    try {

      // ====================================
      // 1. CHECK CANCELLATION
      // ====================================

      checkCancellation(
        context.signal
      );

      // ====================================
      // 2. VALIDATE CONFIGURATION
      // ====================================

      const parsed =

        httpRequestConfigSchema.safeParse(

          context.config
        );

      if (!parsed.success) {

        throw createHttpError(

          "INVALID_CONFIGURATION",

          "Invalid HTTP request configuration.",

          {
            deliveryUncertain: false,
          }
        );
      }

      const config =
        parsed.data;

      // ====================================
      // 3. RESOLVE CREDENTIAL REFERENCES
      // ====================================

      if (

        context.credentialId &&

        config.credentialId &&

        context.credentialId !==
          config.credentialId
      ) {

        throw createHttpError(

          "CREDENTIAL_CONFLICT",

          "Conflicting credential references.",

          {
            deliveryUncertain: false,
          }
        );
      }

      const credentialId =

        config.credentialId ??

        context.credentialId;

      // ====================================
      // 4. VALIDATE OUTBOUND DESTINATION
      // ====================================

      const destination =
        await validateOutboundDestination(

          config.url
        );

      checkCancellation(
        context.signal
      );

      validateCredentialOrigin(

        destination,

        credentialId
      );

      // ====================================
      // 5. PREPARE REQUEST BODY
      // ====================================

      const requestBody =
        prepareRequestBody(

          config,

          context.input
        );

      // ====================================
      // 6. PREPARE REQUEST HEADERS
      // ====================================

      const headers:
        Record<string, string> = {

          accept:

            config.responseType === "json"

              ? "application/json"

              : "text/plain, */*",

          "user-agent":
            "AgentFlow-AI/1.0",
        };

      for (

        const [name, value]

        of Object.entries(config.headers)

      ) {

        headers[
          name.toLowerCase()
        ] = value;
      }

      if (requestBody !== undefined) {

        headers["content-type"] =

          headers["content-type"] ??

          "application/json";
      }

      // ====================================
      // 7. RESOLVE ENCRYPTED CREDENTIALS
      // ====================================

      const authentication =
        await prepareHttpAuthentication(

          context.userId,

          headers,

          credentialId
        );

      checkCancellation(
        context.signal
      );

      if (requestBody !== undefined) {

        authentication.headers[
          "content-length"
        ] =

          String(
            requestBody.length
          );
      }

      // ====================================
      // 8. CALCULATE REMAINING TIMEOUT
      // ====================================

      const remainingTimeout =

        config.timeoutMs -

        Math.ceil(

          performance.now() -

          startedAt
        );

      if (remainingTimeout <= 0) {

        throw createHttpError(

          "REQUEST_TIMEOUT",

          "HTTP request preparation timed out.",

          {

            retryable: true,

            deliveryUncertain: false,
          }
        );
      }

      // ====================================
      // 9. EXECUTE VALIDATED HTTPS REQUEST
      // ====================================

      const response =
        await executeHttpsRequest(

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

      // Defensive status validation.
      // Normally handled by executeHttpsRequest.

      if (
        !successful &&
        config.failOnHttpError
      ) {

        throw createHttpError(

          "HTTP_STATUS_ERROR",

          `External API returned HTTP ${response.statusCode}.`,

          {

            retryable:

              RETRYABLE_HTTP_STATUS_CODES.has(

                response.statusCode
              ),

            statusCode:
              response.statusCode,

            ...(response.retryAfterMs !== undefined
              ? {
                  retryAfterMs:
                    response.retryAfterMs,
                }
              : {}),
          }
        );
      }

      // ====================================
      // 10. PARSE RESPONSE
      // ====================================

      const responseData =
        parseResponseBody(

          response,

          config
        );

      // ====================================
      // 11. TRACK CREDENTIAL USAGE
      // ====================================

      // Usage tracking must not cause
      // the external action to run again.

      if (authentication.credentialId) {

        void credentialService

          .markUsed(

            context.userId,

            authentication.credentialId
          )

          .catch(
            () => undefined
          );
      }

      // ====================================
      // 12. RETURN INTEGRATION RESULT
      // ====================================

      return {

        success:
          successful,

        data: {

          statusCode:
            response.statusCode,

          ok:
            successful,

          body:
            responseData,
        },

        metadata: {

          provider: "http",

          operation:
            config.method,

          durationMs:

            Math.round(

              performance.now() -

              startedAt
            ),

          statusCode:
            response.statusCode,

          executedAt:

            new Date().toISOString(),
        },
      };

    } catch (error) {

      // Preserve structured integration
      // errors for the workflow retry engine.

      throw normalizeIntegrationError(

        error,

        "http"
      );
    }
  }
}

// ==========================================
// EXPORT HTTP PROVIDER
// ==========================================

export const httpIntegrationProvider =
  new HttpIntegrationProvider();