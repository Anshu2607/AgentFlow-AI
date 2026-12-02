import {
  useMemo,
  useState,
} from "react";

import {
  Activity,
  ArrowUp,
  ArrowDown,
  ArrowUpDown,
  Search,
  Layers,
  Cpu,
  Globe,
  Mail,
  MessageSquare,
  GitBranch,
  Braces,
  Timer,
  Play,
  CalendarClock,
  Webhook,
  Package,
  RefreshCw,
  Info,
  AlertTriangle,
} from "lucide-react";

import type {
  LucideIcon,
} from "lucide-react";

import type {
  NodePerformance,
} from "../../../types/analytics.types";

import {
  formatAnalyticsNumber,
  formatAnalyticsPercentage,
  formatAnalyticsDuration,
  formatNodeType,
} from "../utils/analytics.utils";

// ==========================================
// COMPONENT TYPES
// ==========================================

interface NodePerformanceTableProps {
  nodes: NodePerformance[];
  isLoading?: boolean;
}

type SortKey =
  | "nodeType"
  | "totalExecutions"
  | "completedExecutions"
  | "failedExecutions"
  | "skippedExecutions"
  | "successRate"
  | "averageDurationMs"
  | "totalRetries";

type SortDirection = "asc" | "desc";

type NodeFilter =
  | "all"
  | "failed"
  | "retried"
  | "skipped";

interface SortConfiguration {
  key: SortKey;
  direction: SortDirection;
}

interface NodeAppearance {
  icon: LucideIcon;
  color: string;
  background: string;
  border: string;
}

// ==========================================
// NODE APPEARANCE
// ==========================================

const DEFAULT_APPEARANCE: NodeAppearance = {
  icon: Layers,
  color: "text-zinc-400",
  background: "bg-zinc-500/10",
  border: "border-zinc-500/20",
};

const NODE_APPEARANCE: Record<
  string,
  NodeAppearance
> = {
  manual_trigger: {
    icon: Play,
    color: "text-emerald-400",
    background: "bg-emerald-500/10",
    border: "border-emerald-500/20",
  },

  schedule_trigger: {
    icon: CalendarClock,
    color: "text-emerald-400",
    background: "bg-emerald-500/10",
    border: "border-emerald-500/20",
  },

  webhook_trigger: {
    icon: Webhook,
    color: "text-emerald-400",
    background: "bg-emerald-500/10",
    border: "border-emerald-500/20",
  },

  ai_agent: {
    icon: Cpu,
    color: "text-violet-400",
    background: "bg-violet-500/10",
    border: "border-violet-500/20",
  },

  http_request: {
    icon: Globe,
    color: "text-sky-400",
    background: "bg-sky-500/10",
    border: "border-sky-500/20",
  },

  email: {
    icon: Mail,
    color: "text-blue-400",
    background: "bg-blue-500/10",
    border: "border-blue-500/20",
  },

  slack: {
    icon: MessageSquare,
    color: "text-pink-400",
    background: "bg-pink-500/10",
    border: "border-pink-500/20",
  },

  condition: {
    icon: GitBranch,
    color: "text-amber-400",
    background: "bg-amber-500/10",
    border: "border-amber-500/20",
  },

  transform: {
    icon: Braces,
    color: "text-cyan-400",
    background: "bg-cyan-500/10",
    border: "border-cyan-500/20",
  },

  delay: {
    icon: Timer,
    color: "text-orange-400",
    background: "bg-orange-500/10",
    border: "border-orange-500/20",
  },

  output: {
    icon: Package,
    color: "text-zinc-400",
    background: "bg-zinc-500/10",
    border: "border-zinc-500/20",
  },
};

// ==========================================
// TABLE COLUMNS
// ==========================================

const COLUMNS: {
  key: SortKey;
  label: string;
}[] = [
  {
    key: "nodeType",
    label: "Node Type",
  },
  {
    key: "totalExecutions",
    label: "Total Records",
  },
  {
    key: "completedExecutions",
    label: "Completed",
  },
  {
    key: "failedExecutions",
    label: "Failed",
  },
  {
    key: "skippedExecutions",
    label: "Skipped",
  },
  {
    key: "successRate",
    label: "Success Rate",
  },
  {
    key: "averageDurationMs",
    label: "Avg. Duration",
  },
  {
    key: "totalRetries",
    label: "Retries",
  },
];

