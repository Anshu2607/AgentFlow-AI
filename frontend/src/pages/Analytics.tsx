import {
  useMemo,
  useState,
} from "react";

import {
  BarChart3,
  Activity,
  Layers,
  ShieldCheck,
  AlertTriangle,
  AlertCircle,
  RefreshCw,
  CalendarDays,
  Globe,
  Workflow,
  X,
  Info,
} from "lucide-react";

import type {
  LucideIcon,
} from "lucide-react";

// ==========================================
// ANALYTICS HOOKS
// ==========================================

import {
  useAnalytics,
} from "../features/analytics/hooks/useAnalytics";

import {
  useAnalyticsWorkflows,
} from "../features/analytics/hooks/useAnalyticsWorkflows";

// ==========================================
// ANALYTICS COMPONENTS
// ==========================================

import AnalyticsFilters from
  "../features/analytics/components/AnalyticsFilters";

import type {
  AnalyticsWorkflowOption,
} from "../features/analytics/components/AnalyticsFilters";

import AnalyticsOverview from
  "../features/analytics/components/AnalyticsOverview";

import ExecutionTrendChart from
  "../features/analytics/components/ExecutionTrendChart";

import AnalyticsDistribution from
  "../features/analytics/components/AnalyticsDistribution";

import WorkflowPerformanceTable from
  "../features/analytics/components/WorkflowPerformanceTable";

import NodePerformanceTable from
  "../features/analytics/components/NodePerformanceTable";

import RetryAnalyticsDashboard from
  "../features/analytics/components/RetryAnalyticsDashboard";

import FailureAnalyticsDashboard from
  "../features/analytics/components/FailureAnalyticsDashboard";

// ==========================================
// UTILITIES AND TYPES
// ==========================================

import {
  formatAnalyticsDate,
  formatAnalyticsNumber,
  ANALYTICS_PERIODS,
} from "../features/analytics/utils/analytics.utils";

import type {
  AnalyticsDashboardResponse,
} from "../types/analytics.types";

// ==========================================
// TAB TYPES
// ==========================================

type AnalyticsTab =
  | "overview"
  | "performance"
  | "reliability"
  | "failures";

interface AnalyticsTabDefinition {
  id: AnalyticsTab;
  label: string;
  description: string;
  icon: LucideIcon;
}

// ==========================================
// TAB CONFIGURATION
// ==========================================

const ANALYTICS_TABS: AnalyticsTabDefinition[] = [
  {
    id: "overview",
    label: "Overview",
    description:
      "Execution statistics and activity trends.",
    icon: Activity,
  },

  {
    id: "performance",
    label: "Performance",
    description:
      "Workflow and node-level performance.",
    icon: Layers,
  },

  {
    id: "reliability",
    label: "Reliability",
    description:
      "Automatic retries and recovery effectiveness.",
    icon: ShieldCheck,
  },

  {
    id: "failures",
    label: "Failures",
    description:
      "Failure categories and recurring errors.",
    icon: AlertTriangle,
  },
];

// ==========================================
// EMPTY COLLECTIONS
// ==========================================

const EMPTY_EXECUTION_TRENDS:
  AnalyticsDashboardResponse["executionTrends"] = [];

const EMPTY_STATUS_DISTRIBUTION:
  AnalyticsDashboardResponse["statusDistribution"] = [];

const EMPTY_TRIGGER_DISTRIBUTION:
  AnalyticsDashboardResponse["triggerDistribution"] = [];

const EMPTY_WORKFLOW_PERFORMANCE:
  AnalyticsDashboardResponse["workflowPerformance"] = [];

const EMPTY_NODE_PERFORMANCE:
  AnalyticsDashboardResponse["nodePerformance"] = [];

const EMPTY_RETRY_TRENDS:
  AnalyticsDashboardResponse["retryTrends"] = [];

// ==========================================
// ANALYTICS ERROR BANNER
// ==========================================

