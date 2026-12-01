import {
  useEffect,
  useRef,
  useState,
} from "react";

import axios from "axios";

import {
  Clock3,
  CalendarDays,
  Globe,
  Loader2,
  AlertCircle,
  CheckCircle2,
  RefreshCw,
} from "lucide-react";

import {
  scheduleService,
} from "../../../services/schedule.service";

import type {
  SchedulePreviewResult,
} from "../../../types/schedule.types";

interface Props {
  cronExpression: string;
  timezone: string;
  inputText: string;

  onCronExpressionChange: (value: string) => void;
  onTimezoneChange: (value: string) => void;
  onInputTextChange: (value: string) => void;

  disabled?: boolean;
}

const presets = [

  {
    label: "Every minute",
    expression: "* * * * *",
  },

  {
    label: "Every 5 minutes",
    expression: "*/5 * * * *",
  },

  {
    label: "Every 15 minutes",
    expression: "*/15 * * * *",
  },

  {
    label: "Every hour",
    expression: "0 * * * *",
  },

  {
    label: "Daily at 9 AM",
    expression: "0 9 * * *",
  },

  {
    label: "Every Monday",
    expression: "0 9 * * 1",
  },

  {
    label: "Monthly",
    expression: "0 9 1 * *",
  },
];

const timezones = [

  "UTC",

  "Asia/Kolkata",

  "Asia/Dubai",

  "Asia/Singapore",

  "Asia/Tokyo",

  "Europe/London",

  "Europe/Berlin",

  "America/New_York",

  "America/Chicago",

  "America/Los_Angeles",

  "Australia/Sydney",
];

const inputClass =
  "w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2.5 text-sm text-zinc-200 outline-none placeholder:text-zinc-600 focus:border-violet-500 disabled:opacity-50";

