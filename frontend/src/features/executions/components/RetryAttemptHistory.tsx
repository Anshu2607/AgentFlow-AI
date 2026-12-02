import {
  RefreshCw,
  CheckCircle2,
  XCircle,
  Clock,
  Loader2,
  Ban,
  AlertTriangle,
  ShieldAlert,
  Timer,
  Activity,
  Globe,
} from "lucide-react";

import {
  formatDateTime,
  formatDuration,
  useDateTimePreferences,
} from "../../../utils/dateTime.utils";

import type {
  DateTimePreferences,
} from "../../../utils/dateTime.utils";

import type {
  RetryAttempt,
  RetryErrorClassification,
  RetryErrorCategory,
  NodeRetrySummary,
} from "../../../types/retry.types";

// ==========================================
// COMPONENT PROPS
// ==========================================

interface RetryAttemptHistoryProps {
  attempts?: RetryAttempt[];
  summary?: NodeRetrySummary;
  errorDetails?: RetryErrorClassification;
}

// ==========================================
// ERROR CATEGORY LABELS
// ==========================================

const categoryLabels: Record<
  RetryErrorCategory,
  string
> = {
  network: "Network Failure",
  timeout: "Request Timeout",
  rate_limit: "Rate Limit",
  server_error: "Server Error",
  authentication: "Authentication Failure",
  authorization: "Authorization Failure",
  validation: "Validation Error",
  configuration: "Configuration Error",
  cancelled: "Cancelled",
  unknown: "Unknown Error",
};

// ==========================================
// STATUS DEFINITIONS
// ==========================================

const statusDefinitions = {
  running: {
    label: "Running",
    icon: Loader2,
    color: "text-blue-400",
    background: "bg-blue-500/10",
    border: "border-blue-500/20",
  },

  completed: {
    label: "Completed",
    icon: CheckCircle2,
    color: "text-emerald-400",
    background: "bg-emerald-500/10",
    border: "border-emerald-500/20",
  },

  failed: {
    label: "Failed",
    icon: XCircle,
    color: "text-red-400",
    background: "bg-red-500/10",
    border: "border-red-500/20",
  },

  cancelled: {
    label: "Cancelled",
    icon: Ban,
    color: "text-amber-400",
    background: "bg-amber-500/10",
    border: "border-amber-500/20",
  },
};

// ==========================================
// STRUCTURED ERROR DETAILS
// ==========================================

function ErrorDetails({
  error,
}: {
  error: RetryErrorClassification;
}) {
  return (
    <div className="space-y-3 rounded-lg border border-red-500/15 bg-red-500/5 p-3">

      <div className="flex items-start gap-2">

        <AlertTriangle
          size={15}
          className="mt-0.5 shrink-0 text-red-400"
        />

        <div className="min-w-0 flex-1">

          <p className="text-xs font-semibold text-red-300">

            {categoryLabels[error.category] ??
              "Execution Error"}

          </p>

          <p className="mt-1 break-words text-xs leading-relaxed text-zinc-400">

            {error.message}

          </p>

        </div>

      </div>

      <div className="grid grid-cols-2 gap-2">

        {/* ERROR CODE */}

        <div className="rounded-md bg-zinc-950/60 p-2">

          <p className="text-[10px] text-zinc-500">
            Error Code
          </p>

          <p className="mt-1 break-all font-mono text-[11px] text-zinc-300">
            {error.code}
          </p>

        </div>

        {/* RETRY ELIGIBILITY */}

        <div className="rounded-md bg-zinc-950/60 p-2">

          <p className="text-[10px] text-zinc-500">
            Retry Eligible
          </p>

          <p
            className={`mt-1 text-xs font-medium ${
              error.retryable
                ? "text-violet-400"
                : "text-zinc-400"
            }`}
          >

            {error.retryable ? "Yes" : "No"}

          </p>

        </div>

        {/* HTTP STATUS */}

        {error.statusCode !== undefined && (

          <div className="rounded-md bg-zinc-950/60 p-2">

            <p className="text-[10px] text-zinc-500">
              HTTP Status
            </p>

            <p className="mt-1 font-mono text-xs text-red-300">
              {error.statusCode}
            </p>

          </div>

        )}

        {/* PROVIDER RETRY DELAY */}

        {error.retryAfterMs !== undefined && (

          <div className="rounded-md bg-zinc-950/60 p-2">

            <p className="text-[10px] text-zinc-500">
              Provider Retry-After
            </p>

            <p className="mt-1 text-xs font-medium text-violet-300">

              {formatDuration(
                error.retryAfterMs
              )}

            </p>

          </div>

        )}

      </div>

      {/* UNCERTAIN DELIVERY WARNING */}

      {error.deliveryUncertain && (

        <div className="flex items-start gap-2 rounded-md border border-amber-500/15 bg-amber-500/5 p-2">

          <ShieldAlert
            size={14}
            className="mt-0.5 shrink-0 text-amber-400"
          />

          <p className="text-[11px] leading-relaxed text-amber-400">

            The operation may have reached its
            destination before the failure occurred.
            Repeating external actions may cause
            duplicate effects.

          </p>

        </div>

      )}

    </div>
  );
}

