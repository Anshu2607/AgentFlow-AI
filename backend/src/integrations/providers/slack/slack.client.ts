import {
  SLACK_LIMITS,
  slackChannelIdSchema,
} from "./slack.validator.js";

import type {
  ResolvedSlackMessage,
} from "./slack-message.builder.js";

// Fixed Slack API destination.

const SLACK_API_URL =
  "https://slack.com/api/chat.postMessage";

const MAX_RESPONSE_BYTES = 256 * 1024;

// Supported client error codes.

export type SlackClientErrorCode =
  | "INVALID_CREDENTIAL"
  | "INVALID_MESSAGE"
  | "AUTHENTICATION_FAILED"
  | "PERMISSION_DENIED"
  | "CHANNEL_NOT_FOUND"
  | "CHANNEL_UNAVAILABLE"
  | "RATE_LIMITED"
  | "TIMEOUT"
  | "ABORTED"
  | "CONNECTION_FAILED"
  | "INVALID_RESPONSE"
  | "API_ERROR";

// Sanitized Slack client errors.

export class SlackClientError extends Error {
  constructor(
    public readonly code: SlackClientErrorCode,

    message: string,

    public readonly statusCode?: number,

    public readonly retryAfterSeconds?: number,

    public readonly deliveryUncertain = false
  ) {
    super(message);

    this.name = "SlackClientError";
  }
}

// Slack delivery response.

export interface SlackDeliveryResult {
  channelId: string;

  messageTimestamp: string;

  deliveryStatus: "accepted";

  statusCode: number;

  durationMs: number;

  sentAt: string;
}

interface SendSlackMessageOptions {
  token: string;

  message: ResolvedSlackMessage;

  signal?: AbortSignal;
}

// Validate Slack bot token.

export const validateSlackBotToken = (
  token: unknown
): string => {
  if (
    typeof token !== "string" ||
    token.length > 2048 ||
    !/^xoxb-[a-zA-Z0-9-]+$/.test(token)
  ) {
    throw new SlackClientError(
      "INVALID_CREDENTIAL",
      "Invalid Slack bot token."
    );
  }

  return token;
};

// Extract Slack Retry-After header.

export const parseRetryAfter = (
  value: string | null
): number | undefined => {
  if (!value || !/^\d+$/.test(value.trim())) {
    return undefined;
  }

  const seconds = Number(value);

  if (
    !Number.isSafeInteger(seconds) ||
    seconds < 0
  ) {
    return undefined;
  }

  return seconds;
};

// Normalize Slack API errors without exposing
// raw responses or authentication credentials.

export const normalizeSlackApiError = (
  errorCode: unknown,

  statusCode: number,

  retryAfterSeconds?: number
): SlackClientError => {
  switch (errorCode) {
    case "invalid_auth":
    case "not_authed":
    case "token_revoked":
    case "token_expired":
    case "account_inactive":
      return new SlackClientError(
        "AUTHENTICATION_FAILED",
        "Slack authentication failed. Verify the stored bot token.",
        statusCode
      );

    case "missing_scope":
    case "no_permission":
    case "restricted_action":
      return new SlackClientError(
        "PERMISSION_DENIED",
        "Slack bot does not have permission to perform this operation.",
        statusCode
      );

    case "channel_not_found":
      return new SlackClientError(
        "CHANNEL_NOT_FOUND",
        "Slack channel could not be found or accessed.",
        statusCode
      );

    case "not_in_channel":
    case "is_archived":
    case "posting_to_channel_denied":
      return new SlackClientError(
        "CHANNEL_UNAVAILABLE",
        "Slack channel is unavailable. Verify channel access and bot membership.",
        statusCode
      );

    case "ratelimited":
    case "rate_limited":
      return new SlackClientError(
        "RATE_LIMITED",
        "Slack API rate limit exceeded.",
        statusCode,
        retryAfterSeconds
      );

    case "no_text":
    case "msg_too_long":
    case "invalid_arguments":
      return new SlackClientError(
        "INVALID_MESSAGE",
        "Slack rejected the message configuration.",
        statusCode
      );

    default:
      return new SlackClientError(
        "API_ERROR",
        "Slack could not confirm successful message delivery.",
        statusCode,
        undefined,
        true
      );
  }
};

