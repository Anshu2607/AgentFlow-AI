import {
  useMemo,
  useState,
} from "react";

import {
  AlertTriangle,
  AlertCircle,
  XCircle,
  ShieldAlert,
  Activity,
  Code2,
  Globe,
  Info,
  Search,
  RefreshCw,
  CheckCircle2,
} from "lucide-react";

import type {
  LucideIcon,
} from "lucide-react";

import {
  ResponsiveContainer,
  BarChart,
  Bar,
  CartesianGrid,
  XAxis,
  YAxis,
  Tooltip,
  Cell,
} from "recharts";

import type {
  FailureAnalytics,
  FailureCategoryDistribution,
  FailureCodeDistribution,
  HttpFailureDistribution,
} from "../../../types/analytics.types";

import {
  ERROR_CATEGORY_COLORS,
  formatErrorCategory,
  formatAnalyticsNumber,
  formatAnalyticsPercentage,
  formatCompactNumber,
  ANALYTICS_CHART_COLORS,
} from "../utils/analytics.utils";

// ==========================================
// COMPONENT TYPES
// ==========================================

interface FailureAnalyticsDashboardProps {
  analytics?: FailureAnalytics | null;
  isLoading?: boolean;
}

type FailureDistributionView =
  | "final"
  | "attempts";

interface FailureMetricProps {
  label: string;
  value: string;
  description: string;
  icon: LucideIcon;
  color: string;
  background: string;
}

interface CategoryChartPoint {
  category: string;
  label: string;
  count: number;
  percentage: number;
  color: string;
}

interface CategoryTooltipProps {
  active?: boolean;

  payload?: ReadonlyArray<{
    payload?: CategoryChartPoint;
  }>;
}

// ==========================================
// HTTP STATUS LABELS
// ==========================================

const HTTP_STATUS_LABELS: Record<
  number,
  string
> = {
  400: "Bad Request",
  401: "Unauthorized",
  403: "Forbidden",
  404: "Not Found",
  405: "Method Not Allowed",
  408: "Request Timeout",
  409: "Conflict",
  410: "Gone",
  413: "Payload Too Large",
  415: "Unsupported Media Type",
  422: "Unprocessable Content",
  429: "Too Many Requests",
  500: "Internal Server Error",
  501: "Not Implemented",
  502: "Bad Gateway",
  503: "Service Unavailable",
  504: "Gateway Timeout",
};

// ==========================================
// HTTP STATUS HELPERS
// ==========================================

const getHttpStatusLabel = (
  statusCode: number
): string => {

  if (HTTP_STATUS_LABELS[statusCode]) {
    return HTTP_STATUS_LABELS[statusCode];
  }

  if (
    statusCode >= 500 &&
    statusCode <= 599
  ) {
    return "Server Error";
  }

  if (
    statusCode >= 400 &&
    statusCode <= 499
  ) {
    return "Client Error";
  }

  if (
    statusCode >= 300 &&
    statusCode <= 399
  ) {
    return "Redirection";
  }

  if (
    statusCode >= 200 &&
    statusCode <= 299
  ) {
    return "Successful Response";
  }

  if (
    statusCode >= 100 &&
    statusCode <= 199
  ) {
    return "Informational Response";
  }

  return "Unknown Status";
};

const getHttpStatusColor = (
  statusCode: number
): string => {

  if (statusCode >= 500) {
    return "#ef4444";
  }

  if (statusCode === 429) {
    return "#f59e0b";
  }

  if (
    statusCode === 401 ||
    statusCode === 403
  ) {
    return "#8b5cf6";
  }

  if (statusCode >= 400) {
    return "#f97316";
  }

  return "#71717a";
};

// ==========================================
// SAFE PERCENTAGE
// ==========================================

const calculatePercentage = (
  count: number,
  total: number
): number | null => {

  if (
    !Number.isFinite(count) ||
    !Number.isFinite(total) ||
    total <= 0
  ) {
    return null;
  }

  return (count / total) * 100;
};

// ==========================================
// FAILURE METRIC CARD
// ==========================================

