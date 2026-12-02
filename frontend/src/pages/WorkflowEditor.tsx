import type { EditorNodeConfigurationUpdate } from "../features/workflow-editor/editor.types";

import { useAuthStore } from "../store/auth.store";
import { useSettingsStore } from "../store/settings.store";

import {
  DEFAULT_APPLICATION_PREFERENCES,
} from "../types/settings.types";

function getPreferredLayoutDirection(): LayoutDirection {
  const auth = useAuthStore.getState();
  const settings = useSettingsStore.getState();

  const identity = auth.user as {
    id?: string;
    _id?: string;
  } | null;

  const userId = identity?.id ?? identity?._id ?? null;

  const preference =
    auth.isAuthenticated &&
    userId &&
    userId === settings.ownerId
      ? settings.settings?.preferences.workflowLayout ??
        DEFAULT_APPLICATION_PREFERENCES.workflowLayout
      : DEFAULT_APPLICATION_PREFERENCES.workflowLayout;

  return preference === "horizontal" ? "LR" : "TB";
}

import {
  useState,
  useCallback,
  useEffect,
  useRef,
  useMemo,
  type DragEvent,
} from "react";

import {
  useNavigate,
  useSearchParams,
} from "react-router-dom";

import {
  ReactFlow,
  ReactFlowProvider,
  Background,
  BackgroundVariant,
  Controls,
  MiniMap,
  useNodesState,
  useEdgesState,
  useReactFlow,
  type Edge,
  type Connection,
  type NodeTypes,
} from "@xyflow/react";

import {
  Workflow,
  ArrowLeft,
  AlertCircle,
  MousePointer2,
  Maximize2,
  X,
  GitBranch,
  Layers3,
  PanelLeftClose,
  PanelLeftOpen,
  Trash2,
  Copy,
  RotateCcw,
  Keyboard,
  ShieldCheck,
  ShieldAlert,
  AlertTriangle,
  CheckCircle2,
  Loader2,
  Lock,
} from "lucide-react";

import NodeLibrary, {
  NODE_DRAG_MIME,
} from "../features/workflow-editor/components/NodeLibrary";

import EditorNode, {
  type EditorFlowNode,
} from "../features/workflow-editor/components/EditorNode";

import NodeConfigPanel from "../features/workflow-editor/components/NodeConfigPanel";

import ValidationPanel from "../features/workflow-editor/components/ValidationPanel";

import WorkflowSaveToolbar from "../features/workflow-editor/components/WorkflowSaveToolbar";

import WorkflowMetadata from "../features/workflow-editor/components/WorkflowMetadata";

import AutoLayoutToolbar from "../features/workflow-editor/components/AutoLayoutToolbar";

import {
  useWorkflowValidation,
} from "../features/workflow-editor/hooks/useWorkflowValidation";

import {
  useWorkflowPersistence,
} from "../features/workflow-editor/hooks/useWorkflowPersistence";

import {
  createEmptyWorkflow,
  createEditorNode,
  createEditorEdge,
} from "../features/workflow-editor/utils/node-factory";

import {
  removeGraphNode,
  removeGraphEdge,
  duplicateGraphNode,
  removeSelectedElements,
} from "../features/workflow-editor/utils/graph-actions";

import {
  deserializeNode,
  deserializeEdge,
  type DeserializedWorkflow,
} from "../features/workflow-editor/utils/workflow-serializer";

import {
  layoutWorkflowGraph,
  type LayoutDirection,
} from "../features/workflow-editor/utils/graph-layout";

import {
  getNodeDefinition,
  isEditorNodeType,
} from "../features/workflow-editor/node-library";

import type {
  EditorNodeType,
  EditorPosition,
} from "../features/workflow-editor/editor.types";

import "@xyflow/react/dist/style.css";

const nodeTypes: NodeTypes = {
  editorNode: EditorNode,
};

const toolbarButton =
  "flex items-center gap-2 rounded-lg border border-zinc-800 px-3 py-2 text-xs text-zinc-300 transition hover:bg-zinc-800 disabled:cursor-not-allowed disabled:opacity-40";

const dangerButton =
  "flex items-center gap-2 rounded-lg border border-red-500/20 bg-red-500/5 px-3 py-2 text-xs text-red-400 transition hover:bg-red-500/10 disabled:cursor-not-allowed disabled:opacity-40";

// Infer orientation from previously saved node positions.

const inferLayoutDirection = (
  nodes: EditorFlowNode[],
  edges: Edge[]
): LayoutDirection => {
  const nodeMap = new Map(
    nodes.map((node) => [node.id, node])
  );

  let horizontalDistance = 0;
  let verticalDistance = 0;

  for (const edge of edges) {
    const source = nodeMap.get(edge.source);
    const target = nodeMap.get(edge.target);

    if (!source || !target) continue;

    horizontalDistance += Math.abs(
      target.position.x - source.position.x
    );

    verticalDistance += Math.abs(
      target.position.y - source.position.y
    );
  }

  return horizontalDistance > verticalDistance
    ? "LR"
    : "TB";
};

// Detect circular workflow dependencies.

const wouldCreateCycle = (
  source: string,
  target: string,
  edges: Edge[]
): boolean => {
  const adjacency = new Map<string, string[]>();

  for (const edge of edges) {
    const targets = adjacency.get(edge.source) ?? [];
    targets.push(edge.target);
    adjacency.set(edge.source, targets);
  }

  const visited = new Set<string>();
  const stack = [target];

  while (stack.length > 0) {
    const current = stack.pop();

    if (!current) continue;
    if (current === source) return true;
    if (visited.has(current)) continue;

    visited.add(current);

    stack.push(...(adjacency.get(current) ?? []));
  }

  return false;
};

// Validate workflow connections.

