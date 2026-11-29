import assert from "node:assert/strict";

import {
  NodeType,
  type WorkflowNode,
  type WorkflowEdge,
} from "../types/workflow.types.js";

import type {
  ExecutionContext,
} from "../types/execution.types.js";

import {
  createAIAgentHandler,
} from "./handlers/ai-agent.handler.js";

import {
  registerNodeHandlers,
} from "./register-handlers.js";

import {
  workflowExecutionEngine,
} from "./execution.engine.js";

import {
  validateNodeConfiguration,
} from "./node-config.validator.js";

const createContext = (
  input: Record<string, unknown> = {}
): ExecutionContext => ({

  executionId: "ai-execution-test",

  workflowId: "ai-workflow-test",

  ownerId: "test-user",

  triggerInput: input,

  nodeOutputs: new Map(),

  signal: AbortSignal.timeout(150000),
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

const createMockLLM = (
  text: string
) => ({

  generateText: async () => ({

    text,

    model: "mock-gemini",

    usage: {
      inputTokens: 10,
      outputTokens: 5,
      totalTokens: 15,
    },

    durationMs: 1,
  }),
});

const runTests = async () => {

  registerNodeHandlers();

  const textNode = createNode(
    "ai-agent",
    NodeType.AI_AGENT,
    {
      systemPrompt:
        "You are a professional assistant.",

      instruction:
        "Summarize the input.",

      outputFormat: "text",
    }
  );

  // TEST 1: Configuration validation.

  assert.equal(
    validateNodeConfiguration(
      textNode
    ).valid,
    true
  );

  console.log(
    "PASS: AI node configuration"
  );

  // TEST 2: Text generation.

  const textHandler =
    createAIAgentHandler(
      createMockLLM(
        "Customer needs assistance."
      )
    );

  const textResult = await textHandler({

    node: textNode,

    input: {
      complaint:
        "My order has not arrived.",
    },

    context: createContext(),
  });

  assert.equal(
    textResult.output,
    "Customer needs assistance."
  );

  console.log(
    "PASS: AI text generation"
  );

  // TEST 3: JSON generation.

  const jsonNode: WorkflowNode = {

    ...textNode,

    config: {
      ...textNode.config,

      outputFormat: "json",
    },
  };

  const jsonHandler =
    createAIAgentHandler(
      createMockLLM(
        '{"priority":"high","sentiment":"negative"}'
      )
    );

  const jsonResult = await jsonHandler({

    node: jsonNode,

    input: {
      complaint:
        "I have been charged twice.",
    },

    context: createContext(),
  });

  assert.deepEqual(
    jsonResult.output,
    {
      priority: "high",
      sentiment: "negative",
    }
  );

  console.log(
    "PASS: AI JSON output"
  );

  // TEST 4: Reject malformed JSON.

  const invalidHandler =
    createAIAgentHandler(
      createMockLLM(
        "This is not valid JSON."
      )
    );

  await assert.rejects(
    () => invalidHandler({

      node: jsonNode,

      input: {},

      context: createContext(),
    }),

    /invalid JSON/
  );

  console.log(
    "PASS: Invalid AI output rejected"
  );

  // TEST 5: Include AI metadata.

  const metadataResult =
    await textHandler({

      node: {
        ...textNode,

        config: {
          ...textNode.config,

          includeMetadata: true,
        },
      },

      input: {},

      context: createContext(),
    });

  assert.deepEqual(
    metadataResult.output,
    {
      result:
        "Customer needs assistance.",

      metadata: {
        model: "mock-gemini",

        usage: {
          inputTokens: 10,
          outputTokens: 5,
          totalTokens: 15,
        },

        durationMs: 1,
      },
    }
  );

  console.log(
    "PASS: AI usage metadata"
  );

  // TEST 6: Reject invalid configuration.

  assert.equal(
    validateNodeConfiguration({
      ...textNode,

      config: {
        outputFormat: "xml",
      },
    }).valid,
    false
  );

  console.log(
    "PASS: Invalid configuration rejected"
  );

  // TEST 7: Actual Gemini-powered workflow.

  console.log(
    "\nExecuting live AI-powered workflow..."
  );

  const nodes: WorkflowNode[] = [

    createNode(
      "start",
      NodeType.MANUAL_TRIGGER
    ),

    createNode(
      "ai",
      NodeType.AI_AGENT,
      {
        systemPrompt:
          "You are a customer support classification assistant.",

        instruction:
          "Classify the complaint. Return a JSON object with priority (high or normal), sentiment (positive, neutral or negative), and a short summary. Duplicate payment charges must have high priority.",

        outputFormat: "json",
      }
    ),

    createNode(
      "condition",
      NodeType.CONDITION,
      {
        field: "priority",

        operator: "equals",

        value: "high",
      }
    ),

    createNode(
      "urgent",
      NodeType.TRANSFORM,
      {
        operation: "merge",

        values: {
          action: "escalate",
        },
      }
    ),

    createNode(
      "normal",
      NodeType.TRANSFORM,
      {
        operation: "merge",

        values: {
          action: "standard_support",
        },
      }
    ),

    createNode(
      "output",
      NodeType.OUTPUT
    ),
  ];

  const edges: WorkflowEdge[] = [

    {
      id: "e1",
      source: "start",
      target: "ai",
    },

    {
      id: "e2",
      source: "ai",
      target: "condition",
    },

    {
      id: "e3",
      source: "condition",
      target: "urgent",
      sourceHandle: "true",
    },

    {
      id: "e4",
      source: "condition",
      target: "normal",
      sourceHandle: "false",
    },

    {
      id: "e5",
      source: "urgent",
      target: "output",
    },

    {
      id: "e6",
      source: "normal",
      target: "output",
    },
  ];

  const result =
    await workflowExecutionEngine.execute({

      nodes,

      edges,

      context: createContext({

        customer: "Alex",

        complaint:
          "My credit card was charged twice for the same order. Please resolve this immediately.",
      }),
    });

  console.log(
    "\n========== AI WORKFLOW OUTPUT =========="
  );

  console.log(
    JSON.stringify(
      result.output,
      null,
      2
    )
  );

  const output =
    result.output as Record<string, unknown>;

  assert.equal(
    output.priority,
    "high"
  );

  assert.equal(
    output.action,
    "escalate"
  );

  console.log(
    "PASS: Live AI workflow execution"
  );

  console.log(
    "\nAll AI agent handler tests passed."
  );
};

runTests().catch((error) => {

  console.error(
    error instanceof Error
      ? error.message
      : "AI agent handler test failed"
  );

  process.exitCode = 1;
});