const MAX_MESSAGE_LENGTH = 4000;

const MAX_FIELD_PATH_LENGTH = 200;

const blockedProperties = new Set([
  "__proto__",
  "prototype",
  "constructor",
]);

const allowedKeys = new Set([
  "credentialId",
  "channelId",
  "message",
  "messageField",
  "format",
  "timeoutMs",
]);

// Validate dynamic workflow field paths.

const isValidSlackPath = (
  value: unknown
): boolean => {

  if (value === undefined) {
    return true;
  }

  if (typeof value !== "string") {
    return false;
  }

  const path = value.trim();

  if (
    !path ||
    path.length > MAX_FIELD_PATH_LENGTH
  ) {
    return false;
  }

  return path.split(".").every(
    (segment) =>

      /^[a-zA-Z0-9_-]+$/.test(segment) &&

      !blockedProperties.has(segment)
  );
};

// Validate Slack node configuration.

export const validateSlackConfig = (
  config: Record<string, unknown>
): string[] => {

  const errors: string[] = [];

  // Reject unsupported configuration fields.

  for (const key of Object.keys(config)) {

    if (!allowedKeys.has(key)) {

      errors.push(
        `Unsupported Slack configuration field: ${key}.`
      );
    }
  }

  // Validate encrypted credential reference.

  if (

    typeof config.credentialId !== "string" ||

    !/^[a-fA-F0-9]{24}$/.test(
      config.credentialId
    )

  ) {

    errors.push(
      "A valid Slack credential ID is required."
    );
  }

  // Validate destination channel.

  if (

    typeof config.channelId !== "string" ||

    config.channelId.trim().length > 32 ||

    !/^[CG][A-Z0-9]+$/.test(
      config.channelId.trim()
    )

  ) {

    errors.push(
      "Enter a valid Slack channel ID beginning with C or G."
    );
  }

  // Validate dynamic message field.

  if (!isValidSlackPath(config.messageField)) {

    errors.push(
      "Invalid or unsafe dynamic message field path."
    );
  }

  const hasDynamicMessage =
    typeof config.messageField === "string" &&
    config.messageField.trim().length > 0;

  // Validate static message.

  const message =
    config.message === undefined
      ? ""
      : config.message;

  if (typeof message !== "string") {

    errors.push(
      "Slack message must be a string."
    );

  } else {

    if (message.length > MAX_MESSAGE_LENGTH) {

      errors.push(
        `Slack message cannot exceed ${MAX_MESSAGE_LENGTH} characters.`
      );
    }

    if (message.includes("\0")) {

      errors.push(
        "Slack message contains invalid characters."
      );
    }

    // Require a static or dynamic message.

    if (!message.trim() && !hasDynamicMessage) {

      errors.push(
        "Enter a message or a dynamic message field."
      );
    }

    // Prevent conflicting message sources.

    if (message.trim() && hasDynamicMessage) {

      errors.push(
        "Choose either a static message or dynamic workflow input."
      );
    }
  }

  // Validate formatting mode.

  const format =
    config.format === undefined
      ? "text"
      : config.format;

  if (
    format !== "text" &&
    format !== "mrkdwn"
  ) {

    errors.push(
      "Slack message format must be plain text or Markdown."
    );
  }

  // Validate timeout.

  const timeout =
    config.timeoutMs === undefined
      ? 10000
      : config.timeoutMs;

  if (

    typeof timeout !== "number" ||

    !Number.isInteger(timeout) ||

    timeout < 1000 ||

    timeout > 30000

  ) {

    errors.push(
      "Slack timeout must be an integer between 1000 and 30000 milliseconds."
    );
  }

  return errors;
};