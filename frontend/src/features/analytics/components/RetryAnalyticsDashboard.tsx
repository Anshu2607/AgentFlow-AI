import {
  useMemo,
  useState,
} from "react";

import {
  RefreshCw,
  ShieldCheck,
  CheckCircle2,
  AlertTriangle,
  Timer,
  Activity,
  Layers,
  Info,
  XCircle,
  BarChart3,
  TrendingUp,
} from "lucide-react";

import type {
  LucideIcon,
} from "lucide-react";

import {
  ResponsiveContainer,
  LineChart,
  Line,
  BarChart,
  Bar,
  CartesianGrid,
  XAxis,
  YAxis,
  Tooltip,
  Legend,
} from "recharts";

import type {
  RetryAnalytics,
  RetryTrendPoint,
  AnalyticsDateRange,
} from "../../../types/analytics.types";

import {
  ANALYTICS_CHART_COLORS,
  prepareRetryChartData,
  formatAnalyticsNumber,
  formatAnalyticsPercentage,
  formatAnalyticsDuration,
  formatAnalyticsDate,
  formatCompactNumber,
} from "../utils/analytics.utils";

// ==========================================
// COMPONENT TYPES
// ==========================================

interface RetryAnalyticsDashboardProps {
  analytics?: RetryAnalytics | null;

  trends: RetryTrendPoint[];

  dateRange?: AnalyticsDateRange;

  isLoading?: boolean;
}

type RetryChartView =
  | "activity"
  | "recovery";

interface RetryMetricProps {
  label: string;

  value: string;

  description: string;

  icon: LucideIcon;

  color: string;

  background: string;
}

interface RetryTooltipEntry {
  name?: string;

  value?: unknown;

  dataKey?: string | number;

  color?: string;

  payload?: {
    timestamp?: string;
  };
}

interface RetryTooltipProps {
  active?: boolean;

  payload?: ReadonlyArray<RetryTooltipEntry>;

  label?: string | number;

  timezone: string;
}

// ==========================================
// CONSTANTS
// ==========================================

const CHART_MARGIN = {
  top: 15,
  right: 15,
  bottom: 5,
  left: 0,
};

const AXIS_STYLE = {
  fill: ANALYTICS_CHART_COLORS.axis,
  fontSize: 11,
};

const SERIES_LABELS: Record<string, string> = {
  totalRetries: "Total Retries",

  retriedNodes: "Retried Nodes",

  recoveredNodes: "Recovered Nodes",

  exhaustedNodes: "Exhausted Nodes",

  recoveryRate: "Recovery Rate",
};

// ==========================================
// RETRY METRIC CARD
// ==========================================