// Read a bounded response body.

const readJsonResponse = async (
  response: Response
): Promise<unknown> => {
  const declaredLength =
    Number(response.headers.get("content-length"));

  if (declaredLength > MAX_RESPONSE_BYTES) {
    await response.body?.cancel().catch(
      () => undefined
    );

    throw new SlackClientError(
      "INVALID_RESPONSE",
      "Slack response exceeds the permitted size.",
      response.status,
      undefined,
      true
    );
  }

  if (!response.body) {
    throw new SlackClientError(
      "INVALID_RESPONSE",
      "Slack returned an empty response.",
      response.status,
      undefined,
      true
    );
  }

  const reader = response.body.getReader();

  const chunks: Uint8Array[] = [];

  let totalBytes = 0;

  try {
    while (true) {
      const { done, value } =
        await reader.read();

      if (done) {
        break;
      }

      totalBytes += value.byteLength;

      if (totalBytes > MAX_RESPONSE_BYTES) {
        await reader.cancel().catch(
          () => undefined
        );

        throw new SlackClientError(
          "INVALID_RESPONSE",
          "Slack response exceeds the permitted size.",
          response.status,
          undefined,
          true
        );
      }

      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }

  try {
    const body = Buffer.concat(chunks)
      .toString("utf8");

    return JSON.parse(body);
  } catch {
    throw new SlackClientError(
      "INVALID_RESPONSE",
      "Slack returned an invalid JSON response.",
      response.status,
      undefined,
      true
    );
  }
};

// Send a validated Slack message.

export const sendSlackMessage = async (
  options: SendSlackMessageOptions
): Promise<SlackDeliveryResult> => {
  const startedAt = Date.now();

  const { message, signal } = options;

  // 1. Validate authentication credentials.

  const token =
    validateSlackBotToken(options.token);

  // 2. Validate destination and message.

  if (
    !slackChannelIdSchema.safeParse(
      message.channelId
    ).success ||

    typeof message.text !== "string" ||

    !message.text.trim() ||

    message.text.includes("\0") ||

    message.text.length >
      SLACK_LIMITS.MAX_MESSAGE_LENGTH ||

    typeof message.mrkdwn !== "boolean"
  ) {
    throw new SlackClientError(
      "INVALID_MESSAGE",
      "Invalid Slack message configuration."
    );
  }

  if (
    !Number.isInteger(message.timeoutMs) ||

    message.timeoutMs <
      SLACK_LIMITS.MIN_TIMEOUT_MS ||

    message.timeoutMs >
      SLACK_LIMITS.MAX_TIMEOUT_MS
  ) {
    throw new SlackClientError(
      "INVALID_MESSAGE",
      "Invalid Slack request timeout."
    );
  }

  if (signal?.aborted) {
    throw new SlackClientError(
      "ABORTED",
      "Slack execution was cancelled before sending."
    );
  }

  // 3. Configure cancellation and deadline.

  const controller =
    new AbortController();

  let timedOut = false;

  const abortFromParent = () => {
    controller.abort();
  };

  signal?.addEventListener(
    "abort",
    abortFromParent,
    { once: true }
  );

  if (signal?.aborted) {
    controller.abort();
  }

  const timer = setTimeout(() => {
    timedOut = true;

    controller.abort();
  }, message.timeoutMs);

  try {
    if (controller.signal.aborted) {
      throw new SlackClientError(
        "ABORTED",
        "Slack execution was cancelled before sending."
      );
    }

    // 4. Send request to the fixed Slack endpoint.
    //
    // Prevent redirects, automatic mention parsing,
    // and automatic link previews.

    const response = await fetch(
      SLACK_API_URL,

      {
        method: "POST",

        headers: {
          Authorization: `Bearer ${token}`,

          "Content-Type":
            "application/json; charset=utf-8",

          Accept: "application/json",
        },

        body: JSON.stringify({
          channel: message.channelId,

          text: message.text,

          mrkdwn: message.mrkdwn,

          parse: "none",

          link_names: false,

          unfurl_links: false,

          unfurl_media: false,
        }),

        redirect: "error",

        signal: controller.signal,
      }
    );

    // 5. Handle HTTP rate limiting.

    if (response.status === 429) {
      const retryAfterSeconds =
        parseRetryAfter(
          response.headers.get("retry-after")
        );

      await response.body?.cancel().catch(
        () => undefined
      );

      throw new SlackClientError(
        "RATE_LIMITED",
        "Slack API rate limit exceeded.",
        429,
        retryAfterSeconds
      );
    }

    // 6. Handle HTTP authentication errors.

    if (
      response.status === 401 ||
      response.status === 403
    ) {
      await response.body?.cancel().catch(
        () => undefined
      );

      throw new SlackClientError(
        response.status === 401
          ? "AUTHENTICATION_FAILED"
          : "PERMISSION_DENIED",

        "Slack authentication or authorization failed.",

        response.status
      );
    }

    // 7. Handle other HTTP errors.

    if (!response.ok) {
      await response.body?.cancel().catch(
        () => undefined
      );

      throw new SlackClientError(
        "API_ERROR",

        "Slack returned an unsuccessful HTTP response.",

        response.status,

        undefined,

        true
      );
    }

    // 8. Parse bounded JSON response.

    const rawResult =
      await readJsonResponse(response);

    if (
      typeof rawResult !== "object" ||
      rawResult === null ||
      Array.isArray(rawResult)
    ) {
      throw new SlackClientError(
        "INVALID_RESPONSE",

        "Invalid Slack delivery response.",

        response.status,

        undefined,

        true
      );
    }

    const result =
      rawResult as Record<string, unknown>;

    // 9. Slack can return HTTP 200 with ok: false.

    if (result.ok === false) {
      throw normalizeSlackApiError(
        result.error,

        response.status,

        parseRetryAfter(
          response.headers.get("retry-after")
        )
      );
    }

    // 10. Validate successful delivery response.

    if (
      result.ok !== true ||

      result.channel !== message.channelId ||

      typeof result.ts !== "string" ||

      !/^\d{1,20}\.\d{1,20}$/.test(result.ts)
    ) {
      throw new SlackClientError(
        "INVALID_RESPONSE",

        "Slack did not return valid delivery confirmation.",

        response.status,

        undefined,

        true
      );
    }

    // 11. Return sanitized metadata only.

    return {
      channelId: result.channel,

      messageTimestamp: result.ts,

      deliveryStatus: "accepted",

      statusCode: response.status,

      durationMs: Date.now() - startedAt,

      sentAt: new Date().toISOString(),
    };

  } catch (error) {
    if (error instanceof SlackClientError) {
      throw error;
    }

    if (timedOut) {
      throw new SlackClientError(
        "TIMEOUT",

        "Slack request timed out. Delivery outcome may be uncertain.",

        undefined,

        undefined,

        true
      );
    }

    if (controller.signal.aborted) {
      throw new SlackClientError(
        "ABORTED",

        "Slack request was cancelled. Delivery outcome may be uncertain.",

        undefined,

        undefined,

        true
      );
    }

    throw new SlackClientError(
      "CONNECTION_FAILED",

      "Unable to complete the Slack API request. Delivery outcome may be uncertain.",

      undefined,

      undefined,

      true
    );

  } finally {
    clearTimeout(timer);

    signal?.removeEventListener(
      "abort",
      abortFromParent
    );
  }
};

// Export reusable Slack client.

export const slackClient = {
  send: sendSlackMessage,
};