const FILTER_OPTIONS: {
  value: NodeFilter;
  label: string;
}[] = [
  {
    value: "all",
    label: "All Nodes",
  },
  {
    value: "failed",
    label: "With Failures",
  },
  {
    value: "retried",
    label: "With Retries",
  },
  {
    value: "skipped",
    label: "With Skipped",
  },
];

// ==========================================
// SUCCESS RATE INDICATOR
// ==========================================

function NodeSuccessRate({
  rate,
}: {
  rate: number | null;
}) {

  if (
    rate === null ||
    !Number.isFinite(rate)
  ) {
    return (
      <span className="text-xs text-zinc-500">
        —
      </span>
    );
  }

  const percentage = Math.min(
    100,
    Math.max(0, rate)
  );

  const textColor =
    rate >= 95
      ? "text-emerald-400"
      : rate >= 80
        ? "text-amber-400"
        : "text-red-400";

  const barColor =
    rate >= 95
      ? "bg-emerald-500"
      : rate >= 80
        ? "bg-amber-500"
        : "bg-red-500";

  return (
    <div className="ml-auto w-24 space-y-2">

      <p
        className={`
          text-right text-xs font-semibold
          tabular-nums ${textColor}
        `}
      >
        {formatAnalyticsPercentage(rate)}
      </p>

      <div
        role="progressbar"
        aria-label="Node success rate"
        aria-valuenow={percentage}
        aria-valuemin={0}
        aria-valuemax={100}
        className="
          h-1.5 overflow-hidden
          rounded-full bg-zinc-800
        "
      >
        <div
          className={`h-full rounded-full ${barColor}`}
          style={{
            width: `${percentage}%`,
          }}
        />
      </div>

    </div>
  );
}

// ==========================================
// SORTING
// ==========================================

const compareNodeValues = (
  first: NodePerformance,
  second: NodePerformance,
  sort: SortConfiguration
): number => {

  const firstValue = first[sort.key];
  const secondValue = second[sort.key];

  const direction =
    sort.direction === "asc" ? 1 : -1;

  const firstMissing =
    firstValue === null ||
    firstValue === undefined ||
    (
      typeof firstValue === "number" &&
      !Number.isFinite(firstValue)
    );

  const secondMissing =
    secondValue === null ||
    secondValue === undefined ||
    (
      typeof secondValue === "number" &&
      !Number.isFinite(secondValue)
    );

  // Missing measurements always appear last.

  if (firstMissing && secondMissing) {
    return 0;
  }

  if (firstMissing) {
    return 1;
  }

  if (secondMissing) {
    return -1;
  }

  if (sort.key === "nodeType") {
    return (
      formatNodeType(first.nodeType)
        .localeCompare(
          formatNodeType(second.nodeType)
        ) * direction
    );
  }

  if (
    typeof firstValue === "number" &&
    typeof secondValue === "number"
  ) {
    return (
      firstValue - secondValue
    ) * direction;
  }

  return String(firstValue).localeCompare(
    String(secondValue)
  ) * direction;
};

// ==========================================
// LOADING SKELETON
// ==========================================

function NodeTableSkeleton() {

  return (
    <div
      aria-hidden="true"
      className="animate-pulse space-y-3 p-5"
    >
      {Array.from(
        { length: 6 },
        (_, index) => (

          <div
            key={index}
            className="
              flex items-center gap-5
              rounded-lg border border-zinc-800
              p-4
            "
          >

            <div className="
              h-10 w-10 shrink-0
              rounded-lg bg-zinc-800
            " />

            <div className="
              h-4 w-32 rounded bg-zinc-800
            " />

            <div className="flex-1" />

            {Array.from(
              { length: 5 },
              (_, column) => (

                <div
                  key={column}
                  className="
                    hidden h-4 w-12 rounded
                    bg-zinc-800 lg:block
                  "
                />
              )
            )}

          </div>
        )
      )}
    </div>
  );
}

// ==========================================
// SUMMARY CARD
// ==========================================

function NodeSummaryCard({
  label,
  value,
  icon: Icon,
  color,
}: {
  label: string;
  value: string;
  icon: LucideIcon;
  color: string;
}) {

  return (
    <div className="
      min-w-0 rounded-lg border
      border-zinc-800 bg-zinc-950/40 p-4
    ">

      <div className="flex items-center gap-2">

        <Icon
          size={15}
          className={color}
        />

        <p className="text-xs text-zinc-500">
          {label}
        </p>

      </div>

      <p
        className={`
          mt-2 text-xl font-semibold
          tabular-nums ${color}
        `}
      >
        {value}
      </p>

    </div>
  );
}

