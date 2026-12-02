import {
  useState,
  useEffect,
  useCallback,
  useRef,
} from "react";

import axios from "axios";

import {
  analyticsService,
} from "../../../services/analytics.service";

import {
  useAuthStore,
} from "../../../store/auth.store";

import {
  useSettingsStore,
} from "../../../store/settings.store";

import {
  normalizeTimezone,
} from "../../../utils/dateTime.utils";

import {
  DEFAULT_APPLICATION_PREFERENCES,
  DEFAULT_WORKSPACE_SETTINGS,
} from "../../../types/settings.types";

import type {
  AnalyticsQuery,
  AnalyticsPeriod,
  AnalyticsGranularity,
  AnalyticsDashboardResponse,
} from "../../../types/analytics.types";

// ==========================================
// ACCOUNT ANALYTICS DEFAULTS
// ==========================================

function createDefaultQuery(): AnalyticsQuery {
  const auth = useAuthStore.getState();
  const state = useSettingsStore.getState();

  const identity = auth.user as
    | { id?: string; _id?: string }
    | null;

  const userId =
    identity?.id ?? identity?._id ?? null;

  const ownsSettings =
    auth.isAuthenticated &&
    Boolean(userId) &&
    userId === state.ownerId;

  const settings =
    ownsSettings ? state.settings : null;

  return {
    period:
      settings?.preferences.defaultAnalyticsPeriod ??
      DEFAULT_APPLICATION_PREFERENCES.defaultAnalyticsPeriod,

    timezone: normalizeTimezone(
      settings?.workspace.timezone ??
      DEFAULT_WORKSPACE_SETTINGS.timezone
    ),
  };
}

// ==========================================
// NORMALIZE QUERY
// ==========================================

