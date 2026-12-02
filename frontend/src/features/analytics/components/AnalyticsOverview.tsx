import {
  Activity,
  CheckCircle2,
  XCircle,
  Target,
  Timer,
  Clock,
  TrendingUp,
  TrendingDown,
  Minus,
  ArrowUpRight,
  Info,
} from "lucide-react";

import type {
  LucideIcon,
} from "lucide-react";

import type {
  ExecutionOverview,
  AnalyticsComparison,
  AnalyticsMetricComparison,
  AnalyticsDateRange,
} from "../../../types/analytics.types";

import {
  formatAnalyticsNumber,
  formatAnalyticsPercentage,
  formatAnalyticsDuration,
  formatAnalyticsDate,
  formatMetricComparison,
} from "../utils/analytics.utils";

// ==========================================
// TYPES
// ==========================================

interface AnalyticsOverviewProps {

  overview?: ExecutionOverview | null;

  comparison?: AnalyticsComparison | null;

  previousDateRange?: AnalyticsDateRange;

  isLoading?: boolean;
}

type MetricColor =
  | "violet"
  | "emerald"
  | "red"
  | "sky"
  | "blue"
  | "amber";

interface MetricCardProps {

  title: string;

  value: string;

  icon: LucideIcon;

  color: MetricColor;

  description: string;

  comparison?: AnalyticsMetricComparison;

  higherIsBetter?: boolean;

  usePercentagePoints?: boolean;

  neutralComparison?: boolean;

  footer?: string;
}

// ==========================================
// COLOR CONFIGURATION
// ==========================================

const METRIC_COLORS: Record<
  MetricColor,
  {
    icon: string;
    background: string;
    border: string;
    hoverBorder: string;
  }
> = {

  violet: {

    icon: "text-violet-400",

    background: "bg-violet-500/10",

    border: "border-violet-500/20",

    hoverBorder:
      "hover:border-violet-500/30",
  },

  emerald: {

    icon: "text-emerald-400",

    background: "bg-emerald-500/10",

    border: "border-emerald-500/20",

    hoverBorder:
      "hover:border-emerald-500/30",
  },

  red: {

    icon: "text-red-400",

    background: "bg-red-500/10",

    border: "border-red-500/20",

    hoverBorder:
      "hover:border-red-500/30",
  },

  sky: {

    icon: "text-sky-400",

    background: "bg-sky-500/10",

    border: "border-sky-500/20",

    hoverBorder:
      "hover:border-sky-500/30",
  },

  blue: {

    icon: "text-blue-400",

    background: "bg-blue-500/10",

    border: "border-blue-500/20",

    hoverBorder:
      "hover:border-blue-500/30",
  },

  amber: {

    icon: "text-amber-400",

    background: "bg-amber-500/10",

    border: "border-amber-500/20",

    hoverBorder:
      "hover:border-amber-500/30",
  },
};

// ==========================================
// COMPARISON COLORS
// ==========================================

const COMPARISON_COLORS = {

  positive: "text-emerald-400",

  negative: "text-red-400",

  neutral: "text-zinc-400",

} as const;

// ==========================================
// INDIVIDUAL METRIC CARD
// ==========================================

