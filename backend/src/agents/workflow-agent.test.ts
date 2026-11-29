import assert from "node:assert/strict";

import {
  WorkflowAgent,
  workflowAgent,
} from "./workflow-agent.js";

import type {
  WorkflowPlanResult,
} from "./workflow-planner.js";

import {
  NodeType,
} from "../types/workflow.types.js";

import {
  validateAllNodeConfigurations,
} from "../workflows/node-config.validator.js";

const createProposal = (
  valid: boolean
): WorkflowPlanResult => ({
  supported: true,

  explanation: "Test workflow",

  assumptions: [],
  limitations: [],

  exampleInput: {
    name: "AgentFlow",
  },

  model: "mock-model",
  durationMs: 1,

  workflow: {
    name: "Test Workflow",
    description: "Agent validation test",
    tags: ["test"],

    nodes: [
      {
        id: "start",
        type: NodeType.MANUAL_TRIGGER,
        label: "Start",
        position: { x: 0, y: 0 },
        config: {},
      },

      {
        id: "transform",
        type: NodeType.TRANSFORM,
        label: "Transform",
        position: { x: 200, y: 0 },

        config: {
          operation: valid
            ? "uppercase"
            : "multiply",

          field: "name",
        },
      },

      {
        id: "output",
        type: NodeType.OUTPUT,
        label: "Output",
        position: { x: 400, y: 0 },
        config: {},
      },
    ],

    edges: [
      {
        id: "e1",
        source: "start",
        target: "transform",
      },

      {
        id: "e2",
        source: "transform",
        target: "output",
      },
    ],
  },
});

const runTests = async () => {

  const instruction =
    "Create a workflow that converts a name to uppercase.";

  // TEST 1: Reject invalid configuration.

  const invalidProposal =
    createProposal(false);

  const validation =
    validateAllNodeConfigurations(
      invalidProposal.workflow!.nodes
    );

  assert.equal(
    validation.valid,
    false
  );

  console.log(
    "PASS: Invalid configuration rejected"
  );

  // TEST 2: Accept valid configuration.

  const validProposal =
    createProposal(true);

  assert.equal(
    validateAllNodeConfigurations(
      validProposal.workflow!.nodes
    ).valid,
    true
  );

  console.log(
    "PASS: Valid configuration accepted"
  );

  // TEST 3: First attempt success.

  const successfulAgent =
    new WorkflowAgent(async () =>
      createProposal(true)
    );

  const success =
    await successfulAgent.generate(
      instruction
    );

  assert.equal(
    success.status,
    "completed"
  );

  assert.equal(success.attempts, 1);

  console.log(
    "PASS: First attempt success"
  );

  // TEST 4: Automatic self-correction.

  let callCount = 0;

  const repairingAgent =
    new WorkflowAgent(async (prompt) => {

      callCount++;

      if (callCount === 1) {
        return createProposal(false);
      }

      assert.ok(
        prompt.includes(
          "Validation feedback:"
        )
      );

      return createProposal(true);
    });

  const repaired =
    await repairingAgent.generate(
      instruction
    );

  assert.equal(
    repaired.status,
    "completed"
  );

  assert.equal(repaired.attempts, 2);

  assert.ok(repaired.proposal);

  console.log(
    "PASS: Automatic workflow repair"
  );

  // TEST 5: Maximum retry limit.

  const failingAgent =
    new WorkflowAgent(async () =>
      createProposal(false)
    );

  const failed =
    await failingAgent.generate(
      instruction
    );

  assert.equal(failed.status, "failed");

  assert.equal(failed.attempts, 3);

  assert.equal(failed.proposal, null);

  console.log(
    "PASS: Maximum repair attempts enforced"
  );

  // TEST 6: Unsupported request.

  const unsupportedAgent =
    new WorkflowAgent(async () => ({
      ...createProposal(true),

      supported: false,

      workflow: null,

      limitations: [
        "Gmail integration is unavailable",
      ],
    }));

  const unsupported =
    await unsupportedAgent.generate(
      "Automatically monitor incoming Gmail messages."
    );

  assert.equal(
    unsupported.status,
    "unsupported"
  );

  assert.equal(unsupported.attempts, 1);

  console.log(
    "PASS: Unsupported automation handled"
  );

  // TEST 7: Provider failure.

  const providerFailureAgent =
    new WorkflowAgent(async () => {
      throw new Error("503 Service Unavailable");
    });

  const providerFailure =
    await providerFailureAgent.generate(
      instruction
    );

  assert.equal(
    providerFailure.status,
    "failed"
  );

  assert.equal(
    providerFailure.attempts,
    1
  );

  console.log(
    "PASS: Provider failure handled safely"
  );

  // TEST 8: Actual Gemini integration.

  console.log(
    "\nTesting live Gemini LangGraph agent..."
  );

  const liveResult =
    await workflowAgent.generate(
      "Create a workflow that accepts an object with a name field, converts the name to uppercase, and returns the uppercase string."
    );

  assert.equal(
    liveResult.status,
    "completed"
  );

  assert.ok(liveResult.proposal?.workflow);

  console.log(
    "\n========== AGENT RESULT =========="
  );

  console.log(
    JSON.stringify(liveResult, null, 2)
  );

  console.log(
    "\nPASS: Live Gemini LangGraph integration"
  );

  console.log(
    "\nAll workflow agent tests passed."
  );
};

runTests().catch((error) => {

  console.error(
    error instanceof Error
      ? error.message
      : "Workflow agent test failed"
  );

  process.exitCode = 1;
});