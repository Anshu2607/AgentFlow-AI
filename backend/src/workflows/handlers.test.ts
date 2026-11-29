import assert from "node:assert/strict";

import {
  NodeType,
} from "../types/workflow.types.js";

import type {
  ExecutionContext,
} from "../types/execution.types.js";

import {
  nodeRegistry,
} from "./node.registry.js";

import {
  registerNodeHandlers,
} from "./register-handlers.js";

registerNodeHandlers();

const context: ExecutionContext = {
  executionId: "test-execution",
  workflowId: "test-workflow",
  ownerId: "test-user",

  triggerInput: {
    name: "Alex",
    amount: 7500,
  },

  nodeOutputs: new Map(),

  signal: new AbortController().signal,
};

const executeNode = async (
  type: NodeType,
  input: unknown,
  config: Record<string, unknown> = {}
) => {
  const handler = nodeRegistry.get(type);

  return handler({
    node: {
      id: `test-${type}`,
      type,
      label: type,
      position: {
        x: 0,
        y: 0,
      },
      config,
    },

    input,
    context,
  });
};

const runTests = async () => {
  // Test 1: Manual trigger

  const trigger = await executeNode(
    NodeType.MANUAL_TRIGGER,
    null
  );

  assert.deepEqual(
    trigger.output,
    context.triggerInput
  );

  console.log("PASS: Manual trigger");

  // Test 2: Transform uppercase

  const uppercase = await executeNode(
    NodeType.TRANSFORM,
    { name: "Alex" },
    {
      operation: "uppercase",
      field: "name",
    }
  );

  assert.equal(
    uppercase.output,
    "ALEX"
  );

  console.log("PASS: Transform uppercase");

  // Test 3: Transform merge

  const merged = await executeNode(
    NodeType.TRANSFORM,
    { name: "Alex" },
    {
      operation: "merge",
      values: {
        status: "processed",
      },
    }
  );

  assert.deepEqual(merged.output, {
    name: "Alex",
    status: "processed",
  });

  console.log("PASS: Transform merge");

  // Test 4: True condition

  const trueCondition = await executeNode(
    NodeType.CONDITION,
    { amount: 7500 },
    {
      field: "amount",
      operator: "greater_or_equal",
      value: 5000,
    }
  );

  assert.equal(
    trueCondition.branch,
    "true"
  );

  console.log("PASS: True condition");

  // Test 5: False condition

  const falseCondition = await executeNode(
    NodeType.CONDITION,
    { amount: 1000 },
    {
      field: "amount",
      operator: "greater_or_equal",
      value: 5000,
    }
  );

  assert.equal(
    falseCondition.branch,
    "false"
  );

  console.log("PASS: False condition");

  // Test 6: Delay

  const delay = await executeNode(
    NodeType.DELAY,
    { message: "test" },
    {
      durationMs: 20,
    }
  );

  assert.deepEqual(delay.output, {
    message: "test",
  });

  console.log("PASS: Delay handler");

  // Test 7: Output

  const output = await executeNode(
    NodeType.OUTPUT,
    { result: "Success" },
    {
      field: "result",
    }
  );

  assert.equal(
    output.output,
    "Success"
  );

  console.log("PASS: Output handler");

  // Test 8: Invalid configuration

  await assert.rejects(() =>
    executeNode(
      NodeType.DELAY,
      {},
      {
        durationMs: -100,
      }
    )
  );

  console.log("PASS: Invalid configuration rejected");

  console.log("\nAll node handler tests passed.");
};

runTests().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});