// ==========================================
// INDIVIDUAL RETRY ATTEMPT
// ==========================================

function AttemptCard({
  attempt,
  isLast,
  dateTimePreferences,
}: {
  attempt: RetryAttempt;
  isLast: boolean;
  dateTimePreferences: DateTimePreferences;
}) {
  const definition =
    statusDefinitions[attempt.status] ??
    statusDefinitions.failed;

  const Icon = definition.icon;

  const formatTimestamp = (
    timestamp?: string | null
  ): string => {
    return formatDateTime(
      timestamp,
      dateTimePreferences,
      {
        includeSeconds: true,
        includeTimezone: true,
      }
    );
  };

  return (
    <div className="relative flex gap-3">

      {/* TIMELINE MARKER */}

      <div className="relative flex w-9 shrink-0 flex-col items-center">

        {!isLast && (

          <div className="absolute bottom-0 top-9 w-px bg-zinc-800" />

        )}

        <div
          className={`relative z-10 flex h-9 w-9 items-center justify-center rounded-full border ${definition.border} ${definition.background}`}
        >

          <Icon
            size={17}
            className={`${definition.color} ${
              attempt.status === "running"
                ? "animate-spin"
                : ""
            }`}
          />

        </div>

      </div>

      {/* ATTEMPT CONTENT */}

      <div
        className={`min-w-0 flex-1 space-y-3 ${
          isLast ? "" : "pb-5"
        }`}
      >

        <div className="rounded-xl border border-zinc-800 bg-zinc-950/50 p-3">

          {/* ATTEMPT HEADER */}

          <div className="flex flex-wrap items-center justify-between gap-2">

            <div>

              <p className="text-sm font-semibold text-zinc-200">

                Attempt {attempt.attemptNumber}

              </p>

              <p className="mt-1 text-[11px] text-zinc-500">

                {attempt.attemptNumber === 1
                  ? "Initial execution"
                  : `Retry ${attempt.attemptNumber - 1}`}

              </p>

            </div>

            <span
              className={`rounded-md px-2 py-1 text-[10px] font-semibold ${definition.background} ${definition.color}`}
            >

              {definition.label}

            </span>

          </div>

          {/* EXECUTION DURATION */}

          <div className="mt-3 flex items-center gap-2 text-xs text-zinc-400">

            <Timer
              size={13}
              className="text-zinc-500"
            />

            <span>

              Duration:{" "}

              {formatDuration(
                attempt.durationMs
              )}

            </span>

          </div>

          {/* EXECUTION TIMESTAMPS */}

          <div className="mt-3 space-y-2 border-t border-zinc-800 pt-3">

            <div className="flex items-start justify-between gap-3">

              <span className="text-[11px] text-zinc-500">
                Started
              </span>

              <span className="text-right text-[11px] text-zinc-400">

                {formatTimestamp(
                  attempt.startedAt
                )}

              </span>

            </div>

            {attempt.completedAt && (

              <div className="flex items-start justify-between gap-3">

                <span className="text-[11px] text-zinc-500">
                  Finished
                </span>

                <span className="text-right text-[11px] text-zinc-400">

                  {formatTimestamp(
                    attempt.completedAt
                  )}

                </span>

              </div>

            )}

          </div>

          {/* STRUCTURED ERROR */}

          {attempt.error && (

            <div className="mt-3">

              <ErrorDetails
                error={attempt.error}
              />

            </div>

          )}

          {/* SUCCESSFUL ATTEMPT */}

          {attempt.status === "completed" && (

            <div className="mt-3 flex items-center gap-2 rounded-md bg-emerald-500/5 p-2">

              <CheckCircle2
                size={14}
                className="shrink-0 text-emerald-400"
              />

              <p className="text-xs text-emerald-400">

                {attempt.attemptNumber > 1
                  ? "Retry attempt completed successfully."
                  : "Initial attempt completed successfully."}

              </p>

            </div>

          )}

        </div>

        {/* WAITING TIME BEFORE RETRY */}

        {attempt.nextRetryDelayMs !== undefined &&
          attempt.status === "failed" && (

            <div className="flex items-center gap-2 rounded-lg border border-violet-500/15 bg-violet-500/5 p-3">

              <Clock
                size={15}
                className="shrink-0 text-violet-400"
              />

              <div>

                <p className="text-xs font-medium text-violet-300">

                  Retry Delay

                </p>

                <p className="mt-1 text-[11px] text-zinc-400">

                  Configured waiting time:{" "}

                  {formatDuration(
                    attempt.nextRetryDelayMs
                  )}

                </p>

              </div>

            </div>

          )}

      </div>

    </div>
  );
}