function MetricCard({

  title,

  value,

  icon: Icon,

  color,

  description,

  comparison,

  higherIsBetter = true,

  usePercentagePoints = false,

  neutralComparison = false,

  footer,

}: MetricCardProps) {

  const colors =
    METRIC_COLORS[color];

  const trend =
    formatMetricComparison(
      comparison,
      {
        higherIsBetter,

        usePercentagePoints,

        neutral:
          neutralComparison,
      }
    );

  const TrendIcon =
    trend.direction === "up"
      ? TrendingUp
      : trend.direction === "down"
        ? TrendingDown
        : Minus;

  return (

    <article
      className={`
        relative
        flex
        min-w-0
        flex-col
        overflow-hidden
        rounded-xl
        border
        border-zinc-800
        bg-zinc-900/60
        p-5
        transition-all
        duration-200
        ${colors.hoverBorder}
      `}
    >

      {/* CARD HEADER */}

      <div className="
        flex
        items-center
        justify-between
        gap-3
      ">

        <div
          className={`
            flex
            h-11
            w-11
            shrink-0
            items-center
            justify-center
            rounded-xl
            border
            ${colors.background}
            ${colors.border}
            ${colors.icon}
          `}
        >

          <Icon size={21} />

        </div>

        <span
          title={description}
          aria-label={description}
          tabIndex={0}
          className="
            cursor-help
            rounded
            text-zinc-600
            outline-none
            hover:text-zinc-300
            focus-visible:ring-2
            focus-visible:ring-violet-500
          "
        >

          <Info size={15} />

        </span>

      </div>

      {/* METRIC TITLE */}

      <p className="
        mt-4
        text-sm
        font-medium
        text-zinc-400
      ">

        {title}

      </p>

      {/* METRIC VALUE */}

      <div className="
        mt-2
        break-words
        text-3xl
        font-bold
        tracking-tight
        text-zinc-100
        tabular-nums
      ">

        {value}

      </div>

      {/* COMPARISON */}

      <div className="
        mt-auto
        border-t
        border-zinc-800/80
        pt-3
      "
        style={{
          marginTop: "16px",
        }}
      >

        {
          comparison !== undefined
            ? (

              <div className="
                flex
                flex-wrap
                items-center
                gap-x-2
                gap-y-1
              ">

                <span
                  className={`
                    inline-flex
                    items-center
                    gap-1
                    text-xs
                    font-semibold
                    ${COMPARISON_COLORS[
                      trend.tone
                    ]}
                  `}
                >

                  {
                    trend.direction !==
                      "unavailable" && (

                      <TrendIcon size={14} />

                    )
                  }

                  {trend.label}

                </span>

                {
                  trend.direction !==
                    "unavailable" && (

                    <span className="
                      text-xs
                      text-zinc-500
                    ">

                      vs previous period

                    </span>

                  )
                }

              </div>

            )
            : (

              <div className="
                flex
                items-center
                gap-2
                text-xs
                text-zinc-500
              ">

                <Clock size={13} />

                {
                  footer ??
                  "No comparison available"
                }

              </div>

            )
        }

      </div>

    </article>
  );
}

// ==========================================
// LOADING SKELETON
// ==========================================

function MetricCardSkeleton() {

  return (

    <div
      aria-hidden="true"
      className="
        animate-pulse
        rounded-xl
        border
        border-zinc-800
        bg-zinc-900/60
        p-5
      "
    >

      <div className="
        flex
        items-center
        justify-between
      ">

        <div className="
          h-11
          w-11
          rounded-xl
          bg-zinc-800
        " />

        <div className="
          h-4
          w-4
          rounded-full
          bg-zinc-800
        " />

      </div>

      <div className="
        mt-5
        h-4
        w-28
        rounded
        bg-zinc-800
      " />

      <div className="
        mt-3
        h-9
        w-24
        rounded
        bg-zinc-800
      " />

      <div className="
        mt-5
        border-t
        border-zinc-800
        pt-3
      ">

        <div className="
          h-3
          w-32
          rounded
          bg-zinc-800
        " />

      </div>

    </div>
  );
}

// ==========================================
// EXECUTION SUMMARY STRIP
// ==========================================

interface ExecutionSummaryProps {

  overview: ExecutionOverview;
}