function FailureMetricCard({
  label,
  value,
  description,
  icon: Icon,
  color,
  background,
}: FailureMetricProps) {

  return (

    <article className="
      min-w-0 rounded-xl border
      border-zinc-800 bg-zinc-950/40
      p-4 transition-colors
      hover:border-zinc-700
    ">

      <div className="
        flex items-center
        justify-between gap-3
      ">

        <div
          className={`
            flex h-10 w-10 items-center
            justify-center rounded-lg
            ${background} ${color}
          `}
        >
          <Icon size={19} />
        </div>

        <span
          title={description}
          aria-label={description}
          tabIndex={0}
          className="
            cursor-help rounded
            text-zinc-600
            hover:text-zinc-300
            focus-visible:ring-2
            focus-visible:ring-violet-500
          "
        >
          <Info size={14} />
        </span>

      </div>

      <p className="
        mt-4 text-xs font-medium
        text-zinc-500
      ">
        {label}
      </p>

      <p
        className={`
          mt-2 text-2xl font-semibold
          tracking-tight tabular-nums
          ${color}
        `}
      >
        {value}
      </p>

      <p className="
        mt-2 text-[11px]
        leading-relaxed text-zinc-500
      ">
        {description}
      </p>

    </article>
  );
}

// ==========================================
// LOADING SKELETON
// ==========================================

function FailureAnalyticsSkeleton() {

  return (

    <div
      aria-hidden="true"
      className="animate-pulse space-y-5"
    >

      <div className="
        grid grid-cols-2 gap-3
        lg:grid-cols-4
      ">

        {Array.from(
          { length: 4 },
          (_, index) => (

            <div
              key={index}
              className="
                rounded-xl border
                border-zinc-800
                bg-zinc-950/40 p-4
              "
            >

              <div className="
                h-10 w-10 rounded-lg
                bg-zinc-800
              " />

              <div className="
                mt-4 h-3 w-24
                rounded bg-zinc-800
              " />

              <div className="
                mt-3 h-8 w-20
                rounded bg-zinc-800
              " />

              <div className="
                mt-4 h-3 w-full
                rounded bg-zinc-800
              " />

            </div>

          )
        )}

      </div>

      <div className="
        h-80 rounded-xl border
        border-zinc-800 bg-zinc-950/30
      " />

      <div className="
        grid grid-cols-1 gap-4
        xl:grid-cols-2
      ">

        <div className="
          h-64 rounded-xl border
          border-zinc-800 bg-zinc-950/30
        " />

        <div className="
          h-64 rounded-xl border
          border-zinc-800 bg-zinc-950/30
        " />

      </div>

    </div>
  );
}

// ==========================================
// REUSABLE EMPTY STATE
// ==========================================

function EmptyFailureState({
  title,
  message,
  icon: Icon,
  positive = false,
}: {
  title: string;
  message: string;
  icon: LucideIcon;
  positive?: boolean;
}) {

  return (

    <div className="
      flex min-h-48 flex-col
      items-center justify-center
      rounded-xl border border-dashed
      border-zinc-800
      px-5 py-8 text-center
    ">

      <Icon
        size={34}
        className={
          positive
            ? "text-emerald-500"
            : "text-zinc-700"
        }
      />

      <h3 className="
        mt-4 text-sm font-semibold
        text-zinc-300
      ">
        {title}
      </h3>

      <p className="
        mt-2 max-w-sm text-xs
        leading-relaxed text-zinc-500
      ">
        {message}
      </p>

    </div>
  );
}

// ==========================================
// PREPARE CATEGORY CHART DATA
// ==========================================

const prepareCategoryData = (
  distribution: FailureCategoryDistribution[]
): CategoryChartPoint[] => {

  return distribution

    .filter(
      (item) => item.count > 0
    )

    .map((item) => ({

      category: item.category,

      label:
        formatErrorCategory(
          item.category
        ),

      count: item.count,

      percentage: item.percentage,

      color:
        ERROR_CATEGORY_COLORS[
          item.category
        ] ?? "#71717a",
    }))

    .sort(
      (first, second) =>
        second.count - first.count ||
        first.label.localeCompare(
          second.label
        )
    );
};

// ==========================================
// CUSTOM CATEGORY TOOLTIP
// ==========================================

function CategoryTooltip({
  active,
  payload,
}: CategoryTooltipProps) {

  const item =
    payload?.[0]?.payload;

  if (!active || !item) {
    return null;
  }

  return (

    <div className="
      min-w-44 rounded-xl border
      border-zinc-700 bg-zinc-950
      p-3 shadow-xl
    ">

      <div className="
        flex items-center gap-2
      ">

        <span
          className="
            h-2.5 w-2.5 shrink-0
            rounded-full
          "
          style={{
            backgroundColor:
              item.color,
          }}
        />

        <p className="
          text-xs font-semibold
          text-zinc-200
        ">
          {item.label}
        </p>

      </div>

      <div className="
        mt-3 space-y-2 border-t
        border-zinc-800 pt-3
      ">

        <div className="
          flex items-center
          justify-between gap-5
          text-xs
        ">

          <span className="text-zinc-500">
            Count
          </span>

          <span className="
            font-semibold tabular-nums
            text-zinc-100
          ">

            {
              formatAnalyticsNumber(
                item.count
              )
            }

          </span>

        </div>

        <div className="
          flex items-center
          justify-between gap-5
          text-xs
        ">

          <span className="text-zinc-500">
            Percentage
          </span>

          <span className="
            font-semibold tabular-nums
            text-zinc-100
          ">

            {
              formatAnalyticsPercentage(
                item.percentage
              )
            }

          </span>

        </div>

      </div>

    </div>
  );
}

