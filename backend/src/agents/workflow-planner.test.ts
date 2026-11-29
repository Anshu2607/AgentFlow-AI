import assert from "node:assert/strict";

import {
  workflowPlanner,
} from "./workflow-planner.js";

import {
  registerNodeHandlers,
} from "../workflows/register-handlers.js";

import {
  workflowExecutionEngine,
} from "../workflows/execution.engine.js";

import type {
  ExecutionContext,
} from "../types/execution.types.js";

const runTests = async (): Promise<void> => {

  registerNodeHandlers();

  const instruction = `
    Create a workflow that receives an order
    containing customer and amount fields.

    If amount is greater than or equal to 5000,
    add category premium to the original object.

    Otherwise add category standard.

    Return the complete processed order.
  `;

  console.log(
    "\nGenerating workflow using Gemini..."
  );

  const result =
    await workflowPlanner.generate(
      instruction
    );

  assert.equal(
    result.supported,
    true,
    "Expected a supported workflow"
  );

  assert.ok(
    result.workflow,
    "Expected a generated workflow"
  );

  const workflow = result.workflow;

  console.log(
    "\n========== GENERATED WORKFLOW =========="
  );

  console.log(
    JSON.stringify(workflow, null, 2)
  );

  console.log(
    "\n========== AI EXPLANATION =========="
  );

  console.log(result.explanation);

  console.log("\nModel:", result.model);

  console.log(
    "Generation duration:",
    `${result.durationMs} ms`
  );

  console.log(
    "Nodes:",
    workflow.nodes?.length
  );

  console.log(
    "Edges:",
    workflow.edges?.length
  );

  console.log(
    "\nPASS: AI workflow generation"
  );

  const executeGeneratedWorkflow = async (
    amount: number
  ) => {

    const context: ExecutionContext = {
      executionId: "ai-test-execution",
      workflowId: "ai-test-workflow",
      ownerId: "ai-test-user",

      triggerInput: {
        customer: "Alex",
        amount,
      },

      nodeOutputs: new Map(),

      signal:
        AbortSignal.timeout(60000),
    };

    return workflowExecutionEngine.execute({
      nodes: workflow.nodes ?? [],
      edges: workflow.edges ?? [],
      context,
    });
  };

  // Test premium order.

  const premium =
    await executeGeneratedWorkflow(7500);

  assert.deepEqual(
    premium.output,
    {
      customer: "Alex",
      amount: 7500,
      category: "premium",
    }
  );

  console.log(
    "PASS: AI-generated premium branch"
  );

  // Test standard order.

  const standard =
    await executeGeneratedWorkflow(1000);

  assert.deepEqual(
    standard.output,
    {
      customer: "Alex",
      amount: 1000,
      category: "standard",
    }
  );

  console.log(
    "PASS: AI-generated standard branch"
  );

  // Test threshold boundary.

  const boundary =
    await executeGeneratedWorkflow(5000);

  assert.deepEqual(
    boundary.output,
    {
      customer: "Alex",
      amount: 5000,
      category: "premium",
    }
  );

  console.log(
    "PASS: AI-generated threshold boundary"
  );

  console.log(
    "\n========== EXECUTION OUTPUT =========="
  );

  console.log(
    JSON.stringify(
      premium.output,
      null,
      2
    )
  );

  console.log(
    "\nAll AI workflow planner tests passed."
  );
};

runTests().catch((error) => {

  console.error(
    "AI workflow planner test failed."
  );

  console.error(
    error instanceof Error
      ? error.message
      : "Unknown planner error"
  );

  process.exitCode = 1;
});