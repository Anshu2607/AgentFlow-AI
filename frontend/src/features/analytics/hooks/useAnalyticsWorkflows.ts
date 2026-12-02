import {
  useState,
  useEffect,
  useCallback,
} from "react";

import axios from "axios";

import {
  workflowService,
} from "../../../services/workflow.service";

import type {
  AnalyticsWorkflowOption,
} from "../components/AnalyticsFilters";

// ==========================================
// CONSTANTS
// ==========================================

const PAGE_SIZE = 50;

const MAXIMUM_PAGES = 100;

// ==========================================
// HOOK RESPONSE
// ==========================================

interface UseAnalyticsWorkflowsResult {

  workflows: AnalyticsWorkflowOption[];

  isLoading: boolean;

  error: string;

  refresh: () => void;
}

// ==========================================
// WORKFLOW RESPONSE HELPERS
// ==========================================

const isRecord = (
  value: unknown
): value is Record<string, unknown> => {

  return (
    typeof value === "object" &&
    value !== null &&
    !Array.isArray(value)
  );
};

// ==========================================
// NORMALIZE WORKFLOW OPTION
// ==========================================

const normalizeWorkflow = (
  value: unknown
): AnalyticsWorkflowOption | null => {

  if (!isRecord(value)) {
    return null;
  }

  const id =
    typeof value._id === "string"

      ? value._id

      : typeof value.id === "string"

        ? value.id

        : null;

  if (
    !id ||
    !/^[a-fA-F0-9]{24}$/.test(id)
  ) {
    return null;
  }

  const name =
    typeof value.name === "string" &&
    value.name.trim()

      ? value.name.trim()

      : "Untitled Workflow";

  return {

    id,

    name,
  };
};

// ==========================================
// EXTRACT WORKFLOW COLLECTION
// ==========================================

const extractWorkflowCollection = (
  response: unknown
): unknown[] => {

  if (Array.isArray(response)) {
    return response;
  }

  if (!isRecord(response)) {

    throw new Error(
      "Invalid workflow list response."
    );
  }

  if (Array.isArray(response.workflows)) {
    return response.workflows;
  }

  if (Array.isArray(response.items)) {
    return response.items;
  }

  if (Array.isArray(response.data)) {
    return response.data;
  }

  throw new Error(
    "Workflow collection was not found in the response."
  );
};

// ==========================================
// EXTRACT PAGINATION INFORMATION
// ==========================================

const extractTotalPages = (
  response: unknown
): number | null => {

  if (!isRecord(response)) {
    return null;
  }

  const pagination =
    isRecord(response.pagination)

      ? response.pagination

      : isRecord(response.meta)

        ? response.meta

        : response;

  const totalPages =
    pagination.totalPages;

  if (
    typeof totalPages === "number" &&
    Number.isInteger(totalPages) &&
    totalPages >= 0
  ) {
    return totalPages;
  }

  const total =
    pagination.total;

  const limit =
    pagination.limit;

  if (
    typeof total === "number" &&
    Number.isFinite(total) &&
    total >= 0 &&
    typeof limit === "number" &&
    Number.isFinite(limit) &&
    limit > 0
  ) {

    return Math.ceil(
      total / limit
    );
  }

  return null;
};

// ==========================================
// ERROR MESSAGE
// ==========================================

const getWorkflowErrorMessage = (
  error: unknown
): string => {

  if (axios.isAxiosError(error)) {

    const message =
      error.response?.data?.message;

    if (
      typeof message === "string" &&
      message.trim()
    ) {
      return message;
    }
  }

  if (
    error instanceof Error &&
    error.message
  ) {
    return error.message;
  }

  return "Unable to retrieve workflow filter options.";
};

// ==========================================
// MAIN WORKFLOW OPTIONS HOOK
// ==========================================

export function useAnalyticsWorkflows():
  UseAnalyticsWorkflowsResult {

  // ========================================
  // STATE
  // ========================================

  const [workflows, setWorkflows] =
    useState<AnalyticsWorkflowOption[]>([]);

  const [isLoading, setIsLoading] =
    useState(true);

  const [error, setError] =
    useState("");

  const [reloadKey, setReloadKey] =
    useState(0);

  // ========================================
  // FETCH WORKFLOWS
  // ========================================

  useEffect(() => {

    let cancelled = false;

    const loadWorkflows = async () => {

      setIsLoading(true);

      setError("");

      const options = new Map<
        string,
        AnalyticsWorkflowOption
      >();

      try {

        let page = 1;

        let inventoryComplete = false;

        while (
          page <= MAXIMUM_PAGES &&
          !cancelled
        ) {

          const response =
            await workflowService.getAll({

              page,

              limit: PAGE_SIZE,
            });

          if (cancelled) {
            return;
          }

          const collection =
            extractWorkflowCollection(
              response
            );

          const previousSize =
            options.size;

          collection.forEach(
            (item) => {

              const workflow =
                normalizeWorkflow(item);

              if (workflow) {

                options.set(
                  workflow.id,
                  workflow
                );
              }
            }
          );

          const totalPages =
            extractTotalPages(
              response
            );

          // Stop when the final page
          // has been reached.

          if (
            collection.length === 0 ||
            (
              totalPages !== null &&
              page >= totalPages
            )
          ) {

            inventoryComplete = true;

            break;
          }

          // Prevent infinite pagination
          // when the server repeats records.

          if (
            options.size === previousSize
          ) {

            break;
          }

          // Fallback when pagination
          // metadata is unavailable.

          if (
            totalPages === null &&
            collection.length < PAGE_SIZE
          ) {

            inventoryComplete = true;

            break;
          }

          page += 1;
        }

        if (cancelled) {
          return;
        }

        const result =
          Array.from(
            options.values()
          ).sort(
            (first, second) =>
              first.name.localeCompare(
                second.name
              )
          );

        setWorkflows(result);

        if (!inventoryComplete) {

          setError(
            "Workflow options may be incomplete because pagination could not be fully resolved."
          );
        }

      } catch (requestError) {

        if (cancelled) {
          return;
        }

        // Preserve any successfully loaded
        // pages if a subsequent request fails.

        if (options.size > 0) {

          setWorkflows(
            Array.from(
              options.values()
            ).sort(
              (first, second) =>
                first.name.localeCompare(
                  second.name
                )
            )
          );
        }

        setError(
          getWorkflowErrorMessage(
            requestError
          )
        );

      } finally {

        if (!cancelled) {

          setIsLoading(false);
        }
      }
    };

    void loadWorkflows();

    return () => {

      cancelled = true;
    };

  }, [reloadKey]);

  // ========================================
  // MANUAL REFRESH
  // ========================================

  const refresh = useCallback(() => {

    setReloadKey(
      (previous) => previous + 1
    );

  }, []);

  // ========================================
  // RETURN HOOK STATE
  // ========================================

  return {

    workflows,

    isLoading,

    error,

    refresh,
  };
}

export default useAnalyticsWorkflows;