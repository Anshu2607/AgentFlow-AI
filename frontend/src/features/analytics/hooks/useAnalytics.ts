import {
  useState,
  useEffect,
  useCallback,
} from "react";

import axios from "axios";

import {
  analyticsService,
} from "../../../services/analytics.service";

import type {
  AnalyticsQuery,
  AnalyticsPeriod,
  AnalyticsGranularity,
  AnalyticsDashboardResponse,
} from "../../../types/analytics.types";

// ==========================================
// DEFAULT ANALYTICS SETTINGS
// ==========================================

const getBrowserTimezone = (): string => {
  try {
    return (
      Intl.DateTimeFormat()
        .resolvedOptions()
        .timeZone || "UTC"
    );
  } catch {
    return "UTC";
  }
};

const createDefaultQuery = (): AnalyticsQuery => {
  return {
    period: "7d",
    timezone: getBrowserTimezone(),
  };
};

// ==========================================
// HOOK RESPONSE TYPE
// ==========================================

export interface UseAnalyticsResult {
  data: AnalyticsDashboardResponse | null;

  query: AnalyticsQuery;

  isLoading: boolean;

  isRefreshing: boolean;

  error: string;

  lastUpdated: string | null;

  setPeriod: (
    period: Exclude<AnalyticsPeriod, "custom">
  ) => void;

  setCustomRange: (
    startDate: string,
    endDate: string
  ) => void;

  setWorkflowId: (
    workflowId?: string
  ) => void;

  setTimezone: (
    timezone: string
  ) => void;

  setGranularity: (
    granularity?: AnalyticsGranularity
  ) => void;

  applyFilters: (
    filters: AnalyticsQuery
  ) => void;

  resetFilters: () => void;

  refresh: () => void;

  clearError: () => void;
}

// ==========================================
// NORMALIZE ANALYTICS FILTERS
// ==========================================

const normalizeQuery = (
  query: AnalyticsQuery
): AnalyticsQuery => {

  const period =
    query.period ??
    (
      query.startDate !== undefined ||
      query.endDate !== undefined
        ? "custom"
        : "7d"
    );

  return {

    period,

    timezone:
      query.timezone?.trim() ||
      getBrowserTimezone(),

    ...(query.workflowId?.trim()
      ? {
          workflowId:
            query.workflowId.trim(),
        }
      : {}),

    ...(query.granularity !== undefined
      ? {
          granularity:
            query.granularity,
        }
      : {}),

    ...(period === "custom"
      ? {

          ...(query.startDate !== undefined
            ? {
                startDate:
                  query.startDate.trim(),
              }
            : {}),

          ...(query.endDate !== undefined
            ? {
                endDate:
                  query.endDate.trim(),
              }
            : {}),
        }
      : {}),
  };
};

// ==========================================
// VALIDATE CUSTOM DATE RANGE
// ==========================================

const validateCustomRange = (
  startDate?: string,
  endDate?: string
): string | null => {

  if (!startDate || !endDate) {
    return "Select both a start date and an end date.";
  }

  const start = new Date(startDate);

  const end = new Date(endDate);

  if (
    Number.isNaN(start.getTime()) ||
    Number.isNaN(end.getTime())
  ) {
    return "Enter a valid analytics date range.";
  }

  if (start.getTime() >= end.getTime()) {
    return "Start date must be earlier than end date.";
  }

  if (end.getTime() > Date.now()) {
    return "End date cannot be in the future.";
  }

  const maximumRangeMs =
    90 * 24 * 60 * 60 * 1000;

  if (
    end.getTime() - start.getTime() >
    maximumRangeMs
  ) {
    return "Analytics date range cannot exceed 90 days.";
  }

  return null;
};

// ==========================================
// QUERY COMPARISON
// ==========================================

const areQueriesEqual = (
  first: AnalyticsQuery,
  second: AnalyticsQuery
): boolean => {

  return (
    first.period === second.period &&
    first.startDate === second.startDate &&
    first.endDate === second.endDate &&
    first.workflowId === second.workflowId &&
    first.timezone === second.timezone &&
    first.granularity === second.granularity
  );
};

