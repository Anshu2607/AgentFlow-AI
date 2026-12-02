import {
  useMemo,
  useState,
} from "react";

import {
  PieChart as PieChartIcon,
  Zap,
  Info,
} from "lucide-react";

import type {
  LucideIcon,
} from "lucide-react";

import {
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Tooltip,
} from "recharts";

import type {
  ExecutionStatusDistribution,
  ExecutionTriggerDistribution,
} from "../../../types/analytics.types";

import {
  EXECUTION_STATUS_COLORS,
  EXECUTION_STATUS_LABELS,
  EXECUTION_TRIGGER_COLORS,
  EXECUTION_TRIGGER_LABELS,
  formatAnalyticsNumber,
  formatCompactNumber,
  formatAnalyticsPercentage,
} from "../utils/analytics.utils";

// ==========================================
// COMPONENT TYPES
// ==========================================

interface AnalyticsDistributionProps {

  statusDistribution: ExecutionStatusDistribution[];

  triggerDistribution: ExecutionTriggerDistribution[];

  isLoading?: boolean;
}

interface DistributionItem {

  id: string;

  name: string;

  count: number;

  percentage: number;

  color: string;
}

interface DistributionCardProps {

  title: string;

  description: string;

  icon: LucideIcon;

  items: DistributionItem[];

  emptyMessage: string;

  footer: string;

  isLoading?: boolean;
}

interface DistributionTooltipEntry {

  payload?: DistributionItem;
}

interface DistributionTooltipProps {

  active?: boolean;

  payload?: ReadonlyArray<
    DistributionTooltipEntry
  >;
}

// ==========================================
// STATUS DISTRIBUTION DATA
// ==========================================

const prepareStatusDistribution = (
  distribution: ExecutionStatusDistribution[]
): DistributionItem[] => {

  return distribution.map(
    (item) => ({

      id: item.status,

      name:
        EXECUTION_STATUS_LABELS[
          item.status
        ] ?? item.status,

      count:
        item.count,

      percentage:
        item.percentage,

      color:
        EXECUTION_STATUS_COLORS[
          item.status
        ] ?? "#71717a",
    })
  );
};

// ==========================================
// TRIGGER DISTRIBUTION DATA
// ==========================================

const prepareTriggerDistribution = (
  distribution: ExecutionTriggerDistribution[]
): DistributionItem[] => {

  return distribution.map(
    (item) => ({

      id: item.trigger,

      name:
        EXECUTION_TRIGGER_LABELS[
          item.trigger
        ] ?? item.trigger,

      count:
        item.count,

      percentage:
        item.percentage,

      color:
        EXECUTION_TRIGGER_COLORS[
          item.trigger
        ] ?? "#71717a",
    })
  );
};

// ==========================================
// CUSTOM DONUT TOOLTIP
// ==========================================