// ==========================================
// FAILURE CATEGORY DISTRIBUTION
// ==========================================

function FailureCategoryChart({
  analytics,
}: {
  analytics: FailureAnalytics;
}) {

  const [view, setView] =
    useState<FailureDistributionView>(
      "final"
    );

  const chartData = useMemo(() => {

    const distribution =
      view === "final"

        ? analytics.categoryDistribution

        : analytics.attemptFailureDistribution;

    return prepareCategoryData(
      distribution
    );

  }, [analytics, view]);

  const total = chartData.reduce(
    (sum, item) => sum + item.count,
    0
  );

  const chartHeight = Math.max(
    240,
    chartData.length * 42 + 50
  );

  return (

    <article className="
      min-w-0 rounded-xl border
      border-zinc-800 bg-zinc-950/40 p-5
    ">

      {/* HEADER */}

      <div className="
        flex flex-wrap items-start
        justify-between gap-4
      ">

        <div>

          <h3 className="
            text-sm font-semibold
            text-zinc-100
          ">
            Failure Category Distribution
          </h3>

          <p className="
            mt-1 text-xs leading-relaxed
            text-zinc-500
          ">

            {
              view === "final"

                ? "Classified causes of final node failures."

                : "Failure categories across individual execution attempts."
            }

          </p>

        </div>

        {/* VIEW SELECTOR */}

        <div className="
          flex flex-wrap items-center
          gap-1 rounded-lg border
          border-zinc-800 bg-zinc-950 p-1
        ">

          <button
            type="button"
            aria-pressed={view === "final"}
            onClick={() => setView("final")}
            className={`
              inline-flex items-center gap-2
              rounded-md px-3 py-2 text-xs
              font-medium transition-colors
              ${
                view === "final"

                  ? "bg-violet-600 text-white"

                  : "text-zinc-400 hover:bg-zinc-800"
              }
            `}
          >

            <XCircle size={14} />

            Final Failures

          </button>

          <button
            type="button"
            aria-pressed={view === "attempts"}
            onClick={() => setView("attempts")}
            className={`
              inline-flex items-center gap-2
              rounded-md px-3 py-2 text-xs
              font-medium transition-colors
              ${
                view === "attempts"

                  ? "bg-violet-600 text-white"

                  : "text-zinc-400 hover:bg-zinc-800"
              }
            `}
          >

            <RefreshCw size={14} />

            Failed Attempts

          </button>

        </div>

      </div>

      {/* DISTRIBUTION CONTENT */}

      <div className="mt-5">

        {chartData.length === 0 ? (

          <EmptyFailureState
            title="No failure categories recorded"
            message="
              Structured failure categories
              will appear when matching
              execution errors are recorded.
            "
            icon={ShieldAlert}
          />

        ) : (

          <>

            {/* SUMMARY */}

            <div className="
              mb-5 grid grid-cols-2
              gap-4 rounded-lg border
              border-zinc-800
              bg-zinc-950/50 p-4
            ">

              <div>

                <p className="
                  text-xs text-zinc-500
                ">
                  Distributed Failures
                </p>

                <p className="
                  mt-2 text-xl font-semibold
                  tabular-nums text-red-400
                ">
                  {formatAnalyticsNumber(total)}
                </p>

              </div>

              <div>

                <p className="
                  text-xs text-zinc-500
                ">
                  Failure Categories
                </p>

                <p className="
                  mt-2 text-xl font-semibold
                  tabular-nums text-zinc-100
                ">

                  {
                    formatAnalyticsNumber(
                      chartData.length
                    )
                  }

                </p>

              </div>

            </div>

            {/* HORIZONTAL BAR CHART */}

            <ResponsiveContainer
              width="100%"
              height={chartHeight}
            >

              <BarChart
                data={chartData}
                layout="vertical"
                margin={{
                  top: 5,
                  right: 20,
                  left: 5,
                  bottom: 5,
                }}
              >

                <CartesianGrid
                  stroke={
                    ANALYTICS_CHART_COLORS.grid
                  }
                  strokeDasharray="4 4"
                  horizontal={false}
                />

                <XAxis
                  type="number"
                  allowDecimals={false}
                  domain={[0, "auto"]}
                  axisLine={false}
                  tickLine={false}
                  tick={{
                    fill:
                      ANALYTICS_CHART_COLORS.axis,
                    fontSize: 11,
                  }}
                  tickFormatter={
                    (value: number) =>
                      formatCompactNumber(value)
                  }
                />

                <YAxis
                  type="category"
                  dataKey="label"
                  width={135}
                  axisLine={false}
                  tickLine={false}
                  tick={{
                    fill: "#a1a1aa",
                    fontSize: 10,
                  }}
                />

                <Tooltip
                  cursor={{
                    fill: "#27272a",
                    opacity: 0.3,
                  }}
                  content={<CategoryTooltip />}
                />

                <Bar
                  dataKey="count"
                  name="Failures"
                  radius={[0, 5, 5, 0]}
                  maxBarSize={24}
                  isAnimationActive={false}
                >

                  {chartData.map((item) => (

                    <Cell
                      key={item.category}
                      fill={item.color}
                    />

                  ))}

                </Bar>

              </BarChart>

            </ResponsiveContainer>

            {/* CATEGORY DETAILS */}

            <div className="
              mt-4 grid grid-cols-1
              gap-3 sm:grid-cols-2
            ">

              {chartData.map((item) => (

                <div
                  key={item.category}
                  className="
                    rounded-lg border
                    border-zinc-800
                    bg-zinc-950/40 p-3
                  "
                >

                  <div className="
                    flex items-center
                    justify-between gap-3
                  ">

                    <div className="
                      flex min-w-0
                      items-center gap-2
                    ">

                      <span
                        className="
                          h-2 w-2 shrink-0
                          rounded-full
                        "
                        style={{
                          backgroundColor:
                            item.color,
                        }}
                      />

                      <span className="
                        truncate text-xs
                        text-zinc-400
                      ">
                        {item.label}
                      </span>

                    </div>

                    <span className="
                      text-xs font-semibold
                      tabular-nums text-zinc-100
                    ">

                      {
                        formatAnalyticsNumber(
                          item.count
                        )
                      }

                    </span>

                  </div>

                  <div className="
                    mt-3 flex items-center
                    gap-3
                  ">

                    <div className="
                      h-1.5 flex-1 overflow-hidden
                      rounded-full bg-zinc-800
                    ">

                      <div
                        className="
                          h-full rounded-full
                        "
                        style={{
                          width: `${
                            Math.min(
                              100,
                              Math.max(
                                0,
                                item.percentage
                              )
                            )
                          }%`,

                          backgroundColor:
                            item.color,
                        }}
                      />

                    </div>

                    <span className="
                      text-xs tabular-nums
                      text-zinc-500
                    ">

                      {
                        formatAnalyticsPercentage(
                          item.percentage
                        )
                      }

                    </span>

                  </div>

                </div>

              ))}

            </div>

          </>
        )}

      </div>

      {/* FOOTER */}

      <p className="
        mt-5 border-t border-zinc-800
        pt-4 text-xs leading-relaxed
        text-zinc-500
      ">

        {
          view === "final"

            ? "Final failures count node execution records with a failed status. Missing or unsupported error categories are grouped under Unknown Error."

            : "Failed attempts include temporary errors that may have been recovered by subsequent retries. They are not equivalent to final node failures."
        }

      </p>

    </article>
  );
}

