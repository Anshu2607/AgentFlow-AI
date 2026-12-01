import {
  randomBytes,
  createHash,
  createHmac,
  timingSafeEqual,
} from "node:crypto";

// Maximum permitted timestamp difference.

export const WEBHOOK_TIMESTAMP_TOLERANCE_SECONDS =
  300;

// Webhook header names.

export const WEBHOOK_HEADERS = {
  TOKEN: "x-webhook-token",

  SIGNATURE: "x-webhook-signature",

  TIMESTAMP: "x-webhook-timestamp",

  EVENT_ID: "x-webhook-event-id",
} as const;

// Generate a cryptographically secure endpoint ID.

export const generateWebhookEndpointId =
  (): string => {

    return randomBytes(32)
      .toString("hex");
  };

// Generate a secure webhook secret.

export const generateWebhookSecret =
  (): string => {

    return `whsec_${randomBytes(32)
      .toString("hex")}`;
  };

// Validate webhook secret format.

export const isValidWebhookSecret = (
  secret: unknown
): secret is string => {

  return (
    typeof secret === "string" &&
    /^whsec_[a-f0-9]{64}$/.test(secret)
  );
};

// Hash a webhook secret for database storage.

export const hashWebhookSecret = (
  secret: string
): string => {

  if (!isValidWebhookSecret(secret)) {
    throw new Error(
      "Invalid webhook secret."
    );
  }

  return createHash("sha256")
    .update(secret, "utf8")
    .digest("hex");
};

// Perform a timing-safe comparison of SHA-256 values.

const compareHexValues = (
  first: string,
  second: string
): boolean => {

  if (
    !/^[a-f0-9]{64}$/i.test(first) ||
    !/^[a-f0-9]{64}$/i.test(second)
  ) {
    return false;
  }

  const firstBuffer =
    Buffer.from(first, "hex");

  const secondBuffer =
    Buffer.from(second, "hex");

  if (
    firstBuffer.length !==
    secondBuffer.length
  ) {
    return false;
  }

  return timingSafeEqual(
    firstBuffer,
    secondBuffer
  );
};

// Authenticate a secret token.

export const verifyWebhookToken = (
  suppliedToken: unknown,
  storedHash: string
): boolean => {

  if (
    !isValidWebhookSecret(suppliedToken)
  ) {
    return false;
  }

  const suppliedHash =
    hashWebhookSecret(suppliedToken);

  return compareHexValues(
    suppliedHash,
    storedHash
  );
};

// Validate the event identifier.

export const isValidWebhookEventId = (
  eventId: unknown
): eventId is string => {

  return (
    typeof eventId === "string" &&

    /^[a-zA-Z0-9_-]{1,128}$/.test(
      eventId
    )
  );
};

// Validate timestamp freshness.

export const isValidWebhookTimestamp = (
  timestamp: unknown,
  currentTimeSeconds = Math.floor(
    Date.now() / 1000
  )
): timestamp is string => {

  if (
    typeof timestamp !== "string" ||
    !/^[0-9]{10}$/.test(timestamp)
  ) {
    return false;
  }

  const timestampNumber =
    Number(timestamp);

  if (
    !Number.isSafeInteger(
      timestampNumber
    )
  ) {
    return false;
  }

  const difference = Math.abs(
    currentTimeSeconds -
    timestampNumber
  );

  return (
    difference <=
    WEBHOOK_TIMESTAMP_TOLERANCE_SECONDS
  );
};

interface WebhookSignatureInput {
  secret: string;

  timestamp: string;

  eventId: string;

  rawBody: Buffer;
}

// Generate an HMAC-SHA256 signature.
//
// Signed data format:
//
// timestamp.eventId.rawBody

export const generateWebhookSignature = ({
  secret,
  timestamp,
  eventId,
  rawBody,
}: WebhookSignatureInput): string => {

  if (!isValidWebhookSecret(secret)) {
    throw new Error(
      "Invalid webhook signing secret."
    );
  }

  if (!isValidWebhookEventId(eventId)) {
    throw new Error(
      "Invalid webhook event ID."
    );
  }

  if (!/^[0-9]{10}$/.test(timestamp)) {
    throw new Error(
      "Invalid webhook timestamp."
    );
  }

  if (!Buffer.isBuffer(rawBody)) {
    throw new Error(
      "Raw webhook body is required."
    );
  }

  const signature = createHmac(
    "sha256",
    secret
  )
    .update(
      `${timestamp}.${eventId}.`,
      "utf8"
    )
    .update(rawBody)
    .digest("hex");

  return `sha256=${signature}`;
};

interface VerifyWebhookSignatureInput
  extends WebhookSignatureInput {

  suppliedSignature: unknown;
}

// Verify an incoming webhook signature.

export const verifyWebhookSignature = ({
  secret,
  timestamp,
  eventId,
  rawBody,
  suppliedSignature,
}: VerifyWebhookSignatureInput): boolean => {

  if (
    !isValidWebhookSecret(secret) ||
    !isValidWebhookTimestamp(timestamp) ||
    !isValidWebhookEventId(eventId) ||
    !Buffer.isBuffer(rawBody)
  ) {
    return false;
  }

  if (
    typeof suppliedSignature !== "string" ||
    !/^sha256=[a-f0-9]{64}$/i.test(
      suppliedSignature
    )
  ) {
    return false;
  }

  const expectedSignature =
    generateWebhookSignature({
      secret,
      timestamp,
      eventId,
      rawBody,
    });

  return compareHexValues(
    suppliedSignature.slice(7),
    expectedSignature.slice(7)
  );
};

// Generate a unique event ID for testing
// or for applications sending webhook events.

export const generateWebhookEventId =
  (): string => {

    return randomBytes(16)
      .toString("hex");
  };