function normalizeQuery(
  query: AnalyticsQuery
): AnalyticsQuery {
  const defaults = createDefaultQuery();

  const period =
    query.period ??
    (
      query.startDate !== undefined ||
      query.endDate !== undefined
        ? "custom"
        : defaults.period ?? "7d"
    );

  return {
    period,

    timezone: normalizeTimezone(
      query.timezone?.trim() ||
      defaults.timezone
    ),

    ...(query.workflowId?.trim()
      ? {
          workflowId:
            query.workflowId.trim(),
        }
      : {}),

    ...(query.granularity !== undefined
      ? {
          granularity: query.granularity,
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
}

function createInitialQuery(
  initialQuery?: AnalyticsQuery
): AnalyticsQuery {
  return normalizeQuery({
    ...createDefaultQuery(),
    ...initialQuery,

    ...(initialQuery?.period === undefined &&
      (
        initialQuery?.startDate !== undefined ||
        initialQuery?.endDate !== undefined
      )
      ? { period: "custom" }
      : {}),
  });
}

// ==========================================
// HOOK RESPONSE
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
// CUSTOM RANGE VALIDATION
// ==========================================

function validateCustomRange(
  startDate?: string,
  endDate?: string
): string | null {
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
}

// ==========================================
// QUERY COMPARISON
// ==========================================

function areQueriesEqual(
  first: AnalyticsQuery,
  second: AnalyticsQuery
): boolean {
  return (
    first.period === second.period &&
    first.startDate === second.startDate &&
    first.endDate === second.endDate &&
    first.workflowId === second.workflowId &&
    first.timezone === second.timezone &&
    first.granularity === second.granularity
  );
}

// ==========================================
// API ERROR HANDLING
// ==========================================

function getErrorMessage(
  error: unknown
): string {
  if (axios.isAxiosError(error)) {
    const status = error.response?.status;
    const message = error.response?.data?.message;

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
}

// ==========================================
// MAIN ANALYTICS HOOK
// ==========================================

export function useAnalytics(
  initialQuery?: AnalyticsQuery
): UseAnalyticsResult {
  const user = useAuthStore(
    (state) => state.user
  );

  const isAuthenticated = useAuthStore(
    (state) => state.isAuthenticated
  );

  const authGeneration = useAuthStore(
    (state) => state.authGeneration
  );

  const ownerId = useSettingsStore(
    (state) => state.ownerId
  );

  const settings = useSettingsStore(
    (state) => state.settings
  );

  const settingsLoading = useSettingsStore(
    (state) => state.isLoading
  );

  const settingsInitialized = useSettingsStore(
    (state) => state.isInitialized
  );

  const settingsError = useSettingsStore(
    (state) => state.error
  );

  const identity = user as
    | { id?: string; _id?: string }
    | null;

  const userId =
    identity?.id ?? identity?._id ?? null;

  const ownsSettings =
    Boolean(userId) &&
    userId === ownerId;

  const savedPeriod =
    ownsSettings
      ? settings?.preferences.defaultAnalyticsPeriod
      : undefined;

  const savedTimezone =
    ownsSettings
      ? settings?.workspace.timezone
      : undefined;

  // ========================================
  // LOCAL STATE
  // ========================================

  const initialQueryRef = useRef(initialQuery);

  const filtersTouched = useRef(false);

  const accountGenerationRef =
    useRef(authGeneration);

  const [query, setQuery] =
    useState<AnalyticsQuery>(
      () => createInitialQuery(initialQuery)
    );

  const [data, setData] =
    useState<AnalyticsDashboardResponse | null>(
      null
    );

  const [loadedQuery, setLoadedQuery] =
    useState<AnalyticsQuery | null>(null);

  const [loadedGeneration, setLoadedGeneration] =
    useState<number | null>(null);

  const [queryGeneration, setQueryGeneration] =
    useState(authGeneration);

  const [isFetching, setIsFetching] =
    useState(true);

  const [error, setError] =
    useState("");

  const [lastUpdated, setLastUpdated] =
    useState<string | null>(null);

  const [reloadKey, setReloadKey] =
    useState(0);

  // ========================================
  // RESET STATE ON ACCOUNT CHANGE
  // ========================================

  useEffect(() => {
    if (
      accountGenerationRef.current ===
      authGeneration
    ) {
      return;
    }

    accountGenerationRef.current =
      authGeneration;

    filtersTouched.current = false;

    setData(null);
    setLoadedQuery(null);
    setLoadedGeneration(null);
    setLastUpdated(null);
    setError("");
    setIsFetching(true);

    // Do not carry a previous account's
    // workflow filter into the new session.

    initialQueryRef.current = undefined;

    setQuery(createDefaultQuery());
    setQueryGeneration(authGeneration);

  }, [authGeneration]);

  // ========================================
  // APPLY ASYNCHRONOUS ACCOUNT DEFAULTS
  // ========================================

  useEffect(() => {
    if (
      !isAuthenticated ||
      !ownsSettings ||
      filtersTouched.current
    ) {
      return;
    }

    const next = createInitialQuery(
      initialQueryRef.current
    );

    setQuery((previous) =>
      areQueriesEqual(previous, next)
        ? previous
        : next
    );

  }, [
    isAuthenticated,
    ownsSettings,
    savedPeriod,
    savedTimezone,
    authGeneration,
  ]);

  // ========================================
  // DERIVE EFFECTIVE QUERY
  // ========================================

  // If preferences have arrived but the
  // synchronization effect has not run,
  // use the latest defaults immediately.

  const effectiveQuery =
    !filtersTouched.current &&
    ownsSettings &&
    settings
      ? createInitialQuery(
          initialQueryRef.current
        )
      : query;

  const effectivePeriod =
    effectiveQuery.period;

  const effectiveTimezone =
    effectiveQuery.timezone;

  const effectiveWorkflowId =
    effectiveQuery.workflowId;

  const effectiveGranularity =
    effectiveQuery.granularity;

  const effectiveStartDate =
    effectiveQuery.startDate;

  const effectiveEndDate =
    effectiveQuery.endDate;

  // ========================================
  // WAIT FOR INITIAL SETTINGS
  // ========================================

  const waitingForSettings =
    isAuthenticated &&
    !filtersTouched.current &&
    (
      !ownsSettings ||
      (
        !settingsInitialized &&
        !settingsError
      ) ||
      (
        settingsLoading &&
        !settings
      )
    );

  // ========================================
  // UPDATE QUERY
  // ========================================

  const updateQuery = useCallback(
    (
      updater: (
        previous: AnalyticsQuery
      ) => AnalyticsQuery
    ) => {
      filtersTouched.current = true;

      setError("");

      setQuery((previous) => {
        const next =
          normalizeQuery(updater(previous));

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
    if (
      !isAuthenticated ||
      waitingForSettings ||
      queryGeneration !== authGeneration
    ) {
      return;
    }

    const controller =
      new AbortController();

    let cancelled = false;

    const requestQuery = normalizeQuery({
      ...(effectivePeriod !== undefined
        ? { period: effectivePeriod }
        : {}),

      ...(effectiveTimezone !== undefined
        ? { timezone: effectiveTimezone }
        : {}),

      ...(effectiveWorkflowId !== undefined
        ? { workflowId: effectiveWorkflowId }
        : {}),

      ...(effectiveGranularity !== undefined
        ? { granularity: effectiveGranularity }
        : {}),

      ...(effectiveStartDate !== undefined
        ? { startDate: effectiveStartDate }
        : {}),

      ...(effectiveEndDate !== undefined
        ? { endDate: effectiveEndDate }
        : {}),
    });

    const isCurrentRequest = () =>
      !cancelled &&
      !controller.signal.aborted &&
      useAuthStore.getState().authGeneration ===
        authGeneration;

    const loadAnalytics = async () => {
      setError("");

      if (requestQuery.period === "custom") {
        const validationError =
          validateCustomRange(
            requestQuery.startDate,
            requestQuery.endDate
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
            requestQuery,
            controller.signal
          );

        if (!isCurrentRequest()) {
          return;
        }

        setData(result);
        setLoadedQuery(requestQuery);
        setLoadedGeneration(authGeneration);

        setLastUpdated(
          result.generatedAt ||
          new Date().toISOString()
        );

      } catch (requestError) {
        if (
          !isCurrentRequest() ||
          axios.isCancel(requestError)
        ) {
          return;
        }

        setError(
          getErrorMessage(requestError)
        );

      } finally {
        if (isCurrentRequest()) {
          setIsFetching(false);
        }
      }
    };

    void loadAnalytics();

    return () => {
      cancelled = true;
      controller.abort();
    };

  }, [
    effectivePeriod,
    effectiveTimezone,
    effectiveWorkflowId,
    effectiveGranularity,
    effectiveStartDate,
    effectiveEndDate,
    reloadKey,
    authGeneration,
    queryGeneration,
    isAuthenticated,
    waitingForSettings,
  ]);

  // ========================================
  // PREDEFINED PERIOD
  // ========================================

  const setPeriod = useCallback(
    (
      period: Exclude<
        AnalyticsPeriod,
        "custom"
      >
    ) => {
      updateQuery((previous) => {
        const next = { ...previous, period };

        delete next.granularity;
        delete next.startDate;
        delete next.endDate;

        return next;
      });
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

      updateQuery((previous) => {
        const next: AnalyticsQuery = {
          ...previous,
          period: "custom",
          startDate,
          endDate,
        };

        delete next.granularity;

        return next;
      });
    },
    [updateQuery]
  );

  // ========================================
  // WORKFLOW FILTER
  // ========================================

  const setWorkflowId = useCallback(
    (workflowId?: string) => {
      updateQuery((previous) => {
        const next = { ...previous };
        const value = workflowId?.trim();

        if (value) {
          next.workflowId = value;
        } else {
          delete next.workflowId;
        }

        return next;
      });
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

        timezone: normalizeTimezone(
          timezone
        ),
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
      updateQuery((previous) => {
        const next = { ...previous };

        if (granularity !== undefined) {
          next.granularity = granularity;
        } else {
          delete next.granularity;
        }

        return next;
      });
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

      updateQuery(() => normalized);
    },
    [updateQuery]
  );

  // ========================================
  // RESET TO SAVED ACCOUNT DEFAULTS
  // ========================================

  const resetFilters = useCallback(() => {
    updateQuery(() => createDefaultQuery());
  }, [updateQuery]);

  // ========================================
  // MANUAL REFRESH
  // ========================================

  const refresh = useCallback(() => {
    setReloadKey(
      (previous) => previous + 1
    );
  }, []);

  // ========================================
  // CLEAR ERROR
  // ========================================

  const clearError = useCallback(() => {
    setError("");
  }, []);

  // ========================================
  // SAFE DATA VISIBILITY
  // ========================================

  const dataMatchesQuery =
    isAuthenticated &&
    loadedGeneration === authGeneration &&
    loadedQuery !== null &&
    areQueriesEqual(
      loadedQuery,
      effectiveQuery
    );

  const visibleData =
    dataMatchesQuery
      ? data
      : null;

  const busy =
    isFetching ||
    waitingForSettings ||
    queryGeneration !== authGeneration;

  return {
    data: visibleData,

    query: effectiveQuery,

    isLoading:
      busy && visibleData === null,

    isRefreshing:
      busy && visibleData !== null,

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