import assert from "node:assert/strict";

import {
  NodeType,
  type WorkflowNode,
  type WorkflowEdge,
} from "../types/workflow.types.js";

import {
  validateWorkflowGraph,
} from "./graph.validator.js";

import {
  topologicalSort,
} from "./topological-sort.js";

const nodes: WorkflowNode[] = [
  {
    id: "A",
    type: NodeType.MANUAL_TRIGGER,
    label: "Start",
    position: { x: 0, y: 0 },
    config: {},
  },
  {
    id: "B",
    type: NodeType.TRANSFORM,
    label: "Process data",
    position: { x: 200, y: 0 },
    config: {},
  },
  {
    id: "C",
    type: NodeType.OUTPUT,
    label: "Result",
    position: { x: 400, y: 0 },
    config: {},
  },
];

const validEdges: WorkflowEdge[] = [
  {
    id: "e1",
    source: "A",
    target: "B",
  },
  {
    id: "e2",
    source: "B",
    target: "C",
  },
];

// Test 1: Valid workflow

assert.equal(
  validateWorkflowGraph(
    nodes,
    validEdges,
    true
  ).valid,
  true
);

console.log("PASS: Valid workflow");

// Test 2: Circular dependency

const cyclicEdges = [
  ...validEdges,
  {
    id: "e3",
    source: "C",
    target: "A",
  },
];

assert.equal(
  validateWorkflowGraph(
    nodes,
    cyclicEdges
  ).valid,
  false
);

console.log("PASS: Cycle detected");

// Test 3: Invalid node reference

assert.equal(
  validateWorkflowGraph(nodes, [
    {
      id: "invalid",
      source: "A",
      target: "UNKNOWN",
    },
  ]).valid,
  false
);

console.log("PASS: Invalid edge detected");

// Test 4: Duplicate node ID

assert.equal(
  validateWorkflowGraph(
    [...nodes, nodes[0]],
    validEdges
  ).valid,
  false
);

console.log("PASS: Duplicate node detected");

// Test 5: Topological sorting

assert.deepEqual(
  topologicalSort(nodes, validEdges),
  ["A", "B", "C"]
);

console.log("PASS: Topological sorting");

// Test 6: Empty draft allowed

assert.equal(
  validateWorkflowGraph([], []).valid,
  true
);

console.log("PASS: Empty draft allowed");

// Test 7: Empty execution rejected

assert.equal(
  validateWorkflowGraph([], [], true).valid,
  false
);

console.log("PASS: Empty execution rejected");

console.log("\nAll graph tests passed.");