// ==========================================
// EXTRACT API ERROR MESSAGE
// ==========================================

const getErrorMessage = (
  error: unknown
): string => {

  if (axios.isAxiosError(error)) {

    const status =
      error.response?.status;

    const message =
      error.response?.data?.message;

    if (
      typeof message === "string" &&
      message.trim()
    ) {
      return message;
    }

    if (status === 401) {
      return "Your session has expired. Please sign in again.";
    }

    if (status === 403) {
      return "You do not have permission to access these analytics.";
    }

    if (status === 429) {
      return "Too many analytics requests. Please try again shortly.";
    }

    if (status === 503) {
      return "Analytics is temporarily unavailable. Try a shorter date range.";
    }

    if (
      error.code === "ECONNABORTED" ||
      error.code === "ETIMEDOUT"
    ) {
      return "The analytics request timed out. Please try again.";
    }

    if (!error.response) {
      return "Unable to connect to the analytics server.";
    }
  }

  return "Unable to retrieve analytics. Please try again.";
};

// ==========================================
// MAIN ANALYTICS HOOK
// ==========================================

export function useAnalytics(
  initialQuery?: AnalyticsQuery
): UseAnalyticsResult {

  // ========================================
  // STATE
  // ========================================

  const [query, setQuery] =
    useState<AnalyticsQuery>(
      () =>
        normalizeQuery({
          ...createDefaultQuery(),
          ...initialQuery,
          ...(initialQuery?.period === undefined &&
          (
            initialQuery?.startDate !== undefined ||
            initialQuery?.endDate !== undefined
          )
            ? { period: "custom" }
            : {}),
        })
    );

  const [data, setData] =
    useState<AnalyticsDashboardResponse | null>(
      null
    );

  const [loadedQuery, setLoadedQuery] =
    useState<AnalyticsQuery | null>(
      null
    );

  const [isFetching, setIsFetching] =
    useState(true);

  const [error, setError] =
    useState("");

  const [lastUpdated, setLastUpdated] =
    useState<string | null>(null);

  const [reloadKey, setReloadKey] =
    useState(0);

  // ========================================
  // UPDATE QUERY
  // ========================================

  const updateQuery = useCallback(
    (
      updater: (
        previous: AnalyticsQuery
      ) => AnalyticsQuery
    ) => {

      setError("");

      setQuery((previous) => {

        const next =
          normalizeQuery(
            updater(previous)
          );

        return areQueriesEqual(
          previous,
          next
        )
          ? previous
          : next;
      });
    },
    []
  );

  // ========================================
  // FETCH ANALYTICS DATA
  // ========================================

  useEffect(() => {

    const controller =
      new AbortController();

    let cancelled = false;

    const loadAnalytics = async () => {

      setError("");

      // Validate custom ranges before
      // sending an API request.

      if (query.period === "custom") {

        const validationError =
          validateCustomRange(
            query.startDate,
            query.endDate
          );

        if (validationError) {

          setError(validationError);

          setIsFetching(false);

          return;
        }
      }

      setIsFetching(true);

      try {

        const result =
          await analyticsService.getDashboard(
            query,
            controller.signal
          );

        if (
          cancelled ||
          controller.signal.aborted
        ) {
          return;
        }

        setData(result);

        setLoadedQuery(query);

        setLastUpdated(
          result.generatedAt ||
          new Date().toISOString()
        );

      } catch (requestError) {

        if (
          cancelled ||
          controller.signal.aborted ||
          axios.isCancel(requestError)
        ) {
          return;
        }

        setError(
          getErrorMessage(
            requestError
          )
        );

      } finally {

        if (
          !cancelled &&
          !controller.signal.aborted
        ) {
          setIsFetching(false);
        }
      }
    };

    void loadAnalytics();

    // Cancel outdated requests when filters
    // change or the component unmounts.

    return () => {

      cancelled = true;

      controller.abort();
    };

  }, [
    query,
    reloadKey,
  ]);

  // ========================================
  // PREDEFINED DATE RANGE
  // ========================================

  const setPeriod = useCallback(
    (
      period: Exclude<
        AnalyticsPeriod,
        "custom"
      >
    ) => {

      updateQuery((previous) => ({

        ...previous,

        period,

        // Restore automatic chart granularity
        // when the date period changes.

        granularity: undefined,

        startDate: undefined,

        endDate: undefined,
      }));

    },
    [updateQuery]
  );

  // ========================================
  // CUSTOM DATE RANGE
  // ========================================

  const setCustomRange = useCallback(
    (
      startDate: string,
      endDate: string
    ) => {

      const validationError =
        validateCustomRange(
          startDate,
          endDate
        );

      if (validationError) {

        setError(validationError);

        return;
      }

      updateQuery((previous) => ({

        ...previous,

        period: "custom",

        startDate,

        endDate,

        granularity: undefined,
      }));

    },
    [updateQuery]
  );

  // ========================================
  // WORKFLOW FILTER
  // ========================================

  const setWorkflowId = useCallback(
    (workflowId?: string) => {

      updateQuery((previous) => ({

        ...previous,

        workflowId:
          workflowId?.trim() ||
          undefined,
      }));

    },
    [updateQuery]
  );

  // ========================================
  // TIMEZONE FILTER
  // ========================================

  const setTimezone = useCallback(
    (timezone: string) => {

      updateQuery((previous) => ({

        ...previous,

        timezone:
          timezone.trim() ||
          getBrowserTimezone(),
      }));

    },
    [updateQuery]
  );

  // ========================================
  // CHART GRANULARITY
  // ========================================

  const setGranularity = useCallback(
    (
      granularity?: AnalyticsGranularity
    ) => {

      updateQuery((previous) => ({

        ...previous,

        granularity,
      }));

    },
    [updateQuery]
  );

  // ========================================
  // APPLY MULTIPLE FILTERS
  // ========================================

  const applyFilters = useCallback(
    (filters: AnalyticsQuery) => {

      const normalized =
        normalizeQuery(filters);

      if (normalized.period === "custom") {

        const validationError =
          validateCustomRange(
            normalized.startDate,
            normalized.endDate
          );

        if (validationError) {

          setError(validationError);

          return;
        }
      }

      updateQuery(
        () => normalized
      );

    },
    [updateQuery]
  );

  // ========================================
  // RESET FILTERS
  // ========================================

  const resetFilters = useCallback(
    () => {

      updateQuery(
        () => createDefaultQuery()
      );

    },
    [updateQuery]
  );

  // ========================================
  // MANUAL REFRESH
  // ========================================

  const refresh = useCallback(
    () => {

      setReloadKey(
        (previous) => previous + 1
      );

    },
    []
  );

  // ========================================
  // CLEAR ERROR
  // ========================================

  const clearError = useCallback(
    () => {

      setError("");

    },
    []
  );

  // ========================================
  // LOADING STATE
  // ========================================

  // Display previously fetched data only
  // when it belongs to the selected filters.

  const dataMatchesQuery =
    loadedQuery !== null &&
    areQueriesEqual(
      loadedQuery,
      query
    );

  const visibleData =
    dataMatchesQuery
      ? data
      : null;

  const isLoading =
    isFetching &&
    visibleData === null;

  const isRefreshing =
    isFetching &&
    visibleData !== null;

  // ========================================
  // HOOK RESPONSE
  // ========================================

  return {

    data: visibleData,

    query,

    isLoading,

    isRefreshing,

    error,

    lastUpdated:
      dataMatchesQuery
        ? lastUpdated
        : null,

    setPeriod,

    setCustomRange,

    setWorkflowId,

    setTimezone,

    setGranularity,

    applyFilters,

    resetFilters,

    refresh,

    clearError,
  };
}

export default useAnalytics;