function RetryMetricCard({
  label,
  value,
  description,
  icon: Icon,
  color,
  background,
}: RetryMetricProps) {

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
            cursor-help rounded text-zinc-600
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

function RetryAnalyticsSkeleton() {

  return (

    <div
      aria-hidden="true"
      className="animate-pulse space-y-5"
    >

      <div className="
        grid grid-cols-2 gap-3
        lg:grid-cols-3 2xl:grid-cols-6
      ">

        {Array.from(
          { length: 6 },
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

      <div className="
        h-80 rounded-xl border
        border-zinc-800 bg-zinc-950/30
      " />

    </div>
  );
}

// ==========================================
// RECOVERY RATE INDICATOR
// ==========================================

function RecoveryRateIndicator({
  rate,
}: {
  rate: number | null;
}) {

  const hasMeasurement =
    rate !== null &&
    Number.isFinite(rate);

  const percentage =
    hasMeasurement
      ? Math.min(100, Math.max(0, rate))
      : 0;

  const radius = 52;

  const circumference =
    2 * Math.PI * radius;

  const offset =
    circumference -
    (percentage / 100) * circumference;

  return (

    <div
      role="img"
      aria-label={
        hasMeasurement
          ? `Recovery rate: ${formatAnalyticsPercentage(rate)}`
          : "Recovery rate unavailable"
      }
      className="
        relative mx-auto h-40 w-40
      "
    >

      <svg
        viewBox="0 0 140 140"
        className="h-full w-full"
        aria-hidden="true"
      >

        <circle
          cx="70"
          cy="70"
          r={radius}
          fill="none"
          stroke="#27272a"
          strokeWidth="12"
        />

        {hasMeasurement && (

          <circle
            cx="70"
            cy="70"
            r={radius}
            fill="none"
            stroke="#10b981"
            strokeWidth="12"
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={offset}
            transform="rotate(-90 70 70)"
            className="
              transition-all duration-500
            "
          />

        )}

      </svg>

      <div className="
        absolute inset-0 flex flex-col
        items-center justify-center
      ">

        <p className="
          text-2xl font-bold
          tabular-nums text-zinc-100
        ">

          {formatAnalyticsPercentage(rate)}

        </p>

        <p className="
          mt-1 text-[11px] text-zinc-500
        ">

          Recovery Rate

        </p>

      </div>

    </div>
  );
}

// ==========================================
// RECOVERY EFFECTIVENESS CARD
// ==========================================

function RecoveryEffectiveness({
  analytics,
}: {
  analytics: RetryAnalytics;
}) {

  const unrecoveredNodes = Math.max(
    0,
    analytics.retriedNodes -
      analytics.recoveredNodes
  );

  return (

    <article className="
      rounded-xl border border-zinc-800
      bg-zinc-950/40 p-5
    ">

      <div className="
        flex items-start gap-3
      ">

        <ShieldCheck
          size={21}
          className="shrink-0 text-emerald-400"
        />

        <div>

          <h3 className="
            text-sm font-semibold
            text-zinc-100
          ">

            Retry Effectiveness

          </h3>

          <p className="
            mt-1 text-xs leading-relaxed
            text-zinc-500
          ">

            Recovery outcomes for nodes
            that received additional attempts.

          </p>

        </div>

      </div>

      <RecoveryRateIndicator
        rate={analytics.recoveryRate}
      />

      <div className="space-y-3">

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
              bg-violet-500
            " />

            Retried Nodes

          </span>

          <span className="
            text-sm font-semibold
            tabular-nums text-zinc-100
          ">

            {
              formatAnalyticsNumber(
                analytics.retriedNodes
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
              bg-emerald-500
            " />

            Recovered Nodes

          </span>

          <span className="
            text-sm font-semibold
            tabular-nums text-emerald-400
          ">

            {
              formatAnalyticsNumber(
                analytics.recoveredNodes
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

            Not Recovered Yet

          </span>

          <span className="
            text-sm font-semibold
            tabular-nums text-zinc-400
          ">

            {
              formatAnalyticsNumber(
                unrecoveredNodes
              )
            }

          </span>

        </div>

      </div>

      <p className="
        mt-5 border-t border-zinc-800
        pt-3 text-[11px] leading-relaxed
        text-zinc-500
      ">

        Recovery rate equals recovered node
        executions divided by retried node
        executions. Unrecovered nodes may
        still be running, may have failed,
        or may have been interrupted.

      </p>

    </article>
  );
}

// ==========================================
// ATTEMPT DISTRIBUTION
// ==========================================

function AttemptDistribution({
  analytics,
}: {
  analytics: RetryAnalytics;
}) {

  const otherAttempts = Math.max(
    0,
    analytics.totalAttempts -
      analytics.successfulAttempts -
      analytics.failedAttempts -
      analytics.cancelledAttempts
  );

  const items = [
    {
      label: "Successful Attempts",

      count: analytics.successfulAttempts,

      color: "#10b981",
    },

    {
      label: "Failed Attempts",

      count: analytics.failedAttempts,

      color: "#ef4444",
    },

    {
      label: "Cancelled Attempts",

      count: analytics.cancelledAttempts,

      color: "#f59e0b",
    },

    {
      label: "Running / Unclassified",

      count: otherAttempts,

      color: "#71717a",
    },
  ];

  const distributionTotal =
    items.reduce(
      (sum, item) => sum + item.count,
      0
    );

  const totalMismatch =
    distributionTotal !==
    analytics.totalAttempts;

  return (

    <article className="
      rounded-xl border border-zinc-800
      bg-zinc-950/40 p-5
    ">

      <div className="
        flex items-start gap-3
      ">

        <Activity
          size={21}
          className="shrink-0 text-violet-400"
        />

        <div>

          <h3 className="
            text-sm font-semibold
            text-zinc-100
          ">

            Attempt Distribution

          </h3>

          <p className="
            mt-1 text-xs leading-relaxed
            text-zinc-500
          ">

            Outcomes of initial execution
            attempts and automatic retries.

          </p>

        </div>

      </div>

      <div className="my-6">

        <p className="text-xs text-zinc-500">

          Total Recorded Attempts

        </p>

        <p className="
          mt-2 text-3xl font-bold
          tabular-nums text-zinc-100
        ">

          {
            formatAnalyticsNumber(
              analytics.totalAttempts
            )
          }

        </p>

      </div>

      {/* STACKED DISTRIBUTION BAR */}

      <div className="
        flex h-3 overflow-hidden
        rounded-full bg-zinc-800
      ">

        {items.map((item) => {

          const percentage =
            distributionTotal > 0

              ? (
                  item.count /
                  distributionTotal
                ) * 100

              : 0;

          return (

            <div
              key={item.label}
              title={
                `${item.label}: ${item.count}`
              }
              style={{
                width: `${percentage}%`,
                backgroundColor: item.color,
              }}
            />

          );
        })}

      </div>

      {/* LEGEND */}

      <div className="mt-5 space-y-4">

        {items.map((item) => {

          const percentage =
            distributionTotal > 0

              ? (
                  item.count /
                  distributionTotal
                ) * 100

              : null;

          return (

            <div
              key={item.label}
              className="
                flex items-center
                justify-between gap-3
              "
            >

              <div className="
                flex items-center gap-2
              ">

                <span
                  className="
                    h-2.5 w-2.5 shrink-0
                    rounded-full
                  "
                  style={{
                    backgroundColor: item.color,
                  }}
                />

                <span className="
                  text-xs text-zinc-400
                ">

                  {item.label}

                </span>

              </div>

              <div className="
                flex items-center gap-3
              ">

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

                <span className="
                  w-14 text-right text-xs
                  tabular-nums text-zinc-500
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

      {totalMismatch && (

        <p
          role="status"
          className="
            mt-4 rounded-lg border
            border-amber-500/20
            bg-amber-500/10 p-3
            text-xs text-amber-400
          "
        >

          Recorded attempt totals and
          outcome counts differ.
          Distribution percentages use
          the displayed outcome counts.

        </p>

      )}

      <p className="
        mt-5 border-t border-zinc-800
        pt-3 text-[11px] leading-relaxed
        text-zinc-500
      ">

        Failed attempts do not necessarily
        represent final node failures.
        A subsequent retry may successfully
        recover the node.

      </p>

    </article>
  );
}

// ==========================================
// CUSTOM RETRY CHART TOOLTIP
// ==========================================

function RetryChartTooltip({
  active,
  payload,
  label,
  timezone,
}: RetryTooltipProps) {

  if (
    !active ||
    !payload ||
    payload.length === 0
  ) {
    return null;
  }

  const timestamp =
    payload[0]?.payload?.timestamp;

  return (

    <div className="
      min-w-44 rounded-xl border
      border-zinc-700 bg-zinc-950
      p-3 shadow-xl
    ">

      <p className="
        border-b border-zinc-800
        pb-2 text-xs font-semibold
        text-zinc-200
      ">

        {
          timestamp

            ? formatAnalyticsDate(
                timestamp,
                timezone
              )

            : String(label ?? "")
        }

      </p>

      <div className="mt-3 space-y-2">

        {payload.map((entry, index) => {

          const key = String(
            entry.dataKey ??
            entry.name ??
            index
          );

          const value =
            typeof entry.value === "number" &&
            Number.isFinite(entry.value)

              ? entry.value

              : null;

          return (

            <div
              key={`${key}-${index}`}
              className="
                flex items-center
                justify-between gap-5
              "
            >

              <div className="
                flex items-center gap-2
              ">

                <span
                  className="
                    h-2 w-2 rounded-full
                  "
                  style={{
                    backgroundColor:
                      entry.color ?? "#a1a1aa",
                  }}
                />

                <span className="
                  text-xs text-zinc-400
                ">

                  {
                    SERIES_LABELS[key] ??
                    entry.name ??
                    key
                  }

                </span>

              </div>

              <span className="
                text-xs font-semibold
                tabular-nums text-zinc-100
              ">

                {
                  key === "recoveryRate"

                    ? formatAnalyticsPercentage(
                        value
                      )

                    : formatAnalyticsNumber(
                        value
                      )
                }

              </span>

            </div>

          );
        })}

      </div>

    </div>
  );
}

// ==========================================
// RETRY TREND CHART
// ==========================================

function RetryTrendChart({
  trends,
  dateRange,
}: {
  trends: RetryTrendPoint[];
  dateRange?: AnalyticsDateRange;
}) {

  const [view, setView] =
    useState<RetryChartView>("activity");

  const timezone =
    dateRange?.timezone ?? "UTC";

  const granularity =
    dateRange?.granularity ?? "day";

  const chartData = useMemo(

    () => prepareRetryChartData(
      trends,
      granularity,
      timezone
    ),

    [trends, granularity, timezone]
  );

  const hasData =
    view === "activity"

      ? chartData.some(
          (point) =>
            point.totalRetries > 0 ||
            point.retriedNodes > 0 ||
            point.recoveredNodes > 0 ||
            point.exhaustedNodes > 0
        )

      : chartData.some(
          (point) =>
            point.recoveryRate !== null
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

            Retry Trends

          </h3>

          <p className="
            mt-1 text-xs text-zinc-500
          ">

            {
              view === "activity"

                ? "Monitor retry activity and recovery outcomes over time."

                : "Track the percentage of retried nodes that recovered."
            }

          </p>

        </div>

        {/* VIEW SELECTOR */}

        <div className="
          flex items-center gap-1
          rounded-lg border border-zinc-800
          bg-zinc-950 p-1
        ">

          <button
            type="button"
            aria-pressed={view === "activity"}
            onClick={() => setView("activity")}
            className={`
              inline-flex items-center gap-2
              rounded-md px-3 py-2
              text-xs font-medium
              transition-colors
              ${
                view === "activity"

                  ? "bg-violet-600 text-white"

                  : "text-zinc-400 hover:bg-zinc-800"
              }
            `}
          >

            <BarChart3 size={14} />

            Activity

          </button>

          <button
            type="button"
            aria-pressed={view === "recovery"}
            onClick={() => setView("recovery")}
            className={`
              inline-flex items-center gap-2
              rounded-md px-3 py-2
              text-xs font-medium
              transition-colors
              ${
                view === "recovery"

                  ? "bg-violet-600 text-white"

                  : "text-zinc-400 hover:bg-zinc-800"
              }
            `}
          >

            <TrendingUp size={14} />

            Recovery Rate

          </button>

        </div>

      </div>

      {/* CHART */}

      <div className="mt-5 min-w-0">

        {!hasData ? (

          <div className="
            flex h-72 flex-col
            items-center justify-center
            rounded-xl border border-dashed
            border-zinc-800 px-6 text-center
          ">

            <RefreshCw
              size={36}
              className="text-zinc-700"
            />

            <h4 className="
              mt-4 text-sm font-semibold
              text-zinc-300
            ">

              No retry activity available

            </h4>

            <p className="
              mt-2 max-w-sm text-xs
              leading-relaxed text-zinc-500
            ">

              Retry trends will appear when
              retry-enabled nodes encounter
              eligible failures and receive
              additional attempts.

            </p>

          </div>

        ) : view === "activity" ? (

          <ResponsiveContainer
            width="100%"
            height={320}
          >

            <BarChart
              data={chartData}
              margin={CHART_MARGIN}
              barCategoryGap="20%"
            >

              <CartesianGrid
                stroke={
                  ANALYTICS_CHART_COLORS.grid
                }
                strokeDasharray="4 4"
                vertical={false}
              />

              <XAxis
                dataKey="label"
                tick={AXIS_STYLE}
                axisLine={false}
                tickLine={false}
                minTickGap={25}
                tickMargin={12}
              />

              <YAxis
                domain={[0, "auto"]}
                allowDecimals={false}
                tick={AXIS_STYLE}
                axisLine={false}
                tickLine={false}
                width={55}
                tickFormatter={
                  (value: number) =>
                    formatCompactNumber(value)
                }
              />

              <Tooltip
                cursor={{
                  fill: "#27272a",
                  opacity: 0.3,
                }}
                content={
                  <RetryChartTooltip
                    timezone={timezone}
                  />
                }
              />

              <Legend
                verticalAlign="bottom"
                iconType="circle"
                iconSize={8}
                wrapperStyle={{
                  paddingTop: 15,
                  fontSize: 11,
                }}
              />

              <Bar
                dataKey="totalRetries"
                name="Total Retries"
                fill="#a78bfa"
                radius={[4, 4, 0, 0]}
                maxBarSize={30}
                isAnimationActive={false}
              />

              <Bar
                dataKey="retriedNodes"
                name="Retried Nodes"
                fill="#6366f1"
                radius={[4, 4, 0, 0]}
                maxBarSize={30}
                isAnimationActive={false}
              />

              <Bar
                dataKey="recoveredNodes"
                name="Recovered Nodes"
                fill="#10b981"
                radius={[4, 4, 0, 0]}
                maxBarSize={30}
                isAnimationActive={false}
              />

              <Bar
                dataKey="exhaustedNodes"
                name="Exhausted Nodes"
                fill="#ef4444"
                radius={[4, 4, 0, 0]}
                maxBarSize={30}
                isAnimationActive={false}
              />

            </BarChart>

          </ResponsiveContainer>

        ) : (

          <ResponsiveContainer
            width="100%"
            height={320}
          >

            <LineChart
              data={chartData}
              margin={CHART_MARGIN}
            >

              <CartesianGrid
                stroke={
                  ANALYTICS_CHART_COLORS.grid
                }
                strokeDasharray="4 4"
                vertical={false}
              />

              <XAxis
                dataKey="label"
                tick={AXIS_STYLE}
                axisLine={false}
                tickLine={false}
                minTickGap={25}
                tickMargin={12}
              />

              <YAxis
                domain={[0, 100]}
                ticks={[0, 25, 50, 75, 100]}
                tick={AXIS_STYLE}
                axisLine={false}
                tickLine={false}
                tickFormatter={
                  (value: number) => `${value}%`
                }
                width={55}
              />

              <Tooltip
                filterNull={false}
                content={
                  <RetryChartTooltip
                    timezone={timezone}
                  />
                }
              />

              <Line
                type="linear"
                dataKey="recoveryRate"
                name="Recovery Rate"
                stroke="#10b981"
                strokeWidth={2.5}
                connectNulls={false}
                dot={chartData.length <= 24}
                activeDot={{ r: 5 }}
                isAnimationActive={false}
              />

            </LineChart>

          </ResponsiveContainer>

        )}

      </div>

      {/* FOOTER */}

      <div className="
        mt-4 flex flex-wrap items-center
        justify-between gap-3 border-t
        border-zinc-800 pt-4
      ">

        <span className="
          text-xs text-zinc-500
        ">

          {
            granularity === "hour"

              ? "Hourly"

              : granularity === "week"

                ? "Weekly"

                : "Daily"
          }

          {" reporting intervals · "}

          {timezone}

        </span>

        <span className="
          text-xs text-zinc-500
        ">

          {formatAnalyticsNumber(chartData.length)}

          {" recorded intervals"}

        </span>

      </div>

      <p className="
        mt-3 text-[11px] leading-relaxed
        text-zinc-500
      ">

        Retry activity is grouped by the parent
        workflow execution creation time.
        Intervals without recorded executions
        are omitted. Recovery rates are
        unavailable when no nodes were retried.

      </p>

    </article>
  );
}

// ==========================================
// ADDITIONAL RETRY STATISTICS
// ==========================================

function AdditionalRetryStatistics({
  analytics,
}: {
  analytics: RetryAnalytics;
}) {

  const items = [
    {
      label: "Nodes With Retry Metadata",

      value: formatAnalyticsNumber(
        analytics.nodesWithRetryMetadata
      ),

      description:
        "Node records containing retry or structured error metadata.",
    },

    {
      label: "Retry-Enabled Nodes",

      value: formatAnalyticsNumber(
        analytics.retryEnabledNodes
      ),

      description:
        "Node execution records with automatic retries enabled.",
    },

    {
      label: "Average Attempts Per Node",

      value: formatAnalyticsNumber(
        analytics.averageAttemptsPerNode,
        2
      ),

      description:
        "Total recorded attempts divided by node records with retry metadata.",
    },

    {
      label: "Scheduled Retry Delay",

      value: formatAnalyticsDuration(
        analytics.totalScheduledRetryDelayMs
      ),

      description:
        "Combined recorded retry waiting delays, not actual measured waiting time.",
    },
  ];

  return (

    <div className="
      grid grid-cols-1 gap-3
      sm:grid-cols-2 xl:grid-cols-4
    ">

      {items.map((item) => (

        <div
          key={item.label}
          title={item.description}
          className="
            rounded-lg border
            border-zinc-800
            bg-zinc-950/40 p-4
          "
        >

          <p className="
            text-xs text-zinc-500
          ">

            {item.label}

          </p>

          <p className="
            mt-2 text-lg font-semibold
            tabular-nums text-zinc-200
          ">

            {item.value}

          </p>

          <p className="
            mt-2 text-[11px]
            leading-relaxed text-zinc-500
          ">

            {item.description}

          </p>

        </div>

      ))}

    </div>
  );
}

// ==========================================
// MAIN RETRY ANALYTICS DASHBOARD
// ==========================================

export default function RetryAnalyticsDashboard({
  analytics,
  trends,
  dateRange,
  isLoading = false,
}: RetryAnalyticsDashboardProps) {

  // ========================================
  // METRIC CONFIGURATION
  // ========================================

  const metrics: RetryMetricProps[] = analytics

    ? [
        {
          label: "Total Attempts",

          value: formatAnalyticsNumber(
            analytics.totalAttempts
          ),

          description:
            "Recorded initial and subsequent execution attempts.",

          icon: Layers,

          color: "text-sky-400",

          background: "bg-sky-500/10",
        },

        {
          label: "Total Retries",

          value: formatAnalyticsNumber(
            analytics.totalRetries
          ),

          description:
            "Additional attempts after initial execution.",

          icon: RefreshCw,

          color: "text-violet-400",

          background: "bg-violet-500/10",
        },

        {
          label: "Recovered Nodes",

          value: formatAnalyticsNumber(
            analytics.recoveredNodes
          ),

          description:
            "Retried nodes that eventually completed successfully.",

          icon: CheckCircle2,

          color: "text-emerald-400",

          background: "bg-emerald-500/10",
        },

        {
          label: "Recovery Rate",

          value: formatAnalyticsPercentage(
            analytics.recoveryRate
          ),

          description:
            "Recovered nodes divided by retried nodes.",

          icon: ShieldCheck,

          color: "text-emerald-400",

          background: "bg-emerald-500/10",
        },

        {
          label: "Exhausted Nodes",

          value: formatAnalyticsNumber(
            analytics.exhaustedNodes
          ),

          description:
            "Nodes that exhausted their permitted retry attempts.",

          icon: XCircle,

          color: "text-red-400",

          background: "bg-red-500/10",
        },

        {
          label: "Exhaustion Rate",

          value: formatAnalyticsPercentage(
            analytics.exhaustionRate
          ),

          description:
            "Exhausted nodes divided by retry-enabled node records.",

          icon: AlertTriangle,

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

      {/* HEADER */}

      <div className="
        flex items-start gap-3
      ">

        <div className="
          flex h-11 w-11 shrink-0
          items-center justify-center
          rounded-xl border
          border-violet-500/20
          bg-violet-500/10
          text-violet-400
        ">

          <RefreshCw size={21} />

        </div>

        <div>

          <h2 className="
            text-base font-semibold
            text-zinc-100
          ">

            Retry & Recovery Analytics

          </h2>

          <p className="
            mt-1 text-xs leading-relaxed
            text-zinc-500
          ">

            Monitor automatic retry activity,
            recovery effectiveness and
            execution attempt outcomes.

          </p>

        </div>

      </div>

      {isLoading ? (

        <RetryAnalyticsSkeleton />

      ) : !analytics ? (

        <div className="
          flex min-h-56 flex-col
          items-center justify-center
          rounded-xl border border-dashed
          border-zinc-800 p-6 text-center
        ">

          <ShieldCheck
            size={36}
            className="text-zinc-700"
          />

          <h3 className="
            mt-4 text-sm font-semibold
            text-zinc-300
          ">

            Retry analytics unavailable

          </h3>

          <p className="
            mt-2 text-xs text-zinc-500
          ">

            Load analytics to view retry
            and recovery statistics.

          </p>

        </div>

      ) : (

        <>

          {/* METADATA AVAILABILITY */}

          {analytics.nodesWithRetryMetadata === 0 && (

            <div className="
              flex items-start gap-3
              rounded-lg border border-zinc-800
              bg-zinc-950/40 p-4
            ">

              <Info
                size={17}
                className="
                  mt-0.5 shrink-0
                  text-zinc-400
                "
              />

              <div>

                <p className="
                  text-sm font-medium
                  text-zinc-300
                ">

                  No recorded retry metadata

                </p>

                <p className="
                  mt-1 text-xs leading-relaxed
                  text-zinc-500
                ">

                  Historical executions created
                  before retry tracking was
                  introduced may not contain
                  attempt information.

                </p>

              </div>

            </div>

          )}

          {/* KPI METRICS */}

          <div className="
            grid grid-cols-1 gap-3
            sm:grid-cols-2 lg:grid-cols-3
            2xl:grid-cols-6
          ">

            {metrics.map((metric) => (

              <RetryMetricCard
                key={metric.label}
                {...metric}
              />

            ))}

          </div>

          {/* RECOVERY AND ATTEMPT DISTRIBUTION */}

          <div className="
            grid grid-cols-1 gap-4
            xl:grid-cols-2
          ">

            <RecoveryEffectiveness
              analytics={analytics}
            />

            <AttemptDistribution
              analytics={analytics}
            />

          </div>

          {/* ADDITIONAL STATISTICS */}

          <AdditionalRetryStatistics
            analytics={analytics}
          />

          {/* RETRY TREND CHART */}

          <RetryTrendChart
            trends={trends}
            {...(
              dateRange !== undefined
                ? { dateRange }
                : {}
            )}
          />

          {/* ANALYTICS INFORMATION */}

          <div className="
            flex items-start gap-3
            rounded-lg border
            border-zinc-800
            bg-zinc-950/30 p-4
          ">

            <Timer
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

              Automatic retries depend on
              node safety classification,
              retry policy configuration
              and failure category.
              These statistics describe
              recorded retry behaviour and
              do not guarantee recovery
              from future failures.

            </p>

          </div>

        </>
      )}

    </section>
  );
}