function ExecutionSummary({

  overview,

}: ExecutionSummaryProps) {

  const items = [

    {
      label: "Running",

      value:
        overview.runningExecutions,

      dot: "bg-blue-400",

      text: "text-blue-400",
    },

    {
      label: "Pending",

      value:
        overview.pendingExecutions,

      dot: "bg-amber-400",

      text: "text-amber-400",
    },

    {
      label: "Cancelled",

      value:
        overview.cancelledExecutions,

      dot: "bg-zinc-500",

      text: "text-zinc-400",
    },

    {
      label: "Fastest Execution",

      value:
        formatAnalyticsDuration(
          overview.minimumDurationMs
        ),

      dot: "bg-emerald-400",

      text: "text-emerald-400",
    },

    {
      label: "Slowest Execution",

      value:
        formatAnalyticsDuration(
          overview.maximumDurationMs
        ),

      dot: "bg-orange-400",

      text: "text-orange-400",
    },
  ];

  return (

    <div className="
      grid
      grid-cols-2
      gap-4
      rounded-xl
      border
      border-zinc-800
      bg-zinc-900/40
      p-4
      sm:grid-cols-3
      xl:grid-cols-5
    ">

      {
        items.map((item) => (

          <div
            key={item.label}
            className="
              flex
              min-w-0
              items-center
              gap-3
            "
          >

            <div
              className={`
                h-2
                w-2
                shrink-0
                rounded-full
                ${item.dot}
              `}
            />

            <div className="min-w-0">

              <p className="
                text-xs
                text-zinc-500
              ">

                {item.label}

              </p>

              <p
                className={`
                  mt-1
                  break-words
                  text-sm
                  font-semibold
                  tabular-nums
                  ${item.text}
                `}
              >

                {
                  typeof item.value === "number"

                    ? formatAnalyticsNumber(
                        item.value
                      )

                    : item.value
                }

              </p>

            </div>

          </div>

        ))
      }

    </div>
  );
}

// ==========================================
// MAIN ANALYTICS OVERVIEW
// ==========================================