// ==========================================
// STATISTICS CARD
// ==========================================

function StatCard({
  label,
  value,
}: {
  label: string;
  value: string | number;
}) {
  return (
    <div className="min-w-0 rounded-lg border border-zinc-800 bg-zinc-950/50 p-3">

      <p className="text-[11px] text-zinc-500">
        {label}
      </p>

      <p className="mt-1.5 break-words text-lg font-semibold text-zinc-100">
        {value}
      </p>

    </div>
  );
}

// ==========================================
// MAIN RETRY ATTEMPT HISTORY
// ==========================================

export default function RetryAttemptHistory({
  attempts = [],
  summary,
  errorDetails,
}: RetryAttemptHistoryProps) {

  // Read the current account's date,
  // time and timezone preferences.

  const dateTimePreferences =
    useDateTimePreferences();

  // ========================================
  // ORDER ATTEMPTS
  // ========================================

  const orderedAttempts =
    [...attempts].sort(
      (first, second) =>
        first.attemptNumber -
        second.attemptNumber
    );

  // Older execution records may not
  // contain retry metadata.

  if (
    orderedAttempts.length === 0 &&
    !summary &&
    !errorDetails
  ) {
    return null;
  }

  // ========================================
  // RETRY STATISTICS
  // ========================================

  const totalAttempts =
    summary?.totalAttempts ??
    orderedAttempts.length;

  const retryCount =
    summary?.retryCount ??
    Math.max(0, totalAttempts - 1);

  const totalDuration =
    summary?.totalDurationMs;

  const lastAttempt =
    orderedAttempts[
      orderedAttempts.length - 1
    ];

  const exhausted =
    summary?.retriesExhausted === true;

  const cancelled =
    lastAttempt?.status === "cancelled" ||
    errorDetails?.category === "cancelled";

  const recovered =
    lastAttempt?.status === "completed" &&
    retryCount > 0 &&
    !exhausted &&
    !cancelled &&
    !errorDetails;

  // ========================================
  // RENDER RETRY HISTORY
  // ========================================

  return (
    <section className="space-y-5 rounded-xl border border-zinc-800 bg-zinc-900/50 p-4">

      {/* SECTION HEADING */}

      <div className="flex items-start gap-3">

        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-violet-500/10">

          <RefreshCw
            size={19}
            className="text-violet-400"
          />

        </div>

        <div className="min-w-0 flex-1">

          <h3 className="text-sm font-semibold text-zinc-100">

            Execution Attempt History

          </h3>

          <p className="mt-1 text-xs leading-relaxed text-zinc-500">

            Inspect execution attempts, temporary
            failures and retry behaviour.

          </p>

        </div>

        {summary && (

          <span
            className={`shrink-0 rounded-md px-2 py-1 text-[10px] font-medium ${
              summary.enabled
                ? "bg-violet-500/10 text-violet-400"
                : "bg-zinc-800 text-zinc-400"
            }`}
          >

            {summary.enabled
              ? "Retry Enabled"
              : "Retry Disabled"}

          </span>

        )}

      </div>

      {/* DATE AND TIME PREFERENCES */}

      <div className="flex flex-wrap items-center gap-2 rounded-lg border border-zinc-800 bg-zinc-950/40 p-3 text-[11px] text-zinc-500">

        <Globe
          size={14}
          className="shrink-0 text-violet-400"
        />

        <span>
          {dateTimePreferences.timezone}
        </span>

        <span>·</span>

        <span>
          {dateTimePreferences.dateFormat}
        </span>

        <span>·</span>

        <span>

          {dateTimePreferences.timeFormat === "12h"
            ? "12-hour clock"
            : "24-hour clock"}

        </span>

      </div>

      {/* RETRY STATISTICS */}

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">

        <StatCard
          label="Attempts"
          value={
            summary
              ? `${totalAttempts}/${summary.maxAttempts}`
              : totalAttempts
          }
        />

        <StatCard
          label="Retries"
          value={retryCount}
        />

        <StatCard
          label="Total Duration"
          value={formatDuration(
            totalDuration
          )}
        />

      </div>

      {/* SUCCESSFUL RECOVERY */}

      {recovered && (

        <div className="flex items-start gap-3 rounded-xl border border-emerald-500/20 bg-emerald-500/5 p-3">

          <CheckCircle2
            size={19}
            className="mt-0.5 shrink-0 text-emerald-400"
          />

          <div>

            <p className="text-xs font-semibold text-emerald-400">

              Successful Retry Attempt

            </p>

            <p className="mt-1 text-xs leading-relaxed text-zinc-400">

              The recorded final attempt completed
              successfully after{" "}

              {retryCount} additional{" "}

              {retryCount === 1
                ? "attempt"
                : "attempts"}.

            </p>

          </div>

        </div>

      )}

      {/* RETRY EXHAUSTION */}

      {exhausted && !recovered && (

        <div className="flex items-start gap-3 rounded-xl border border-red-500/20 bg-red-500/5 p-3">

          <XCircle
            size={19}
            className="mt-0.5 shrink-0 text-red-400"
          />

          <div>

            <p className="text-xs font-semibold text-red-400">

              Retry Attempts Exhausted

            </p>

            <p className="mt-1 text-xs leading-relaxed text-zinc-400">

              The operation remained unsuccessful
              after reaching the configured
              maximum number of attempts.

            </p>

          </div>

        </div>

      )}

      {/* EXECUTION CANCELLATION */}

      {cancelled && (

        <div className="flex items-start gap-3 rounded-xl border border-amber-500/20 bg-amber-500/5 p-3">

          <Ban
            size={18}
            className="mt-0.5 shrink-0 text-amber-400"
          />

          <div>

            <p className="text-xs font-semibold text-amber-400">

              Execution Cancelled

            </p>

            <p className="mt-1 text-xs leading-relaxed text-zinc-400">

              No further retry attempts should be
              started for this cancelled execution.

            </p>

          </div>

        </div>

      )}

      {/* OPERATION SAFETY */}

      {summary && (

        <div className="flex items-center justify-between gap-3 rounded-lg border border-zinc-800 bg-zinc-950/40 p-3">

          <span className="text-xs text-zinc-500">

            Operation Safety

          </span>

          <span className="text-xs font-medium capitalize text-zinc-300">

            {summary.safety.replaceAll(
              "_",
              " "
            )}

          </span>

        </div>

      )}

      {/* ATTEMPT TIMELINE */}

      {orderedAttempts.length > 0 && (

        <div className="space-y-3">

          <div className="flex items-center gap-2 border-t border-zinc-800 pt-4">

            <Activity
              size={15}
              className="text-violet-400"
            />

            <h4 className="text-xs font-semibold text-zinc-300">

              Attempt Timeline

            </h4>

          </div>

          <div className="pt-2">

            {orderedAttempts.map(
              (attempt, index) => (

                <AttemptCard
                  key={attempt.attemptNumber}
                  attempt={attempt}
                  dateTimePreferences={
                    dateTimePreferences
                  }
                  isLast={
                    index ===
                    orderedAttempts.length - 1
                  }
                />

              )
            )}

          </div>

        </div>

      )}

      {/* MISSING ATTEMPT INFORMATION */}

      {orderedAttempts.length === 0 &&
        summary && (

          <p className="rounded-lg bg-zinc-950/50 p-3 text-xs text-zinc-500">

            Individual attempt details are not
            available for this execution.

          </p>

        )}

      {/* FINAL STRUCTURED FAILURE */}

      {errorDetails && (

        <div className="space-y-3 border-t border-zinc-800 pt-4">

          <h4 className="text-xs font-semibold text-zinc-300">

            Final Failure Details

          </h4>

          <ErrorDetails
            error={errorDetails}
          />

        </div>

      )}

    </section>
  );
}