// ==========================================
// ERROR CLASSIFICATION COVERAGE
// ==========================================

function ClassificationCoverage({
  analytics,
}: {
  analytics: FailureAnalytics;
}) {

  const total =
    analytics.totalFailedNodes;

  const coverage =
    calculatePercentage(
      analytics.categorizedFailures,
      total
    );

  const uncategorizedRate =
    calculatePercentage(
      analytics.uncategorizedFailures,
      total
    );

  return (

    <article className="
      rounded-xl border border-zinc-800
      bg-zinc-950/40 p-5
    ">

      <div className="
        flex items-start gap-3
      ">

        <ShieldAlert
          size={21}
          className="
            shrink-0 text-violet-400
          "
        />

        <div>

          <h3 className="
            text-sm font-semibold
            text-zinc-100
          ">
            Error Classification Coverage
          </h3>

          <p className="
            mt-1 text-xs leading-relaxed
            text-zinc-500
          ">
            Availability of structured error
            categories for failed nodes.
          </p>

        </div>

      </div>

      <div className="my-5">

        <p className="
          text-3xl font-bold
          tabular-nums text-zinc-100
        ">

          {
            formatAnalyticsPercentage(
              coverage
            )
          }

        </p>

        <p className="
          mt-1 text-xs text-zinc-500
        ">
          Classification coverage
        </p>

      </div>

      {/* COVERAGE BAR */}

      <div
        role="progressbar"
        aria-label="Error classification coverage"
        aria-valuemin={0}
        aria-valuemax={100}
        {...(
          coverage !== null
            ? {
                "aria-valuenow":
                  Math.min(
                    100,
                    Math.max(0, coverage)
                  ),
              }
            : {}
        )}
        className="
          flex h-3 overflow-hidden
          rounded-full bg-zinc-800
        "
      >

        <div
          className="bg-emerald-500"
          style={{
            width: `${
              Math.min(
                100,
                Math.max(
                  0,
                  coverage ?? 0
                )
              )
            }%`,
          }}
        />

        <div
          className="bg-zinc-600"
          style={{
            width: `${
              Math.min(
                100,
                Math.max(
                  0,
                  uncategorizedRate ?? 0
                )
              )
            }%`,
          }}
        />

      </div>

      <div className="mt-5 space-y-4">

        <div className="
          flex items-center
          justify-between gap-3
        ">

          <span className="
            flex items-center gap-2
            text-xs text-zinc-400
          ">

            <span className="
              h-2 w-2 rounded-full
              bg-emerald-500
            " />

            Categorized Failures

          </span>

          <span className="
            text-sm font-semibold
            tabular-nums text-emerald-400
          ">

            {
              formatAnalyticsNumber(
                analytics.categorizedFailures
              )
            }

          </span>

        </div>

        <div className="
          flex items-center
          justify-between gap-3
        ">

          <span className="
            flex items-center gap-2
            text-xs text-zinc-400
          ">

            <span className="
              h-2 w-2 rounded-full
              bg-zinc-600
            " />

            Uncategorized Failures

          </span>

          <span className="
            text-sm font-semibold
            tabular-nums text-zinc-400
          ">

            {
              formatAnalyticsNumber(
                analytics.uncategorizedFailures
              )
            }

          </span>

        </div>

      </div>

      <p className="
        mt-5 border-t border-zinc-800
        pt-4 text-[11px]
        leading-relaxed text-zinc-500
      ">

        Older execution records may not
        contain structured error metadata.
        A recorded Unknown Error category
        is different from a missing
        classification.

      </p>

    </article>
  );
}

