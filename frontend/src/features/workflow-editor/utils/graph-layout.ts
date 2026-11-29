import dagre from "@dagrejs/dagre";

import type { Edge } from "@xyflow/react";

import type {
  EditorFlowNode,
} from "../components/EditorNode";

export type LayoutDirection = "TB" | "LR";

export interface GraphLayoutOptions {
  direction?: LayoutDirection;
  nodeSpacing?: number;
  rankSpacing?: number;
  marginX?: number;
  marginY?: number;
}

export interface GraphLayoutResult {
  nodes: EditorFlowNode[];
  edges: Edge[];
}

const DEFAULT_NODE_WIDTH = 240;
const DEFAULT_NODE_HEIGHT = 170;

// Calculate automatic positions for workflow nodes.

export const layoutWorkflowGraph = (
  nodes: EditorFlowNode[],
  edges: Edge[],
  options: GraphLayoutOptions = {}
): GraphLayoutResult => {

  const {
    direction = "TB",
    nodeSpacing = 80,
    rankSpacing = 120,
    marginX = 40,
    marginY = 40,
  } = options;

  if (nodes.length === 0) {
    return {
      nodes: [],
      edges,
    };
  }

  // Create a fresh directed graph.

  const graph = new dagre.graphlib.Graph({
    directed: true,
    multigraph: true,
  });

  graph.setDefaultEdgeLabel(() => ({}));

  // Configure graph layout.

  graph.setGraph({
    rankdir: direction,
    nodesep: nodeSpacing,
    ranksep: rankSpacing,
    marginx: marginX,
    marginy: marginY,
    ranker: "network-simplex",
  });

  const nodeIds = new Set(
    nodes.map((node) => node.id)
  );

  // Register workflow nodes.

  for (const node of nodes) {
    const measuredWidth =
      node.measured?.width;

    const measuredHeight =
      node.measured?.height;

    const width =
      typeof measuredWidth === "number" &&
      measuredWidth > 0
        ? measuredWidth
        : DEFAULT_NODE_WIDTH;

    const height =
      typeof measuredHeight === "number" &&
      measuredHeight > 0
        ? measuredHeight
        : DEFAULT_NODE_HEIGHT;

    graph.setNode(node.id, {
      width,
      height,
    });
  }

  // Register valid workflow connections.

  for (const edge of edges) {
    if (
      !nodeIds.has(edge.source) ||
      !nodeIds.has(edge.target) ||
      edge.source === edge.target
    ) {
      continue;
    }

    graph.setEdge(
      edge.source,
      edge.target,
      {
        weight: 1,
        minlen: 1,
      },
      edge.id
    );
  }

  // Execute Dagre layout algorithm.

  dagre.layout(graph);

  // Convert Dagre center coordinates into
  // React Flow top-left coordinates.

  const layoutedNodes = nodes.map((node) => {
    const layout = graph.node(node.id);

    if (!layout) {
      return node;
    }

    return {
      ...node,

      position: {
        x: layout.x - layout.width / 2,
        y: layout.y - layout.height / 2,
      },

      data: {
        ...node.data,
      },
    };
  });

  return {
    nodes: layoutedNodes,
    edges,
  };
};

// Generate a vertical workflow layout.

export const layoutVertical = (
  nodes: EditorFlowNode[],
  edges: Edge[]
): GraphLayoutResult => {
  return layoutWorkflowGraph(
    nodes,
    edges,
    {
      direction: "TB",
      nodeSpacing: 80,
      rankSpacing: 120,
    }
  );
};

// Generate a horizontal workflow layout.

export const layoutHorizontal = (
  nodes: EditorFlowNode[],
  edges: Edge[]
): GraphLayoutResult => {
  return layoutWorkflowGraph(
    nodes,
    edges,
    {
      direction: "LR",
      nodeSpacing: 80,
      rankSpacing: 120,
    }
  );
};