// ==========================================
// MAIN COMPONENT
// ==========================================

export default function NodePerformanceTable({
  nodes,
  isLoading = false,
}: NodePerformanceTableProps) {

  // ========================================
  // STATE
  // ========================================

  const [search, setSearch] = useState("");

  const [filter, setFilter] =
    useState<NodeFilter>("all");

  const [sort, setSort] =
    useState<SortConfiguration>({
      key: "totalExecutions",
      direction: "desc",
    });

  // ========================================
  // SUMMARY STATISTICS
  // ========================================

  const summary = useMemo(() => {

    return nodes.reduce(
      (result, node) => ({

        totalRecords:
          result.totalRecords +
          node.totalExecutions,

        failedNodes:
          result.failedNodes +
          node.failedExecutions,

        totalRetries:
          result.totalRetries +
          node.totalRetries,

      }),
      {
        totalRecords: 0,
        failedNodes: 0,
        totalRetries: 0,
      }
    );

  }, [nodes]);

  // ========================================
  // FILTER AND SORT
  // ========================================

  const filteredNodes = useMemo(() => {

    const normalizedSearch =
      search.trim().toLowerCase();

    return nodes

      .filter((node) => {

        const matchesSearch =
          !normalizedSearch ||
          node.nodeType
            .toLowerCase()
            .includes(normalizedSearch) ||
          formatNodeType(node.nodeType)
            .toLowerCase()
            .includes(normalizedSearch);

        if (!matchesSearch) {
          return false;
        }

        switch (filter) {

          case "failed":
            return node.failedExecutions > 0;

          case "retried":
            return node.totalRetries > 0;

          case "skipped":
            return node.skippedExecutions > 0;

          default:
            return true;
        }
      })

      .sort((first, second) => {

        const comparison =
          compareNodeValues(
            first,
            second,
            sort
          );

        return comparison ||
          first.nodeType.localeCompare(
            second.nodeType
          );
      });

  }, [nodes, search, filter, sort]);

  // ========================================
  // SORT HANDLER
  // ========================================

  const handleSort = (key: SortKey) => {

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
          key === "nodeType"
            ? "asc"
            : "desc",
      };
    });
  };

  const hasFilters =
    Boolean(search.trim()) ||
    filter !== "all";

  // ========================================
  // RENDER
  // ========================================

  return (

    <section
      aria-busy={isLoading}
      className="
        min-w-0 overflow-hidden rounded-xl
        border border-zinc-800 bg-zinc-900/60
      "
    >

      {/* HEADER */}

      <div className="
        flex flex-wrap items-start
        justify-between gap-4 p-5
      ">

        <div className="flex items-start gap-3">

          <div className="
            flex h-10 w-10 shrink-0 items-center
            justify-center rounded-xl border
            border-violet-500/20 bg-violet-500/10
            text-violet-400
          ">
            <Layers size={19} />
          </div>

          <div>

            <h2 className="
              text-base font-semibold text-zinc-100
            ">
              Node Performance
            </h2>

            <p className="
              mt-1 text-xs leading-relaxed
              text-zinc-500
            ">
              Analyze reliability and performance
              across workflow node types.
            </p>

          </div>

        </div>

        {/* SEARCH */}

        <div className="relative w-full sm:w-64">

          <Search
            size={16}
            className="
              pointer-events-none absolute left-3
              top-1/2 -translate-y-1/2 text-zinc-500
            "
          />

          <input
            type="search"
            aria-label="Search node types"
            placeholder="Search node types..."
            value={search}
            onChange={(event) =>
              setSearch(event.target.value)
            }
            className="
              w-full rounded-lg border
              border-zinc-800 bg-zinc-950
              py-2.5 pl-10 pr-3 text-xs
              text-zinc-200 outline-none
              placeholder:text-zinc-600
              focus:border-violet-500
            "
          />

        </div>

      </div>

      {/* SUMMARY CARDS */}

      {!isLoading && nodes.length > 0 && (

        <div className="
          grid grid-cols-2 gap-3 px-5
          pb-5 lg:grid-cols-4
        ">

          <NodeSummaryCard
            label="Node Types"
            value={formatAnalyticsNumber(nodes.length)}
            icon={Layers}
            color="text-violet-400"
          />

          <NodeSummaryCard
            label="Total Node Records"
            value={
              formatAnalyticsNumber(
                summary.totalRecords
              )
            }
            icon={Activity}
            color="text-sky-400"
          />

          <NodeSummaryCard
            label="Failed Nodes"
            value={
              formatAnalyticsNumber(
                summary.failedNodes
              )
            }
            icon={AlertTriangle}
            color="text-red-400"
          />

          <NodeSummaryCard
            label="Total Retries"
            value={
              formatAnalyticsNumber(
                summary.totalRetries
              )
            }
            icon={RefreshCw}
            color="text-violet-400"
          />

        </div>
      )}

      {/* FILTER BUTTONS */}

      <div className="
        flex flex-wrap items-center gap-2
        border-t border-zinc-800 px-5 py-4
      ">

        {FILTER_OPTIONS.map((option) => (

          <button
            key={option.value}
            type="button"
            aria-pressed={filter === option.value}
            onClick={() => setFilter(option.value)}
            className={`
              rounded-lg border px-3 py-2
              text-xs font-medium transition-colors
              ${
                filter === option.value
                  ? "border-violet-500/30 bg-violet-500/10 text-violet-400"
                  : "border-zinc-800 bg-zinc-950 text-zinc-400 hover:bg-zinc-800"
              }
            `}
          >
            {option.label}
          </button>

        ))}

      </div>

      {/* LOADING STATE */}

      {isLoading ? (

        <NodeTableSkeleton />

      ) : filteredNodes.length === 0 ? (

        /* EMPTY STATE */

        <div className="
          flex min-h-64 flex-col items-center
          justify-center border-t border-zinc-800
          px-6 py-10 text-center
        ">

          {hasFilters ? (

            <Search
              size={38}
              className="text-zinc-700"
            />

          ) : (

            <Layers
              size={38}
              className="text-zinc-700"
            />

          )}

          <h3 className="
            mt-4 text-sm font-semibold text-zinc-300
          ">
            {
              hasFilters
                ? "No matching node types"
                : "No node performance data"
            }
          </h3>

          <p className="
            mt-2 max-w-sm text-xs
            leading-relaxed text-zinc-500
          ">
            {
              hasFilters
                ? "Change the search or filter to view more node types."
                : "Execute a workflow or select another reporting period to generate node statistics."
            }
          </p>

          {hasFilters && (

            <button
              type="button"
              onClick={() => {
                setSearch("");
                setFilter("all");
              }}
              className="
                mt-4 rounded-lg border
                border-zinc-800 bg-zinc-950
                px-4 py-2 text-xs font-medium
                text-zinc-300 hover:bg-zinc-800
              "
            >
              Clear Filters
            </button>

          )}

        </div>

      ) : (

        /* PERFORMANCE TABLE */

        <div className="
          overflow-x-auto border-t border-zinc-800
        ">

          <table className="
            w-full min-w-[950px]
            border-collapse text-left
          ">

            <thead className="bg-zinc-950/60">

              <tr>

                {COLUMNS.map((column) => {

                  const isActive =
                    sort.key === column.key;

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
                        whitespace-nowrap px-4 py-4
                      "
                    >

                      <button
                        type="button"
                        onClick={() =>
                          handleSort(column.key)
                        }
                        className={`
                          flex items-center gap-1.5
                          text-xs font-medium
                          transition-colors
                          hover:text-zinc-100
                          ${
                            column.key !== "nodeType"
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
                })}

              </tr>

            </thead>

            <tbody className="
              divide-y divide-zinc-800
            ">

              {filteredNodes.map((node) => {

                const appearance =
                  NODE_APPEARANCE[node.nodeType] ??
                  DEFAULT_APPEARANCE;

                const Icon = appearance.icon;

                return (

                  <tr
                    key={node.nodeType}
                    className="
                      transition-colors
                      hover:bg-zinc-800/30
                    "
                  >

                    {/* NODE TYPE */}

                    <td className="px-4 py-4">

                      <div className="
                        flex items-center gap-3
                      ">

                        <div
                          className={`
                            flex h-9 w-9 shrink-0
                            items-center justify-center
                            rounded-lg border
                            ${appearance.color}
                            ${appearance.background}
                            ${appearance.border}
                          `}
                        >
                          <Icon size={16} />
                        </div>

                        <div className="min-w-0">

                          <p className="
                            whitespace-nowrap text-xs
                            font-semibold text-zinc-200
                          ">
                            {formatNodeType(node.nodeType)}
                          </p>

                          <p className="
                            mt-1 text-[10px] text-zinc-500
                          ">
                            {node.nodeType}
                          </p>

                        </div>

                      </div>

                    </td>

                    {/* TOTAL NODE RECORDS */}

                    <td className="
                      px-4 py-4 text-right text-xs
                      font-semibold tabular-nums
                      text-zinc-100
                    ">
                      {
                        formatAnalyticsNumber(
                          node.totalExecutions
                        )
                      }
                    </td>

                    {/* COMPLETED */}

                    <td className="
                      px-4 py-4 text-right text-xs
                      tabular-nums text-emerald-400
                    ">
                      {
                        formatAnalyticsNumber(
                          node.completedExecutions
                        )
                      }
                    </td>

                    {/* FAILED */}

                    <td
                      className={`
                        px-4 py-4 text-right
                        text-xs tabular-nums
                        ${
                          node.failedExecutions > 0
                            ? "text-red-400"
                            : "text-zinc-500"
                        }
                      `}
                    >
                      {
                        formatAnalyticsNumber(
                          node.failedExecutions
                        )
                      }
                    </td>

                    {/* SKIPPED */}

                    <td
                      className={`
                        px-4 py-4 text-right
                        text-xs tabular-nums
                        ${
                          node.skippedExecutions > 0
                            ? "text-amber-400"
                            : "text-zinc-500"
                        }
                      `}
                    >
                      {
                        formatAnalyticsNumber(
                          node.skippedExecutions
                        )
                      }
                    </td>

                    {/* SUCCESS RATE */}

                    <td className="px-4 py-4">

                      <NodeSuccessRate
                        rate={node.successRate}
                      />

                    </td>

                    {/* AVERAGE DURATION */}

                    <td className="
                      whitespace-nowrap px-4 py-4
                      text-right text-xs tabular-nums
                      text-sky-400
                    ">
                      {
                        formatAnalyticsDuration(
                          node.averageDurationMs
                        )
                      }
                    </td>

                    {/* RETRIES */}

                    <td className="
                      px-4 py-4 text-right
                    ">

                      <span
                        className={`
                          inline-flex items-center
                          gap-1.5 text-xs tabular-nums
                          ${
                            node.totalRetries > 0
                              ? "text-violet-400"
                              : "text-zinc-500"
                          }
                        `}
                      >

                        {node.totalRetries > 0 && (
                          <RefreshCw size={12} />
                        )}

                        {
                          formatAnalyticsNumber(
                            node.totalRetries
                          )
                        }

                      </span>

                    </td>

                  </tr>
                );
              })}

            </tbody>

          </table>

        </div>

      )}

      {/* TABLE FOOTER */}

      <div className="
        flex flex-wrap items-center
        justify-between gap-3 border-t
        border-zinc-800 px-5 py-4
      ">

        <div className="
          flex items-center gap-2
          text-xs text-zinc-500
        ">

          <Activity size={14} />

          {
            isLoading

              ? "Loading node performance..."

              : `Showing ${
                  formatAnalyticsNumber(
                    filteredNodes.length
                  )
                } of ${
                  formatAnalyticsNumber(
                    nodes.length
                  )
                } node types`
          }

        </div>

        {hasFilters && (

          <button
            type="button"
            onClick={() => {
              setSearch("");
              setFilter("all");
            }}
            className="
              text-xs font-medium text-violet-400
              hover:text-violet-300
            "
          >
            Reset Filters
          </button>

        )}

      </div>

      {/* INFORMATION FOOTER */}

      <div className="
        flex items-start gap-2 border-t
        border-zinc-800 bg-zinc-950/30
        px-5 py-3 text-xs leading-relaxed
        text-zinc-500
      ">

        <Info
          size={14}
          className="mt-0.5 shrink-0"
        />

        <span>
          Statistics are grouped by node type across
          workflow executions in the selected reporting
          period. Total records include skipped and
          unfinished nodes. Success rates exclude
          skipped and unfinished nodes. Average duration
          uses measured completed and failed nodes.
          Skipped nodes are not failures and may represent
          normal conditional branching.
        </span>

      </div>

    </section>
  );
}