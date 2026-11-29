import {
  useState,
  useMemo,
  useCallback,
  useRef,
  useEffect,
} from "react";

import axios from "axios";

import type { Edge } from "@xyflow/react";

import type { EditorFlowNode } from "../components/EditorNode";

import type { Workflow } from "../../../types/workflow.types";

import { workflowService } from "../../../services/workflow.service";

import {
  serializeWorkflow,
  deserializeWorkflow,
  createWorkflowFingerprint,
  type DeserializedWorkflow,
} from "../utils/workflow-serializer";

import {
  validateEditorWorkflow,
} from "../utils/workflow-validator";

interface UseWorkflowPersistenceInput {
  name: string;
  description: string;
  tags: string[];
  nodes: EditorFlowNode[];
  edges: Edge[];
  onLoad: (workflow: DeserializedWorkflow) => void;
}

export type PersistenceStatus =
  | "idle"
  | "unsaved"
  | "saving"
  | "saved"
  | "loading"
  | "error";

interface SavedWorkflowMetadata {
  id: string;
  version: number;
  status: Workflow["status"];
  updatedAt: string;
}

// Extract readable API error messages.

const getErrorMessage = (
  error: unknown
): string => {
  if (axios.isAxiosError(error)) {
    const status = error.response?.status;
    const data = error.response?.data;

    if (status === 401) {
      return "Your session has expired. Please log in again.";
    }

    if (status === 403) {
      return "You do not have permission to access this workflow.";
    }

    if (status === 404) {
      return "The requested workflow was not found.";
    }

    if (status === 409) {
      return "The workflow has changed or cannot be updated in its current state. Reload it and try again.";
    }

    if (
      typeof data?.message === "string"
    ) {
      return data.message;
    }

    if (!error.response) {
      return "Unable to connect to the backend server.";
    }

    return error.message;
  }

  if (error instanceof Error) {
    return error.message;
  }

  return "An unexpected persistence error occurred.";
};

