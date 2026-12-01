import assert from "node:assert/strict";

import {
  generateWebhookEndpointId,
  generateWebhookSecret,
  hashWebhookSecret,
  verifyWebhookToken,
  generateWebhookSignature,
  verifyWebhookSignature,
  generateWebhookEventId,
  isValidWebhookTimestamp,
} from "./webhook-security.js";

const runTests = (): void => {

  console.log(
    "\nRunning webhook security tests...\n"
  );

  // Test 1: Endpoint ID generation.

  const endpointId =
    generateWebhookEndpointId();

  assert.match(
    endpointId,
    /^[a-f0-9]{64}$/
  );

  console.log(
    "PASS: Endpoint ID generation"
  );

  // Test 2: Secret generation.

  const secret =
    generateWebhookSecret();

  assert.match(
    secret,
    /^whsec_[a-f0-9]{64}$/
  );

  assert.notEqual(
    secret,
    generateWebhookSecret()
  );

  console.log(
    "PASS: Secure secret generation"
  );

  // Test 3: Secret hashing.

  const secretHash =
    hashWebhookSecret(secret);

  assert.match(
    secretHash,
    /^[a-f0-9]{64}$/
  );

  assert.notEqual(
    secret,
    secretHash
  );

  console.log(
    "PASS: Secret hashing"
  );

  // Test 4: Valid secret token.

  assert.equal(
    verifyWebhookToken(
      secret,
      secretHash
    ),
    true
  );

  console.log(
    "PASS: Valid token authentication"
  );

  // Test 5: Invalid secret token.

  assert.equal(
    verifyWebhookToken(
      generateWebhookSecret(),
      secretHash
    ),
    false
  );

  assert.equal(
    verifyWebhookToken(
      "invalid-token",
      secretHash
    ),
    false
  );

  console.log(
    "PASS: Invalid token rejection"
  );

  // Prepare HMAC test data.

  const timestamp = String(
    Math.floor(Date.now() / 1000)
  );

  const eventId =
    generateWebhookEventId();

  const rawBody = Buffer.from(
    JSON.stringify({
      event: "order.created",
      orderId: "ORDER-1001",
      amount: 2500,
    }),
    "utf8"
  );

  const signature =
    generateWebhookSignature({
      secret,
      timestamp,
      eventId,
      rawBody,
    });

  // Test 6: Signature generation.

  assert.match(
    signature,
    /^sha256=[a-f0-9]{64}$/
  );

  console.log(
    "PASS: HMAC signature generation"
  );

  // Test 7: Valid HMAC signature.

  assert.equal(
    verifyWebhookSignature({
      secret,
      timestamp,
      eventId,
      rawBody,

      suppliedSignature:
        signature,
    }),
    true
  );

  console.log(
    "PASS: Valid signature verification"
  );

  // Test 8: Modified payload.

  const modifiedBody = Buffer.from(
    JSON.stringify({
      event: "order.created",
      orderId: "ORDER-1001",
      amount: 9999,
    }),
    "utf8"
  );

  assert.equal(
    verifyWebhookSignature({
      secret,
      timestamp,
      eventId,

      rawBody: modifiedBody,

      suppliedSignature:
        signature,
    }),
    false
  );

  console.log(
    "PASS: Modified payload rejection"
  );

  // Test 9: Invalid signing secret.

  assert.equal(
    verifyWebhookSignature({
      secret: generateWebhookSecret(),

      timestamp,
      eventId,
      rawBody,

      suppliedSignature:
        signature,
    }),
    false
  );

  console.log(
    "PASS: Incorrect signing secret rejection"
  );

  // Test 10: Expired timestamp.

  const expiredTimestamp = String(
    Math.floor(Date.now() / 1000) -
    600
  );

  assert.equal(
    isValidWebhookTimestamp(
      expiredTimestamp
    ),
    false
  );

  const expiredSignature =
    generateWebhookSignature({
      secret,

      timestamp: expiredTimestamp,

      eventId,
      rawBody,
    });

  assert.equal(
    verifyWebhookSignature({
      secret,

      timestamp: expiredTimestamp,

      eventId,
      rawBody,

      suppliedSignature:
        expiredSignature,
    }),
    false
  );

  console.log(
    "PASS: Expired request rejection"
  );

  // Test 11: Modified event ID.

  assert.equal(
    verifyWebhookSignature({
      secret,
      timestamp,

      eventId:
        generateWebhookEventId(),

      rawBody,

      suppliedSignature:
        signature,
    }),
    false
  );

  console.log(
    "PASS: Modified event ID rejection"
  );

  // Test 12: Malformed signature.

  assert.equal(
    verifyWebhookSignature({
      secret,
      timestamp,
      eventId,
      rawBody,

      suppliedSignature:
        "invalid-signature",
    }),
    false
  );

  console.log(
    "PASS: Malformed signature rejection"
  );

  console.log(
    "\nAll 12 webhook security tests passed.\n"
  );
};

runTests();