export default function ScheduleTriggerConfig({

  cronExpression,

  timezone,

  inputText,

  onCronExpressionChange,

  onTimezoneChange,

  onInputTextChange,

  disabled = false,

}: Props) {

  const [preview, setPreview] =
    useState<SchedulePreviewResult | null>(null);

  const [previewError, setPreviewError] =
    useState("");

  const [loading, setLoading] =
    useState(false);

  const requestVersion = useRef(0);

  // Invalidate old previews when configuration changes.

  useEffect(() => {

    requestVersion.current++;

    setPreview(null);

    setPreviewError("");

    setLoading(false);

    return () => {

      requestVersion.current++;
    };

  }, [cronExpression, timezone]);

  const timezoneOptions =
    Array.from(
      new Set([...timezones, timezone])
    ).filter(Boolean);

  // Request upcoming execution timestamps.

  const handlePreview = async () => {

    if (disabled || loading) return;

    const version =
      ++requestVersion.current;

    setLoading(true);

    setPreview(null);

    setPreviewError("");

    try {

      const result = await scheduleService.preview({

        cronExpression: cronExpression.trim(),

        timezone: timezone.trim(),

        count: 5,
      });

      if (version === requestVersion.current) {

        setPreview(result);
      }

    } catch (error) {

      if (version !== requestVersion.current) {

        return;
      }

      if (axios.isAxiosError(error)) {

        setPreviewError(

          error.response?.data?.message ??

          "Unable to generate schedule preview."
        );

      } else {

        setPreviewError(
          "Unable to generate schedule preview."
        );
      }

    } finally {

      if (version === requestVersion.current) {

        setLoading(false);
      }
    }
  };

  // Validate JSON input for immediate feedback.

  const getInputError = (): string => {

    try {

      const value = JSON.parse(inputText);

      if (

        typeof value !== "object" ||

        value === null ||

        Array.isArray(value)

      ) {

        return "Input must be a JSON object.";
      }

      return "";

    } catch {

      return "Enter valid JSON.";
    }
  };

  const inputError = getInputError();

  return (

    <div className="space-y-5">

      {/* Schedule introduction */}

      <div className="rounded-lg border border-orange-500/15 bg-orange-500/5 p-3">

        <div className="flex items-center gap-2 text-sm font-medium text-orange-400">

          <Clock3 size={16} />

          Automatic Scheduling

        </div>

        <p className="mt-2 text-xs leading-relaxed text-zinc-400">

          Execute this workflow automatically according
          to a recurring cron schedule.

        </p>

      </div>

      {/* Schedule presets */}

      <div>

        <label className="mb-2 block text-xs font-medium text-zinc-300">

          Schedule Presets

        </label>

        <div className="flex flex-wrap gap-2">

          {presets.map((preset) => (

            <button

              key={preset.expression}

              type="button"

              disabled={disabled}

              onClick={() =>

                onCronExpressionChange(
                  preset.expression
                )
              }

              className={`rounded-md border px-2.5 py-2 text-[11px] transition-colors disabled:opacity-40 ${

                cronExpression === preset.expression

                  ? "border-orange-500/30 bg-orange-500/10 text-orange-400"

                  : "border-zinc-800 bg-zinc-900 text-zinc-400 hover:text-white"

              }`}

            >

              {preset.label}

            </button>

          ))}

        </div>

      </div>

      {/* Cron expression */}

      <div>

        <label className="mb-2 block text-xs font-medium text-zinc-300">

          Cron Expression

        </label>

        <input

          type="text"

          value={cronExpression}

          disabled={disabled}

          maxLength={100}

          spellCheck={false}

          aria-label="Cron expression"

          onChange={(event) =>

            onCronExpressionChange(
              event.target.value
            )
          }

          placeholder="0 9 * * *"

          className={`${inputClass} font-mono`}

        />

        <div className="mt-3 grid grid-cols-5 gap-1">

          {[
            "Minute",
            "Hour",
            "Day",
            "Month",
            "Weekday",
          ].map((field) => (

            <div

              key={field}

              className="rounded border border-zinc-800 bg-zinc-900/60 py-2 text-center text-[10px] text-zinc-400"

            >

              {field}

            </div>

          ))}

        </div>

        <p className="mt-2 text-[11px] text-zinc-500">

          Five-field cron format. Minimum scheduling
          granularity is one minute.

        </p>

      </div>

      {/* Timezone */}

      <div>

        <label className="mb-2 flex items-center gap-2 text-xs font-medium text-zinc-300">

          <Globe size={14} />

          Time Zone

        </label>

        <select

          value={timezone}

          disabled={disabled}

          aria-label="Schedule timezone"

          onChange={(event) =>

            onTimezoneChange(
              event.target.value
            )
          }

          className={inputClass}

        >

          {timezoneOptions.map((zone) => (

            <option key={zone} value={zone}>

              {zone}

            </option>

          ))}

        </select>

        <p className="mt-2 text-[11px] text-zinc-500">

          Cron expressions are evaluated in the
          selected time zone.

        </p>

      </div>

      {/* Scheduled input */}

      <div>

        <label className="mb-2 block text-xs font-medium text-zinc-300">

          Scheduled Input (JSON)

        </label>

        <textarea

          value={inputText}

          disabled={disabled}

          rows={7}

          spellCheck={false}

          aria-label="Scheduled JSON input"

          onChange={(event) =>

            onInputTextChange(
              event.target.value
            )
          }

          placeholder={'{\n  "message": "Scheduled task"\n}'}

          className={`${inputClass} resize-y font-mono text-xs`}

        />

        {inputError ? (

          <p className="mt-2 flex items-center gap-1.5 text-xs text-red-400">

            <AlertCircle size={13} />

            {inputError}

          </p>

        ) : (

          <p className="mt-2 flex items-center gap-1.5 text-xs text-emerald-400">

            <CheckCircle2 size={13} />

            Valid JSON object

          </p>

        )}

      </div>

      {/* Schedule preview */}

      <div className="space-y-3">

        <button

          type="button"

          disabled={
            disabled ||
            loading ||
            !cronExpression.trim() ||
            !timezone.trim()
          }

          onClick={() => void handlePreview()}

          className="flex w-full items-center justify-center gap-2 rounded-lg border border-orange-500/20 bg-orange-500/10 px-3 py-3 text-xs font-medium text-orange-400 transition-colors hover:bg-orange-500/20 disabled:opacity-40"

        >

          {loading ? (

            <Loader2
              size={15}
              className="animate-spin"
            />

          ) : (

            <CalendarDays size={15} />

          )}

          {loading

            ? "Calculating..."

            : "Preview Upcoming Executions"}

        </button>

        {previewError && (

          <div

            role="alert"

            className="rounded-lg border border-red-500/20 bg-red-500/5 p-3 text-xs text-red-400"

          >

            {previewError}

          </div>

        )}

        {preview && (

          <div className="rounded-lg border border-zinc-800 bg-zinc-900/50 p-3">

            <div className="mb-3 flex items-center justify-between gap-2">

              <p className="text-xs font-medium text-zinc-200">

                Next 5 Executions

              </p>

              <button

                type="button"

                disabled={loading || disabled}

                aria-label="Refresh schedule preview"

                onClick={() => void handlePreview()}

                className="text-zinc-500 hover:text-white"

              >

                <RefreshCw size={13} />

              </button>

            </div>

            <div className="space-y-2">

              {preview.upcomingRuns.map((run, index) => (

                <div

                  key={run.scheduledAt}

                  className="flex items-start gap-2 rounded-md border border-zinc-800 bg-zinc-950/50 p-2.5"

                >

                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-orange-500/10 text-[11px] text-orange-400">

                    {index + 1}

                  </span>

                  <div className="min-w-0">

                    <p className="text-xs text-zinc-300">

                      {run.localTime}

                    </p>

                    <p className="mt-1 text-[10px] text-zinc-600 wrap-break-word">

                      UTC: {run.scheduledAt}

                    </p>

                  </div>

                </div>

              ))}

            </div>

          </div>

        )}

      </div>

      {/* Activation information */}

      <div className="rounded-lg border border-zinc-800 bg-zinc-900/40 p-3">

        <p className="text-[11px] leading-relaxed text-zinc-500">

          Save and activate the workflow, then register
          and enable its schedule from the Schedule
          Management page to begin automatic execution.

        </p>

      </div>

    </div>
  );
}