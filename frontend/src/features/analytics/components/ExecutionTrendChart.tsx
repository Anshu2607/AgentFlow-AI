import {
  useMemo,
  useState,
} from "react";

import {
  Activity,
  BarChart3,
  TrendingUp,
  Timer,
  ChartNoAxesCombined,
  Info,
} from "lucide-react";

import {
  ResponsiveContainer,
  LineChart,
  Line,
  AreaChart,
  Area,
  CartesianGrid,
  XAxis,
  YAxis,
  Tooltip,
  Legend,
} from "recharts";

import type {
  ExecutionTrendPoint,
  AnalyticsDateRange,
  ExecutionOverview,
} from "../../../types/analytics.types";

import {
  ANALYTICS_CHART_COLORS,
  prepareExecutionChartData,
  formatAnalyticsNumber,
  formatAnalyticsPercentage,
  formatAnalyticsDuration,
  formatCompactNumber,
  formatAnalyticsDate,
} from "../utils/analytics.utils";

// ==========================================
// COMPONENT TYPES
// ==========================================

type ChartView =
  | "volume"
  | "success_rate"
  | "duration";

interface ExecutionTrendChartProps {
  trends: ExecutionTrendPoint[];

  dateRange?: AnalyticsDateRange;

  overview?: ExecutionOverview | null;

  isLoading?: boolean;
}

interface ChartTooltipEntry {
  name?: string;

  value?: unknown;

  color?: string;

  dataKey?: string | number;

  payload?: {
    timestamp?: string;
  };
}

interface ChartTooltipProps {
  active?: boolean;

  payload?: ReadonlyArray<ChartTooltipEntry>;

  label?: string | number;

  view: ChartView;

  timezone: string;
}

// ==========================================
// CHART CONFIGURATION
// ==========================================

const CHART_VIEWS = [
  {
    value: "volume" as const,
    label: "Volume",
    icon: BarChart3,
  },
  {
    value: "success_rate" as const,
    label: "Success Rate",
    icon: TrendingUp,
  },
  {
    value: "duration" as const,
    label: "Duration",
    icon: Timer,
  },
];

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
  total: "Total Executions",

  completed: "Completed",

  failed: "Failed",

  cancelled: "Cancelled",

  running: "Running",

  pending: "Pending",

  successRate: "Success Rate",

  averageDurationMs: "Average Duration",
};

// ==========================================
// CHART TOOLTIP VALUE
// ==========================================

const formatTooltipValue = (
  value: unknown,
  view: ChartView
): string => {

  if (
    typeof value !== "number" ||
    !Number.isFinite(value)
  ) {
    return "—";
  }

  if (view === "success_rate") {

    return formatAnalyticsPercentage(
      value
    );
  }

  if (view === "duration") {

    return formatAnalyticsDuration(
      value
    );
  }

  return formatAnalyticsNumber(
    value
  );
};

// ==========================================
// CUSTOM CHART TOOLTIP
// ==========================================

function AnalyticsChartTooltip({

  active,

  payload,

  label,

  view,

  timezone,

}: ChartTooltipProps) {

  if (
    !active ||
    !payload ||
    payload.length === 0
  ) {
    return null;
  }

  const timestamp =
    payload.find(
      (entry) =>
        entry.payload?.timestamp
    )?.payload?.timestamp;

  const heading =
    timestamp
      ? formatAnalyticsDate(
          timestamp,
          timezone
        )
      : String(label ?? "");

  return (

    <div className="
      min-w-48
      rounded-xl
      border
      border-zinc-700
      bg-zinc-950
      p-3
      shadow-xl
    ">

      <p className="
        border-b
        border-zinc-800
        pb-2
        text-xs
        font-semibold
        text-zinc-200
      ">

        {heading}

      </p>

      <div className="mt-2 space-y-2">

        {
          payload.map((entry, index) => {

            const key =
              String(
                entry.dataKey ??
                entry.name ??
                index
              );

            return (

              <div
                key={`${key}-${index}`}
                className="
                  flex
                  items-center
                  justify-between
                  gap-6
                "
              >

                <div className="
                  flex
                  items-center
                  gap-2
                ">

                  <span
                    className="
                      h-2
                      w-2
                      rounded-full
                    "
                    style={{
                      backgroundColor:
                        entry.color ??
                        "#a1a1aa",
                    }}
                  />

                  <span className="
                    text-xs
                    text-zinc-400
                  ">

                    {
                      SERIES_LABELS[key] ??
                      entry.name ??
                      key
                    }

                  </span>

                </div>

                <span className="
                  text-xs
                  font-semibold
                  tabular-nums
                  text-zinc-100
                ">

                  {
                    formatTooltipValue(
                      entry.value,
                      view
                    )
                  }

                </span>

              </div>
            );
          })
        }

      </div>

    </div>
  );
}