function AnalyticsErrorBanner({
  message,
  onRetry,
  onDismiss,
  hasData,
  isLoading,
}: {
  message: string;
  onRetry: () => void;
  onDismiss: () => void;
  hasData: boolean;
  isLoading: boolean;
}) {

  return (

    <div
      role="alert"
      className="
        rounded-xl border border-red-500/20
        bg-red-500/10 p-4
      "
    >

      <div className="flex items-start gap-3">

        <AlertCircle
          size={20}
          className="
            mt-0.5 shrink-0 text-red-400
          "
        />

        <div className="min-w-0 flex-1">

          <h3 className="
            text-sm font-semibold text-red-300
          ">
            {
              hasData
                ? "Unable to refresh analytics"
                : "Unable to load analytics"
            }
          </h3>

          <p className="
            mt-1 break-words text-xs
            leading-relaxed text-red-400
          ">
            {message}
          </p>

          {hasData && (

            <p className="
              mt-2 text-xs text-zinc-400
            ">
              Previously loaded analytics
              remain visible.
            </p>

          )}

          <button
            type="button"
            disabled={isLoading}
            onClick={onRetry}
            className="
              mt-3 inline-flex items-center
              gap-2 rounded-lg border
              border-red-500/20
              bg-red-500/10 px-3 py-2
              text-xs font-medium text-red-300
              hover:bg-red-500/20
              disabled:opacity-50
            "
          >

            <RefreshCw
              size={14}
              className={
                isLoading ? "animate-spin" : ""
              }
            />

            Try Again

          </button>

        </div>

        <button
          type="button"
          aria-label="Dismiss analytics error"
          onClick={onDismiss}
          className="
            rounded p-1 text-red-400
            hover:bg-red-500/20
          "
        >
          <X size={17} />
        </button>

      </div>

    </div>
  );
}

// ==========================================
// WORKFLOW INVENTORY WARNING
// ==========================================

function WorkflowInventoryWarning({
  message,
  isLoading,
  onRetry,
}: {
  message: string;
  isLoading: boolean;
  onRetry: () => void;
}) {

  return (

    <div
      role="status"
      className="
        flex flex-wrap items-center
        justify-between gap-3 rounded-lg
        border border-amber-500/20
        bg-amber-500/10 p-4
      "
    >

      <div className="
        flex min-w-0 flex-1 items-start gap-3
      ">

        <AlertTriangle
          size={17}
          className="
            mt-0.5 shrink-0 text-amber-400
          "
        />

        <div>

          <p className="
            text-xs font-semibold text-amber-300
          ">
            Workflow filter options may be incomplete
          </p>

          <p className="
            mt-1 break-words text-xs
            leading-relaxed text-amber-400
          ">
            {message}
          </p>

          <p className="
            mt-2 text-xs text-zinc-400
          ">
            Analytics remains available using
            the currently loaded workflow options.
          </p>

        </div>

      </div>

      <button
        type="button"
        disabled={isLoading}
        onClick={onRetry}
        className="
          inline-flex items-center gap-2
          rounded-lg border border-amber-500/20
          px-3 py-2 text-xs font-medium
          text-amber-300 hover:bg-amber-500/10
          disabled:opacity-50
        "
      >

        <RefreshCw
          size={14}
          className={
            isLoading ? "animate-spin" : ""
          }
        />

        Reload Workflows

      </button>

    </div>
  );
}

// ==========================================
// REPORTING PERIOD SUMMARY
// ==========================================

function ReportingPeriodSummary({
  data,
  workflowName,
}: {
  data: AnalyticsDashboardResponse;
  workflowName?: string;
}) {

  const { dateRange } = data;

  return (

    <div className="
      flex flex-wrap items-center gap-x-6
      gap-y-3 rounded-xl border
      border-zinc-800 bg-zinc-900/40
      px-4 py-3
    ">

      <div className="
        flex items-center gap-2
        text-xs text-zinc-400
      ">

        <CalendarDays
          size={15}
          className="text-violet-400"
        />

        <span>

          {
            formatAnalyticsDate(
              dateRange.startDate,
              dateRange.timezone
            )
          }

          {" — "}

          {
            formatAnalyticsDate(
              dateRange.endDate,
              dateRange.timezone
            )
          }

        </span>

      </div>

      <div className="
        flex items-center gap-2
        text-xs text-zinc-400
      ">

        <Globe
          size={15}
          className="text-zinc-500"
        />

        {dateRange.timezone}

      </div>

      <div className="
        flex items-center gap-2
        text-xs text-zinc-400
      ">

        <Workflow
          size={15}
          className="text-zinc-500"
        />

        {
          data.workflowId

            ? workflowName ?? "Selected workflow"

            : "All workflows"
        }

      </div>

      <div className="
        flex items-center gap-2
        text-xs text-zinc-400
      ">

        <Activity
          size={15}
          className="text-emerald-400"
        />

        {
          formatAnalyticsNumber(
            data.overview.totalExecutions
          )
        }

        {" executions"}

      </div>

    </div>
  );
}