// ==========================================
// TOP ERROR CODES
// ==========================================

function TopErrorCodes({
  errors,
}: {
  errors: FailureCodeDistribution[];
}) {

  const [search, setSearch] =
    useState("");

  const filteredErrors = useMemo(() => {

    const normalized =
      search.trim().toLowerCase();

    return errors

      .filter((error) => {

        if (!normalized) {
          return true;
        }

        return (

          error.code
            .toLowerCase()
            .includes(normalized) ||

          formatErrorCategory(
            error.category
          )
            .toLowerCase()
            .includes(normalized)

        );
      })

      .sort(
        (first, second) =>
          second.count - first.count ||
          first.code.localeCompare(
            second.code
          )
      );

  }, [errors, search]);

  return (

    <article className="
      min-w-0 overflow-hidden
      rounded-xl border border-zinc-800
      bg-zinc-950/40
    ">

      {/* HEADER */}

      <div className="p-5">

        <div className="
          flex items-start gap-3
        ">

          <Code2
            size={21}
            className="
              shrink-0 text-violet-400
            "
          />

          <div>

            <h3 className="
              text-sm font-semibold
              text-zinc-100
            ">
              Top Error Codes
            </h3>

            <p className="
              mt-1 text-xs leading-relaxed
              text-zinc-500
            ">
              Most frequently recorded
              final node error codes.
            </p>

          </div>

        </div>

        {/* SEARCH */}

        <div className="relative mt-4">

          <Search
            size={15}
            className="
              pointer-events-none absolute
              left-3 top-1/2 -translate-y-1/2
              text-zinc-500
            "
          />

          <input
            type="search"
            aria-label="Search error codes"
            placeholder="Search error codes..."
            value={search}
            onChange={(event) =>
              setSearch(event.target.value)
            }
            className="
              w-full rounded-lg border
              border-zinc-800 bg-zinc-950
              py-2.5 pl-10 pr-3
              text-xs text-zinc-200
              outline-none
              placeholder:text-zinc-600
              focus:border-violet-500
            "
          />

        </div>

      </div>

      {/* EMPTY STATE */}

      {filteredErrors.length === 0 ? (

        <div className="px-5 pb-5">

          <EmptyFailureState

            title={
              search.trim()
                ? "No matching error codes"
                : "No error codes recorded"
            }

            message={
              search.trim()
                ? "Try searching for another error code or category."
                : "Structured error codes will appear here when final node failures are recorded."
            }

            icon={
              search.trim()
                ? Search
                : Code2
            }

          />

        </div>

      ) : (

        <div className="
          overflow-x-auto border-t
          border-zinc-800
        ">

          <table className="
            w-full min-w-[420px]
            border-collapse text-left
          ">

            <thead className="
              bg-zinc-950/60
            ">

              <tr>

                <th
                  scope="col"
                  className="
                    px-4 py-3 text-xs
                    font-medium text-zinc-500
                  "
                >
                  Error Code
                </th>

                <th
                  scope="col"
                  className="
                    px-4 py-3 text-xs
                    font-medium text-zinc-500
                  "
                >
                  Category
                </th>

                <th
                  scope="col"
                  className="
                    px-4 py-3 text-right
                    text-xs font-medium
                    text-zinc-500
                  "
                >
                  Count
                </th>

              </tr>

            </thead>

            <tbody className="
              divide-y divide-zinc-800
            ">

              {filteredErrors.map((error) => (

                <tr
                  key={
                    `${error.category}:${error.code}`
                  }
                  className="
                    transition-colors
                    hover:bg-zinc-800/30
                  "
                >

                  <td className="px-4 py-4">

                    <code
                      title={error.code}
                      className="
                        break-all text-[11px]
                        font-medium
                        text-zinc-200
                      "
                    >
                      {error.code}
                    </code>

                  </td>

                  <td className="px-4 py-4">

                    <span className="
                      inline-flex items-center
                      gap-2 text-xs
                      text-zinc-400
                    ">

                      <span
                        className="
                          h-2 w-2 shrink-0
                          rounded-full
                        "
                        style={{
                          backgroundColor:
                            ERROR_CATEGORY_COLORS[
                              error.category
                            ] ?? "#71717a",
                        }}
                      />

                      {
                        formatErrorCategory(
                          error.category
                        )
                      }

                    </span>

                  </td>

                  <td className="
                    px-4 py-4 text-right
                    text-xs font-semibold
                    tabular-nums text-red-400
                  ">

                    {
                      formatAnalyticsNumber(
                        error.count
                      )
                    }

                  </td>

                </tr>

              ))}

            </tbody>

          </table>

        </div>

      )}

      <div className="
        flex flex-wrap items-center
        justify-between gap-3 border-t
        border-zinc-800 px-5 py-4
      ">

        <span className="
          text-xs text-zinc-500
        ">

          Showing {
            formatAnalyticsNumber(
              filteredErrors.length
            )
          } of {
            formatAnalyticsNumber(
              errors.length
            )
          } returned error codes

        </span>

        {search.trim() && (

          <button
            type="button"
            onClick={() => setSearch("")}
            className="
              text-xs font-medium
              text-violet-400
              hover:text-violet-300
            "
          >
            Clear Search
          </button>

        )}

      </div>

      <p className="
        border-t border-zinc-800
        px-5 py-3 text-[11px]
        leading-relaxed text-zinc-500
      ">

        The backend returns up to 15
        error-code and category combinations,
        ranked by occurrence count.

      </p>

    </article>
  );
}