export const useWorkflowPersistence = ({
  name,
  description,
  tags,
  nodes,
  edges,
  onLoad,
}: UseWorkflowPersistenceInput) => {

  const [metadata, setMetadata] =
    useState<SavedWorkflowMetadata | null>(
      null
    );

  const [savedFingerprint, setSavedFingerprint] =
    useState<string | null>(null);

  const [saving, setSaving] = useState(false);

  const [loading, setLoading] = useState(false);

  const [error, setError] = useState("");

  const [success, setSuccess] = useState("");

  const operationInProgress = useRef(false);

  // Create fingerprint of the current editor state.

  const currentFingerprint = useMemo(
    () =>
      createWorkflowFingerprint({
        name,
        description,
        tags,
        nodes,
        edges,
      }),

    [
      name,
      description,
      tags,
      nodes,
      edges,
    ]
  );

  const [initialFingerprint] = useState(
    currentFingerprint
  );

  // Determine whether the workflow contains changes.

  const isDirty =
    currentFingerprint !==
    (savedFingerprint ?? initialFingerprint);

  const isPersisted = metadata !== null;

  const isReadOnly =
    metadata !== null &&
    metadata.status !== "draft";

  const hasUnsavedChanges =
    isDirty || !isPersisted;

  // Derive current persistence status.

  const status: PersistenceStatus =
    loading
      ? "loading"
      : saving
        ? "saving"
        : error
          ? "error"
          : hasUnsavedChanges
            ? "unsaved"
            : isPersisted
              ? "saved"
              : "idle";

  // Clear notifications.

  const clearMessages = useCallback(() => {
    setError("");
    setSuccess("");
  }, []);

  // Automatically dismiss success notifications.

  useEffect(() => {
    if (!success) return;

    const timer = window.setTimeout(() => {
      setSuccess("");
    }, 4000);

    return () => {
      window.clearTimeout(timer);
    };
  }, [success]);

  // Save workflow to MongoDB.

  const saveWorkflow =
    useCallback(async (): Promise<Workflow | null> => {

      if (operationInProgress.current) {
        return null;
      }

      clearMessages();

      if (isReadOnly) {
        setError(
          "Only draft workflows can be edited. Deactivate the workflow before updating it."
        );

        return null;
      }

      // Validate before making an API request.

      const validationResult =
        validateEditorWorkflow({
          name,
          nodes,
          edges,
        });

      if (!validationResult.valid) {
        setError(
          `Workflow contains ${validationResult.errors.length} validation error(s). Resolve them before saving.`
        );

        return null;
      }

      operationInProgress.current = true;

      setSaving(true);

      try {
        const payload = serializeWorkflow({
          name,
          description,
          tags,
          nodes,
          edges,
        });

        // Capture exactly the editor state being saved.

        const fingerprintAtSave =
          currentFingerprint;

        const existingWorkflowId =
          metadata?.id;

        let savedWorkflow: Workflow;

        if (existingWorkflowId) {

          // Update an existing workflow.

          savedWorkflow =
            await workflowService.update(
              existingWorkflowId,
              payload
            );

        } else {

          // Create a new workflow.

          savedWorkflow =
            await workflowService.create(
              payload
            );
        }

        setMetadata({
          id: savedWorkflow._id,
          version: savedWorkflow.version,
          status: savedWorkflow.status,
          updatedAt: savedWorkflow.updatedAt,
        });

        // Changes made during saving remain unsaved.

        setSavedFingerprint(
          fingerprintAtSave
        );

        setSuccess(
          existingWorkflowId
            ? "Workflow updated successfully."
            : "Workflow saved successfully."
        );

        return savedWorkflow;

      } catch (err) {
        setError(getErrorMessage(err));

        return null;

      } finally {
        setSaving(false);

        operationInProgress.current =
          false;
      }

    }, [
      name,
      description,
      tags,
      nodes,
      edges,
      metadata,
      isReadOnly,
      currentFingerprint,
      clearMessages,
    ]);

  // Load a previously saved workflow.

  const loadWorkflow = useCallback(
    async (
      workflowId: string
    ): Promise<DeserializedWorkflow | null> => {

      if (operationInProgress.current) {
        return null;
      }

      clearMessages();

      if (!workflowId.trim()) {
        setError(
          "A valid workflow ID is required."
        );

        return null;
      }

      operationInProgress.current = true;

      setLoading(true);

      try {
        const workflow =
          await workflowService.getById(
            workflowId
          );

        const editorWorkflow =
          deserializeWorkflow(workflow);

        const fingerprint =
          createWorkflowFingerprint({
            name: editorWorkflow.name,
            description:
              editorWorkflow.description,
            tags: editorWorkflow.tags,
            nodes: editorWorkflow.nodes,
            edges: editorWorkflow.edges,
          });

        // Restore workflow metadata.

        setMetadata({
          id: workflow._id,
          version: workflow.version,
          status: workflow.status,
          updatedAt: workflow.updatedAt,
        });

        // Restore the editor graph.

        onLoad(editorWorkflow);

        setSavedFingerprint(fingerprint);

        setSuccess(
          "Workflow loaded successfully."
        );

        return editorWorkflow;

      } catch (err) {
        setError(getErrorMessage(err));

        return null;

      } finally {
        setLoading(false);

        operationInProgress.current =
          false;
      }
    },

    [onLoad, clearMessages]
  );

  // Reset persistence when creating a new workflow.

  const resetPersistence = useCallback(() => {

    if (operationInProgress.current) {
      return;
    }

    setMetadata(null);
    setSavedFingerprint(null);
    setError("");
    setSuccess("");

  }, []);

  // Warn before refreshing or closing the browser tab.

  useEffect(() => {
    if (!isDirty && !saving) {
      return;
    }

    const handleBeforeUnload = (
      event: BeforeUnloadEvent
    ) => {
      event.preventDefault();
      event.returnValue = "";
    };

    window.addEventListener(
      "beforeunload",
      handleBeforeUnload
    );

    return () => {
      window.removeEventListener(
        "beforeunload",
        handleBeforeUnload
      );
    };

  }, [isDirty, saving]);

  return {
    workflowId: metadata?.id ?? null,

    version: metadata?.version ?? 1,

    workflowStatus:
      metadata?.status ?? "draft",

    lastSavedAt:
      metadata?.updatedAt ?? null,

    status,

    saving,
    loading,
    error,
    success,

    isDirty,
    isPersisted,
    isReadOnly,
    hasUnsavedChanges,

    saveWorkflow,
    loadWorkflow,
    resetPersistence,
    clearMessages,
  };
};