function DistributionTooltip({

  active,

  payload,

}: DistributionTooltipProps) {

  const item =
    payload?.[0]?.payload;

  if (!active || !item) {
    return null;
  }

  return (

    <div className="
      min-w-40
      rounded-xl
      border
      border-zinc-700
      bg-zinc-950
      p-3
      shadow-xl
    ">

      <div className="
        flex
        items-center
        gap-2
      ">

        <span
          className="
            h-2.5
            w-2.5
            shrink-0
            rounded-full
          "
          style={{
            backgroundColor:
              item.color,
          }}
        />

        <p className="
          text-xs
          font-semibold
          text-zinc-200
        ">

          {item.name}

        </p>

      </div>

      <div className="
        mt-3
        space-y-2
        border-t
        border-zinc-800
        pt-3
      ">

        <div className="
          flex
          items-center
          justify-between
          gap-5
          text-xs
        ">

          <span className="text-zinc-500">

            Executions

          </span>

          <span className="
            font-semibold
            tabular-nums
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
          flex
          items-center
          justify-between
          gap-5
          text-xs
        ">

          <span className="text-zinc-500">

            Percentage

          </span>

          <span className="
            font-semibold
            tabular-nums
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
// LOADING SKELETON
// ==========================================

function DistributionSkeleton() {

  return (

    <div
      aria-hidden="true"
      className="animate-pulse"
    >

      <div className="
        flex
        h-64
        items-center
        justify-center
      ">

        <div className="
          h-44
          w-44
          rounded-full
          border-[25px]
          border-zinc-800
        " />

      </div>

      <div className="space-y-4">

        {
          Array.from(
            { length: 4 },
            (_, index) => (

              <div
                key={index}
                className="
                  flex
                  items-center
                  justify-between
                  gap-3
                "
              >

                <div className="
                  h-3
                  w-24
                  rounded
                  bg-zinc-800
                " />

                <div className="
                  h-3
                  w-12
                  rounded
                  bg-zinc-800
                " />

              </div>
            )
          )
        }

      </div>

    </div>
  );
}

// ==========================================
// EMPTY DISTRIBUTION
// ==========================================

function EmptyDistribution({

  message,

}: {

  message: string;

}) {

  return (

    <div className="
      flex
      min-h-64
      flex-col
      items-center
      justify-center
      rounded-xl
      border
      border-dashed
      border-zinc-800
      bg-zinc-950/20
      px-5
      text-center
    ">

      <PieChartIcon
        size={38}
        className="text-zinc-700"
      />

      <h3 className="
        mt-4
        text-sm
        font-semibold
        text-zinc-300
      ">

        No distribution data

      </h3>

      <p className="
        mt-2
        max-w-xs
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
// DISTRIBUTION LEGEND
// ==========================================

interface DistributionLegendProps {

  items: DistributionItem[];

  activeId: string | null;

  onActiveChange: (
    id: string | null
  ) => void;
}

function DistributionLegend({

  items,

  activeId,

  onActiveChange,

}: DistributionLegendProps) {

  return (

    <div className="space-y-3">

      {
        items.map((item) => {

          const isActive =
            activeId === item.id;

          const percentage =
            Number.isFinite(
              item.percentage
            )
              ? Math.min(
                  100,
                  Math.max(
                    0,
                    item.percentage
                  )
                )
              : 0;

          return (

            <div
              key={item.id}
              tabIndex={0}
              aria-label={
                `${item.name}: ${
                  formatAnalyticsNumber(
                    item.count
                  )
                } executions, ${
                  formatAnalyticsPercentage(
                    item.percentage
                  )
                }`
              }
              onMouseEnter={() =>
                onActiveChange(
                  item.id
                )
              }
              onMouseLeave={() =>
                onActiveChange(null)
              }
              onFocus={() =>
                onActiveChange(
                  item.id
                )
              }
              onBlur={() =>
                onActiveChange(null)
              }
              className={`
                rounded-lg
                px-3
                py-2
                outline-none
                transition-colors
                focus-visible:ring-2
                focus-visible:ring-violet-500
                ${
                  isActive
                    ? "bg-zinc-800/60"
                    : "bg-transparent"
                }
              `}
            >

              <div className="
                flex
                items-center
                justify-between
                gap-3
              ">

                <div className="
                  flex
                  min-w-0
                  items-center
                  gap-2
                ">

                  <span
                    className="
                      h-2.5
                      w-2.5
                      shrink-0
                      rounded-full
                    "
                    style={{
                      backgroundColor:
                        item.color,
                    }}
                  />

                  <span className="
                    truncate
                    text-xs
                    font-medium
                    text-zinc-300
                  ">

                    {item.name}

                  </span>

                </div>

                <div className="
                  flex
                  shrink-0
                  items-center
                  gap-3
                ">

                  <span className="
                    text-xs
                    font-semibold
                    tabular-nums
                    text-zinc-100
                  ">

                    {
                      formatAnalyticsNumber(
                        item.count
                      )
                    }

                  </span>

                  <span className="
                    w-14
                    text-right
                    text-xs
                    tabular-nums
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

              {/* PERCENTAGE BAR */}

              <div className="
                mt-2.5
                h-1.5
                overflow-hidden
                rounded-full
                bg-zinc-800
              ">

                <div
                  className="
                    h-full
                    rounded-full
                    transition-all
                    duration-200
                  "
                  style={{
                    width:
                      `${percentage}%`,

                    backgroundColor:
                      item.color,
                  }}
                />

              </div>

            </div>

          );
        })
      }

    </div>
  );
}

// ==========================================
// REUSABLE DISTRIBUTION CARD
// ==========================================

function DistributionCard({

  title,

  description,

  icon: Icon,

  items,

  emptyMessage,

  footer,

  isLoading = false,

}: DistributionCardProps) {

  // ========================================
  // STATE
  // ========================================

  const [activeId, setActiveId] =
    useState<string | null>(null);

  // ========================================
  // CHART DATA
  // ========================================

  const chartData = useMemo(

    () => items.filter(
      (item) => item.count > 0
    ),

    [items]
  );

  const total = useMemo(

    () => items.reduce(
      (sum, item) =>
        sum + item.count,

      0
    ),

    [items]
  );

  const activeItem =
    activeId !== null

      ? items.find(
          (item) =>
            item.id === activeId
        )

      : undefined;

  const hasData =
    total > 0 &&
    chartData.length > 0;

  // ========================================
  // CENTER LABEL
  // ========================================

  const centerValue =
    activeItem
      ? activeItem.count
      : total;

  const centerLabel =
    activeItem
      ? activeItem.name
      : "Total Executions";

  // ========================================
  // RENDER
  // ========================================

  return (

    <article
      aria-busy={isLoading}
      className="
        flex
        min-w-0
        flex-col
        rounded-xl
        border
        border-zinc-800
        bg-zinc-900/60
        p-5
      "
    >

      {/* CARD HEADER */}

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

          <Icon size={19} />

        </div>

        <div className="min-w-0">

          <h2 className="
            text-base
            font-semibold
            text-zinc-100
          ">

            {title}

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

      {/* CHART CONTENT */}

      <div className="mt-5">

        {
          isLoading

            ? <DistributionSkeleton />

            : !hasData

              ? (

                <EmptyDistribution
                  message={emptyMessage}
                />

              )

              : (

                <>

                  {/* DONUT CHART */}

                  <div className="
                    relative
                    h-64
                    min-w-0
                  ">

                    <ResponsiveContainer
                      width="100%"
                      height="100%"
                    >

                      <PieChart>

                        <Pie

                          data={chartData}

                          dataKey="count"

                          nameKey="name"

                          cx="50%"

                          cy="50%"

                          innerRadius="57%"

                          outerRadius="80%"

                          paddingAngle={
                            chartData.length > 1
                              ? 2
                              : 0
                          }

                          startAngle={90}

                          endAngle={-270}

                          stroke="none"

                          isAnimationActive={false}

                          onMouseEnter={(
                            _entry,
                            index
                          ) => {

                            setActiveId(
                              chartData[index]?.id ??
                              null
                            );
                          }}

                          onMouseLeave={() =>
                            setActiveId(null)
                          }

                        >

                          {
                            chartData.map(
                              (item) => (

                                <Cell
                                  key={item.id}

                                  fill={item.color}

                                  opacity={
                                    activeId === null ||
                                    activeId === item.id
                                      ? 1
                                      : 0.3
                                  }

                                  style={{
                                    transition:
                                      "opacity 150ms ease",
                                  }}
                                />

                              )
                            )
                          }

                        </Pie>

                        <Tooltip

                          content={
                            <DistributionTooltip />
                          }

                        />

                      </PieChart>

                    </ResponsiveContainer>

                    {/* DONUT CENTER LABEL */}

                    <div className="
                      pointer-events-none
                      absolute
                      inset-0
                      flex
                      items-center
                      justify-center
                    ">

                      <div className="
                        max-w-32
                        text-center
                      ">

                        <p
                          title={
                            formatAnalyticsNumber(
                              centerValue
                            )
                          }
                          className="
                            text-3xl
                            font-bold
                            tracking-tight
                            tabular-nums
                            text-zinc-100
                          "
                        >

                          {
                            centerValue >= 100000

                              ? formatCompactNumber(
                                  centerValue
                                )

                              : formatAnalyticsNumber(
                                  centerValue
                                )
                          }

                        </p>

                        <p className="
                          mt-1
                          text-xs
                          text-zinc-500
                        ">

                          {centerLabel}

                        </p>

                        {
                          activeItem && (

                            <p
                              className="
                                mt-1
                                text-xs
                                font-semibold
                                tabular-nums
                              "
                              style={{
                                color:
                                  activeItem.color,
                              }}
                            >

                              {
                                formatAnalyticsPercentage(
                                  activeItem.percentage
                                )
                              }

                            </p>

                          )
                        }

                      </div>

                    </div>

                  </div>

                  {/* INTERACTIVE LEGEND */}

                  <DistributionLegend

                    items={items}

                    activeId={activeId}

                    onActiveChange={setActiveId}

                  />

                </>
              )
        }

      </div>

      {/* CARD FOOTER */}

      <div className="
        mt-auto
        pt-5
      ">

        <div className="
          flex
          items-start
          gap-2
          border-t
          border-zinc-800
          pt-4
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

            {footer}

          </span>

        </div>

      </div>

    </article>
  );
}

// ==========================================
// MAIN ANALYTICS DISTRIBUTION COMPONENT
// ==========================================

export default function AnalyticsDistribution({

  statusDistribution,

  triggerDistribution,

  isLoading = false,

}: AnalyticsDistributionProps) {

  // ========================================
  // PREPARE STATUS DATA
  // ========================================

  const statusItems = useMemo(

    () => prepareStatusDistribution(
      statusDistribution
    ),

    [statusDistribution]
  );

  // ========================================
  // PREPARE TRIGGER DATA
  // ========================================

  const triggerItems = useMemo(

    () => prepareTriggerDistribution(
      triggerDistribution
    ),

    [triggerDistribution]
  );

  // ========================================
  // RENDER DISTRIBUTION CARDS
  // ========================================

  return (

    <section
      aria-label="Execution distribution"
      className="
        grid
        min-w-0
        grid-cols-1
        gap-4
        xl:grid-cols-2
      "
    >

      {/* EXECUTION STATUS */}

      <DistributionCard

        title="Execution Status"

        description="
          Breakdown of workflow execution
          statuses within the reporting period.
        "

        icon={PieChartIcon}

        items={statusItems}

        isLoading={isLoading}

        emptyMessage="
          No workflow executions were recorded
          during the selected reporting period.
        "

        footer="
          Statuses reflect the latest recorded
          state of executions created within
          the selected date range.
        "

      />

      {/* EXECUTION TRIGGERS */}

      <DistributionCard

        title="Trigger Distribution"

        description="
          Understand how your workflows
          are initiated.
        "

        icon={Zap}

        items={triggerItems}

        isLoading={isLoading}

        emptyMessage="
          Execute a workflow manually or
          through a schedule or webhook
          to generate trigger statistics.
        "

        footer="
          Trigger distribution includes manual,
          scheduled and webhook executions.
        "

      />

    </section>
  );
}