// ==========================================
// HTTP FAILURE DISTRIBUTION
// ==========================================

function HttpFailureChart({
  statuses,
}: {
  statuses: HttpFailureDistribution[];
}) {

  const sortedStatuses =
    useMemo(() => {

      return [...statuses].sort(
        (first, second) =>
          second.count - first.count ||
          first.statusCode -
            second.statusCode
      );

    }, [statuses]);

  const total =
    sortedStatuses.reduce(
      (sum, status) =>
        sum + status.count,
      0
    );

  const serverErrors =
    sortedStatuses

      .filter(
        (status) =>
          status.statusCode >= 500 &&
          status.statusCode <= 599
      )

      .reduce(
        (sum, status) =>
          sum + status.count,
        0
      );

  const clientErrors =
    sortedStatuses

      .filter(
        (status) =>
          status.statusCode >= 400 &&
          status.statusCode <= 499
      )

      .reduce(
        (sum, status) =>
          sum + status.count,
        0
      );

  const otherStatuses = Math.max(
    0,
    total - serverErrors - clientErrors
  );

  return (

    <article className="
      min-w-0 rounded-xl border
      border-zinc-800 bg-zinc-950/40 p-5
    ">

      <div className="
        flex items-start gap-3
      ">

        <Globe
          size={21}
          className="
            shrink-0 text-sky-400
          "
        />

        <div>

          <h3 className="
            text-sm font-semibold
            text-zinc-100
          ">
            HTTP Failure Distribution
          </h3>

          <p className="
            mt-1 text-xs leading-relaxed
            text-zinc-500
          ">
            HTTP response status codes
            associated with failed attempts.
          </p>

        </div>

      </div>

      {total === 0 ? (

        <div className="mt-5">

          <EmptyFailureState
            title="No HTTP failure statuses"
            message="
              HTTP status statistics
              will appear when failed
              attempts contain recorded
              response status codes.
            "
            icon={Globe}
          />

        </div>

      ) : (

        <>

          {/* HTTP SUMMARY */}

          <div className="
            my-5 grid grid-cols-3
            gap-3
          ">

            <div className="
              rounded-lg border
              border-zinc-800
              bg-zinc-950/40 p-3
            ">

              <p className="
                text-[11px] text-zinc-500
              ">
                Client Errors
              </p>

              <p className="
                mt-2 text-lg font-semibold
                tabular-nums text-orange-400
              ">

                {
                  formatAnalyticsNumber(
                    clientErrors
                  )
                }

              </p>

            </div>

            <div className="
              rounded-lg border
              border-zinc-800
              bg-zinc-950/40 p-3
            ">

              <p className="
                text-[11px] text-zinc-500
              ">
                Server Errors
              </p>

              <p className="
                mt-2 text-lg font-semibold
                tabular-nums text-red-400
              ">

                {
                  formatAnalyticsNumber(
                    serverErrors
                  )
                }

              </p>

            </div>

            <div className="
              rounded-lg border
              border-zinc-800
              bg-zinc-950/40 p-3
            ">

              <p className="
                text-[11px] text-zinc-500
              ">
                Other Statuses
              </p>

              <p className="
                mt-2 text-lg font-semibold
                tabular-nums text-zinc-400
              ">

                {
                  formatAnalyticsNumber(
                    otherStatuses
                  )
                }

              </p>

            </div>

          </div>

          {/* HTTP STATUS DISTRIBUTION */}

          <div className="
            max-h-96 space-y-4
            overflow-y-auto pr-1
          ">

            {sortedStatuses.map((status) => {

              const percentage =
                calculatePercentage(
                  status.count,
                  total
                ) ?? 0;

              const color =
                getHttpStatusColor(
                  status.statusCode
                );

              return (

                <div
                  key={status.statusCode}
                  className="
                    rounded-lg border
                    border-zinc-800
                    bg-zinc-950/40 p-3
                  "
                >

                  <div className="
                    flex items-center
                    justify-between gap-3
                  ">

                    <div className="
                      flex min-w-0
                      items-center gap-2
                    ">

                      <span
                        className="
                          rounded border px-2
                          py-1 font-mono
                          text-[11px] font-semibold
                        "
                        style={{
                          color,

                          borderColor:
                            `${color}40`,

                          backgroundColor:
                            `${color}15`,
                        }}
                      >
                        {status.statusCode}
                      </span>

                      <span
                        title={
                          getHttpStatusLabel(
                            status.statusCode
                          )
                        }
                        className="
                          truncate text-xs
                          text-zinc-400
                        "
                      >

                        {
                          getHttpStatusLabel(
                            status.statusCode
                          )
                        }

                      </span>

                    </div>

                    <span className="
                      text-xs font-semibold
                      tabular-nums text-zinc-100
                    ">

                      {
                        formatAnalyticsNumber(
                          status.count
                        )
                      }

                    </span>

                  </div>

                  <div className="
                    mt-3 flex items-center
                    gap-3
                  ">

                    <div className="
                      h-1.5 flex-1
                      overflow-hidden
                      rounded-full
                      bg-zinc-800
                    ">

                      <div
                        className="
                          h-full rounded-full
                        "
                        style={{
                          width: `${
                            Math.min(
                              100,
                              Math.max(
                                0,
                                percentage
                              )
                            )
                          }%`,

                          backgroundColor:
                            color,
                        }}
                      />

                    </div>

                    <span className="
                      text-xs tabular-nums
                      text-zinc-500
                    ">

                      {
                        formatAnalyticsPercentage(
                          percentage
                        )
                      }

                    </span>

                  </div>

                </div>
              );
            })}

          </div>

          <div className="
            mt-5 flex items-center
            justify-between gap-3
          ">

            <span className="
              text-xs text-zinc-500
            ">
              Attempts with HTTP status
            </span>

            <span className="
              text-sm font-semibold
              tabular-nums text-zinc-200
            ">
              {formatAnalyticsNumber(total)}
            </span>

          </div>

        </>
      )}

      <p className="
        mt-5 border-t border-zinc-800
        pt-4 text-[11px]
        leading-relaxed text-zinc-500
      ">

        Only failed attempts containing
        recorded HTTP status codes are
        included. Network failures and
        timeouts without an HTTP response
        may not appear in this distribution.

      </p>

    </article>
  );
}

