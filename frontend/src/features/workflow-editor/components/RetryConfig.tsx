import {
  RefreshCw,
  ShieldCheck,
  ShieldAlert,
  Clock,
  AlertTriangle,
  Info,
  RotateCcw,
  CheckCircle2,
} from "lucide-react";

import type {
  RetryPolicy,
  RetryStrategy,
  ConfigurableRetryCategory,
} from "../../../types/retry.types";

import {
  RETRY_LIMITS,
  RETRY_CATEGORY_DEFINITIONS,
  createDefaultRetryPolicy,
  getRetrySafetyInformation,
  validateRetryPolicy,
  calculateRetryDelayPreview,
  calculateTotalRetryDelay,
  estimateHttpRetryBudget,
  formatRetryDuration,
} from "../utils/retry-policy";

// ==========================================
// COMPONENT PROPS
// ==========================================

interface RetryConfigProps {
  nodeType: string;

  config: Record<string, unknown>;

  value?: RetryPolicy;

  onChange: (policy: RetryPolicy) => void;

  disabled?: boolean;
}

// ==========================================
// SHARED STYLES
// ==========================================

const inputClass =
  "w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2.5 text-sm text-slate-100 outline-none transition focus:border-violet-500 focus:ring-1 focus:ring-violet-500 disabled:cursor-not-allowed disabled:opacity-50";

const labelClass =
  "mb-2 block text-sm font-medium text-slate-300";

const descriptionClass =
  "mt-1.5 text-xs leading-relaxed text-slate-500";

// ==========================================
// RETRY CONFIGURATION COMPONENT
// ==========================================