// ==========================================
// CHART SUMMARY ITEM
// ==========================================

interface ChartSummaryItemProps {
  label: string;

  value: string;

  color?: string;
}

function ChartSummaryItem({

  label,

  value,

  color = "text-zinc-100",

}: ChartSummaryItemProps) {

  return (

    <div className="min-w-0">

      <p className="
        text-xs
        text-zinc-500
      ">

        {label}

      </p>

      <p
        className={`
          mt-1
          text-xl
          font-semibold
          tracking-tight
          tabular-nums
          ${color}
        `}
      >

        {value}

      </p>

    </div>
  );
}

// ==========================================
// LOADING STATE
// ==========================================

function ChartSkeleton() {

  return (

    <div
      aria-hidden="true"
      className="
        h-80
        animate-pulse
        rounded-xl
        border
        border-zinc-800
        bg-zinc-950/30
        p-5
      "
    >

      <div className="
        flex
        h-full
        items-end
        gap-3
      ">

        {
          [
            35,
            48,
            40,
            65,
            52,
            78,
            64,
            85,
            72,
            94,
            80,
            90,
          ].map((height, index) => (

            <div
              key={index}
              className="
                flex-1
                rounded-t
                bg-zinc-800/70
              "
              style={{
                height: `${height}%`,
              }}
            />

          ))
        }

      </div>

    </div>
  );
}

// ==========================================
// EMPTY CHART STATE
// ==========================================

function EmptyChart({

  message,

}: {

  message: string;

}) {

  return (

    <div className="
      flex
      h-80
      flex-col
      items-center
      justify-center
      rounded-xl
      border
      border-dashed
      border-zinc-800
      bg-zinc-950/20
      px-6
      text-center
    ">

      <ChartNoAxesCombined
        size={38}
        className="text-zinc-700"
      />

      <h3 className="
        mt-4
        text-sm
        font-semibold
        text-zinc-300
      ">

        No chart data available

      </h3>

      <p className="
        mt-2
        max-w-sm
        text-xs
        leading-relaxed
        text-zinc-500
      ">

        {message}

      </p>

    </div>
  );
}

// ==========================================
// MAIN COMPONENT
// ==========================================

