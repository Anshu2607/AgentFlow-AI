import {
  useMemo,
  useState,
} from "react";

import {
  Workflow,
  Search,
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
  ArrowUpRight,
  Info,
  RefreshCw,
  Activity,
} from "lucide-react";

import {
  Link,
} from "react-router-dom";

import type {
  WorkflowPerformance,
} from "../../../types/analytics.types";

import {
  formatAnalyticsNumber,
  formatAnalyticsPercentage,
  formatAnalyticsDuration,
  formatAnalyticsDate,
} from "../utils/analytics.utils";

// ==========================================
// COMPONENT TYPES
// ==========================================

interface WorkflowPerformanceTableProps {

  workflows: WorkflowPerformance[];

  timezone?: string;

  isLoading?: boolean;

  onSelectWorkflow?: (
    workflowId: string
  ) => void;
}

type SortKey =
  | "workflowName"
  | "totalExecutions"
  | "completedExecutions"
  | "failedExecutions"
  | "successRate"
  | "averageDurationMs"
  | "totalRetries"
  | "recoveredNodes"
  | "lastExecutionAt";

type SortDirection =
  | "asc"
  | "desc";

interface SortConfiguration {

  key: SortKey;

  direction: SortDirection;
}

// ==========================================
// TABLE COLUMN CONFIGURATION
// ==========================================

const COLUMNS: {
  key: SortKey;
  label: string;
  align: "left" | "right";
}[] = [

  {
    key: "workflowName",
    label: "Workflow",
    align: "left",
  },

  {
    key: "totalExecutions",
    label: "Executions",
    align: "right",
  },

  {
    key: "completedExecutions",
    label: "Completed",
    align: "right",
  },

  {
    key: "failedExecutions",
    label: "Failed",
    align: "right",
  },

  {
    key: "successRate",
    label: "Success Rate",
    align: "right",
  },

  {
    key: "averageDurationMs",
    label: "Avg. Duration",
    align: "right",
  },

  {
    key: "totalRetries",
    label: "Retries",
    align: "right",
  },

  {
    key: "recoveredNodes",
    label: "Recovered",
    align: "right",
  },

  {
    key: "lastExecutionAt",
    label: "Last Execution",
    align: "right",
  },
];

const DEFAULT_SORT: SortConfiguration = {

  key: "totalExecutions",

  direction: "desc",
};

// ==========================================
// SUCCESS RATE COLORS
// ==========================================

const getSuccessRateColor = (
  rate: number | null
): string => {

  if (
    rate === null ||
    !Number.isFinite(rate)
  ) {
    return "text-zinc-500";
  }

  if (rate >= 95) {
    return "text-emerald-400";
  }

  if (rate >= 80) {
    return "text-amber-400";
  }

  return "text-red-400";
};

const getSuccessRateBarColor = (
  rate: number
): string => {

  if (rate >= 95) {
    return "bg-emerald-500";
  }

  if (rate >= 80) {
    return "bg-amber-500";
  }

  return "bg-red-500";
};

// ==========================================
// SUCCESS RATE INDICATOR
// ==========================================

function SuccessRateIndicator({

  rate,

}: {

  rate: number | null;

}) {

  if (
    rate === null ||
    !Number.isFinite(rate)
  ) {

    return (

      <span className="
        text-xs
        text-zinc-500
      ">

        —

      </span>

    );
  }

  const percentage =
    Math.min(
      100,
      Math.max(0, rate)
    );

  return (

    <div className="
      ml-auto
      w-24
      space-y-2
    ">

      <p
        className={`
          text-right
          text-xs
          font-semibold
          tabular-nums
          ${getSuccessRateColor(rate)}
        `}
      >

        {
          formatAnalyticsPercentage(
            rate
          )
        }

      </p>

      <div
        role="progressbar"
        aria-label="Workflow success rate"
        aria-valuenow={percentage}
        aria-valuemin={0}
        aria-valuemax={100}
        className="
          h-1.5
          overflow-hidden
          rounded-full
          bg-zinc-800
        "
      >

        <div
          className={`
            h-full
            rounded-full
            ${getSuccessRateBarColor(rate)}
          `}
          style={{
            width: `${percentage}%`,
          }}
        />

      </div>

    </div>
  );
}