export default function RetryConfig({
  nodeType,
  config,
  value,
  onChange,
  disabled = false,
}: RetryConfigProps) {

  const policy =
    value ?? createDefaultRetryPolicy();

  // ========================================
  // OPERATION SAFETY
  // ========================================

  const safety =
    getRetrySafetyInformation(
      nodeType,
      config
    );

  const isEnabled =
    policy.enabled && safety.supported;

  const validation =
    validateRetryPolicy(
      policy,
      nodeType,
      config
    );

  // ========================================
  // DELAY AND TIMEOUT ESTIMATES
  // ========================================

  const delayPreview =
    isEnabled && validation.valid
      ? calculateRetryDelayPreview(policy)
      : [];

  const totalDelay =
    isEnabled && validation.valid
      ? calculateTotalRetryDelay(policy)
      : {
          minimumMs: 0,
          maximumMs: 0,
        };

  const isHttpNode =
    nodeType === "http_request";

  const requestTimeoutMs =
    typeof config.timeoutMs === "number"
      ? config.timeoutMs
      : 10000;

  const estimatedHttpBudget =
    isHttpNode &&
    isEnabled &&
    validation.valid
      ? estimateHttpRetryBudget(
          policy,
          requestTimeoutMs
        )
      : undefined;

  const exceedsWorkflowBudget =
    estimatedHttpBudget !== undefined &&
    estimatedHttpBudget >
      RETRY_LIMITS.WORKFLOW_TIMEOUT_MS;

  // ========================================
  // UPDATE RETRY POLICY
  // ========================================

  const updatePolicy = (
    changes: Partial<RetryPolicy>
  ) => {
    if (disabled) {
      return;
    }

    onChange({
      ...policy,
      ...changes,
    });
  };

  // ========================================
  // ENABLE OR DISABLE RETRIES
  // ========================================

  const toggleRetries = (
    enabled: boolean
  ) => {
    if (disabled) {
      return;
    }

    if (!enabled) {
      updatePolicy({
        enabled: false,
      });

      return;
    }

    if (!safety.supported) {
      return;
    }

    const defaults =
      createDefaultRetryPolicy();

    updatePolicy({
      enabled: true,

      maxAttempts:
        policy.maxAttempts >= 2
          ? policy.maxAttempts
          : defaults.maxAttempts,

      retryableCategories:
        policy.retryableCategories.length > 0
          ? [...policy.retryableCategories]
          : [...defaults.retryableCategories],
    });
  };

  // ========================================
  // CHANGE RETRY STRATEGY
  // ========================================

  const changeStrategy = (
    strategy: RetryStrategy
  ) => {
    updatePolicy({
      strategy,
    });
  };

  // ========================================
  // TOGGLE ERROR CATEGORY
  // ========================================

  const toggleCategory = (
    category: ConfigurableRetryCategory
  ) => {
    const selected =
      policy.retryableCategories.includes(
        category
      );

    const categories = selected

      ? policy.retryableCategories.filter(
          (item) => item !== category
        )

      : [
          ...policy.retryableCategories,
          category,
        ];

    updatePolicy({
      retryableCategories: categories,
    });
  };

  // ========================================
  // RESET RETRY CONFIGURATION
  // ========================================

  const resetPolicy = () => {
    if (disabled) {
      return;
    }

    onChange(
      createDefaultRetryPolicy()
    );
  };

  // ========================================
  // COMPONENT UI
  // ========================================

  return (
    <section
      className="space-y-5 rounded-xl border border-slate-800 bg-slate-900/60 p-4"
      aria-label="Retry configuration"
    >

      {/* ===================================
          SECTION HEADER
      ==================================== */}

      <div className="flex items-start gap-3">

        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-violet-500/10">

          <RefreshCw
            className="h-5 w-5 text-violet-400"
          />

        </div>

        <div className="min-w-0 flex-1">

          <h3 className="text-sm font-semibold text-slate-100">
            Retry Configuration
          </h3>

          <p className="mt-1 text-xs leading-relaxed text-slate-400">
            Automatically recover from temporary
            execution failures.
          </p>

        </div>

        <button
          type="button"
          onClick={resetPolicy}
          disabled={disabled}
          title="Reset retry configuration"
          aria-label="Reset retry configuration"
          className="rounded-lg p-2 text-slate-500 transition hover:bg-slate-800 hover:text-slate-200 disabled:cursor-not-allowed disabled:opacity-40"
        >

          <RotateCcw className="h-4 w-4" />

        </button>

      </div>

      {/* ===================================
          OPERATION SAFETY INFORMATION
      ==================================== */}

      <div
        className={
          safety.supported
            ? "flex items-start gap-3 rounded-lg border border-emerald-500/20 bg-emerald-500/5 p-3"
            : "flex items-start gap-3 rounded-lg border border-amber-500/20 bg-amber-500/5 p-3"
        }
      >

        {safety.supported ? (

          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />

        ) : (

          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />

        )}

        <div className="min-w-0">

          <p
            className={
              safety.supported
                ? "text-xs font-semibold text-emerald-400"
                : "text-xs font-semibold text-amber-400"
            }
          >

            {safety.supported
              ? "Retry-compatible operation"
              : "Automatic retries restricted"}

          </p>

          <p className="mt-1 text-xs leading-relaxed text-slate-400">

            {safety.reason}

          </p>

        </div>

      </div>

      {/* ===================================
          ENABLE AUTOMATIC RETRIES
      ==================================== */}

      <div className="flex items-center justify-between gap-4 rounded-lg border border-slate-800 bg-slate-950/50 p-3">

        <div className="min-w-0">

          <p className="text-sm font-medium text-slate-200">

            Automatic Retries

          </p>

          <p className="mt-1 text-xs text-slate-500">

            Retry eligible temporary failures.

          </p>

        </div>

        <button
          type="button"
          role="switch"
          aria-label="Enable automatic retries"
          aria-checked={isEnabled}
          disabled={
            disabled ||
            (
              !safety.supported &&
              !policy.enabled
            )
          }
          onClick={() =>
            toggleRetries(!policy.enabled)
          }
          className={`
            relative inline-flex h-6 w-11 shrink-0
            items-center rounded-full transition-colors
            focus-visible:outline-none
            focus-visible:ring-2
            focus-visible:ring-violet-400
            disabled:cursor-not-allowed
            disabled:opacity-40
            ${
              isEnabled
                ? "bg-violet-600"
                : "bg-slate-700"
            }
          `}
        >

          <span
            className={`
              inline-block h-4 w-4 rounded-full
              bg-white shadow-sm transition-transform
              ${
                isEnabled
                  ? "translate-x-6"
                  : "translate-x-1"
              }
            `}
          />

        </button>

      </div>

      {/* ===================================
          UNSAFE SAVED RETRY POLICY
      ==================================== */}

      {!safety.supported &&
        policy.enabled && (

          <div className="space-y-3 rounded-lg border border-amber-500/20 bg-amber-500/5 p-3">

            <p className="text-xs leading-relaxed text-amber-400">

              This node has an enabled retry policy
              that is incompatible with its current
              operation. Disable retries before
              saving the workflow.

            </p>

            <button
              type="button"
              disabled={disabled}
              onClick={() =>
                toggleRetries(false)
              }
              className="rounded-lg border border-amber-500/30 px-3 py-2 text-xs font-medium text-amber-300 transition hover:bg-amber-500/10 disabled:opacity-40"
            >

              Disable Retry Policy

            </button>

          </div>

        )}

      {/* ===================================
          ENABLED CONFIGURATION
      ==================================== */}

      {isEnabled && (

        <div className="space-y-5">

          {/* MAXIMUM ATTEMPTS */}

          <div>

            <label className={labelClass}>

              Maximum Execution Attempts

            </label>

            <div className="grid grid-cols-4 gap-2">

              {[2, 3, 4, 5].map(
                (attempts) => (

                  <button
                    key={attempts}
                    type="button"
                    disabled={disabled}
                    aria-pressed={
                      policy.maxAttempts === attempts
                    }
                    onClick={() =>
                      updatePolicy({
                        maxAttempts: attempts,
                      })
                    }
                    className={`
                      rounded-lg border px-2 py-2.5
                      text-sm font-medium transition
                      disabled:cursor-not-allowed
                      disabled:opacity-50
                      ${
                        policy.maxAttempts === attempts

                          ? "border-violet-500/60 bg-violet-500/15 text-violet-300"

                          : "border-slate-700 bg-slate-950 text-slate-400 hover:border-slate-500"
                      }
                    `}
                  >

                    {attempts}

                  </button>

                )
              )}

            </div>

            <p className={descriptionClass}>

              Includes the original attempt.
              {" "}
              {policy.maxAttempts} attempts allow
              {" "}
              {Math.max(
                0,
                policy.maxAttempts - 1
              )}
              {" "}
              additional retries.

            </p>

          </div>

          {/* RETRY STRATEGY */}

          <div>

            <label className={labelClass}>

              Retry Strategy

            </label>

            <div className="grid grid-cols-2 gap-2">

              <button
                type="button"
                disabled={disabled}
                aria-pressed={
                  policy.strategy === "fixed"
                }
                onClick={() =>
                  changeStrategy("fixed")
                }
                className={`
                  rounded-lg border p-3 text-left
                  transition disabled:opacity-50
                  ${
                    policy.strategy === "fixed"

                      ? "border-violet-500/60 bg-violet-500/10"

                      : "border-slate-700 bg-slate-950 hover:border-slate-500"
                  }
                `}
              >

                <p className="text-xs font-semibold text-slate-200">

                  Fixed Delay

                </p>

                <p className="mt-1 text-xs leading-relaxed text-slate-500">

                  Same base delay after each failure.

                </p>

              </button>

              <button
                type="button"
                disabled={disabled}
                aria-pressed={
                  policy.strategy === "exponential"
                }
                onClick={() =>
                  changeStrategy("exponential")
                }
                className={`
                  rounded-lg border p-3 text-left
                  transition disabled:opacity-50
                  ${
                    policy.strategy === "exponential"

                      ? "border-violet-500/60 bg-violet-500/10"

                      : "border-slate-700 bg-slate-950 hover:border-slate-500"
                  }
                `}
              >

                <p className="text-xs font-semibold text-slate-200">

                  Exponential

                </p>

                <p className="mt-1 text-xs leading-relaxed text-slate-500">

                  Increase waiting time after failures.

                </p>

              </button>

            </div>

          </div>

          {/* DELAY CONFIGURATION */}

          <div className="grid grid-cols-2 gap-3">

            <label className="block">

              <span className={labelClass}>

                Initial Delay (ms)

              </span>

              <input
                type="number"
                className={inputClass}
                disabled={disabled}
                min={
                  RETRY_LIMITS.MIN_DELAY_MS
                }
                max={
                  RETRY_LIMITS.MAX_DELAY_MS
                }
                step={1}
                value={
                  Number.isFinite(
                    policy.initialDelayMs
                  )
                    ? policy.initialDelayMs
                    : ""
                }
                onChange={(event) =>
                  updatePolicy({
                    initialDelayMs:
                      event.currentTarget
                        .valueAsNumber,
                  })
                }
              />

            </label>

            <label className="block">

              <span className={labelClass}>

                Maximum Delay (ms)

              </span>

              <input
                type="number"
                className={inputClass}
                disabled={disabled}
                min={
                  RETRY_LIMITS.MIN_DELAY_MS
                }
                max={
                  RETRY_LIMITS.MAX_DELAY_MS
                }
                step={1}
                value={
                  Number.isFinite(
                    policy.maxDelayMs
                  )
                    ? policy.maxDelayMs
                    : ""
                }
                onChange={(event) =>
                  updatePolicy({
                    maxDelayMs:
                      event.currentTarget
                        .valueAsNumber,
                  })
                }
              />

            </label>

          </div>

          <p className="text-xs text-slate-500">

            Supported delay: 100–30,000 milliseconds.
            Provider-requested waiting times may
            increase the calculated delay.

          </p>

          {/* EXPONENTIAL MULTIPLIER */}

          {policy.strategy ===
            "exponential" && (

            <div>

              <label className="flex items-center justify-between gap-3">

                <span className="text-sm font-medium text-slate-300">

                  Backoff Multiplier

                </span>

                <span className="rounded-md bg-violet-500/10 px-2.5 py-1 text-sm font-semibold text-violet-300">

                  {policy.backoffMultiplier}×

                </span>

              </label>

              <input
                type="range"
                aria-label="Backoff multiplier"
                min={
                  RETRY_LIMITS
                    .MIN_BACKOFF_MULTIPLIER
                }
                max={
                  RETRY_LIMITS
                    .MAX_BACKOFF_MULTIPLIER
                }
                step={0.5}
                value={
                  policy.backoffMultiplier
                }
                disabled={disabled}
                onChange={(event) =>
                  updatePolicy({
                    backoffMultiplier:
                      event.currentTarget
                        .valueAsNumber,
                  })
                }
                className="mt-3 w-full cursor-pointer accent-violet-500 disabled:cursor-not-allowed disabled:opacity-50"
              />

              <div className="flex justify-between text-xs text-slate-500">

                <span>1×</span>

                <span>2×</span>

                <span>3×</span>

                <span>4×</span>

              </div>

              <p className={descriptionClass}>

                Each subsequent base retry delay
                increases by this multiplier,
                up to the maximum delay.

              </p>

            </div>

          )}

          {/* JITTER */}

          <label className="flex cursor-pointer items-start gap-3 rounded-lg border border-slate-800 bg-slate-950/50 p-3">

            <input
              type="checkbox"
              checked={policy.jitter}
              disabled={disabled}
              onChange={(event) =>
                updatePolicy({
                  jitter:
                    event.currentTarget.checked,
                })
              }
              className="mt-0.5 h-4 w-4 shrink-0 accent-violet-500"
            />

            <span>

              <span className="block text-sm font-medium text-slate-200">

                Enable Randomized Jitter

              </span>

              <span className="mt-1 block text-xs leading-relaxed text-slate-500">

                Randomize retry delays to prevent
                multiple workflows from retrying
                simultaneously.

              </span>

            </span>

          </label>

          {/* RETRYABLE ERROR CATEGORIES */}

          <div>

            <h4 className="mb-3 text-sm font-medium text-slate-300">

              Retryable Error Categories

            </h4>

            <div className="space-y-2">

              {RETRY_CATEGORY_DEFINITIONS.map(
                (category) => {

                  const selected =
                    policy.retryableCategories
                      .includes(category.value);

                  return (

                    <label
                      key={category.value}
                      className={`
                        flex cursor-pointer items-start
                        gap-3 rounded-lg border p-3
                        transition
                        ${
                          selected

                            ? "border-violet-500/20 bg-violet-500/5"

                            : "border-slate-800 bg-slate-950/40"
                        }
                      `}
                    >

                      <input
                        type="checkbox"
                        checked={selected}
                        disabled={disabled}
                        onChange={() =>
                          toggleCategory(
                            category.value
                          )
                        }
                        className="mt-0.5 h-4 w-4 shrink-0 accent-violet-500"
                      />

                      <span className="min-w-0">

                        <span className="block text-xs font-semibold text-slate-200">

                          {category.label}

                        </span>

                        <span className="mt-1 block text-xs leading-relaxed text-slate-500">

                          {category.description}

                        </span>

                      </span>

                    </label>

                  );
                }
              )}

            </div>

          </div>

          {/* PERMANENT FAILURE NOTICE */}

          <div className="flex items-start gap-2 rounded-lg bg-slate-950/60 p-3">

            <Info className="mt-0.5 h-4 w-4 shrink-0 text-slate-500" />

            <p className="text-xs leading-relaxed text-slate-500">

              Authentication failures, invalid
              configuration, authorization errors,
              permanent failures and cancelled
              executions are not automatically retried.

            </p>

          </div>

          {/* RETRY DELAY PREVIEW */}

          {delayPreview.length > 0 && (

            <div className="space-y-4 rounded-xl border border-slate-800 bg-slate-950/60 p-3">

              <div className="flex items-center gap-2">

                <Clock className="h-4 w-4 text-violet-400" />

                <h4 className="text-sm font-semibold text-slate-200">

                  Retry Delay Preview

                </h4>

              </div>

              {delayPreview.map((delay) => (

                <div
                  key={delay.failedAttempt}
                  className="space-y-2"
                >

                  <div className="flex items-center justify-between gap-2">

                    <span className="text-xs text-slate-400">

                      Attempt
                      {" "}
                      {delay.failedAttempt}
                      {" → "}
                      {delay.nextAttempt}

                    </span>

                    <span className="text-xs font-medium text-violet-300">

                      {delay.minimumDelayMs ===
                      delay.maximumDelayMs

                        ? formatRetryDuration(
                            delay.maximumDelayMs
                          )

                        : `${
                            formatRetryDuration(
                              delay.minimumDelayMs
                            )
                          } – ${
                            formatRetryDuration(
                              delay.maximumDelayMs
                            )
                          }`}

                    </span>

                  </div>

                  <div className="h-2 overflow-hidden rounded-full bg-slate-800">

                    <div
                      className="h-full rounded-full bg-violet-500 transition-all"
                      style={{
                        width: `${
                          Math.min(
                            100,
                            (
                              delay.maximumDelayMs /
                              policy.maxDelayMs
                            ) * 100
                          )
                        }%`,
                      }}
                    />

                  </div>

                </div>

              ))}

              <div className="border-t border-slate-800 pt-3">

                <div className="flex justify-between gap-3">

                  <span className="text-xs text-slate-500">

                    Total backoff

                  </span>

                  <span className="text-xs font-semibold text-slate-200">

                    {totalDelay.minimumMs ===
                    totalDelay.maximumMs

                      ? formatRetryDuration(
                          totalDelay.maximumMs
                        )

                      : `${
                          formatRetryDuration(
                            totalDelay.minimumMs
                          )
                        } – ${
                          formatRetryDuration(
                            totalDelay.maximumMs
                          )
                        }`}

                  </span>

                </div>

              </div>

              <p className="text-xs leading-relaxed text-slate-500">

                Preview excludes execution duration
                and provider Retry-After requirements.

              </p>

            </div>

          )}

          {/* HTTP EXECUTION BUDGET */}

          {estimatedHttpBudget !== undefined && (

            <div className="space-y-3 rounded-xl border border-slate-800 bg-slate-950/60 p-3">

              <h4 className="text-xs font-semibold text-slate-300">

                Estimated Execution Budget

              </h4>

              <div className="grid grid-cols-2 gap-3">

                <div className="rounded-lg bg-slate-900 p-3">

                  <p className="text-xs text-slate-500">

                    Node Estimate

                  </p>

                  <p className="mt-1 text-lg font-semibold text-slate-100">

                    {formatRetryDuration(
                      estimatedHttpBudget
                    )}

                  </p>

                </div>

                <div className="rounded-lg bg-slate-900 p-3">

                  <p className="text-xs text-slate-500">

                    Workflow Timeout

                  </p>

                  <p className="mt-1 text-lg font-semibold text-slate-100">

                    {formatRetryDuration(
                      RETRY_LIMITS.WORKFLOW_TIMEOUT_MS
                    )}

                  </p>

                </div>

              </div>

              {exceedsWorkflowBudget && (

                <div className="flex items-start gap-2 rounded-lg border border-amber-500/20 bg-amber-500/5 p-3">

                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />

                  <p className="text-xs leading-relaxed text-amber-400">

                    The configured attempt budget
                    exceeds the workflow timeout.
                    Not all attempts may execute.

                  </p>

                </div>

              )}

              <p className="text-xs leading-relaxed text-slate-500">

                This estimate includes configured
                request timeouts and maximum
                calculated backoff. Other nodes,
                persistence overhead and provider
                delays are excluded.

              </p>

            </div>

          )}

        </div>

      )}

      {/* ===================================
          DISABLED CONFIGURATION NOTICE
      ==================================== */}

      {!policy.enabled && (

        <div className="flex items-start gap-2 rounded-lg border border-slate-800 bg-slate-950/40 p-3">

          <Info className="mt-0.5 h-4 w-4 shrink-0 text-slate-500" />

          <p className="text-xs leading-relaxed text-slate-400">

            Automatic retries are disabled.
            This node will execute only once during
            each workflow run.

          </p>

        </div>

      )}

      {/* ===================================
          VALIDATION ERRORS
      ==================================== */}

      {!validation.valid && (

        <div
          role="alert"
          className="space-y-2 rounded-lg border border-red-500/20 bg-red-500/5 p-3"
        >

          <div className="flex items-center gap-2">

            <AlertTriangle className="h-4 w-4 text-red-400" />

            <p className="text-xs font-semibold text-red-400">

              Invalid Retry Configuration

            </p>

          </div>

          {validation.errors.map(
            (error, index) => (

              <p
                key={`${index}-${error}`}
                className="text-xs leading-relaxed text-red-300"
              >

                • {error}

              </p>

            )
          )}

        </div>

      )}

      {/* ===================================
          VALID CONFIGURATION
      ==================================== */}

      {isEnabled && validation.valid && (

        <div className="flex items-center gap-2 rounded-lg border border-emerald-500/20 bg-emerald-500/5 p-3">

          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />

          <p className="text-xs font-medium text-emerald-400">

            Retry configuration is valid.

          </p>

        </div>

      )}

    </section>
  );
}