export default function ExecutionTrendChart({

  trends,

  dateRange,

  overview,

  isLoading = false,

}: ExecutionTrendChartProps) {

  // ========================================
  // STATE
  // ========================================

  const [view, setView] =
    useState<ChartView>("volume");

  const timezone =
    dateRange?.timezone ?? "UTC";

  const granularity =
    dateRange?.granularity ?? "day";

  // ========================================
  // PREPARE CHART DATA
  // ========================================

  const chartData = useMemo(

    () =>
      prepareExecutionChartData(
        trends,
        granularity,
        timezone
      ),

    [
      trends,
      granularity,
      timezone,
    ]
  );

  // ========================================
  // CHART SUMMARY
  // ========================================

  const summary = useMemo(() => {

    const totals =
      chartData.reduce(

        (result, point) => ({

          total:
            result.total + point.total,

          completed:
            result.completed +
            point.completed,

          failed:
            result.failed +
            point.failed,

          cancelled:
            result.cancelled +
            point.cancelled,

        }),

        {
          total: 0,
          completed: 0,
          failed: 0,
          cancelled: 0,
        }
      );

    const measuredSuccessRates =
      chartData

        .map(
          (point) => point.successRate
        )

        .filter(
          (value): value is number =>
            typeof value === "number" &&
            Number.isFinite(value)
        );

    const measuredDurations =
      chartData

        .map(
          (point) =>
            point.averageDurationMs
        )

        .filter(
          (value): value is number =>
            typeof value === "number" &&
            Number.isFinite(value) &&
            value >= 0
        );

    const terminalCount =
      totals.completed + totals.failed;

    return {

      ...totals,

      successRate:
        overview
          ? overview.successRate
          : terminalCount > 0
            ? (
                totals.completed /
                terminalCount
              ) * 100
            : null,

      minimumSuccessRate:
        measuredSuccessRates.length > 0
          ? Math.min(
              ...measuredSuccessRates
            )
          : null,

      maximumSuccessRate:
        measuredSuccessRates.length > 0
          ? Math.max(
              ...measuredSuccessRates
            )
          : null,

      averageDurationMs:
        overview?.averageDurationMs ??
        null,

      minimumDurationMs:
        measuredDurations.length > 0
          ? Math.min(
              ...measuredDurations
            )
          : null,

      maximumDurationMs:
        measuredDurations.length > 0
          ? Math.max(
              ...measuredDurations
            )
          : null,
    };

  }, [
    chartData,
    overview,
  ]);

  // ========================================
  // DATA AVAILABILITY
  // ========================================

  const hasChartData =
    chartData.length > 0 &&

    (
      view === "volume"

        ? true

        : view === "success_rate"

          ? chartData.some(
              (point) =>
                point.successRate !== null
            )

          : chartData.some(
              (point) =>
                point.averageDurationMs !== null
            )
    );

  // ========================================
  // CHART DESCRIPTIONS
  // ========================================

  const description =
    view === "volume"

      ? "Track workflow execution activity and outcomes."

      : view === "success_rate"

        ? "Monitor successful execution rates across reporting intervals."

        : "Analyze average workflow execution durations over time.";

  // ========================================
  // VOLUME CHART
  // ========================================

  const renderVolumeChart = () => (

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
          tick={AXIS_STYLE}
          axisLine={false}
          tickLine={false}
          allowDecimals={false}
          domain={[0, "auto"]}
          tickFormatter={
            (value: number) =>
              formatCompactNumber(value)
          }
          width={55}
        />

        <Tooltip
          content={
            <AnalyticsChartTooltip
              view="volume"
              timezone={timezone}
            />
          }
        />

        <Legend
          verticalAlign="bottom"
          iconType="circle"
          iconSize={8}
          wrapperStyle={{
            fontSize: 12,
            paddingTop: 18,
          }}
        />

        <Line
          type="linear"
          dataKey="total"
          name="Total"
          stroke={
            ANALYTICS_CHART_COLORS.primary
          }
          strokeWidth={2.5}
          dot={chartData.length <= 24}
          activeDot={{ r: 5 }}
          isAnimationActive={false}
        />

        <Line
          type="linear"
          dataKey="completed"
          name="Completed"
          stroke={
            ANALYTICS_CHART_COLORS.completed
          }
          strokeWidth={2}
          dot={chartData.length <= 24}
          activeDot={{ r: 5 }}
          isAnimationActive={false}
        />

        <Line
          type="linear"
          dataKey="failed"
          name="Failed"
          stroke={
            ANALYTICS_CHART_COLORS.failed
          }
          strokeWidth={2}
          dot={chartData.length <= 24}
          activeDot={{ r: 5 }}
          isAnimationActive={false}
        />

        <Line
          type="linear"
          dataKey="cancelled"
          name="Cancelled"
          stroke={
            ANALYTICS_CHART_COLORS.cancelled
          }
          strokeWidth={1.5}
          strokeDasharray="5 5"
          dot={chartData.length <= 24}
          isAnimationActive={false}
        />

        <Line
          type="linear"
          dataKey="running"
          name="Running"
          stroke={
            ANALYTICS_CHART_COLORS.running
          }
          strokeWidth={1.5}
          strokeDasharray="4 4"
          dot={false}
          isAnimationActive={false}
        />

        <Line
          type="linear"
          dataKey="pending"
          name="Pending"
          stroke={
            ANALYTICS_CHART_COLORS.pending
          }
          strokeWidth={1.5}
          strokeDasharray="4 4"
          dot={false}
          isAnimationActive={false}
        />

      </LineChart>

    </ResponsiveContainer>
  );

  // ========================================
  // SUCCESS RATE CHART
  // ========================================

  const renderSuccessRateChart = () => (

    <ResponsiveContainer
      width="100%"
      height={320}
    >

      <AreaChart
        data={chartData}
        margin={CHART_MARGIN}
      >

        <defs>

          <linearGradient
            id="executionSuccessGradient"
            x1="0"
            y1="0"
            x2="0"
            y2="1"
          >

            <stop
              offset="0%"
              stopColor={
                ANALYTICS_CHART_COLORS.completed
              }
              stopOpacity={0.25}
            />

            <stop
              offset="100%"
              stopColor={
                ANALYTICS_CHART_COLORS.completed
              }
              stopOpacity={0.01}
            />

          </linearGradient>

        </defs>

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
            (value: number) =>
              `${value}%`
          }
          width={55}
        />

        <Tooltip
          filterNull={false}
          content={
            <AnalyticsChartTooltip
              view="success_rate"
              timezone={timezone}
            />
          }
        />

        <Area
          type="linear"
          dataKey="successRate"
          name="Success Rate"
          stroke={
            ANALYTICS_CHART_COLORS.completed
          }
          fill="url(#executionSuccessGradient)"
          strokeWidth={2.5}
          connectNulls={false}
          dot={chartData.length <= 24}
          activeDot={{ r: 5 }}
          isAnimationActive={false}
        />

      </AreaChart>

    </ResponsiveContainer>
  );

  // ========================================
  // EXECUTION DURATION CHART
  // ========================================

  const renderDurationChart = () => (

    <ResponsiveContainer
      width="100%"
      height={320}
    >

      <AreaChart
        data={chartData}
        margin={CHART_MARGIN}
      >

        <defs>

          <linearGradient
            id="executionDurationGradient"
            x1="0"
            y1="0"
            x2="0"
            y2="1"
          >

            <stop
              offset="0%"
              stopColor={
                ANALYTICS_CHART_COLORS.duration
              }
              stopOpacity={0.25}
            />

            <stop
              offset="100%"
              stopColor={
                ANALYTICS_CHART_COLORS.duration
              }
              stopOpacity={0.01}
            />

          </linearGradient>

        </defs>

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
          tick={AXIS_STYLE}
          axisLine={false}
          tickLine={false}
          tickFormatter={
            (value: number) =>
              formatAnalyticsDuration(
                value
              )
          }
          width={80}
        />

        <Tooltip
          filterNull={false}
          content={
            <AnalyticsChartTooltip
              view="duration"
              timezone={timezone}
            />
          }
        />

        <Area
          type="linear"
          dataKey="averageDurationMs"
          name="Average Duration"
          stroke={
            ANALYTICS_CHART_COLORS.duration
          }
          fill="url(#executionDurationGradient)"
          strokeWidth={2.5}
          connectNulls={false}
          dot={chartData.length <= 24}
          activeDot={{ r: 5 }}
          isAnimationActive={false}
        />

      </AreaChart>

    </ResponsiveContainer>
  );

  // ========================================
  // MAIN RENDER
  // ========================================

  return (

    <section
      aria-busy={isLoading}
      className="
        min-w-0
        rounded-xl
        border
        border-zinc-800
        bg-zinc-900/60
        p-5
      "
    >

      {/* SECTION HEADER */}

      <div className="
        flex
        flex-wrap
        items-start
        justify-between
        gap-4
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

            <Activity size={19} />

          </div>

          <div>

            <h2 className="
              text-base
              font-semibold
              text-zinc-100
            ">

              Execution Trends

            </h2>

            <p className="
              mt-1
              text-xs
              leading-relaxed
              text-zinc-500
            ">

              {description}

            </p>

          </div>

        </div>

        {/* CHART VIEW SELECTOR */}

        <div className="
          flex
          flex-wrap
          items-center
          gap-1
          rounded-lg
          border
          border-zinc-800
          bg-zinc-950
          p-1
        ">

          {
            CHART_VIEWS.map((option) => {

              const Icon = option.icon;

              const selected =
                view === option.value;

              return (

                <button
                  key={option.value}
                  type="button"
                  aria-pressed={selected}
                  onClick={() =>
                    setView(option.value)
                  }
                  className={`
                    inline-flex
                    items-center
                    gap-1.5
                    rounded-md
                    px-3
                    py-2
                    text-xs
                    font-medium
                    transition-colors
                    ${
                      selected

                        ? "bg-violet-600 text-white"

                        : "text-zinc-400 hover:bg-zinc-800 hover:text-zinc-200"
                    }
                  `}
                >

                  <Icon size={14} />

                  {option.label}

                </button>

              );
            })
          }

        </div>

      </div>

      {/* CHART SUMMARY */}

      {
        !isLoading &&
        hasChartData && (

          <div className="
            my-5
            grid
            grid-cols-2
            gap-4
            rounded-xl
            border
            border-zinc-800
            bg-zinc-950/40
            p-4
            sm:grid-cols-3
          ">

            {
              view === "volume" && (

                <>

                  <ChartSummaryItem
                    label="Total Executions"
                    value={
                      formatAnalyticsNumber(
                        summary.total
                      )
                    }
                  />

                  <ChartSummaryItem
                    label="Completed"
                    value={
                      formatAnalyticsNumber(
                        summary.completed
                      )
                    }
                    color="text-emerald-400"
                  />

                  <ChartSummaryItem
                    label="Failed"
                    value={
                      formatAnalyticsNumber(
                        summary.failed
                      )
                    }
                    color="text-red-400"
                  />

                </>
              )
            }

            {
              view === "success_rate" && (

                <>

                  <ChartSummaryItem
                    label="Overall Success Rate"
                    value={
                      formatAnalyticsPercentage(
                        summary.successRate
                      )
                    }
                    color="text-emerald-400"
                  />

                  <ChartSummaryItem
                    label="Lowest Interval Rate"
                    value={
                      formatAnalyticsPercentage(
                        summary.minimumSuccessRate
                      )
                    }
                    color="text-amber-400"
                  />

                  <ChartSummaryItem
                    label="Highest Interval Rate"
                    value={
                      formatAnalyticsPercentage(
                        summary.maximumSuccessRate
                      )
                    }
                    color="text-emerald-400"
                  />

                </>
              )
            }

            {
              view === "duration" && (

                <>

                  <ChartSummaryItem
                    label="Overall Average"
                    value={
                      formatAnalyticsDuration(
                        summary.averageDurationMs
                      )
                    }
                    color="text-sky-400"
                  />

                  <ChartSummaryItem
                    label="Lowest Interval Average"
                    value={
                      formatAnalyticsDuration(
                        summary.minimumDurationMs
                      )
                    }
                    color="text-emerald-400"
                  />

                  <ChartSummaryItem
                    label="Highest Interval Average"
                    value={
                      formatAnalyticsDuration(
                        summary.maximumDurationMs
                      )
                    }
                    color="text-amber-400"
                  />

                </>
              )
            }

          </div>
        )
      }

      {/* CHART CONTAINER */}

      <div className="
        mt-5
        min-w-0
      ">

        {
          isLoading

            ? <ChartSkeleton />

            : !hasChartData

              ? (

                <EmptyChart

                  message={
                    view === "volume"

                      ? "Execute a workflow or select a different reporting period to view execution trends."

                      : view === "success_rate"

                        ? "No completed or failed executions are available to calculate success rates."

                        : "No measured execution durations are available for this reporting period."
                  }

                />

              )

              : view === "volume"

                ? renderVolumeChart()

                : view === "success_rate"

                  ? renderSuccessRateChart()

                  : renderDurationChart()
        }

      </div>

      {/* CHART FOOTER */}

      <div className="
        mt-4
        flex
        flex-wrap
        items-center
        justify-between
        gap-3
        border-t
        border-zinc-800
        pt-4
      ">

        <div className="
          flex
          items-center
          gap-2
          text-xs
          text-zinc-500
        ">

          <Info
            size={14}
            className="shrink-0"
          />

          <span>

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

        </div>

        <span className="
          text-xs
          text-zinc-500
        ">

          {
            formatAnalyticsNumber(
              chartData.length
            )
          }

          {" recorded intervals"}

        </span>

      </div>

      {
        !isLoading &&
        hasChartData && (

          <p className="
            mt-3
            text-xs
            leading-relaxed
            text-zinc-500
          ">

            Only recorded reporting intervals
            are displayed. Intervals without
            execution activity are omitted.
            Missing measurements are not
            treated as zero.

          </p>

        )
      }

    </section>
  );
}