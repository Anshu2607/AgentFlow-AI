import assert from "node:assert/strict";

import {
  validateSlackBotToken,
  parseRetryAfter,
  normalizeSlackApiError,
  SlackClientError,
} from "./slack.client.js";

let passed = 0;

let failed = 0;

const test = (
  name: string,
  callback: () => void
): void => {
  try {
    callback();

    passed++;

    console.log(`PASS: ${name}`);

  } catch (error) {
    failed++;

    console.error(`FAIL: ${name}`);

    console.error(error);
  }
};

test("Accept valid bot token format", () => {
  assert.equal(
    validateSlackBotToken(
      "xoxb-123456789-test-token"
    ),

    "xoxb-123456789-test-token"
  );
});

test("Reject empty bot token", () => {
  assert.throws(
    () => validateSlackBotToken(""),

    SlackClientError
  );
});

test("Reject user access token", () => {
  assert.throws(
    () => validateSlackBotToken("xoxp-test-token"),

    SlackClientError
  );
});

test("Reject token header injection", () => {
  assert.throws(
    () => validateSlackBotToken(
      "xoxb-test\r\nAuthorization: invalid"
    ),

    SlackClientError
  );
});

test("Reject oversized bot token", () => {
  assert.throws(
    () => validateSlackBotToken(
      "xoxb-" + "a".repeat(2049)
    ),

    SlackClientError
  );
});

test("Parse valid Retry-After header", () => {
  assert.equal(
    parseRetryAfter("30"),
    30
  );
});

test("Handle missing Retry-After header", () => {
  assert.equal(
    parseRetryAfter(null),
    undefined
  );
});

test("Reject invalid Retry-After header", () => {
  assert.equal(
    parseRetryAfter("invalid"),
    undefined
  );
});

test("Reject negative Retry-After header", () => {
  assert.equal(
    parseRetryAfter("-5"),
    undefined
  );
});

test("Normalize authentication failure", () => {
  const error = normalizeSlackApiError(
    "invalid_auth",
    200
  );

  assert.equal(
    error.code,
    "AUTHENTICATION_FAILED"
  );
});

test("Normalize revoked bot token", () => {
  const error = normalizeSlackApiError(
    "token_revoked",
    200
  );

  assert.equal(
    error.code,
    "AUTHENTICATION_FAILED"
  );
});

test("Normalize missing permissions", () => {
  const error = normalizeSlackApiError(
    "missing_scope",
    200
  );

  assert.equal(
    error.code,
    "PERMISSION_DENIED"
  );
});

test("Normalize missing Slack channel", () => {
  const error = normalizeSlackApiError(
    "channel_not_found",
    200
  );

  assert.equal(
    error.code,
    "CHANNEL_NOT_FOUND"
  );
});

test("Normalize missing bot membership", () => {
  const error = normalizeSlackApiError(
    "not_in_channel",
    200
  );

  assert.equal(
    error.code,
    "CHANNEL_UNAVAILABLE"
  );
});

test("Normalize archived Slack channel", () => {
  const error = normalizeSlackApiError(
    "is_archived",
    200
  );

  assert.equal(
    error.code,
    "CHANNEL_UNAVAILABLE"
  );
});

test("Normalize rate limit response", () => {
  const error = normalizeSlackApiError(
    "ratelimited",
    429,
    60
  );

  assert.equal(
    error.code,
    "RATE_LIMITED"
  );

  assert.equal(
    error.retryAfterSeconds,
    60
  );
});

test("Normalize invalid message", () => {
  const error = normalizeSlackApiError(
    "msg_too_long",
    200
  );

  assert.equal(
    error.code,
    "INVALID_MESSAGE"
  );
});

test("Sanitize unknown Slack API errors", () => {
  const error = normalizeSlackApiError(
    "sensitive-provider-response",
    200
  );

  assert.equal(
    error.code,
    "API_ERROR"
  );

  assert.equal(
    error.message.includes(
      "sensitive-provider-response"
    ),
    false
  );

  assert.equal(
    error.deliveryUncertain,
    true
  );
});

console.log("\n================================");

console.log(`Passed: ${passed}`);

console.log(`Failed: ${failed}`);

console.log("================================");

if (failed > 0) {
  process.exitCode = 1;
}