// ==========================================
// ANALYTICS UNAVAILABLE STATE
// ==========================================

function AnalyticsUnavailable({
  onRefresh,
}: {
  onRefresh: () => void;
}) {

  return (

    <div className="
      flex min-h-80 flex-col
      items-center justify-center
      rounded-xl border border-dashed
      border-zinc-800 bg-zinc-900/30
      px-6 py-12 text-center
    ">

      <BarChart3
        size={44}
        className="text-zinc-700"
      />

      <h2 className="
        mt-5 text-base font-semibold
        text-zinc-300
      ">
        Analytics unavailable
      </h2>

      <p className="
        mt-2 max-w-md text-sm
        leading-relaxed text-zinc-500
      ">
        Refresh your analytics or change
        the reporting filters to retrieve
        workflow execution statistics.
      </p>

      <button
        type="button"
        onClick={onRefresh}
        className="
          mt-5 inline-flex items-center
          gap-2 rounded-lg bg-violet-600
          px-4 py-2.5 text-xs
          font-semibold text-white
          hover:bg-violet-500
        "
      >

        <RefreshCw size={15} />

        Reload Analytics

      </button>

    </div>
  );
}

// ==========================================
// MAIN ANALYTICS PAGE
// ==========================================

export default function Analytics() {

  // ========================================
  // ANALYTICS DATA
  // ========================================

  const {
    data,
    query,
    isLoading,
    isRefreshing,
    error,
    lastUpdated,
    setWorkflowId,
    applyFilters,
    resetFilters,
    refresh,
    clearError,
  } = useAnalytics();

  // ========================================
  // WORKFLOW INVENTORY
  // ========================================

  const {
    workflows: inventoryWorkflows,
    isLoading: workflowsLoading,
    error: workflowError,
    refresh: refreshWorkflows,
  } = useAnalyticsWorkflows();

  // ========================================
  // PAGE STATE
  // ========================================

  const [activeTab, setActiveTab] =
    useState<AnalyticsTab>("overview");

  // Preserve the name of a selected historical
  // workflow if it is absent from the inventory.

  const [
    selectedHistoricalWorkflow,
    setSelectedHistoricalWorkflow,
  ] = useState<AnalyticsWorkflowOption | null>(
    null
  );

  // ========================================
  // MERGE WORKFLOW OPTIONS
  // ========================================

  const workflowOptions = useMemo(() => {

    const options = new Map<
      string,
      AnalyticsWorkflowOption
    >();

    // Historical execution records may
    // contain workflows no longer in inventory.

    data?.workflowPerformance.forEach(
      (workflow) => {

        options.set(
          workflow.workflowId,
          {
            id: workflow.workflowId,
            name: workflow.workflowName,
          }
        );
      }
    );

    if (
      selectedHistoricalWorkflow &&
      selectedHistoricalWorkflow.id ===
        query.workflowId &&
      !options.has(
        selectedHistoricalWorkflow.id
      )
    ) {

      options.set(
        selectedHistoricalWorkflow.id,
        selectedHistoricalWorkflow
      );
    }

    // Prefer current workflow names
    // from the actual workflow inventory.

    inventoryWorkflows.forEach(
      (workflow) => {

        options.set(
          workflow.id,
          workflow
        );
      }
    );

    return Array.from(
      options.values()
    ).sort(
      (first, second) =>
        first.name.localeCompare(
          second.name
        )
    );

  }, [
    inventoryWorkflows,
    data,
    selectedHistoricalWorkflow,
    query.workflowId,
  ]);

  // ========================================
  // DERIVED STATE
  // ========================================

  const isBusy =
    isLoading || isRefreshing;

  const activeTabDefinition =
    ANALYTICS_TABS.find(
      (tab) => tab.id === activeTab
    );

  const selectedWorkflowName =
    workflowOptions.find(
      (workflow) =>
        workflow.id === query.workflowId
    )?.name;

  const periodLabel =
    ANALYTICS_PERIODS.find(
      (period) =>
        period.value === query.period
    )?.label ?? "Last 7 Days";

  const showAnalytics =
    data !== null || isLoading;

  const dateRangeProps =
    data?.dateRange !== undefined

      ? { dateRange: data.dateRange }

      : {};

  // ========================================
  // REFRESH ACTION
  // ========================================

  const handleRefresh = () => {

    refresh();

    if (!workflowsLoading) {
      refreshWorkflows();
    }
  };

  // ========================================
  // APPLY FILTERS
  // ========================================

  const handleApplyFilters:
    typeof applyFilters = (filters) => {

      const selected =
        workflowOptions.find(
          (workflow) =>
            workflow.id ===
            filters.workflowId
        );

      setSelectedHistoricalWorkflow(
        selected ?? null
      );

      applyFilters(filters);
    };

  // ========================================
  // RESET FILTERS
  // ========================================

  const handleReset = () => {

    setSelectedHistoricalWorkflow(null);

    resetFilters();
  };

  // ========================================
  // CLEAR WORKFLOW FILTER
  // ========================================

  const handleClearWorkflow = () => {

    setSelectedHistoricalWorkflow(null);

    setWorkflowId();
  };

  // ========================================
  // TAB COUNTS
  // ========================================

  const getTabCount = (
    tab: AnalyticsTab
  ): number | null => {

    if (!data) {
      return null;
    }

    switch (tab) {

      case "performance":

        return data.workflowPerformance.length;

      case "reliability":

        return data.retryAnalytics.totalRetries;

      case "failures":

        return data.failureAnalytics.totalFailedNodes;

      default:

        return null;
    }
  };

  // ========================================
  // WORKFLOW DRILL-DOWN
  // ========================================

  const handleSelectWorkflow = (
    workflowId: string
  ) => {

    const selected =
      workflowOptions.find(
        (workflow) =>
          workflow.id === workflowId
      );

    setSelectedHistoricalWorkflow(
      selected ?? null
    );

    setWorkflowId(workflowId);

    setActiveTab("overview");

    window.scrollTo({
      top: 0,
      behavior: "smooth",
    });
  };

  // ========================================
  // OVERVIEW TAB
  // ========================================

  const renderOverview = () => (

    <div className="space-y-5">

      <AnalyticsOverview

        overview={data?.overview ?? null}

        comparison={data?.comparison ?? null}

        {...(
          data?.previousDateRange !== undefined
            ? {
                previousDateRange:
                  data.previousDateRange,
              }
            : {}
        )}

        isLoading={isLoading}

      />

      <ExecutionTrendChart

        trends={
          data?.executionTrends ??
          EMPTY_EXECUTION_TRENDS
        }

        overview={
          data?.overview ?? null
        }

        {...dateRangeProps}

        isLoading={isLoading}

      />

      <AnalyticsDistribution

        statusDistribution={
          data?.statusDistribution ??
          EMPTY_STATUS_DISTRIBUTION
        }

        triggerDistribution={
          data?.triggerDistribution ??
          EMPTY_TRIGGER_DISTRIBUTION
        }

        isLoading={isLoading}

      />

    </div>
  );

  // ========================================
  // PERFORMANCE TAB
  // ========================================

  const renderPerformance = () => (

    <div className="space-y-5">

      <WorkflowPerformanceTable

        workflows={
          data?.workflowPerformance ??
          EMPTY_WORKFLOW_PERFORMANCE
        }

        timezone={
          data?.dateRange.timezone ??
          query.timezone ??
          "UTC"
        }

        isLoading={isLoading}

        onSelectWorkflow={
          handleSelectWorkflow
        }

      />

      <NodePerformanceTable

        nodes={
          data?.nodePerformance ??
          EMPTY_NODE_PERFORMANCE
        }

        isLoading={isLoading}

      />

    </div>
  );

  // ========================================
  // RELIABILITY TAB
  // ========================================

  const renderReliability = () => (

    <RetryAnalyticsDashboard

      analytics={
        data?.retryAnalytics ?? null
      }

      trends={
        data?.retryTrends ??
        EMPTY_RETRY_TRENDS
      }

      {...dateRangeProps}

      isLoading={isLoading}

    />
  );

  // ========================================
  // FAILURE TAB
  // ========================================

  const renderFailures = () => (

    <FailureAnalyticsDashboard

      analytics={
        data?.failureAnalytics ?? null
      }

      isLoading={isLoading}

    />
  );

  // ========================================
  // ACTIVE TAB CONTENT
  // ========================================

  const renderActiveTab = () => {

    switch (activeTab) {

      case "performance":

        return renderPerformance();

      case "reliability":

        return renderReliability();

      case "failures":

        return renderFailures();

      case "overview":

      default:

        return renderOverview();
    }
  };

  // ========================================
  // MAIN RENDER
  // ========================================

  return (

    <main className="
      mx-auto w-full min-w-0
      max-w-[1800px] space-y-6
      px-4 py-6 sm:px-6 lg:px-8
    ">

      {/* PAGE HEADER */}

      <header className="
        flex flex-wrap items-start
        justify-between gap-4
      ">

        <div className="flex items-start gap-4">

          <div className="
            flex h-12 w-12 shrink-0
            items-center justify-center
            rounded-xl border
            border-violet-500/20
            bg-violet-500/10
            text-violet-400
          ">

            <BarChart3 size={25} />

          </div>

          <div>

            <h1 className="
              text-2xl font-bold
              tracking-tight text-zinc-100
              sm:text-3xl
            ">
              Analytics
            </h1>

            <p className="
              mt-2 text-sm
              leading-relaxed text-zinc-500
            ">
              Monitor workflow activity,
              performance, reliability
              and execution failures.
            </p>

          </div>

        </div>

        {/* HEADER ACTIONS */}

        <div className="
          flex flex-wrap items-center gap-3
        ">

          <span className="
            rounded-lg border border-zinc-800
            bg-zinc-900/60 px-3 py-2
            text-xs font-medium text-zinc-400
          ">

            {periodLabel}

          </span>

          <button
            type="button"
            disabled={isBusy}
            onClick={handleRefresh}
            className="
              inline-flex items-center gap-2
              rounded-lg border border-zinc-800
              bg-zinc-900 px-4 py-2.5
              text-xs font-medium text-zinc-200
              transition-colors
              hover:bg-zinc-800
              disabled:cursor-not-allowed
              disabled:opacity-50
            "
          >

            <RefreshCw
              size={15}
              className={
                isBusy ? "animate-spin" : ""
              }
            />

            {
              isRefreshing

                ? "Refreshing..."

                : "Refresh Analytics"
            }

          </button>

        </div>

      </header>

      {/* GLOBAL FILTERS */}

      <AnalyticsFilters

        query={query}

        workflows={workflowOptions}

        workflowsLoading={
          workflowsLoading &&
          workflowOptions.length === 0
        }

        isLoading={isLoading}

        isRefreshing={isRefreshing}

        lastUpdated={lastUpdated}

        onApplyFilters={handleApplyFilters}

        onReset={handleReset}

        onRefresh={handleRefresh}

      />

      {/* WORKFLOW INVENTORY ERROR */}

      {workflowError && (

        <WorkflowInventoryWarning

          message={workflowError}

          isLoading={workflowsLoading}

          onRetry={refreshWorkflows}

        />

      )}

      {/* WORKFLOW INVENTORY SUMMARY */}

      <div className="
        flex flex-wrap items-center
        justify-between gap-2
        text-xs text-zinc-500
      ">

        <span>

          {
            workflowsLoading

              ? "Retrieving workflow inventory..."

              : `${
                  formatAnalyticsNumber(
                    workflowOptions.length
                  )
                } workflow options available`
          }

        </span>

        <span>
          Includes current workflows and available
          historical execution records.
        </span>

      </div>

      {/* ACTIVE WORKFLOW FILTER */}

      {query.workflowId && (

        <div className="
          flex flex-wrap items-center
          justify-between gap-3
          rounded-lg border
          border-violet-500/20
          bg-violet-500/10 px-4 py-3
        ">

          <div className="
            flex min-w-0 items-center gap-2
            text-xs text-violet-300
          ">

            <Workflow
              size={16}
              className="shrink-0"
            />

            <span className="break-words">

              Showing analytics for:{" "}

              <strong>

                {
                  selectedWorkflowName ??
                  query.workflowId
                }

              </strong>

            </span>

          </div>

          <button
            type="button"
            onClick={handleClearWorkflow}
            className="
              inline-flex items-center gap-1.5
              text-xs font-medium text-violet-300
              hover:text-violet-100
            "
          >

            <X size={14} />

            Clear Workflow Filter

          </button>

        </div>

      )}

      {/* ANALYTICS ERROR */}

      {error && (

        <AnalyticsErrorBanner

          message={error}

          onRetry={refresh}

          onDismiss={clearError}

          hasData={data !== null}

          isLoading={isBusy}

        />

      )}

      {/* REFRESH INDICATOR */}

      {isRefreshing && data && (

        <div
          role="status"
          className="
            flex items-center gap-2
            text-xs text-violet-400
          "
        >

          <RefreshCw
            size={14}
            className="animate-spin"
          />

          Updating analytics using
          the current filters...

        </div>

      )}

      {/* REPORTING PERIOD */}

      {data && (

        <ReportingPeriodSummary

          data={data}

          {...(
            selectedWorkflowName !== undefined
              ? {
                  workflowName:
                    selectedWorkflowName,
                }
              : {}
          )}

        />

      )}

      {/* ANALYTICS NAVIGATION */}

      <section className="min-w-0 space-y-3">

        <nav
          aria-label="Analytics sections"
          className="
            grid grid-cols-2 gap-2
            rounded-xl border border-zinc-800
            bg-zinc-900/60 p-2
            sm:grid-cols-4
          "
        >

          {ANALYTICS_TABS.map((tab) => {

            const Icon = tab.icon;

            const selected =
              activeTab === tab.id;

            const count =
              getTabCount(tab.id);

            return (

              <button
                key={tab.id}
                type="button"
                aria-pressed={selected}
                onClick={() =>
                  setActiveTab(tab.id)
                }
                className={`
                  flex min-w-0 items-center
                  justify-center gap-2 rounded-lg
                  border px-3 py-3 text-xs
                  font-medium transition-colors
                  sm:text-sm
                  ${
                    selected

                      ? "border-violet-500/30 bg-violet-500/10 text-violet-300"

                      : "border-transparent text-zinc-500 hover:bg-zinc-800 hover:text-zinc-300"
                  }
                `}
              >

                <Icon
                  size={17}
                  className="shrink-0"
                />

                {tab.label}

                {count !== null && count > 0 && (

                  <span className="
                    rounded-md bg-zinc-950/60
                    px-1.5 py-0.5 text-[10px]
                    tabular-nums
                  ">

                    {
                      formatAnalyticsNumber(
                        count
                      )
                    }

                  </span>

                )}

              </button>
            );
          })}

        </nav>

        <p className="
          px-1 text-xs text-zinc-500
        ">

          {activeTabDefinition?.description}

        </p>

      </section>

      {/* ACTIVE ANALYTICS SECTION */}

      <section
        aria-label={
          activeTabDefinition?.label ??
          "Analytics overview"
        }
        aria-busy={isBusy}
        className="min-w-0"
      >

        {
          showAnalytics

            ? renderActiveTab()

            : (

              <AnalyticsUnavailable
                onRefresh={refresh}
              />

            )
        }

      </section>

      {/* REPORTING INFORMATION */}

      <footer className="
        flex items-start gap-3
        rounded-xl border border-zinc-800
        bg-zinc-900/30 p-4
      ">

        <Info
          size={17}
          className="
            mt-0.5 shrink-0 text-zinc-500
          "
        />

        <div className="
          space-y-2 text-xs
          leading-relaxed text-zinc-500
        ">

          <p>
            Analytics are generated from recorded
            workflow execution data. All sections
            use the currently selected reporting
            filters.
          </p>

          <p>
            Execution statistics reflect the latest
            recorded states. Historical records may
            not contain structured retry or failure
            metadata.
          </p>

          <p>
            Dashboard data updates when filters
            change or analytics are manually
            refreshed. Automatic background polling
            is not enabled.
          </p>

        </div>

      </footer>

    </main>
  );
}