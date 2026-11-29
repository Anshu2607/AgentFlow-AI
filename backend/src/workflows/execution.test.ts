import assert from "node:assert/strict";

import {
  NodeType,
  type WorkflowNode,
  type WorkflowEdge,
} from "../types/workflow.types.js";

import {
  NodeExecutionStatus,
  type ExecutionContext,
} from "../types/execution.types.js";

import {
  registerNodeHandlers,
} from "./register-handlers.js";

import {
  workflowExecutionEngine,
} from "./execution.engine.js";

registerNodeHandlers();

const createContext = (
  input: Record<string, unknown>
): ExecutionContext => ({
  executionId: "test-execution",
  workflowId: "test-workflow",
  ownerId: "test-user",

  triggerInput: input,

  nodeOutputs: new Map(),

  signal: new AbortController().signal,
});

const createNode = (
  id: string,
  type: NodeType,
  config: Record<string, unknown> = {}
): WorkflowNode => ({
  id,
  type,
  label: id,
  position: {
    x: 0,
    y: 0,
  },
  config,
});

const runTests = async () => {

  // TEST 1: Sequential execution

  const sequentialNodes = [
    createNode(
      "start",
      NodeType.MANUAL_TRIGGER
    ),

    createNode(
      "transform",
      NodeType.TRANSFORM,
      {
        operation: "uppercase",
        field: "name",
      }
    ),

    createNode(
      "output",
      NodeType.OUTPUT
    ),
  ];

  const sequentialEdges: WorkflowEdge[] = [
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
  ];

  const sequentialResult =
    await workflowExecutionEngine.execute({
      nodes: sequentialNodes,
      edges: sequentialEdges,

      context: createContext({
        name: "AgentFlow",
      }),
    });

  assert.equal(
    sequentialResult.output,
    "AGENTFLOW"
  );

  assert.equal(
    sequentialResult.nodeResults.length,
    3
  );

  console.log("PASS: Sequential execution");


  // TEST 2: Conditional branching

  const conditionalNodes = [

    createNode(
      "start",
      NodeType.MANUAL_TRIGGER
    ),

    createNode(
      "condition",
      NodeType.CONDITION,
      {
        field: "amount",
        operator: "greater_or_equal",
        value: 5000,
      }
    ),

    createNode(
      "premium",
      NodeType.TRANSFORM,
      {
        operation: "merge",
        values: {
          category: "premium",
        },
      }
    ),

    createNode(
      "standard",
      NodeType.TRANSFORM,
      {
        operation: "merge",
        values: {
          category: "standard",
        },
      }
    ),

    createNode(
      "output",
      NodeType.OUTPUT
    ),
  ];

  const conditionalEdges: WorkflowEdge[] = [

    {
      id: "e1",
      source: "start",
      target: "condition",
    },

    {
      id: "e2",
      source: "condition",
      target: "premium",
      sourceHandle: "true",
    },

    {
      id: "e3",
      source: "condition",
      target: "standard",
      sourceHandle: "false",
    },

    {
      id: "e4",
      source: "premium",
      target: "output",
    },

    {
      id: "e5",
      source: "standard",
      target: "output",
    },
  ];

  const premiumResult =
    await workflowExecutionEngine.execute({
      nodes: conditionalNodes,
      edges: conditionalEdges,

      context: createContext({
        amount: 7500,
      }),
    });

  assert.deepEqual(
    premiumResult.output,
    {
      amount: 7500,
      category: "premium",
    }
  );

  assert.equal(
    premiumResult.nodeResults.find(
      (node) => node.nodeId === "standard"
    )?.status,
    NodeExecutionStatus.SKIPPED
  );

  console.log("PASS: True branch execution");


  // TEST 3: False branch

  const standardResult =
    await workflowExecutionEngine.execute({
      nodes: conditionalNodes,
      edges: conditionalEdges,

      context: createContext({
        amount: 1000,
      }),
    });

  assert.deepEqual(
    standardResult.output,
    {
      amount: 1000,
      category: "standard",
    }
  );

  assert.equal(
    standardResult.nodeResults.find(
      (node) => node.nodeId === "premium"
    )?.status,
    NodeExecutionStatus.SKIPPED
  );

  console.log("PASS: False branch execution");


  // TEST 4: Failure handling

  const failureNodes = [
    createNode(
      "start",
      NodeType.MANUAL_TRIGGER
    ),

    createNode(
      "transform",
      NodeType.TRANSFORM,
      {
        operation: "uppercase",
        field: "amount",
      }
    ),

    createNode(
      "output",
      NodeType.OUTPUT
    ),
  ];

  const recordedStatuses: string[] = [];

  await assert.rejects(
    () =>
      workflowExecutionEngine.execute({
        nodes: failureNodes,
        edges: sequentialEdges,

        context: createContext({
          amount: 7500,
        }),

        onNodeUpdate: async (result) => {
          recordedStatuses.push(
            `${result.nodeId}:${result.status}`
          );
        },
      }),

    /Uppercase operation requires a string/
  );

  assert.ok(
    recordedStatuses.includes(
      "transform:failed"
    )
  );

  assert.ok(
    !recordedStatuses.includes(
      "output:running"
    )
  );

  console.log("PASS: Execution failure handling");


  // TEST 5: Unsupported node handler

  const unsupportedNodes = [
    createNode(
      "start",
      NodeType.MANUAL_TRIGGER
    ),

    createNode(
      "transform",
      NodeType.AI_AGENT
    ),

    createNode(
      "output",
      NodeType.OUTPUT
    ),
  ];

  await assert.rejects(
    () =>
      workflowExecutionEngine.execute({
        nodes: unsupportedNodes,
        edges: sequentialEdges,
        context: createContext({}),
      }),

    /Unsupported node type/
  );

  console.log("PASS: Unsupported node rejected");


  // TEST 6: Cancellation

  const controller = new AbortController();

  controller.abort();

  await assert.rejects(() =>
    workflowExecutionEngine.execute({
      nodes: sequentialNodes,
      edges: sequentialEdges,

      context: {
        ...createContext({
          name: "AgentFlow",
        }),

        signal: controller.signal,
      },
    })
  );

  console.log("PASS: Execution cancellation");


  console.log(
    "\nAll workflow execution tests passed."
  );
};

runTests().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});