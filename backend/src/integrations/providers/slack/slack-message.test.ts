import assert from "node:assert/strict";

import {
  buildSlackMessage,
  resolveSlackInputField,
  escapeSlackText,
  SlackMessageError,
} from "./slack-message.builder.js";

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

const credentialId =
  "507f1f77bcf86cd799439011";

const channelId =
  "C0123456789";

const staticConfig = {

  credentialId,

  channelId,

  message:
    "AgentFlow workflow completed successfully.",

  format: "text",

  timeoutMs: 10000,
};

const dynamicConfig = {

  credentialId,

  channelId,

  messageField: "report.summary",

  format: "text",
};

const workflowInput = {

  report: {

    summary:
      "250 successful orders",

    status: "success",
  },
};

// Test 1: Static Slack message.

test("Build static Slack message", () => {

  const message =
    buildSlackMessage(
      staticConfig,
      {}
    );

  assert.equal(
    message.channelId,
    channelId
  );

  assert.equal(
    message.text,
    staticConfig.message
  );

  assert.equal(
    message.mrkdwn,
    false
  );
});

// Test 2: Dynamic Slack message.

test("Build dynamic Slack message", () => {

  const message =
    buildSlackMessage(
      dynamicConfig,
      workflowInput
    );

  assert.equal(
    message.text,
    "250 successful orders"
  );
});

// Test 3: Resolve nested fields.

test("Resolve nested workflow field", () => {

  assert.equal(

    resolveSlackInputField(
      workflowInput,
      "report.status"
    ),

    "success"
  );
});

// Test 4: Resolve array elements.

test("Resolve array input field", () => {

  assert.equal(

    resolveSlackInputField(

      {
        reports: [
          {
            summary: "First report",
          },
        ],
      },

      "reports.0.summary"
    ),

    "First report"
  );
});

// Test 5: Missing dynamic input.

test("Reject missing dynamic message field", () => {

  assert.throws(

    () => buildSlackMessage(
      dynamicConfig,
      {}
    ),

    SlackMessageError
  );
});

// Test 6: Unsafe property paths.

test("Reject unsafe property traversal", () => {

  assert.throws(

    () => resolveSlackInputField(

      {},

      "__proto__.constructor"
    ),

    SlackMessageError
  );
});

// Test 7: Inherited properties.

test("Reject inherited properties", () => {

  const input = Object.create({

    message: "Inherited message",
  });

  assert.equal(

    resolveSlackInputField(
      input,
      "message"
    ),

    undefined
  );
});

// Test 8: Property getters.

test("Do not execute property getters", () => {

  let getterExecuted = false;

  const input = {

    get message() {

      getterExecuted = true;

      return "Unsafe getter";
    },
  };

  assert.equal(

    resolveSlackInputField(
      input,
      "message"
    ),

    undefined
  );

  assert.equal(
    getterExecuted,
    false
  );
});

// Test 9: Serialize object input.

test("Serialize structured workflow data", () => {

  const message =
    buildSlackMessage(

      {

        ...dynamicConfig,

        messageField: "report",
      },

      workflowInput
    );

  assert.deepEqual(

    JSON.parse(message.text),

    workflowInput.report
  );
});

// Test 10: Numeric message.

test("Support numeric workflow values", () => {

  const message =
    buildSlackMessage(

      {

        ...dynamicConfig,

        messageField: "count",
      },

      {
        count: 250,
      }
    );

  assert.equal(
    message.text,
    "250"
  );
});

// Test 11: Boolean message.

test("Support boolean workflow values", () => {

  const message =
    buildSlackMessage(

      {

        ...dynamicConfig,

        messageField: "status",
      },

      {
        status: false,
      }
    );

  assert.equal(
    message.text,
    "false"
  );
});

// Test 12: Empty message.

test("Reject empty static message", () => {

  assert.throws(

    () => buildSlackMessage(

      {

        ...staticConfig,

        message: "   ",
      },

      {}
    ),

    SlackMessageError
  );
});

// Test 13: Conflicting configuration.

test("Reject static and dynamic message conflict", () => {

  assert.throws(

    () => buildSlackMessage(

      {

        ...staticConfig,

        messageField: "report.summary",
      },

      workflowInput
    ),

    SlackMessageError
  );
});

// Test 14: Slack special characters.

test("Escape Slack special characters", () => {

  assert.equal(

    escapeSlackText("A & B < C > D"),

    "A &amp; B &lt; C &gt; D"
  );
});

// Test 15: Dynamic mention protection.

test("Escape dynamic Slack mentions", () => {

  const message =
    buildSlackMessage(

      dynamicConfig,

      {
        report: {

          summary:
            "<!channel> Urgent notification",
        },
      }
    );

  assert.equal(

    message.text,

    "&lt;!channel&gt; Urgent notification"
  );

  assert.equal(
    message.mrkdwn,
    false
  );
});

// Test 16: Static Markdown.

test("Preserve authored Slack Markdown", () => {

  const message =
    buildSlackMessage(

      {

        ...staticConfig,

        message:
          "*Daily Report*",

        format: "mrkdwn",
      },

      {}
    );

  assert.equal(
    message.text,
    "*Daily Report*"
  );

  assert.equal(
    message.mrkdwn,
    true
  );
});

// Test 17: Dynamic Markdown protection.

test("Disable Markdown for dynamic messages", () => {

  const message =
    buildSlackMessage(

      {

        ...dynamicConfig,

        format: "mrkdwn",
      },

      {
        report: {

          summary:
            "*Report* <!everyone>",
        },
      }
    );

  assert.equal(
    message.mrkdwn,
    false
  );

  assert.equal(

    message.text,

    "*Report* &lt;!everyone&gt;"
  );
});

// Test 18: Oversized dynamic message.

test("Reject oversized dynamic message", () => {

  assert.throws(

    () => buildSlackMessage(

      dynamicConfig,

      {
        report: {

          summary:
            "a".repeat(4001),
        },
      }
    ),

    SlackMessageError
  );
});

// Test 19: Escaped message length.

test("Validate message size after escaping", () => {

  assert.throws(

    () => buildSlackMessage(

      dynamicConfig,

      {
        report: {

          summary:
            "&".repeat(1000),
        },
      }
    ),

    SlackMessageError
  );
});

// Test 20: Invalid destination channel.

test("Reject invalid Slack channel ID", () => {

  assert.throws(

    () => buildSlackMessage(

      {

        ...staticConfig,

        channelId: "#general",
      },

      {}
    ),

    SlackMessageError
  );
});

// Final test report.

console.log("\n================================");

console.log(`Passed: ${passed}`);

console.log(`Failed: ${failed}`);

console.log("================================");

if (failed > 0) {

  process.exitCode = 1;
}