// ==========================================
// SORT WORKFLOW VALUES
// ==========================================

const compareWorkflowValues = (

  first: WorkflowPerformance,

  second: WorkflowPerformance,

  sort: SortConfiguration

): number => {

  const firstValue =
    first[sort.key];

  const secondValue =
    second[sort.key];

  const direction =
    sort.direction === "asc"
      ? 1
      : -1;

  // Missing measurements are always
  // placed at the end of the table.

  const firstMissing =
    firstValue === null ||
    firstValue === undefined;

  const secondMissing =
    secondValue === null ||
    secondValue === undefined;

  if (
    firstMissing &&
    secondMissing
  ) {
    return 0;
  }

  if (firstMissing) {
    return 1;
  }

  if (secondMissing) {
    return -1;
  }

  // Workflow names.

  if (sort.key === "workflowName") {

    return (
      String(firstValue).localeCompare(
        String(secondValue)
      ) * direction
    );
  }

  // Last execution timestamps.

  if (sort.key === "lastExecutionAt") {

    const firstTime =
      new Date(
        String(firstValue)
      ).getTime();

    const secondTime =
      new Date(
        String(secondValue)
      ).getTime();

    if (
      !Number.isFinite(firstTime) &&
      !Number.isFinite(secondTime)
    ) {
      return 0;
    }

    if (!Number.isFinite(firstTime)) {
      return 1;
    }

    if (!Number.isFinite(secondTime)) {
      return -1;
    }

    return (
      firstTime - secondTime
    ) * direction;
  }

  // Numeric measurements.

  if (
    typeof firstValue === "number" &&
    typeof secondValue === "number"
  ) {

    return (
      firstValue - secondValue
    ) * direction;
  }

  return (
    String(firstValue).localeCompare(
      String(secondValue)
    ) * direction
  );
};

// ==========================================
// TABLE LOADING SKELETON
// ==========================================

function WorkflowTableSkeleton() {

  return (

    <div
      aria-hidden="true"
      className="
        animate-pulse
        space-y-3
        p-5
      "
    >

      {
        Array.from(
          { length: 6 },
          (_, index) => (

            <div
              key={index}
              className="
                flex
                items-center
                gap-5
                rounded-lg
                border
                border-zinc-800
                p-4
              "
            >

              <div className="
                h-10
                w-10
                shrink-0
                rounded-lg
                bg-zinc-800
              " />

              <div className="
                h-4
                w-36
                rounded
                bg-zinc-800
              " />

              <div className="flex-1" />

              {
                Array.from(
                  { length: 5 },
                  (_, column) => (

                    <div
                      key={column}
                      className="
                        hidden
                        h-4
                        w-12
                        rounded
                        bg-zinc-800
                        lg:block
                      "
                    />

                  )
                )
              }

            </div>

          )
        )
      }

    </div>
  );
}

// ==========================================
// EMPTY STATE
// ==========================================

function EmptyWorkflowTable({

  hasSearch,

  onClearSearch,

}: {

  hasSearch: boolean;

  onClearSearch: () => void;

}) {

  const Icon =
    hasSearch
      ? Search
      : Workflow;

  return (

    <div className="
      flex
      min-h-64
      flex-col
      items-center
      justify-center
      px-6
      py-10
      text-center
    ">

      <Icon
        size={40}
        className="text-zinc-700"
      />

      <h3 className="
        mt-4
        text-sm
        font-semibold
        text-zinc-300
      ">

        {
          hasSearch

            ? "No matching workflows"

            : "No workflow performance data"
        }

      </h3>

      <p className="
        mt-2
        max-w-sm
        text-xs
        leading-relaxed
        text-zinc-500
      ">

        {
          hasSearch

            ? "Try searching with a different workflow name."

            : "Execute workflows or select a different reporting period to view performance statistics."
        }

      </p>

      {
        hasSearch && (

          <button
            type="button"
            onClick={onClearSearch}
            className="
              mt-4
              rounded-lg
              border
              border-zinc-800
              bg-zinc-950
              px-4
              py-2
              text-xs
              font-medium
              text-zinc-300
              hover:bg-zinc-800
            "
          >

            Clear Search

          </button>

        )
      }

    </div>
  );
}

