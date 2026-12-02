import {
  useEffect,
  useMemo,
  useState,
} from "react";

import {
  CalendarDays,
  Filter,
  Globe,
  RefreshCw,
  RotateCcw,
  Workflow,
  BarChart3,
  ChevronDown,
  AlertCircle,
} from "lucide-react";

import type {
  AnalyticsQuery,
  AnalyticsPeriod,
  AnalyticsGranularity,
} from "../../../types/analytics.types";

import {
  ANALYTICS_PERIODS,
  ANALYTICS_GRANULARITIES,
  createDefaultCustomDateRange,
  formatDateInputValue,
  formatAnalyticsDate,
  getAnalyticsBrowserTimezone,
} from "../utils/analytics.utils";

// ==========================================
// TYPES
// ==========================================

export interface AnalyticsWorkflowOption {
  id: string;
  name: string;
}

interface AnalyticsFiltersProps {
  query: AnalyticsQuery;

  workflows?: AnalyticsWorkflowOption[];

  workflowsLoading?: boolean;

  isLoading?: boolean;

  isRefreshing?: boolean;

  lastUpdated?: string | null;

  onApplyFilters: (
    filters: AnalyticsQuery
  ) => void;

  onReset: () => void;

  onRefresh: () => void;
}

// ==========================================
// FILTER DRAFT
// ==========================================

interface FilterDraft {
  period: AnalyticsPeriod;

  startDate: string;

  endDate: string;

  workflowId: string;

  timezone: string;

  granularity:
    | AnalyticsGranularity
    | "auto";
}

// ==========================================
// CONSTANTS
// ==========================================

const COMMON_TIMEZONES = [
  "UTC",
  "Asia/Kolkata",
  "Asia/Dubai",
  "Asia/Singapore",
  "Asia/Tokyo",
  "Asia/Hong_Kong",
  "Europe/London",
  "Europe/Paris",
  "Europe/Berlin",
  "America/New_York",
  "America/Chicago",
  "America/Denver",
  "America/Los_Angeles",
  "Australia/Sydney",
];

const MAXIMUM_RANGE_MS =
  90 * 24 * 60 * 60 * 1000;

const SELECT_CLASS = [
  "w-full",
  "appearance-none",
  "rounded-lg",
  "border",
  "border-zinc-800",
  "bg-zinc-950",
  "py-2.5",
  "pl-10",
  "pr-9",
  "text-sm",
  "text-zinc-200",
  "outline-none",
  "transition-colors",
  "hover:border-zinc-700",
  "focus:border-violet-500",
  "focus:ring-2",
  "focus:ring-violet-500/10",
  "disabled:cursor-not-allowed",
  "disabled:opacity-50",
].join(" ");

const DATE_INPUT_CLASS = [
  "w-full",
  "rounded-lg",
  "border",
  "border-zinc-800",
  "bg-zinc-950",
  "px-3",
  "py-2.5",
  "text-sm",
  "text-zinc-200",
  "outline-none",
  "transition-colors",
  "focus:border-violet-500",
  "focus:ring-2",
  "focus:ring-violet-500/10",
  "scheme-dark",
].join(" ");

// ==========================================
// CREATE FILTER DRAFT
// ==========================================

const createFilterDraft = (
  query: AnalyticsQuery
): FilterDraft => {

  const defaults =
    createDefaultCustomDateRange();

  return {

    period:
      query.period ?? "7d",

    startDate:
      query.startDate
        ? formatDateInputValue(
            new Date(query.startDate)
          )
        : defaults.startDate,

    endDate:
      query.endDate
        ? formatDateInputValue(
            new Date(query.endDate)
          )
        : defaults.endDate,

    workflowId:
      query.workflowId ?? "",

    timezone:
      query.timezone ??
      getAnalyticsBrowserTimezone(),

    granularity:
      query.granularity ?? "auto",
  };
};

// ==========================================
// GET DATE RANGE DURATION
// ==========================================

const getRangeDuration = (
  draft: FilterDraft
): number => {

  switch (draft.period) {

    case "24h":
      return 24 * 60 * 60 * 1000;

    case "7d":
      return 7 * 24 * 60 * 60 * 1000;

    case "30d":
      return 30 * 24 * 60 * 60 * 1000;

    case "90d":
      return MAXIMUM_RANGE_MS;

    case "custom":

      return (
        new Date(
          draft.endDate
        ).getTime() -
        new Date(
          draft.startDate
        ).getTime()
      );

    default:
      return 0;
  }
};

