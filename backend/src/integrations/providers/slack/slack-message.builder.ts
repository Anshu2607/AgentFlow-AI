import {
  slackConfigSchema,
  slackInputFieldSchema,
  SLACK_LIMITS,
  type SlackMessageFormat,
} from "./slack.validator.js";

// Resolved Slack message.

export interface ResolvedSlackMessage {
  credentialId: string;

  channelId: string;

  text: string;

  format: SlackMessageFormat;

  mrkdwn: boolean;

  timeoutMs: number;
}

// Message construction error.

export class SlackMessageError extends Error {

  constructor(message: string) {

    super(message);

    this.name = "SlackMessageError";
  }
}

// Safely retrieve a nested workflow input value.

export const resolveSlackInputField = (

  input: unknown,

  fieldPath: string

): unknown => {

  const result =
    slackInputFieldSchema.safeParse(fieldPath);

  if (!result.success) {

    throw new SlackMessageError(
      "Invalid or unsafe Slack input field."
    );
  }

  const segments =
    result.data.split(".");

  let current: unknown = input;

  for (const segment of segments) {

    if (
      typeof current !== "object" ||
      current === null
    ) {

      return undefined;
    }

    const descriptor =
      Object.getOwnPropertyDescriptor(
        current,
        segment
      );

    // Block inherited properties and getters.

    if (
      !descriptor ||
      !("value" in descriptor)
    ) {

      return undefined;
    }

    current = descriptor.value;
  }

  return current;
};

// Escape Slack control characters.
//
// Prevent dynamic content from creating
// Slack mentions or special link syntax.

export const escapeSlackText = (

  value: string

): string => {

  return value

    .replaceAll("&", "&amp;")

    .replaceAll("<", "&lt;")

    .replaceAll(">", "&gt;");
};

// Convert workflow data into message text.

const serializeMessage = (

  value: unknown

): string => {

  if (typeof value === "string") {

    return value;
  }

  if (
    typeof value === "number" ||
    typeof value === "boolean"
  ) {

    return String(value);
  }

  if (
    typeof value === "object" &&
    value !== null
  ) {

    try {

      const serialized =
        JSON.stringify(value, null, 2);

      if (typeof serialized !== "string") {

        throw new Error(
          "Invalid serialized content."
        );
      }

      return serialized;

    } catch {

      throw new SlackMessageError(
        "Unable to serialize Slack message content."
      );
    }
  }

  throw new SlackMessageError(
    "Unsupported Slack message content."
  );
};

// Validate final message text.

const validateMessageText = (

  text: string

): void => {

  if (!text.trim()) {

    throw new SlackMessageError(
      "Slack message cannot be empty."
    );
  }

  if (text.includes("\0")) {

    throw new SlackMessageError(
      "Slack message contains invalid characters."
    );
  }

  if (
    text.length >
    SLACK_LIMITS.MAX_MESSAGE_LENGTH
  ) {

    throw new SlackMessageError(

      `Slack message exceeds the ${SLACK_LIMITS.MAX_MESSAGE_LENGTH}-character limit.`
    );
  }
};

// Construct a validated Slack message.

export const buildSlackMessage = (

  configuration: unknown,

  input: unknown

): ResolvedSlackMessage => {

  // 1. Validate node configuration.

  const result =
    slackConfigSchema.safeParse(
      configuration
    );

  if (!result.success) {

    throw new SlackMessageError(

      result.error.issues.map(

        (issue) =>

          `${issue.path.join(".") || "config"}: ${issue.message}`

      ).join("; ")
    );
  }

  const config = result.data;

  // 2. Determine message source.

  const isDynamic =
    config.messageField !== undefined;

  let message: unknown;

  if (config.messageField !== undefined) {

    message = resolveSlackInputField(

      input,

      config.messageField
    );

    if (
      message === undefined ||
      message === null
    ) {

      throw new SlackMessageError(
        "Unable to resolve Slack message from workflow input."
      );
    }

  } else {

    message = config.message;
  }

  // 3. Serialize message content.

  let text = serializeMessage(message);

  // 4. Validate original content.

  validateMessageText(text);

  // 5. Escape dynamic or plain-text content.
  //
  // Dynamic messages never enable Markdown.
  // Explicitly authored static Markdown is allowed.

  if (
    isDynamic ||
    config.format === "text"
  ) {

    text = escapeSlackText(text);
  }

  // 6. Validate after escaping.

  validateMessageText(text);

  // 7. Return resolved message.

  return {

    credentialId:
      config.credentialId,

    channelId:
      config.channelId,

    text,

    format:
      config.format,

    mrkdwn:
      !isDynamic &&
      config.format === "mrkdwn",

    timeoutMs:
      config.timeoutMs,
  };
};