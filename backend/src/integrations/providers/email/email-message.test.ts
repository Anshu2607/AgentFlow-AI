import assert from "node:assert/strict";

import {
  buildEmailMessage,
  resolveInputField,
  escapeHtml,
  EmailMessageError,
} from "./email-message.builder.js";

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

const staticConfig = {

  credentialId,

  to: ["customer@example.com"],

  subject: "Daily Report",

  body: "Your report is ready.",

  format: "text",

  timeoutMs: 20000,
};

const dynamicConfig = {

  credentialId,

  toField: "customer.email",

  subjectField: "report.subject",

  bodyField: "report.content",

  format: "text",
};

const workflowInput = {

  customer: {

    email: "customer@example.com",
  },

  report: {

    subject: "Generated Report",

    content: "125 successful orders",
  },
};

// Test 1: Static email.

test("Build static email message", () => {

  const message =
    buildEmailMessage(staticConfig, {});

  assert.deepEqual(

    message.to,

    ["customer@example.com"]
  );

  assert.equal(

    message.subject,

    "Daily Report"
  );

  assert.equal(

    message.body,

    "Your report is ready."
  );
});

// Test 2: Dynamic email.

test("Build dynamic email message", () => {

  const message =
    buildEmailMessage(

      dynamicConfig,

      workflowInput
    );

  assert.deepEqual(

    message.to,

    ["customer@example.com"]
  );

  assert.equal(

    message.subject,

    "Generated Report"
  );

  assert.equal(

    message.body,

    "125 successful orders"
  );
});

// Test 3: Resolve nested input.

test("Resolve nested input fields", () => {

  assert.equal(

    resolveInputField(

      workflowInput,

      "customer.email"
    ),

    "customer@example.com"
  );
});

// Test 4: Resolve array elements.

test("Resolve array input fields", () => {

  const input = {

    customers: [

      {
        email: "first@example.com",
      },

    ],
  };

  assert.equal(

    resolveInputField(

      input,

      "customers.0.email"
    ),

    "first@example.com"
  );
});

// Test 5: Missing dynamic field.

test("Reject missing dynamic input field", () => {

  assert.throws(

    () => buildEmailMessage(

      dynamicConfig,

      {}
    ),

    EmailMessageError
  );
});

// Test 6: Unsafe prototype access.

test("Reject unsafe prototype paths", () => {

  assert.throws(

    () => resolveInputField(

      {},

      "__proto__.constructor"
    ),

    EmailMessageError
  );
});

// Test 7: Inherited properties.

test("Reject inherited property access", () => {

  const input = Object.create({

    email: "inherited@example.com",
  });

  assert.equal(

    resolveInputField(

      input,

      "email"
    ),

    undefined
  );
});

// Test 8: Getter execution.

test("Do not execute property getters", () => {

  let getterExecuted = false;

  const input = {

    get email() {

      getterExecuted = true;

      return "test@example.com";
    },
  };

  assert.equal(

    resolveInputField(input, "email"),

    undefined
  );

  assert.equal(

    getterExecuted,

    false
  );
});

// Test 9: Dynamic recipient arrays.

test("Support dynamic recipient arrays", () => {

  const message =
    buildEmailMessage(

      {
        ...staticConfig,

        to: [],

        toField: "recipients",
      },

      {
        recipients: [

          "first@example.com",

          "second@example.com",
        ],
      }
    );

  assert.equal(message.to.length, 2);
});

// Test 10: Comma-separated recipients.

test("Support comma-separated recipients", () => {

  const message =
    buildEmailMessage(

      {
        ...staticConfig,

        to: [],

        toField: "recipients",
      },

      {
        recipients:
          "first@example.com, second@example.com",
      }
    );

  assert.equal(message.to.length, 2);
});

// Test 11: Invalid dynamic email address.

test("Reject invalid dynamic email addresses", () => {

  assert.throws(

    () => buildEmailMessage(

      dynamicConfig,

      {

        ...workflowInput,

        customer: {

          email: "invalid-email",
        },
      }
    ),

    EmailMessageError
  );
});

// Test 12: Duplicate recipients.

test("Reject duplicate recipients", () => {

  assert.throws(

    () => buildEmailMessage(

      {
        ...staticConfig,

        cc: ["CUSTOMER@example.com"],
      },

      {}
    ),

    EmailMessageError
  );
});

// Test 13: Maximum recipient limit.

test("Reject excessive dynamic recipients", () => {

  const recipients = Array.from(

    { length: 11 },

    (_, index) =>
      `customer${index}@example.com`
  );

  assert.throws(

    () => buildEmailMessage(

      {
        ...staticConfig,

        to: [],

        toField: "recipients",
      },

      { recipients }
    ),

    EmailMessageError
  );
});

// Test 14: Subject header injection.

test("Reject dynamic subject header injection", () => {

  assert.throws(

    () => buildEmailMessage(

      dynamicConfig,

      {

        ...workflowInput,

        report: {

          ...workflowInput.report,

          subject:
            "Report\r\nBcc: attacker@example.com",
        },
      }
    ),

    EmailMessageError
  );
});

// Test 15: Oversized subject.

test("Reject oversized subject", () => {

  assert.throws(

    () => buildEmailMessage(

      {
        ...staticConfig,

        subject: "a".repeat(251),
      },

      {}
    ),

    EmailMessageError
  );
});

// Test 16: Serialize structured message input.

test("Serialize object-based message content", () => {

  const message =
    buildEmailMessage(

      {

        ...staticConfig,

        body: "",

        bodyField: "report",
      },

      {

        report: {

          orders: 125,

          status: "success",
        },
      }
    );

  assert.deepEqual(

    JSON.parse(message.body),

    {

      orders: 125,

      status: "success",
    }
  );
});

// Test 17: Escape HTML content.

test("Escape untrusted HTML content", () => {

  assert.equal(

    escapeHtml("<script>alert(1)</script>"),

    "&lt;script&gt;alert(1)&lt;/script&gt;"
  );
});

// Test 18: Dynamic HTML email.

test("Protect dynamic HTML email content", () => {

  const message =
    buildEmailMessage(

      {

        ...dynamicConfig,

        format: "html",
      },

      {

        ...workflowInput,

        report: {

          ...workflowInput.report,

          content: "<script>alert(1)</script>",
        },
      }
    );

  assert.equal(

    message.body.includes("<script>"),

    false
  );

  assert.equal(

    message.body.includes("&lt;script&gt;"),

    true
  );
});

// Test 19: Static HTML email.

test("Preserve explicitly authored static HTML", () => {

  const message =
    buildEmailMessage(

      {

        ...staticConfig,

        format: "html",

        body: "<h1>Daily Report</h1>",
      },

      {}
    );

  assert.equal(

    message.body,

    "<h1>Daily Report</h1>"
  );
});

// Test 20: Oversized message body.

test("Reject oversized dynamic message body", () => {

  assert.throws(

    () => buildEmailMessage(

      dynamicConfig,

      {

        ...workflowInput,

        report: {

          ...workflowInput.report,

          content: "a".repeat(100001),
        },
      }
    ),

    EmailMessageError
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