export default function AnalyticsOverview({

  overview,

  comparison,

  previousDateRange,

  isLoading = false,

}: AnalyticsOverviewProps) {

  // ========================================
  // LOADING STATE
  // ========================================

  if (isLoading) {

    return (

      <section
        aria-busy="true"
        aria-label="Loading analytics overview"
        className="space-y-4"
      >

        <div className="
          h-5
          w-48
          animate-pulse
          rounded
          bg-zinc-800
        " />

        <div className="
          grid
          grid-cols-1
          gap-4
          sm:grid-cols-2
          xl:grid-cols-3
          2xl:grid-cols-6
        ">

          {
            Array.from(
              { length: 6 },
              (_, index) => (

                <MetricCardSkeleton
                  key={index}
                />

              )
            )
          }

        </div>

      </section>
    );
  }

  // ========================================
  // NO LOADED DATA
  // ========================================

  if (!overview) {

    return (

      <section className="
        rounded-xl
        border
        border-zinc-800
        bg-zinc-900/40
        p-8
        text-center
      ">

        <Activity
          size={30}
          className="
            mx-auto
            text-zinc-600
          "
        />

        <h3 className="
          mt-3
          text-sm
          font-semibold
          text-zinc-300
        ">

          Analytics unavailable

        </h3>

        <p className="
          mt-2
          text-xs
          text-zinc-500
        ">

          Load analytics to view your
          workflow performance metrics.

        </p>

      </section>
    );
  }

  // ========================================
  // ACTIVE EXECUTIONS
  // ========================================

  const activeExecutions =

    overview.runningExecutions +

    overview.pendingExecutions;

  // ========================================
  // METRIC CONFIGURATION
  // ========================================

  const metrics: MetricCardProps[] = [

    // TOTAL EXECUTIONS

    {
      title:
        "Total Executions",

      value:
        formatAnalyticsNumber(
          overview.totalExecutions
        ),

      icon: Activity,

      color: "violet",

      description:
        "Total workflow executions created within the selected reporting period.",

      neutralComparison: true,

      ...(comparison?.totalExecutions
        ? {
            comparison:
              comparison.totalExecutions,
          }
        : {}),
    },

    // SUCCESSFUL EXECUTIONS

    {
      title:
        "Successful Executions",

      value:
        formatAnalyticsNumber(
          overview.completedExecutions
        ),

      icon: CheckCircle2,

      color: "emerald",

      description:
        "Workflow executions that completed successfully.",

      neutralComparison: true,

      ...(comparison?.completedExecutions
        ? {
            comparison:
              comparison.completedExecutions,
          }
        : {}),
    },

    // FAILED EXECUTIONS

    {
      title:
        "Failed Executions",

      value:
        formatAnalyticsNumber(
          overview.failedExecutions
        ),

      icon: XCircle,

      color: "red",

      description:
        "Workflow executions with a final failed status.",

      neutralComparison: true,

      ...(comparison?.failedExecutions
        ? {
            comparison:
              comparison.failedExecutions,
          }
        : {}),
    },

    // SUCCESS RATE

    {
      title:
        "Success Rate",

      value:
        formatAnalyticsPercentage(
          overview.successRate
        ),

      icon: Target,

      color: "emerald",

      description:
        "Completed executions divided by completed and failed executions. Pending, running and cancelled executions are excluded.",

      higherIsBetter: true,

      usePercentagePoints: true,

      ...(comparison?.successRate
        ? {
            comparison:
              comparison.successRate,
          }
        : {}),
    },

    // AVERAGE DURATION

    {
      title:
        "Average Duration",

      value:
        formatAnalyticsDuration(
          overview.averageDurationMs
        ),

      icon: Timer,

      color: "sky",

      description:
        "Average recorded duration of terminal workflow executions.",

      higherIsBetter: false,

      ...(comparison?.averageDurationMs
        ? {
            comparison:
              comparison.averageDurationMs,
          }
        : {}),
    },

    // ACTIVE EXECUTIONS

    {
      title:
        "Active Executions",

      value:
        formatAnalyticsNumber(
          activeExecutions
        ),

      icon: Clock,

      color: "blue",

      description:
        "Running and pending workflow executions created within the selected reporting period.",

      footer:
        `${formatAnalyticsNumber(
          overview.runningExecutions
        )} running · ${formatAnalyticsNumber(
          overview.pendingExecutions
        )} pending`,
    },
  ];

  // ========================================
  // RENDER
  // ========================================

  return (

    <section className="space-y-4">

      {/* SECTION HEADER */}

      <div className="
        flex
        flex-wrap
        items-center
        justify-between
        gap-3
      ">

        <div>

          <div className="
            flex
            items-center
            gap-2
          ">

            <ArrowUpRight
              size={18}
              className="text-violet-400"
            />

            <h2 className="
              text-base
              font-semibold
              text-zinc-100
            ">

              Performance Overview

            </h2>

          </div>

          <p className="
            mt-1
            text-xs
            text-zinc-500
          ">

            Key workflow execution metrics
            for the selected reporting period.

          </p>

        </div>

        {
          previousDateRange && (

            <div className="
              rounded-lg
              border
              border-zinc-800
              bg-zinc-900/50
              px-3
              py-2
              text-xs
              text-zinc-500
            ">

              <span className="
                font-medium
                text-zinc-400
              ">

                Compared with:

              </span>

              <span className="ml-2">

                {
                  formatAnalyticsDate(
                    previousDateRange.startDate,
                    previousDateRange.timezone
                  )
                }

                {" — "}

                {
                  formatAnalyticsDate(
                    previousDateRange.endDate,
                    previousDateRange.timezone
                  )
                }

              </span>

            </div>

          )
        }

      </div>

      {/* EMPTY REPORTING PERIOD */}

      {
        overview.totalExecutions === 0 && (

          <div className="
            flex
            items-start
            gap-3
            rounded-lg
            border
            border-zinc-800
            bg-zinc-900/40
            p-4
          ">

            <Info
              size={17}
              className="
                mt-0.5
                shrink-0
                text-zinc-400
              "
            />

            <div>

              <p className="
                text-sm
                font-medium
                text-zinc-300
              ">

                No executions in this period

              </p>

              <p className="
                mt-1
                text-xs
                leading-relaxed
                text-zinc-500
              ">

                Select a different reporting
                period or execute a workflow
                to generate analytics.

              </p>

            </div>

          </div>

        )
      }

      {/* KPI GRID */}

      <div className="
        grid
        grid-cols-1
        gap-4
        sm:grid-cols-2
        xl:grid-cols-3
        2xl:grid-cols-6
      ">

        {
          metrics.map((metric) => (

            <MetricCard

              key={metric.title}

              {...metric}

            />

          ))
        }

      </div>

      {/* ADDITIONAL STATISTICS */}

      <ExecutionSummary
        overview={overview}
      />

    </section>
  );
}