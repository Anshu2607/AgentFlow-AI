import {
  useCallback,
  useMemo,
  useState,
} from "react";

import type { Edge } from "@xyflow/react";

import type {
  EditorFlowNode,
} from "../components/EditorNode";

import type {
  EditorValidationResult,
} from "../editor.types";

import {
  validateEditorWorkflow,
  getInvalidNodeIds,
  getInvalidEdgeIds,
} from "../utils/workflow-validator";

interface UseWorkflowValidationInput {
  name: string;

  nodes: EditorFlowNode[];

  edges: Edge[];
}

interface ValidationSnapshot {
  signature: string;

  result: EditorValidationResult;
}

export type WorkflowReadiness =
  | "not_validated"
  | "valid"
  | "invalid"
  | "valid_with_warnings";

// Create a signature representing workflow behavior.
// Exclude temporary React Flow presentation state.

const createWorkflowSignature = ({
  name,
  nodes,
  edges,
}: UseWorkflowValidationInput): string => {

  return JSON.stringify({

    name: name.trim(),

    nodes: nodes.map((node) => ({

      id: node.id,

      type: node.data.nodeType,

      label: node.data.label,

      description: node.data.description,

      position: {
        x: node.position.x,
        y: node.position.y,
      },

      config: node.data.config,
    })),

    edges: edges.map((edge) => ({

      id: edge.id,

      source: edge.source,

      target: edge.target,

      sourceHandle:
        edge.sourceHandle ?? null,

      targetHandle:
        edge.targetHandle ?? null,

      label:
        typeof edge.label === "string"
          ? edge.label
          : null,
    })),
  });
};

export const useWorkflowValidation = ({
  name,
  nodes,
  edges,
}: UseWorkflowValidationInput) => {

  const [snapshot, setSnapshot] =
    useState<ValidationSnapshot | null>(
      null
    );

  const [visible, setVisible] =
    useState(false);

  // Recalculate only when workflow data changes.

  const signature = useMemo(
    () =>
      createWorkflowSignature({
        name,
        nodes,
        edges,
      }),

    [name, nodes, edges]
  );

  // Old validation results are ignored when the
  // workflow no longer matches the validated graph.

  const result =
    snapshot?.signature === signature
      ? snapshot.result
      : null;

  // Execute frontend workflow validation.

  const validate = useCallback(() => {

    const validationResult =
      validateEditorWorkflow({
        name,
        nodes,
        edges,
      });

    setSnapshot({

      signature,

      result: validationResult,
    });

    setVisible(true);

    return validationResult;

  }, [
    name,
    nodes,
    edges,
    signature,
  ]);

  // Close report without discarding valid results.

  const close = useCallback(() => {

    setVisible(false);

  }, []);

  // Clear all validation state.

  const clear = useCallback(() => {

    setSnapshot(null);

    setVisible(false);

  }, []);

  const invalidNodeIds = useMemo(

    () =>
      result
        ? getInvalidNodeIds(result)
        : new Set<string>(),

    [result]
  );

  const invalidEdgeIds = useMemo(

    () =>
      result
        ? getInvalidEdgeIds(result)
        : new Set<string>(),

    [result]
  );

  // Derive the workflow readiness state.

  const readiness: WorkflowReadiness =
    !result
      ? "not_validated"
      : !result.valid
        ? "invalid"
        : result.warnings.length > 0
          ? "valid_with_warnings"
          : "valid";

  // Apply error highlights without modifying
  // the original workflow state.

  const highlightedNodes =
    useMemo<EditorFlowNode[]>(

      () =>
        nodes.map((node) => ({

          ...node,

          data: {

            ...node.data,

            hasError:
              invalidNodeIds.has(node.id),
          },
        })),

      [nodes, invalidNodeIds]
    );

  const highlightedEdges =
    useMemo<Edge[]>(

      () =>
        edges.map((edge) => {

          if (
            !invalidEdgeIds.has(edge.id)
          ) {
            return edge;
          }

          return {

            ...edge,

            style: {

              ...edge.style,

              stroke: "#ef4444",

              strokeWidth: 3,
            },
          };
        }),

      [edges, invalidEdgeIds]
    );

  return {

    result,

    readiness,

    validate,

    clear,

    close,

    showReport:
      visible && result !== null,

    invalidNodeIds,

    invalidEdgeIds,

    highlightedNodes,

    highlightedEdges,
  };
};