const validateConnection = (
  connection: Connection | Edge,
  nodes: EditorFlowNode[],
  edges: Edge[]
): string | null => {
  const {
    source,
    target,
    sourceHandle,
    targetHandle,
  } = connection;

  if (!source || !target) {
    return "Invalid connection.";
  }

  if (source === target) {
    return "A node cannot connect to itself.";
  }

  const sourceNode = nodes.find(
    (node) => node.id === source
  );

  const targetNode = nodes.find(
    (node) => node.id === target
  );

  if (!sourceNode || !targetNode) {
    return "Source or target node does not exist.";
  }

  if (sourceNode.data.nodeType === "output") {
    return "Output nodes cannot have outgoing connections.";
  }

  if (targetNode.data.nodeType.endsWith("_trigger")) {
    return "Trigger nodes cannot have incoming connections.";
  }

  const duplicate = edges.some(
    (edge) =>
      edge.source === source &&
      edge.target === target &&
      (edge.sourceHandle ?? null) ===
        (sourceHandle ?? null) &&
      (edge.targetHandle ?? null) ===
        (targetHandle ?? null)
  );

  if (duplicate) {
    return "This connection already exists.";
  }

  if (sourceNode.data.nodeType === "condition") {
    if (
      sourceHandle !== "true" &&
      sourceHandle !== "false"
    ) {
      return "Use a valid true or false branch.";
    }

    if (
      edges.some(
        (edge) =>
          edge.source === source &&
          edge.sourceHandle === sourceHandle
      )
    ) {
      return "This condition branch already has a connection.";
    }
  } else if (sourceHandle) {
    return "Invalid source handle.";
  }

  if (targetHandle) {
    return "Invalid target handle.";
  }

  if (wouldCreateCycle(source, target, edges)) {
    return "Circular connections are not allowed.";
  }

  return null;
};

interface WorkflowEditorCanvasProps {
  requestedWorkflowId: string | null;
}