// ==========================================
// MAIN FAILURE ANALYTICS DASHBOARD
// ==========================================

export default function FailureAnalyticsDashboard({
  analytics,
  isLoading = false,
}: FailureAnalyticsDashboardProps) {

  const metrics: FailureMetricProps[] =
    analytics

      ? [
          {
            label: "Failed Nodes",

            value:
              formatAnalyticsNumber(
                analytics.totalFailedNodes
              ),

            description:
              "Node execution records with a final failed status.",

            icon: XCircle,

            color: "text-red-400",

            background: "bg-red-500/10",
          },

          {
            label: "Failed Attempts",

            value:
              formatAnalyticsNumber(
                analytics.totalFailedAttempts
              ),

            description:
              "Failed initial attempts and subsequent retry attempts.",

            icon: Activity,

            color: "text-orange-400",

            background: "bg-orange-500/10",
          },

          {
            label: "Categorized Failures",

            value:
              formatAnalyticsNumber(
                analytics.categorizedFailures
              ),

            description:
              "Failed nodes containing a recognized structured error category.",

            icon: ShieldAlert,

            color: "text-violet-400",

            background: "bg-violet-500/10",
          },

          {
            label: "Uncategorized Failures",

            value:
              formatAnalyticsNumber(
                analytics.uncategorizedFailures
              ),

            description:
              "Failed nodes without a recognized structured error category.",

            icon: AlertCircle,

            color: "text-amber-400",

            background: "bg-amber-500/10",
          },
        ]

      : [];

  return (

    <section
      aria-busy={isLoading}
      className="
        min-w-0 space-y-5 rounded-xl
        border border-zinc-800
        bg-zinc-900/60 p-5
      "
    >

      {/* SECTION HEADER */}

      <div className="
        flex items-start gap-3
      ">

        <div className="
          flex h-11 w-11 shrink-0
          items-center justify-center
          rounded-xl border
          border-red-500/20
          bg-red-500/10 text-red-400
        ">

          <AlertTriangle size={21} />

        </div>

        <div>

          <h2 className="
            text-base font-semibold
            text-zinc-100
          ">
            Failure & Error Analytics
          </h2>

          <p className="
            mt-1 text-xs leading-relaxed
            text-zinc-500
          ">
            Investigate execution failures,
            recurring error codes and
            HTTP failure patterns.
          </p>

        </div>

      </div>

      {isLoading ? (

        <FailureAnalyticsSkeleton />

      ) : !analytics ? (

        <EmptyFailureState
          title="Failure analytics unavailable"
          message="
            Load analytics to view
            recorded workflow failure
            statistics.
          "
          icon={ShieldAlert}
        />

      ) : (

        <>

          {/* FAILURE METRICS */}

          <div className="
            grid grid-cols-1 gap-3
            sm:grid-cols-2 xl:grid-cols-4
          ">

            {metrics.map((metric) => (

              <FailureMetricCard
                key={metric.label}
                {...metric}
              />

            ))}

          </div>

          {/* NO RECORDED FAILURES */}

          {
            analytics.totalFailedNodes === 0 &&
            analytics.totalFailedAttempts === 0 && (

              <EmptyFailureState
                title="No recorded failures"
                message="
                  No final node failures or
                  failed attempts were recorded
                  during the selected period.
                  This may also indicate that
                  no workflows were executed.
                "
                icon={CheckCircle2}
                positive
              />

            )
          }

          {/* FAILURE CATEGORY CHART */}

          <FailureCategoryChart
            analytics={analytics}
          />

          {/* ERROR CLASSIFICATION COVERAGE */}

          <ClassificationCoverage
            analytics={analytics}
          />

          {/* ERROR CODES AND HTTP STATUS */}

          <div className="
            grid grid-cols-1 gap-4
            xl:grid-cols-2
          ">

            <TopErrorCodes
              errors={
                analytics.topErrorCodes
              }
            />

            <HttpFailureChart
              statuses={
                analytics.httpStatusDistribution
              }
            />

          </div>

          {/* INFORMATION FOOTER */}

          <div className="
            flex items-start gap-3
            rounded-lg border
            border-zinc-800
            bg-zinc-950/30 p-4
          ">

            <Info
              size={16}
              className="
                mt-0.5 shrink-0
                text-violet-400
              "
            />

            <p className="
              text-xs leading-relaxed
              text-zinc-500
            ">

              Failure analytics uses
              structured execution metadata
              rather than raw workflow inputs,
              outputs or error messages.

              Final node failures and failed
              execution attempts are separate
              measurements and should not
              be added together to calculate
              total workflow failures.

            </p>

          </div>

        </>
      )}

    </section>
  );
}