// ==========================================
// CHECK GRANULARITY COMPATIBILITY
// ==========================================

const isGranularitySupported = (
  granularity:
    | AnalyticsGranularity
    | "auto",

  draft: FilterDraft
): boolean => {

  if (granularity === "auto") {
    return true;
  }

  const duration =
    getRangeDuration(draft);

  if (
    !Number.isFinite(duration) ||
    duration <= 0
  ) {
    return false;
  }

  const hourMs =
    60 * 60 * 1000;

  const dayMs =
    24 * hourMs;

  const unitMs =
    granularity === "hour"
      ? hourMs
      : granularity === "day"
        ? dayMs
        : 7 * dayMs;

  const estimatedPoints =
    Math.ceil(duration / unitMs) + 3;

  return estimatedPoints <= 1000;
};

// ==========================================
// VALIDATE FILTER DRAFT
// ==========================================

const validateDraft = (
  draft: FilterDraft
): string => {

  if (draft.period === "custom") {

    if (
      !draft.startDate ||
      !draft.endDate
    ) {
      return "Select both a start date and an end date.";
    }

    const start =
      new Date(
        draft.startDate
      ).getTime();

    const end =
      new Date(
        draft.endDate
      ).getTime();

    if (
      !Number.isFinite(start) ||
      !Number.isFinite(end)
    ) {
      return "Enter a valid date range.";
    }

    if (start >= end) {
      return "Start date must be earlier than end date.";
    }

    if (end > Date.now()) {
      return "End date cannot be in the future.";
    }

    if (
      end - start >
      MAXIMUM_RANGE_MS
    ) {
      return "The maximum supported date range is 90 days.";
    }
  }

  if (
    draft.workflowId &&
    !/^[a-fA-F0-9]{24}$/.test(
      draft.workflowId
    )
  ) {
    return "Select a valid workflow.";
  }

  if (
    !isGranularitySupported(
      draft.granularity,
      draft
    )
  ) {
    return "Select a less detailed chart granularity for this date range.";
  }

  try {

    new Intl.DateTimeFormat(
      "en-US",
      {
        timeZone: draft.timezone,
      }
    );

  } catch {

    return "Select a valid timezone.";
  }

  return "";
};

// ==========================================
// CONVERT DRAFT TO API QUERY
// ==========================================

const buildQuery = (
  draft: FilterDraft
): AnalyticsQuery => {

  return {

    period:
      draft.period,

    timezone:
      draft.timezone,

    ...(draft.workflowId
      ? {
          workflowId:
            draft.workflowId,
        }
      : {}),

    ...(draft.granularity !== "auto"
      ? {
          granularity:
            draft.granularity,
        }
      : {}),

    ...(draft.period === "custom"
      ? {
          startDate:
            draft.startDate,

          endDate:
            draft.endDate,
        }
      : {}),
  };
};

// ==========================================
// FILTER COMPARISON
// ==========================================

const hasFilterChanges = (
  draft: FilterDraft,
  query: AnalyticsQuery
): boolean => {

  const next =
    buildQuery(draft);

  return (

    next.period !==
      (query.period ?? "7d") ||

    next.workflowId !==
      query.workflowId ||

    next.timezone !==
      query.timezone ||

    next.granularity !==
      query.granularity ||

    next.startDate !==
      query.startDate ||

    next.endDate !==
      query.endDate
  );
};

// ==========================================
// MAIN COMPONENT
// ==========================================