function WorkflowEditorCanvas({
  requestedWorkflowId,
}: WorkflowEditorCanvasProps) {
  const navigate = useNavigate();

  const canvasRef = useRef<HTMLDivElement>(null);
  const validationRef = useRef<HTMLDivElement>(null);
  const loadStartedRef = useRef(false);

  const reactFlow = useReactFlow<EditorFlowNode, Edge>();

  const [initialWorkflow] = useState(createEmptyWorkflow);

  const [workflowName, setWorkflowName] =
    useState(initialWorkflow.name);

  const [description, setDescription] =
    useState(initialWorkflow.description);

  const [tags, setTags] =
    useState<string[]>(initialWorkflow.tags);

  const [nodes, setNodes, onNodesChange] =
    useNodesState<EditorFlowNode>(
      initialWorkflow.nodes.map(deserializeNode)
    );

  const [edges, setEdges, onEdgesChange] =
    useEdgesState<Edge>(
      initialWorkflow.edges.map(deserializeEdge)
    );

  const [selectedNodeId, setSelectedNodeId] =
    useState<string | null>(null);

  const [selectedEdgeId, setSelectedEdgeId] =
    useState<string | null>(null);

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [showLibrary, setShowLibrary] = useState(true);

  // Auto Layout state.

  const [layoutDirection, setLayoutDirection] =
    useState<LayoutDirection>(getPreferredLayoutDirection);

  const [isLayouting, setIsLayouting] =
    useState(false);

  const [fitRequested, setFitRequested] =
    useState(false);

  // Workflow validation.

  const validation = useWorkflowValidation({
    name: workflowName,
    nodes,
    edges,
  });

  const clearValidation = validation.clear;

  // Apply orientation to rendered nodes only.
  // The backend workflow schema remains unchanged.

  const orientedNodes = useMemo(
    () =>
      validation.highlightedNodes.map((node) => ({
        ...node,
        data: {
          ...node.data,
          layoutDirection,
        },
      })),
    [validation.highlightedNodes, layoutDirection]
  );

  // Restore saved workflow.

  const handleLoadWorkflow = useCallback(
    (workflow: DeserializedWorkflow) => {
      setWorkflowName(workflow.name);
      setDescription(workflow.description);
      setTags(workflow.tags);

      setNodes(workflow.nodes);
      setEdges(workflow.edges);

      setLayoutDirection(
        inferLayoutDirection(
          workflow.nodes,
          workflow.edges
        )
      );

      setSelectedNodeId(null);
      setSelectedEdgeId(null);

      clearValidation();
      setFitRequested(true);
    },
    [setNodes, setEdges, clearValidation]
  );

  // Persistence integration.

  const persistence = useWorkflowPersistence({
    name: workflowName,
    description,
    tags,
    nodes,
    edges,
    onLoad: handleLoadWorkflow,
  });

  const loadWorkflow = persistence.loadWorkflow;

  useEffect(() => {
    if (
      !requestedWorkflowId ||
      loadStartedRef.current
    ) {
      return;
    }

    loadStartedRef.current = true;

    void loadWorkflow(requestedWorkflowId);
  }, [requestedWorkflowId, loadWorkflow]);

  const awaitingWorkflow =
    requestedWorkflowId !== null &&
    persistence.workflowId !== requestedWorkflowId;

  const isLocked =
    persistence.isReadOnly ||
    persistence.saving ||
    persistence.loading ||
    awaitingWorkflow ||
    isLayouting;

  const selectedNode = nodes.find(
    (node) => node.id === selectedNodeId
  );

  const selectedEdge = edges.find(
    (edge) => edge.id === selectedEdgeId
  );

  const selectedNodeCount = nodes.filter(
    (node) => node.selected
  ).length;

  const selectedEdgeCount = edges.filter(
    (edge) => edge.selected
  ).length;

  const hasSelection =
    selectedNodeCount > 0 ||
    selectedEdgeCount > 0 ||
    !!selectedNode ||
    !!selectedEdge;

  const canDuplicate =
    !isLocked &&
    !!selectedNode &&
    selectedNodeCount <= 1 &&
    !selectedNode.data.nodeType.endsWith("_trigger") &&
    nodes.length < 100;

  const clearMessages = useCallback(() => {
    setError("");
    setSuccess("");
  }, []);

  // Automatically dismiss success messages.

  useEffect(() => {
    if (!success) return;

    const timer = window.setTimeout(() => {
      setSuccess("");
    }, 3500);

    return () => window.clearTimeout(timer);
  }, [success]);

  // Fit the canvas after updated node positions
  // and connection handles have been rendered.

  useEffect(() => {
    if (
      !fitRequested ||
      awaitingWorkflow ||
      persistence.loading
    ) {
      return;
    }

    let secondFrame = 0;

    const firstFrame = window.requestAnimationFrame(() => {
      secondFrame = window.requestAnimationFrame(() => {
        void reactFlow.fitView({
          padding: 0.25,
          duration: 400,
          maxZoom: 1.1,
        });

        setFitRequested(false);
        setIsLayouting(false);
      });
    });

    return () => {
      window.cancelAnimationFrame(firstFrame);

      if (secondFrame) {
        window.cancelAnimationFrame(secondFrame);
      }
    };
  }, [
    fitRequested,
    awaitingWorkflow,
    persistence.loading,
    reactFlow,
  ]);

  // Clear selection.

  const clearSelection = useCallback(() => {
    setSelectedNodeId(null);
    setSelectedEdgeId(null);

    setNodes((previous) =>
      previous.map((node) => ({
        ...node,
        selected: false,
      }))
    );

    setEdges((previous) =>
      previous.map((edge) => ({
        ...edge,
        selected: false,
      }))
    );
  }, [setNodes, setEdges]);

  // Add workflow node.

  const addNodeAtPosition = useCallback(
    (
      type: EditorNodeType,
      position: EditorPosition
    ) => {
      if (isLocked) return;

      clearMessages();

      if (nodes.length >= 100) {
        setError("Maximum workflow node limit reached.");
        return;
      }

      if (
        type.endsWith("_trigger") &&
        nodes.some((node) =>
          node.data.nodeType.endsWith("_trigger")
        )
      ) {
        setError("A workflow can contain only one trigger.");
        return;
      }

      const newNode = deserializeNode(
        createEditorNode(type, position)
      );

      newNode.selected = true;

      setNodes((previous) => [
        ...previous.map((node) => ({
          ...node,
          selected: false,
        })),
        newNode,
      ]);

      setEdges((previous) =>
        previous.map((edge) => ({
          ...edge,
          selected: false,
        }))
      );

      setSelectedNodeId(newNode.id);
      setSelectedEdgeId(null);
    },
    [
      isLocked,
      nodes,
      setNodes,
      setEdges,
      clearMessages,
    ]
  );

  // Add node from library.

  const handleAddNode = useCallback(
    (type: EditorNodeType) => {
      if (isLocked) return;

      const bounds =
        canvasRef.current?.getBoundingClientRect();

      if (!bounds) return;

      const center = reactFlow.screenToFlowPosition({
        x: bounds.left + bounds.width / 2,
        y: bounds.top + bounds.height / 2,
      });

      let position = {
        x: center.x - 120,
        y: center.y - 60,
      };

      while (
        nodes.some(
          (node) =>
            Math.abs(node.position.x - position.x) < 240 &&
            Math.abs(node.position.y - position.y) < 170
        )
      ) {
        position =
          layoutDirection === "LR"
            ? {
                x: position.x + 280,
                y: position.y + 40,
              }
            : {
                x: position.x + 40,
                y: position.y + 200,
              };
      }

      addNodeAtPosition(type, position);
    },
    [
      isLocked,
      reactFlow,
      nodes,
      addNodeAtPosition,
      layoutDirection,
    ]
  );

  // Drag-and-drop handlers.

  const handleDragOver = useCallback(
    (event: DragEvent<HTMLDivElement>) => {
      event.preventDefault();

      event.dataTransfer.dropEffect =
        isLocked ? "none" : "copy";
    },
    [isLocked]
  );

  const handleDrop = useCallback(
    (event: DragEvent<HTMLDivElement>) => {
      event.preventDefault();

      if (isLocked) return;

      const type = event.dataTransfer.getData(
        NODE_DRAG_MIME
      );

      if (!type || !isEditorNodeType(type)) return;

      const position = reactFlow.screenToFlowPosition({
        x: event.clientX,
        y: event.clientY,
      });

      addNodeAtPosition(type, position);
    },
    [isLocked, reactFlow, addNodeAtPosition]
  );

  // Connection validation.

  const isValidConnection = useCallback(
    (connection: Connection | Edge) =>
      !isLocked &&
      validateConnection(connection, nodes, edges) === null,
    [isLocked, nodes, edges]
  );

  // Create connection.

  const handleConnect = useCallback(
    (connection: Connection) => {
      if (isLocked) return;

      clearMessages();

      if (edges.length >= 300) {
        setError("Maximum connection limit reached.");
        return;
      }

      const validationError = validateConnection(
        connection,
        nodes,
        edges
      );

      if (validationError) {
        setError(validationError);
        return;
      }

      const edge = createEditorEdge(
        connection.source,
        connection.target,
        connection.sourceHandle,
        connection.targetHandle
      );

      setEdges((previous) => {
        if (
          previous.length >= 300 ||
          validateConnection(
            connection,
            nodes,
            previous
          )
        ) {
          return previous;
        }

        return [...previous, deserializeEdge(edge)];
      });
    },
    [isLocked, nodes, edges, setEdges, clearMessages]
  );

  // Update node configuration.

  const handleUpdateNode = useCallback(
    (
      nodeId: string,
      updatedData: EditorNodeConfigurationUpdate
    ) => {
      if (isLocked) return;

      setNodes((previous) =>
        previous.map((node) =>
          node.id === nodeId
            ? {
                ...node,
                data: {
                  ...node.data,
                  label: updatedData.label,
                  description: updatedData.description,
                  config: structuredClone(updatedData.config),
                  retryPolicy: updatedData.retryPolicy
                    ? structuredClone(updatedData.retryPolicy)
                    : undefined,
                  hasError: false,
                },
              }
            : node
        )
      );

      setError("");
    },
    [isLocked, setNodes]
  );

  // Delete individual node.

  const handleDeleteNode = useCallback(
    (nodeId: string) => {
      if (isLocked) return;

      const node = nodes.find(
        (item) => item.id === nodeId
      );

      if (!node) return;

      const connectedEdges = edges.filter(
        (edge) =>
          edge.source === nodeId ||
          edge.target === nodeId
      ).length;

      if (
        !window.confirm(
          `Delete "${node.data.label}" and its ${connectedEdges} associated connection(s)?`
        )
      ) {
        return;
      }

      const result = removeGraphNode(
        nodes,
        edges,
        nodeId
      );

      setNodes(
        result.nodes.map((item) => ({
          ...item,
          selected: false,
        }))
      );

      setEdges(
        result.edges.map((edge) => ({
          ...edge,
          selected: false,
        }))
      );

      setSelectedNodeId(null);
      setSelectedEdgeId(null);

      setError("");
      setSuccess("Node deleted successfully.");
    },
    [isLocked, nodes, edges, setNodes, setEdges]
  );

  // Delete individual connection.

  const handleDeleteEdge = useCallback(
    (edgeId: string) => {
      if (isLocked) return;

      if (!edges.some((edge) => edge.id === edgeId)) {
        return;
      }

      if (
        !window.confirm(
          "Delete this workflow connection?"
        )
      ) {
        return;
      }

      setEdges(
        removeGraphEdge(edges, edgeId).map((edge) => ({
          ...edge,
          selected: false,
        }))
      );

      setNodes((previous) =>
        previous.map((node) => ({
          ...node,
          selected: false,
        }))
      );

      setSelectedNodeId(null);
      setSelectedEdgeId(null);

      setError("");
      setSuccess("Connection deleted successfully.");
    },
    [isLocked, edges, setEdges, setNodes]
  );

  // Delete selected elements.

  const handleDeleteSelection = useCallback(() => {
    if (isLocked) return;

    const nodeCount = nodes.filter(
      (node) => node.selected
    ).length;

    const edgeCount = edges.filter(
      (edge) => edge.selected
    ).length;

    if (nodeCount + edgeCount > 1) {
      if (
        !window.confirm(
          `Delete ${nodeCount} selected node(s) and ${edgeCount} selected connection(s)?`
        )
      ) {
        return;
      }

      const result = removeSelectedElements(
        nodes,
        edges
      );

      setNodes(result.nodes);
      setEdges(result.edges);

      setSelectedNodeId(null);
      setSelectedEdgeId(null);

      setError("");
      setSuccess("Selected elements deleted.");

      return;
    }

    const nodeId =
      nodes.find((node) => node.selected)?.id ??
      selectedNodeId;

    const edgeId =
      edges.find((edge) => edge.selected)?.id ??
      selectedEdgeId;

    if (nodeId) {
      handleDeleteNode(nodeId);
    } else if (edgeId) {
      handleDeleteEdge(edgeId);
    }
  }, [
    isLocked,
    nodes,
    edges,
    selectedNodeId,
    selectedEdgeId,
    setNodes,
    setEdges,
    handleDeleteNode,
    handleDeleteEdge,
  ]);

  // Duplicate node.

  const handleDuplicateNode = useCallback(
    (nodeId: string) => {
      if (isLocked) return;

      clearMessages();

      try {
        const result = duplicateGraphNode(
          nodes,
          edges,
          nodeId
        );

        setNodes(result.nodes);
        setEdges(result.edges);

        setSelectedNodeId(result.duplicatedNodeId);
        setSelectedEdgeId(null);

        setSuccess("Node duplicated successfully.");
      } catch (err) {
        setError(
          err instanceof Error
            ? err.message
            : "Unable to duplicate node."
        );
      }
    },
    [
      isLocked,
      nodes,
      edges,
      setNodes,
      setEdges,
      clearMessages,
    ]
  );

  // Automatic workflow graph layout.

  const handleAutoLayout = useCallback(
    (direction: LayoutDirection) => {
      if (isLocked || nodes.length === 0) return;

      clearMessages();

      setIsLayouting(true);

      try {
        const result = layoutWorkflowGraph(
          nodes,
          edges,
          {
            direction,
            nodeSpacing: 80,
            rankSpacing: 120,
            marginX: 40,
            marginY: 40,
          }
        );

        // Preserve configurations and connections.
        // Update positions only.

        setNodes(result.nodes);
        setLayoutDirection(direction);

        clearValidation();

        setFitRequested(true);

        setSuccess(
          direction === "TB"
            ? "Vertical layout applied successfully."
            : "Horizontal layout applied successfully."
        );
      } catch (err) {
        setIsLayouting(false);

        setError(
          err instanceof Error
            ? err.message
            : "Unable to arrange workflow nodes."
        );
      }
    },
    [
      isLocked,
      nodes,
      edges,
      setNodes,
      clearValidation,
      clearMessages,
    ]
  );

  // Reset canvas.

  const handleResetCanvas = () => {
    if (isLocked) return;

    if (
      !window.confirm(
        "Reset all nodes, connections and configurations?"
      )
    ) {
      return;
    }

    const workflow = createEmptyWorkflow();

    setNodes(workflow.nodes.map(deserializeNode));
    setEdges(workflow.edges.map(deserializeEdge));

    setLayoutDirection(getPreferredLayoutDirection());

    setSelectedNodeId(null);
    setSelectedEdgeId(null);

    validation.clear();

    setFitRequested(true);
    setError("");
    setSuccess("Canvas restored to its default state.");
  };

  // Fit canvas.

  const handleFitView = useCallback(() => {
    void reactFlow.fitView({
      padding: 0.25,
      duration: 300,
      maxZoom: 1.1,
    });
  }, [reactFlow]);

  // Validate workflow.

  const handleValidate = () => {
    clearMessages();

    validation.validate();

    window.requestAnimationFrame(() => {
      validationRef.current?.scrollIntoView({
        behavior: "smooth",
        block: "nearest",
      });
    });
  };

  // Locate node.

  const handleFocusNode = useCallback(
    (nodeId: string) => {
      if (!nodes.some((node) => node.id === nodeId)) {
        setError("The selected node no longer exists.");
        return;
      }

      setNodes((previous) =>
        previous.map((node) => ({
          ...node,
          selected: node.id === nodeId,
        }))
      );

      setEdges((previous) =>
        previous.map((edge) => ({
          ...edge,
          selected: false,
        }))
      );

      setSelectedNodeId(nodeId);
      setSelectedEdgeId(null);

      canvasRef.current?.scrollIntoView({
        behavior: "smooth",
        block: "center",
      });

      window.requestAnimationFrame(() => {
        void reactFlow.fitView({
          nodes: [{ id: nodeId }],
          padding: 0.6,
          maxZoom: 1.2,
          duration: 400,
        });
      });
    },
    [nodes, setNodes, setEdges, reactFlow]
  );

  // Locate connection.

  const handleFocusEdge = useCallback(
    (edgeId: string) => {
      const edge = edges.find(
        (item) => item.id === edgeId
      );

      if (!edge) {
        setError("The selected connection no longer exists.");
        return;
      }

      setNodes((previous) =>
        previous.map((node) => ({
          ...node,
          selected: false,
        }))
      );

      setEdges((previous) =>
        previous.map((item) => ({
          ...item,
          selected: item.id === edgeId,
        }))
      );

      setSelectedNodeId(null);
      setSelectedEdgeId(edgeId);

      const endpoints = nodes.filter(
        (node) =>
          node.id === edge.source ||
          node.id === edge.target
      );

      canvasRef.current?.scrollIntoView({
        behavior: "smooth",
        block: "center",
      });

      window.requestAnimationFrame(() => {
        if (endpoints.length > 0) {
          void reactFlow.fitView({
            nodes: endpoints.map(
              (node) => ({ id: node.id })
            ),
            padding: 0.4,
            maxZoom: 1.1,
            duration: 400,
          });
        }
      });
    },
    [nodes, edges, setNodes, setEdges, reactFlow]
  );

  // Save or update workflow.

  const handleSaveWorkflow = async () => {
    if (isLocked) return;

    clearMessages();
    persistence.clearMessages();

    const result = validation.validate();

    if (!result.valid) {
      setError(
        `Resolve ${result.errors.length} validation error(s) before saving.`
      );

      window.requestAnimationFrame(() => {
        validationRef.current?.scrollIntoView({
          behavior: "smooth",
          block: "nearest",
        });
      });

      return;
    }

    const savedWorkflow =
      await persistence.saveWorkflow();

    if (!savedWorkflow) return;

    if (!requestedWorkflowId) {
      navigate(
        `/workflow-editor?id=${encodeURIComponent(
          savedWorkflow._id
        )}`,
        { replace: true }
      );
    }
  };

  // Return to workflow list.

  const handleBack = () => {
    if (persistence.saving || persistence.loading) {
      setError("Please allow the current operation to finish.");
      return;
    }

    if (
      persistence.isDirty &&
      !window.confirm(
        "You have unsaved changes. Leave without saving?"
      )
    ) {
      return;
    }

    navigate("/workflows");
  };

  // Track selection.

  const handleSelectionChange = useCallback(
    ({
      nodes: selectedNodes,
      edges: selectedEdges,
    }: {
      nodes: EditorFlowNode[];
      edges: Edge[];
    }) => {
      setSelectedNodeId(
        selectedNodes[0]?.id ?? null
      );

      setSelectedEdgeId(
        selectedNodes.length > 0
          ? null
          : selectedEdges[0]?.id ?? null
      );
    },
    []
  );

  // Keyboard shortcuts.

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      const target = event.target;

      if (
        target instanceof HTMLElement &&
        (
          target.closest(
            "input, textarea, select, [contenteditable]"
          ) ||
          target.isContentEditable
        )
      ) {
        return;
      }

      if (event.isComposing || event.repeat) return;

      if (event.key === "Escape") {
        clearSelection();
        return;
      }

      if (isLocked) return;

      if (
        (event.key === "Delete" ||
          event.key === "Backspace") &&
        hasSelection
      ) {
        event.preventDefault();
        handleDeleteSelection();
        return;
      }

      if (
        (event.ctrlKey || event.metaKey) &&
        event.key.toLowerCase() === "d" &&
        selectedNodeId &&
        canDuplicate
      ) {
        event.preventDefault();
        handleDuplicateNode(selectedNodeId);
        return;
      }

      // Auto Layout shortcut.

      if (
        event.altKey &&
        event.key.toLowerCase() === "l"
      ) {
        event.preventDefault();
        handleAutoLayout(layoutDirection);
      }
    };

    window.addEventListener("keydown", handleKeyDown);

    return () => {
      window.removeEventListener(
        "keydown",
        handleKeyDown
      );
    };
  }, [
    isLocked,
    hasSelection,
    selectedNodeId,
    canDuplicate,
    handleDeleteSelection,
    handleDuplicateNode,
    clearSelection,
    handleAutoLayout,
    layoutDirection,
  ]);

  // Workflow readiness indicator.

  const readinessDisplay = {
    not_validated: {
      label: "Not Validated",
      icon: ShieldAlert,
      className:
        "border-zinc-700 bg-zinc-800/50 text-zinc-400",
    },
    valid: {
      label: "Workflow Valid",
      icon: ShieldCheck,
      className:
        "border-emerald-500/20 bg-emerald-500/10 text-emerald-400",
    },
    invalid: {
      label: "Validation Failed",
      icon: ShieldAlert,
      className:
        "border-red-500/20 bg-red-500/10 text-red-400",
    },
    valid_with_warnings: {
      label: "Valid With Warnings",
      icon: AlertTriangle,
      className:
        "border-amber-500/20 bg-amber-500/10 text-amber-400",
    },
  }[validation.readiness];

  const ReadinessIcon = readinessDisplay.icon;

  const displayedError =
    error || persistence.error;

  const displayedSuccess =
    success || persistence.success;

  // Loading state.

  if (awaitingWorkflow) {
    return (
      <section className="flex min-h-105 flex-col items-center justify-center gap-4 rounded-2xl border border-zinc-800 bg-zinc-900/50 p-8">

        {persistence.error ? (
          <>
            <AlertCircle
              size={36}
              className="text-red-400"
            />

            <h2 className="text-lg font-semibold text-white">
              Unable to load workflow
            </h2>

            <p className="max-w-md text-center text-sm text-red-300">
              {persistence.error}
            </p>

            <button
              type="button"
              disabled={persistence.loading}
              onClick={() => {
                if (requestedWorkflowId) {
                  void loadWorkflow(requestedWorkflowId);
                }
              }}
              className={toolbarButton}
            >
              <RotateCcw size={16} />
              Retry
            </button>

            <button
              type="button"
              onClick={() => navigate("/workflows")}
              className={toolbarButton}
            >
              <ArrowLeft size={16} />
              Back to Workflows
            </button>
          </>
        ) : (
          <>
            <Loader2
              size={36}
              className="animate-spin text-violet-400"
            />

            <h2 className="font-semibold text-white">
              Loading Workflow
            </h2>

            <p className="text-sm text-zinc-500">
              Retrieving workflow from MongoDB...
            </p>
          </>
        )}

      </section>
    );
  }

  return (
    <div className="min-h-full w-full min-w-0 space-y-5">

      {/* Editor Header */}

      <header className="flex flex-wrap items-center justify-between gap-4">

        <div className="flex min-w-0 items-center gap-3">

          <button
            type="button"
            onClick={handleBack}
            aria-label="Return to workflows"
            className="rounded-xl border border-zinc-800 p-3 text-zinc-400 hover:bg-zinc-800 hover:text-white"
          >
            <ArrowLeft size={19} />
          </button>

          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-violet-500/20 bg-violet-500/10">
            <Workflow
              size={23}
              className="text-violet-400"
            />
          </div>

          <div className="min-w-0">
            <input
              type="text"
              value={workflowName}
              disabled={isLocked}
              maxLength={100}
              aria-label="Workflow name"
              onChange={(event) =>
                setWorkflowName(event.target.value)
              }
              className="w-full rounded-md bg-transparent text-xl font-semibold text-white outline-none focus:bg-zinc-800 disabled:opacity-60"
            />

            <p className="mt-1 text-xs text-zinc-500">
              Visual Workflow Editor
            </p>
          </div>

        </div>

        <div className="flex flex-wrap items-center gap-3">

          <span className={`flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium ${readinessDisplay.className}`}>
            <ReadinessIcon size={14} />
            {readinessDisplay.label}
          </span>

          <button
            type="button"
            onClick={handleFitView}
            className={toolbarButton}
          >
            <Maximize2 size={16} />
            Fit Canvas
          </button>

          <button
            type="button"
            disabled={persistence.saving || isLayouting}
            onClick={handleValidate}
            className="flex items-center gap-2 rounded-xl border border-violet-500/30 bg-violet-500/10 px-4 py-2.5 text-sm font-medium text-violet-400 hover:bg-violet-500/20 disabled:opacity-40"
          >
            <ShieldCheck size={17} />
            Validate Workflow
          </button>

        </div>
      </header>

      {/* Persistence Toolbar */}

      <WorkflowSaveToolbar
        workflowId={persistence.workflowId}
        version={persistence.version}
        status={persistence.status}
        lastSavedAt={persistence.lastSavedAt}
        isPersisted={persistence.isPersisted}
        isReadOnly={persistence.isReadOnly}
        hasUnsavedChanges={persistence.hasUnsavedChanges}
        saving={persistence.saving}
        loading={persistence.loading || isLayouting}
        onSave={() => {
          void handleSaveWorkflow();
        }}
      />

      {/* Workflow Metadata */}

      <WorkflowMetadata
        description={description}
        tags={tags}
        onDescriptionChange={setDescription}
        onTagsChange={setTags}
        disabled={isLocked}
      />

      {/* Error Notification */}

      {displayedError && (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-xl border border-red-500/20 bg-red-500/10 p-4 text-sm text-red-300"
        >
          <AlertCircle size={18} className="shrink-0" />

          <span className="flex-1">
            {displayedError}
          </span>

          <button
            type="button"
            aria-label="Dismiss error"
            onClick={() => {
              setError("");
              persistence.clearMessages();
            }}
          >
            <X size={17} />
          </button>
        </div>
      )}

      {/* Success Notification */}

      {displayedSuccess && (
        <div
          role="status"
          className="flex items-center gap-3 rounded-xl border border-emerald-500/20 bg-emerald-500/10 p-4 text-sm text-emerald-300"
        >
          <CheckCircle2 size={18} className="shrink-0" />

          <span className="flex-1">
            {displayedSuccess}
          </span>

          <button
            type="button"
            aria-label="Dismiss notification"
            onClick={() => {
              setSuccess("");
              persistence.clearMessages();
            }}
          >
            <X size={17} />
          </button>
        </div>
      )}

      {/* Validation Summary */}

      {validation.result && (
        <section className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-zinc-800 bg-zinc-900/50 p-4">

          <div className="flex flex-wrap items-center gap-4">

            <span className="flex items-center gap-2 text-xs text-zinc-400">
              <ShieldAlert
                size={16}
                className={
                  validation.result.errors.length
                    ? "text-red-400"
                    : "text-emerald-400"
                }
              />
              {validation.result.errors.length} errors
            </span>

            <span className="flex items-center gap-2 text-xs text-zinc-400">
              <AlertTriangle
                size={16}
                className="text-amber-400"
              />
              {validation.result.warnings.length} warnings
            </span>

          </div>

          <button
            type="button"
            onClick={handleValidate}
            className="text-xs font-medium text-violet-400 hover:text-violet-300"
          >
            View Validation Report
          </button>

        </section>
      )}

      {/* Editor Workspace */}

      <section className="w-full min-w-0 overflow-hidden rounded-2xl border border-zinc-800 bg-zinc-900">

        {/* Canvas Toolbar */}

        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-800 px-4 py-3">

          <div className="flex flex-wrap items-center gap-3">

            <button
              type="button"
              aria-label="Toggle node library"
              onClick={() =>
                setShowLibrary((previous) => !previous)
              }
              className="rounded-lg p-2 text-zinc-400 hover:bg-zinc-800 hover:text-white"
            >
              {showLibrary
                ? <PanelLeftClose size={18} />
                : <PanelLeftOpen size={18} />}
            </button>

            <span className="flex items-center gap-2 text-xs text-zinc-400">
              <Layers3 size={15} />
              {nodes.length} nodes
            </span>

            <span className="flex items-center gap-2 text-xs text-zinc-400">
              <GitBranch size={15} />
              {edges.length} connections
            </span>

            {persistence.isReadOnly && (
              <span className="flex items-center gap-2 text-xs text-amber-400">
                <Lock size={14} />
                Read Only
              </span>
            )}

          </div>

          <div className="flex flex-wrap items-center gap-2">

            <button
              type="button"
              disabled={!canDuplicate}
              onClick={() => {
                if (selectedNodeId) {
                  handleDuplicateNode(selectedNodeId);
                }
              }}
              className={toolbarButton}
            >
              <Copy size={15} />
              Duplicate
            </button>

            <button
              type="button"
              disabled={isLocked || !hasSelection}
              onClick={handleDeleteSelection}
              className={dangerButton}
            >
              <Trash2 size={15} />
              Delete
            </button>

            <button
              type="button"
              disabled={isLocked}
              onClick={handleResetCanvas}
              className={toolbarButton}
            >
              <RotateCcw size={15} />
              Reset Canvas
            </button>

          </div>

        </div>

        {/* Auto Layout Toolbar */}

        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-800 bg-zinc-950/30 px-4 py-3">

          <AutoLayoutToolbar
            direction={layoutDirection}
            onLayout={handleAutoLayout}
            disabled={isLocked || nodes.length === 0}
            isLayouting={isLayouting}
          />

          <span className="text-[11px] text-zinc-500">
            {layoutDirection === "TB"
              ? "Top-to-bottom orientation"
              : "Left-to-right orientation"}
          </span>

        </div>

        {/* Responsive Workspace */}

        <div className="flex w-full min-w-0 flex-col 2xl:flex-row 2xl:flex-wrap">

          {/* Node Library */}

          {showLibrary && (
            <div className="h-105 w-full shrink-0 2xl:h-180 2xl:w-62.5">

              <NodeLibrary
                onAddNode={handleAddNode}
                disabled={isLocked}
              />

            </div>
          )}

          {/* React Flow Canvas */}

          <div
            ref={canvasRef}
            onDragOver={handleDragOver}
            onDrop={handleDrop}
            className="dark relative w-full min-w-0 overflow-hidden bg-zinc-950 2xl:flex-[1_1_420px]"
            style={{
              height: 720,
              minHeight: 420,
            }}
          >

            <ReactFlow
              className="dark"
              nodes={orientedNodes}
              edges={validation.highlightedEdges}
              nodeTypes={nodeTypes}

              onNodesChange={(changes) => {
                if (isLocked) {
                  for (const change of changes.toArray()) {
                    if (
                      change.type !== "select" &&
                      change.type !== "dimensions"
                    ) {
                      changes.remove(change);
                    }
                  }
                }

                onNodesChange(changes);
              }}

              onEdgesChange={(changes) => {
                if (isLocked) {
                  for (const change of changes.toArray()) {
                    if (change.type !== "select") {
                      changes.remove(change);
                    }
                  }
                }

                onEdgesChange(changes);
              }}

              onConnect={handleConnect}
              isValidConnection={isValidConnection}
              fitView
              fitViewOptions={{
                padding: 0.25,
                maxZoom: 1.1,
              }}
              minZoom={0.1}
              maxZoom={2}
              nodesDraggable={!isLocked}
              nodesConnectable={!isLocked}
              elementsSelectable={true}
              edgesReconnectable={false}
              deleteKeyCode={null}
              snapToGrid={true}
              snapGrid={[20, 20]}
              panOnDrag={true}
              zoomOnScroll={true}
              zoomOnPinch={true}

              onNodeClick={(_, node) => {
                setSelectedNodeId(node.id);
                setSelectedEdgeId(null);
              }}

              onEdgeClick={(_, edge) => {
                setSelectedEdgeId(edge.id);
                setSelectedNodeId(null);
              }}

              onSelectionChange={handleSelectionChange}
              onPaneClick={clearSelection}

              defaultEdgeOptions={{
                type: "smoothstep",
                animated: true,
              }}
            >

              <Background
                variant={BackgroundVariant.Dots}
                gap={20}
                size={1}
                color="#3f3f46"
              />

              <Controls
                position="bottom-left"
                showInteractive={false}
              />

              <MiniMap
                pannable
                zoomable
                nodeColor={(node) =>
                  validation.invalidNodeIds.has(node.id)
                    ? "#ef4444"
                    : getNodeDefinition(
                        String(node.data.nodeType)
                      )?.color ?? "#71717a"
                }
                maskColor="rgba(9, 9, 11, 0.75)"
                style={{
                  backgroundColor: "#18181b",
                  border: "1px solid #3f3f46",
                  borderRadius: 8,
                }}
              />

            </ReactFlow>

            {/* Canvas Instructions */}

            <div className="pointer-events-none absolute left-3 top-3 max-w-60 rounded-lg border border-zinc-800 bg-zinc-900/90 p-3">

              <div className="flex items-center gap-2">

                {isLayouting ? (
                  <Loader2
                    size={14}
                    className="animate-spin text-violet-400"
                  />
                ) : isLocked ? (
                  <Lock
                    size={14}
                    className="text-amber-400"
                  />
                ) : (
                  <MousePointer2
                    size={14}
                    className="text-violet-400"
                  />
                )}

                <p className="text-[11px] font-medium text-zinc-300">
                  {isLayouting
                    ? "Arranging Workflow"
                    : persistence.saving
                      ? "Saving Workflow"
                      : persistence.isReadOnly
                        ? "Read Only Mode"
                        : "Editing Mode"}
                </p>

              </div>

              <p className="mt-2 text-[10px] leading-relaxed text-zinc-500">
                {isLocked
                  ? "Workflow editing is currently disabled."
                  : "Drag, configure and connect nodes. Use Auto Layout to organize the graph."}
              </p>

            </div>

            {validation.result &&
              !validation.result.valid && (
                <div className="pointer-events-none absolute right-3 top-3 rounded-lg border border-red-500/20 bg-zinc-900/90 px-3 py-2 text-[11px] text-red-400">
                  {validation.invalidNodeIds.size} invalid nodes
                </div>
              )}

            {hasSelection && (
              <div className="pointer-events-none absolute right-3 top-16 rounded-lg border border-violet-500/20 bg-zinc-900/90 px-3 py-2 text-[11px] text-violet-300">
                {selectedNodeCount + selectedEdgeCount || 1} selected
              </div>
            )}

          </div>

          {/* Configuration Sidebar */}

          {selectedNode && (
            <div className="w-full shrink-0 overflow-y-auto border-t border-zinc-800 bg-zinc-950/50 p-3 2xl:h-180 2xl:w-85 2xl:border-l">

              {validation.result?.errors.some(
                (issue) =>
                  issue.nodeId === selectedNode.id
              ) && (
                <div className="mb-3 space-y-2 rounded-xl border border-red-500/20 bg-red-500/5 p-3">

                  <h3 className="flex items-center gap-2 text-xs font-medium text-red-400">
                    <AlertCircle size={15} />
                    Node Validation Errors
                  </h3>

                  {validation.result.errors
                    .filter(
                      (issue) =>
                        issue.nodeId === selectedNode.id
                    )
                    .map((issue, index) => (
                      <p
                        key={index}
                        className="text-[11px] text-red-300"
                      >
                        {issue.message}
                      </p>
                    ))}

                </div>
              )}

              {persistence.isReadOnly ? (
                <div className="space-y-4 rounded-xl border border-zinc-800 bg-zinc-900 p-4">

                  <h3 className="font-semibold text-white">
                    {selectedNode.data.label}
                  </h3>

                  <p className="text-xs text-zinc-400">
                    {selectedNode.data.description}
                  </p>

                  <pre className="max-h-96 overflow-auto whitespace-pre-wrap wrap-break-word rounded-lg bg-zinc-950 p-3 text-xs text-zinc-300">
                    {JSON.stringify(
                      selectedNode.data.config,
                      null,
                      2
                    )}
                  </pre>

                  <button
                    type="button"
                    onClick={clearSelection}
                    className={toolbarButton}
                  >
                    Close
                  </button>

                </div>
              ) : (
                <fieldset
                  disabled={isLocked}
                  className="min-w-0"
                >

                  <div className="mb-3 flex flex-wrap gap-2">

                    <button
                      type="button"
                      disabled={!canDuplicate}
                      onClick={() =>
                        handleDuplicateNode(selectedNode.id)
                      }
                      className={`${toolbarButton} flex-1 justify-center`}
                    >
                      <Copy size={15} />
                      Duplicate Node
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        handleDeleteNode(selectedNode.id)
                      }
                      className={`${dangerButton} flex-1 justify-center`}
                    >
                      <Trash2 size={15} />
                      Delete Node
                    </button>

                  </div>

                  <NodeConfigPanel
                    key={selectedNode.id}
                    node={selectedNode}
                    onUpdate={handleUpdateNode}
                    onClose={clearSelection}
                  />

                </fieldset>
              )}

            </div>
          )}

        </div>

        {/* Canvas Footer */}

        <footer className="flex flex-wrap items-center gap-5 border-t border-zinc-800 px-4 py-3 text-xs text-zinc-500">

          <span className="flex items-center gap-2">
            <span className="h-2 w-2 rounded-full bg-zinc-500" />
            Standard Connection
          </span>

          <span className="flex items-center gap-2">
            <span className="h-2 w-2 rounded-full bg-emerald-400" />
            True Branch
          </span>

          <span className="flex items-center gap-2">
            <span className="h-2 w-2 rounded-full bg-red-400" />
            False Branch
          </span>

          <span className="ml-auto">
            Layout: {
              layoutDirection === "TB"
                ? "Vertical"
                : "Horizontal"
            }
          </span>

          <span>Grid snapping: Enabled</span>

        </footer>

      </section>

      {/* Validation Report */}

      <div ref={validationRef}>
        {validation.showReport &&
          validation.result && (
            <ValidationPanel
              result={validation.result}
              onFocusNode={handleFocusNode}
              onFocusEdge={handleFocusEdge}
              onValidate={handleValidate}
              onClose={validation.close}
            />
          )}
      </div>

      {/* Selected Connection Details */}

      {selectedEdge && (
        <section className="space-y-4 rounded-2xl border border-zinc-800 bg-zinc-900/50 p-5">

          <div className="flex flex-wrap items-center justify-between gap-3">

            <div className="flex items-center gap-3">
              <GitBranch
                size={21}
                className="text-violet-400"
              />
              <h2 className="font-semibold text-white">
                Connection Details
              </h2>
            </div>

            <div className="flex items-center gap-3">

              <button
                type="button"
                disabled={isLocked}
                onClick={() =>
                  handleDeleteEdge(selectedEdge.id)
                }
                className={dangerButton}
              >
                <Trash2 size={15} />
                Delete Connection
              </button>

              <button
                type="button"
                aria-label="Close connection details"
                onClick={clearSelection}
                className="rounded-lg p-2 text-zinc-500 hover:bg-zinc-800 hover:text-white"
              >
                <X size={18} />
              </button>

            </div>

          </div>

          {validation.result?.errors
            .filter(
              (issue) =>
                issue.edgeId === selectedEdge.id
            )
            .map((issue, index) => (
              <div
                key={index}
                className="rounded-lg border border-red-500/20 bg-red-500/5 p-3 text-xs text-red-300"
              >
                {issue.message}
              </div>
            ))}

          <div className="grid gap-3 sm:grid-cols-2">

            <div className="rounded-xl border border-zinc-800 bg-zinc-950 p-4">
              <p className="text-xs text-zinc-500">
                Source Node
              </p>
              <p className="mt-2 text-sm text-zinc-200">
                {nodes.find(
                  (node) =>
                    node.id === selectedEdge.source
                )?.data.label ?? selectedEdge.source}
              </p>
            </div>

            <div className="rounded-xl border border-zinc-800 bg-zinc-950 p-4">
              <p className="text-xs text-zinc-500">
                Target Node
              </p>
              <p className="mt-2 text-sm text-zinc-200">
                {nodes.find(
                  (node) =>
                    node.id === selectedEdge.target
                )?.data.label ?? selectedEdge.target}
              </p>
            </div>

          </div>

          {selectedEdge.sourceHandle && (
            <p className="text-sm text-zinc-400">
              Branch:{" "}
              <span className="font-medium text-violet-400">
                {selectedEdge.sourceHandle}
              </span>
            </p>
          )}

        </section>
      )}

      {/* Keyboard Shortcuts */}

      <section className="rounded-xl border border-zinc-800 bg-zinc-900/40 p-4">

        <div className="mb-3 flex items-center gap-2 text-sm font-medium text-zinc-300">
          <Keyboard
            size={17}
            className="text-violet-400"
          />
          Keyboard Shortcuts
        </div>

        <div className="flex flex-wrap gap-5 text-xs text-zinc-500">

          {[
            {
              key: "Delete",
              description: "Delete selection",
            },
            {
              key: "Backspace",
              description: "Delete selection",
            },
            {
              key: "Ctrl + D",
              description: "Duplicate node",
            },
            {
              key: "Esc",
              description: "Clear selection",
            },
            {
              key: "Alt + L",
              description: "Auto Layout",
            },
          ].map((shortcut) => (
            <div
              key={shortcut.key}
              className="flex items-center gap-2"
            >
              <kbd className="rounded border border-zinc-700 bg-zinc-950 px-2 py-1 text-zinc-300">
                {shortcut.key}
              </kbd>

              {shortcut.description}
            </div>
          ))}

        </div>

      </section>

    </div>
  );
}

export default function WorkflowEditor() {
  const [searchParams] = useSearchParams();

  const requestedWorkflowId =
    searchParams.get("id") || null;

  return (
    <ReactFlowProvider
      key={requestedWorkflowId ?? "new-workflow"}
    >
      <WorkflowEditorCanvas
        requestedWorkflowId={requestedWorkflowId}
      />
    </ReactFlowProvider>
  );
}