// ==========================================
// MAIN COMPONENT
// ==========================================

export default function WorkflowPerformanceTable({

  workflows,

  timezone = "UTC",

  isLoading = false,

  onSelectWorkflow,

}: WorkflowPerformanceTableProps) {

  // ========================================
  // STATE
  // ========================================

  const [search, setSearch] =
    useState("");

  const [sort, setSort] =
    useState<SortConfiguration>(
      DEFAULT_SORT
    );

  // ========================================
  // FILTER AND SORT WORKFLOWS
  // ========================================

  const filteredWorkflows =
    useMemo(() => {

      const normalizedSearch =
        search.trim().toLowerCase();

      return workflows

        .filter((workflow) => {

          if (!normalizedSearch) {
            return true;
          }

          return (

            workflow.workflowName
              .toLowerCase()
              .includes(normalizedSearch) ||

            workflow.workflowId
              .toLowerCase()
              .includes(normalizedSearch)

          );
        })

        .sort((first, second) => {

          const comparison =
            compareWorkflowValues(
              first,
              second,
              sort
            );

          if (comparison !== 0) {
            return comparison;
          }

          return (
            first.workflowName.localeCompare(
              second.workflowName
            ) ||

            first.workflowId.localeCompare(
              second.workflowId
            )
          );
        });

    }, [
      workflows,
      search,
      sort,
    ]);

  // ========================================
  // UPDATE SORT
  // ========================================

  const handleSort = (
    key: SortKey
  ) => {

    setSort((previous) => {

      if (previous.key === key) {

        return {

          key,

          direction:
            previous.direction === "asc"
              ? "desc"
              : "asc",
        };
      }

      return {

        key,

        direction:
          key === "workflowName"
            ? "asc"
            : "desc",
      };
    });
  };

  // ========================================
  // RENDER
  // ========================================

  return (

    <section
      aria-busy={isLoading}
      className="
        min-w-0
        overflow-hidden
        rounded-xl
        border
        border-zinc-800
        bg-zinc-900/60
      "
    >

      {/* TABLE HEADER */}

      <div className="
        flex
        flex-wrap
        items-start
        justify-between
        gap-4
        p-5
      ">

        <div className="
          flex
          items-start
          gap-3
        ">

          <div className="
            flex
            h-10
            w-10
            shrink-0
            items-center
            justify-center
            rounded-xl
            border
            border-violet-500/20
            bg-violet-500/10
            text-violet-400
          ">

            <Workflow size={19} />

          </div>

          <div>

            <h2 className="
              text-base
              font-semibold
              text-zinc-100
            ">

              Workflow Performance

            </h2>

            <p className="
              mt-1
              text-xs
              leading-relaxed
              text-zinc-500
            ">

              Compare execution activity,
              reliability and performance
              across your workflows.

            </p>

          </div>

        </div>

        {/* SEARCH */}

        <div className="
          relative
          w-full
          sm:w-64
        ">

          <Search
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

          <input
            type="search"
            aria-label="Search workflows"
            placeholder="Search workflows..."
            value={search}
            onChange={(event) =>
              setSearch(
                event.target.value
              )
            }
            className="
              w-full
              rounded-lg
              border
              border-zinc-800
              bg-zinc-950
              py-2.5
              pl-10
              pr-3
              text-xs
              text-zinc-200
              outline-none
              placeholder:text-zinc-600
              focus:border-violet-500
            "
          />

        </div>

      </div>

      {/* LOADING AND EMPTY STATES */}

      {
        isLoading

          ? <WorkflowTableSkeleton />

          : filteredWorkflows.length === 0

            ? (

              <EmptyWorkflowTable
                hasSearch={
                  Boolean(search.trim())
                }
                onClearSearch={() =>
                  setSearch("")
                }
              />

            )

            : (

              <div className="
                overflow-x-auto
                border-t
                border-zinc-800
              ">

                <table className="
                  w-full
                  min-w-[1150px]
                  border-collapse
                  text-left
                ">

                  {/* SORTABLE HEADERS */}

                  <thead className="
                    bg-zinc-950/60
                  ">

                    <tr>

                      {
                        COLUMNS.map((column) => {

                          const isActive =
                            sort.key ===
                            column.key;

                          const SortIcon =
                            !isActive

                              ? ArrowUpDown

                              : sort.direction === "asc"

                                ? ArrowUp

                                : ArrowDown;

                          return (

                            <th
                              key={column.key}
                              scope="col"
                              aria-sort={
                                isActive
                                  ? sort.direction === "asc"
                                    ? "ascending"
                                    : "descending"
                                  : "none"
                              }
                              className="
                                whitespace-nowrap
                                px-4
                                py-4
                              "
                            >

                              <button
                                type="button"
                                onClick={() =>
                                  handleSort(
                                    column.key
                                  )
                                }
                                className={`
                                  flex
                                  items-center
                                  gap-1.5
                                  text-xs
                                  font-medium
                                  transition-colors
                                  hover:text-zinc-100
                                  ${
                                    column.align === "right"
                                      ? "ml-auto"
                                      : ""
                                  }
                                  ${
                                    isActive
                                      ? "text-violet-400"
                                      : "text-zinc-500"
                                  }
                                `}
                              >

                                {column.label}

                                <SortIcon size={12} />

                              </button>

                            </th>
                          );
                        })
                      }

                    </tr>

                  </thead>

                  {/* WORKFLOW ROWS */}

                  <tbody className="
                    divide-y
                    divide-zinc-800
                  ">

                    {
                      filteredWorkflows.map(
                        (workflow) => (

                          <tr
                            key={workflow.workflowId}
                            className="
                              transition-colors
                              hover:bg-zinc-800/30
                            "
                          >

                            {/* WORKFLOW NAME */}

                            <td className="
                              max-w-64
                              px-4
                              py-4
                            ">

                              <div className="
                                flex
                                items-center
                                gap-3
                              ">

                                <div className="
                                  flex
                                  h-9
                                  w-9
                                  shrink-0
                                  items-center
                                  justify-center
                                  rounded-lg
                                  border
                                  border-violet-500/20
                                  bg-violet-500/10
                                  text-violet-400
                                ">

                                  <Workflow size={16} />

                                </div>

                                <div className="min-w-0">

                                  {
                                    onSelectWorkflow

                                      ? (

                                        <button
                                          type="button"
                                          title={
                                            workflow.workflowName
                                          }
                                          onClick={() =>
                                            onSelectWorkflow(
                                              workflow.workflowId
                                            )
                                          }
                                          className="
                                            block
                                            max-w-48
                                            truncate
                                            text-left
                                            text-xs
                                            font-semibold
                                            text-zinc-200
                                            hover:text-violet-400
                                          "
                                        >

                                          {workflow.workflowName}

                                        </button>

                                      )

                                      : (

                                        <p
                                          title={
                                            workflow.workflowName
                                          }
                                          className="
                                            max-w-48
                                            truncate
                                            text-xs
                                            font-semibold
                                            text-zinc-200
                                          "
                                        >

                                          {workflow.workflowName}

                                        </p>

                                      )
                                  }

                                  <p className="
                                    mt-1
                                    text-[10px]
                                    text-zinc-500
                                  ">

                                    ID: {
                                      workflow.workflowId.slice(-8)
                                    }

                                  </p>

                                </div>

                              </div>

                            </td>

                            {/* TOTAL EXECUTIONS */}

                            <td className="
                              px-4
                              py-4
                              text-right
                              text-xs
                              font-semibold
                              tabular-nums
                              text-zinc-100
                            ">

                              {
                                formatAnalyticsNumber(
                                  workflow.totalExecutions
                                )
                              }

                            </td>

                            {/* COMPLETED */}

                            <td className="
                              px-4
                              py-4
                              text-right
                              text-xs
                              font-medium
                              tabular-nums
                              text-emerald-400
                            ">

                              {
                                formatAnalyticsNumber(
                                  workflow.completedExecutions
                                )
                              }

                            </td>

                            {/* FAILED */}

                            <td
                              className={`
                                px-4
                                py-4
                                text-right
                                text-xs
                                font-medium
                                tabular-nums
                                ${
                                  workflow.failedExecutions > 0
                                    ? "text-red-400"
                                    : "text-zinc-500"
                                }
                              `}
                            >

                              {
                                formatAnalyticsNumber(
                                  workflow.failedExecutions
                                )
                              }

                            </td>

                            {/* SUCCESS RATE */}

                            <td className="
                              px-4
                              py-4
                            ">

                              <SuccessRateIndicator
                                rate={
                                  workflow.successRate
                                }
                              />

                            </td>

                            {/* AVERAGE DURATION */}

                            <td
                              title={
                                `Minimum: ${
                                  formatAnalyticsDuration(
                                    workflow.minimumDurationMs
                                  )
                                } | Maximum: ${
                                  formatAnalyticsDuration(
                                    workflow.maximumDurationMs
                                  )
                                }`
                              }
                              className="
                                whitespace-nowrap
                                px-4
                                py-4
                                text-right
                                text-xs
                                tabular-nums
                                text-sky-400
                              "
                            >

                              {
                                formatAnalyticsDuration(
                                  workflow.averageDurationMs
                                )
                              }

                            </td>

                            {/* RETRIES */}

                            <td className="
                              px-4
                              py-4
                              text-right
                            ">

                              <span
                                className={`
                                  inline-flex
                                  items-center
                                  gap-1.5
                                  text-xs
                                  tabular-nums
                                  ${
                                    workflow.totalRetries > 0
                                      ? "text-violet-400"
                                      : "text-zinc-500"
                                  }
                                `}
                              >

                                {
                                  workflow.totalRetries > 0 && (

                                    <RefreshCw size={12} />

                                  )
                                }

                                {
                                  formatAnalyticsNumber(
                                    workflow.totalRetries
                                  )
                                }

                              </span>

                            </td>

                            {/* RECOVERED NODES */}

                            <td
                              className={`
                                px-4
                                py-4
                                text-right
                                text-xs
                                tabular-nums
                                ${
                                  workflow.recoveredNodes > 0
                                    ? "text-emerald-400"
                                    : "text-zinc-500"
                                }
                              `}
                            >

                              {
                                formatAnalyticsNumber(
                                  workflow.recoveredNodes
                                )
                              }

                            </td>

                            {/* LAST EXECUTION */}

                            <td className="
                              whitespace-nowrap
                              px-4
                              py-4
                              text-right
                              text-xs
                              text-zinc-400
                            ">

                              {
                                formatAnalyticsDate(
                                  workflow.lastExecutionAt,
                                  timezone
                                )
                              }

                            </td>

                          </tr>

                        )
                      )
                    }

                  </tbody>

                </table>

              </div>

            )
      }

      {/* TABLE FOOTER */}

      <div className="
        flex
        flex-wrap
        items-center
        justify-between
        gap-3
        border-t
        border-zinc-800
        p-4
      ">

        <div className="
          flex
          items-center
          gap-2
          text-xs
          text-zinc-500
        ">

          <Activity size={14} />

          {
            isLoading

              ? "Loading workflow performance..."

              : `Showing ${
                  formatAnalyticsNumber(
                    filteredWorkflows.length
                  )
                } of ${
                  formatAnalyticsNumber(
                    workflows.length
                  )
                } returned workflows`
          }

        </div>

        <Link
          to="/workflows"
          className="
            inline-flex
            items-center
            gap-1.5
            text-xs
            font-medium
            text-violet-400
            transition-colors
            hover:text-violet-300
          "
        >

          View Workflows

          <ArrowUpRight size={14} />

        </Link>

      </div>

      {/* INFORMATION FOOTER */}

      <div className="
        flex
        items-start
        gap-2
        border-t
        border-zinc-800
        bg-zinc-950/30
        px-5
        py-3
        text-xs
        leading-relaxed
        text-zinc-500
      ">

        <Info
          size={14}
          className="
            mt-0.5
            shrink-0
          "
        />

        <span>

          Analytics includes up to 20 workflows
          ranked by execution volume before
          local sorting and searching.
          Success rates exclude pending,
          running and cancelled executions.
          Recovered values represent node
          executions that completed after
          one or more retries.

        </span>

      </div>

    </section>
  );
}