export default function AnalyticsFilters({

  query,

  workflows = [],

  workflowsLoading = false,

  isLoading = false,

  isRefreshing = false,

  lastUpdated = null,

  onApplyFilters,

  onReset,

  onRefresh,

}: AnalyticsFiltersProps) {

  // ========================================
  // STATE
  // ========================================

  const [draft, setDraft] =
    useState<FilterDraft>(
      () => createFilterDraft(query)
    );

  const [validationError, setValidationError] =
    useState("");

  // Synchronize externally applied filters.

  useEffect(() => {

    setDraft(
      createFilterDraft(query)
    );

    setValidationError("");

  }, [query]);

  // ========================================
  // DERIVED STATE
  // ========================================

  const isBusy =
    isLoading || isRefreshing;

  const hasChanges =
    hasFilterChanges(
      draft,
      query
    );

  const today =
    formatDateInputValue(
      new Date()
    );

  const timezoneOptions =
    useMemo(() => {

      return Array.from(
        new Set([
          ...COMMON_TIMEZONES,
          getAnalyticsBrowserTimezone(),
          draft.timezone,
        ])
      ).sort();

    }, [draft.timezone]);

  const sortedWorkflows =
    useMemo(() => {

      return [...workflows].sort(
        (first, second) =>
          first.name.localeCompare(
            second.name
          )
      );

    }, [workflows]);

  const selectedWorkflowMissing =
    Boolean(draft.workflowId) &&
    !sortedWorkflows.some(
      (workflow) =>
        workflow.id === draft.workflowId
    );

  // ========================================
  // UPDATE FILTER DRAFT
  // ========================================

  const updateDraft = (
    changes: Partial<FilterDraft>
  ) => {

    setValidationError("");

    setDraft((previous) => {

      const next = {
        ...previous,
        ...changes,
      };

      if (
        !isGranularitySupported(
          next.granularity,
          next
        )
      ) {

        next.granularity = "auto";
      }

      return next;
    });
  };

  // ========================================
  // APPLY FILTERS
  // ========================================

  const handleApply = () => {

    const error =
      validateDraft(draft);

    if (error) {

      setValidationError(error);

      return;
    }

    setValidationError("");

    onApplyFilters(
      buildQuery(draft)
    );
  };

  // ========================================
  // RESET FILTERS
  // ========================================

  const handleReset = () => {

    setValidationError("");

    setDraft(
      createFilterDraft({
        period: "7d",
        timezone:
          getAnalyticsBrowserTimezone(),
      })
    );

    onReset();
  };

  // ========================================
  // RENDER
  // ========================================

  return (

    <section className="
      rounded-xl
      border
      border-zinc-800
      bg-zinc-900/60
      p-5
    ">

      {/* FILTER HEADER */}

      <div className="
        mb-5
        flex
        flex-wrap
        items-center
        justify-between
        gap-3
      ">

        <div className="
          flex
          items-center
          gap-3
        ">

          <div className="
            flex
            h-10
            w-10
            items-center
            justify-center
            rounded-xl
            border
            border-violet-500/20
            bg-violet-500/10
            text-violet-400
          ">

            <Filter size={18} />

          </div>

          <div>

            <h2 className="
              text-sm
              font-semibold
              text-zinc-100
            ">

              Analytics Filters

            </h2>

            <p className="
              mt-1
              text-xs
              text-zinc-500
            ">

              Customize your reporting period.

            </p>

          </div>

        </div>

        {/* HEADER ACTIONS */}

        <div className="
          flex
          flex-wrap
          items-center
          gap-2
        ">

          <button
            type="button"
            onClick={handleReset}
            className="
              inline-flex
              items-center
              gap-2
              rounded-lg
              px-3
              py-2
              text-xs
              font-medium
              text-zinc-400
              transition-colors
              hover:bg-zinc-800
              hover:text-zinc-200
            "
          >

            <RotateCcw size={14} />

            Reset

          </button>

          <button
            type="button"
            onClick={onRefresh}
            disabled={isBusy || hasChanges}
            className="
              inline-flex
              items-center
              gap-2
              rounded-lg
              border
              border-zinc-800
              bg-zinc-950
              px-3
              py-2
              text-xs
              font-medium
              text-zinc-300
              transition-colors
              hover:border-zinc-700
              hover:bg-zinc-800
              disabled:cursor-not-allowed
              disabled:opacity-50
            "
          >

            <RefreshCw
              size={14}
              className={
                isBusy
                  ? "animate-spin"
                  : ""
              }
            />

            {
              isRefreshing
                ? "Refreshing..."
                : "Refresh"
            }

          </button>

        </div>

      </div>

      {/* FILTER FORM */}

      <form
        onSubmit={(event) => {

          event.preventDefault();

          handleApply();
        }}
      >

        <div className="
          grid
          grid-cols-1
          gap-4
          sm:grid-cols-2
          xl:grid-cols-4
        ">

          {/* DATE RANGE */}

          <div>

            <label
              htmlFor="analytics-period"
              className="
                mb-2
                block
                text-xs
                font-medium
                text-zinc-400
              "
            >

              Date Range

            </label>

            <div className="relative">

              <CalendarDays
                size={16}
                className="
                  pointer-events-none
                  absolute
                  left-3
                  top-1/2
                  -translate-y-1/2
                  text-zinc-500
                "
              />

              <select
                id="analytics-period"
                value={draft.period}
                onChange={(event) =>
                  updateDraft({
                    period:
                      event.target.value as AnalyticsPeriod,

                    granularity: "auto",
                  })
                }
                className={SELECT_CLASS}
              >

                {
                  ANALYTICS_PERIODS.map(
                    (period) => (

                      <option
                        key={period.value}
                        value={period.value}
                      >

                        {period.label}

                      </option>
                    )
                  )
                }

              </select>

              <ChevronDown
                size={15}
                className="
                  pointer-events-none
                  absolute
                  right-3
                  top-1/2
                  -translate-y-1/2
                  text-zinc-500
                "
              />

            </div>

          </div>

          {/* WORKFLOW FILTER */}

          <div>

            <label
              htmlFor="analytics-workflow"
              className="
                mb-2
                block
                text-xs
                font-medium
                text-zinc-400
              "
            >

              Workflow

            </label>

            <div className="relative">

              <Workflow
                size={16}
                className="
                  pointer-events-none
                  absolute
                  left-3
                  top-1/2
                  -translate-y-1/2
                  text-zinc-500
                "
              />

              <select
                id="analytics-workflow"
                value={draft.workflowId}
                disabled={workflowsLoading}
                onChange={(event) =>
                  updateDraft({
                    workflowId:
                      event.target.value,
                  })
                }
                className={SELECT_CLASS}
              >

                <option value="">

                  {
                    workflowsLoading
                      ? "Loading workflows..."
                      : "All Workflows"
                  }

                </option>

                {
                  selectedWorkflowMissing && (

                    <option
                      value={draft.workflowId}
                    >

                      Selected workflow

                    </option>
                  )
                }

                {
                  sortedWorkflows.map(
                    (workflow) => (

                      <option
                        key={workflow.id}
                        value={workflow.id}
                      >

                        {workflow.name}

                      </option>
                    )
                  )
                }

              </select>

              <ChevronDown
                size={15}
                className="
                  pointer-events-none
                  absolute
                  right-3
                  top-1/2
                  -translate-y-1/2
                  text-zinc-500
                "
              />

            </div>

          </div>

          {/* TIMEZONE */}

          <div>

            <label
              htmlFor="analytics-timezone"
              className="
                mb-2
                block
                text-xs
                font-medium
                text-zinc-400
              "
            >

              Timezone

            </label>

            <div className="relative">

              <Globe
                size={16}
                className="
                  pointer-events-none
                  absolute
                  left-3
                  top-1/2
                  -translate-y-1/2
                  text-zinc-500
                "
              />

              <select
                id="analytics-timezone"
                value={draft.timezone}
                onChange={(event) =>
                  updateDraft({
                    timezone:
                      event.target.value,
                  })
                }
                className={SELECT_CLASS}
              >

                {
                  timezoneOptions.map(
                    (timezone) => (

                      <option
                        key={timezone}
                        value={timezone}
                      >

                        {timezone}

                      </option>
                    )
                  )
                }

              </select>

              <ChevronDown
                size={15}
                className="
                  pointer-events-none
                  absolute
                  right-3
                  top-1/2
                  -translate-y-1/2
                  text-zinc-500
                "
              />

            </div>

          </div>

          {/* GRANULARITY */}

          <div>

            <label
              htmlFor="analytics-granularity"
              className="
                mb-2
                block
                text-xs
                font-medium
                text-zinc-400
              "
            >

              Chart Granularity

            </label>

            <div className="relative">

              <BarChart3
                size={16}
                className="
                  pointer-events-none
                  absolute
                  left-3
                  top-1/2
                  -translate-y-1/2
                  text-zinc-500
                "
              />

              <select
                id="analytics-granularity"
                value={draft.granularity}
                onChange={(event) =>
                  updateDraft({

                    granularity:
                      event.target.value as
                        | AnalyticsGranularity
                        | "auto",
                  })
                }
                className={SELECT_CLASS}
              >

                {
                  ANALYTICS_GRANULARITIES.map(
                    (granularity) => (

                      <option
                        key={granularity.value}
                        value={granularity.value}
                        disabled={
                          !isGranularitySupported(
                            granularity.value,
                            draft
                          )
                        }
                      >

                        {granularity.label}

                      </option>
                    )
                  )
                }

              </select>

              <ChevronDown
                size={15}
                className="
                  pointer-events-none
                  absolute
                  right-3
                  top-1/2
                  -translate-y-1/2
                  text-zinc-500
                "
              />

            </div>

          </div>

        </div>

        {/* CUSTOM DATE RANGE */}

        {
          draft.period === "custom" && (

            <div className="
              mt-4
              rounded-lg
              border
              border-zinc-800
              bg-zinc-950/50
              p-4
            ">

              <div className="
                grid
                grid-cols-1
                gap-4
                sm:grid-cols-2
              ">

                <div>

                  <label
                    htmlFor="analytics-start-date"
                    className="
                      mb-2
                      block
                      text-xs
                      font-medium
                      text-zinc-400
                    "
                  >

                    Start Date (UTC)

                  </label>

                  <input
                    id="analytics-start-date"
                    type="date"
                    value={draft.startDate}
                    max={draft.endDate || today}
                    onChange={(event) =>
                      updateDraft({
                        startDate:
                          event.target.value,
                      })
                    }
                    className={DATE_INPUT_CLASS}
                    required
                  />

                </div>

                <div>

                  <label
                    htmlFor="analytics-end-date"
                    className="
                      mb-2
                      block
                      text-xs
                      font-medium
                      text-zinc-400
                    "
                  >

                    End Date (UTC, Exclusive)

                  </label>

                  <input
                    id="analytics-end-date"
                    type="date"
                    value={draft.endDate}
                    min={draft.startDate}
                    max={today}
                    onChange={(event) =>
                      updateDraft({
                        endDate:
                          event.target.value,
                      })
                    }
                    className={DATE_INPUT_CLASS}
                    required
                  />

                </div>

              </div>

              <p className="
                mt-3
                text-xs
                leading-relaxed
                text-zinc-500
              ">

                Maximum range: 90 days.
                Dates use UTC midnight boundaries.
                The selected end date is excluded.
                Use a predefined period to include
                executions from the current day.

              </p>

            </div>
          )
        }

        {/* VALIDATION ERROR */}

        {
          validationError && (

            <div
              role="alert"
              className="
                mt-4
                flex
                items-start
                gap-2
                rounded-lg
                border
                border-red-500/20
                bg-red-500/10
                p-3
                text-xs
                text-red-400
              "
            >

              <AlertCircle
                size={15}
                className="shrink-0"
              />

              <span>
                {validationError}
              </span>

            </div>
          )
        }

        {/* FILTER FOOTER */}

        <div className="
          mt-5
          flex
          flex-wrap
          items-center
          justify-between
          gap-3
          border-t
          border-zinc-800
          pt-4
        ">

          <div
            aria-live="polite"
            className="text-xs text-zinc-500"
          >

            {
              hasChanges
                ? (

                  <span className="text-amber-400">

                    You have unapplied filter changes.

                  </span>

                )
                : isBusy
                  ? "Retrieving analytics..."
                  : lastUpdated
                    ? `Last updated: ${
                        formatAnalyticsDate(
                          lastUpdated,
                          query.timezone ?? "UTC"
                        )
                      }`
                    : "Analytics not loaded yet."
            }

          </div>

          <button
            type="submit"
            disabled={!hasChanges}
            className="
              inline-flex
              items-center
              justify-center
              gap-2
              rounded-lg
              bg-violet-600
              px-4
              py-2.5
              text-xs
              font-semibold
              text-white
              transition-colors
              hover:bg-violet-500
              disabled:cursor-not-allowed
              disabled:opacity-40
            "
          >

            <Filter size={14} />

            Apply Filters

          </button>

        </div>

      </form>

    </section>
  );
}