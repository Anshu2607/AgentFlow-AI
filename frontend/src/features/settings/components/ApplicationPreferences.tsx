import { useEffect, useState } from "react";

import {
  Palette,
  Moon,
  Sun,
  Monitor,
  CalendarDays,
  Clock3,
  ChartNoAxesCombined,
  Workflow,
  ArrowRight,
  ArrowDown,
  LayoutDashboard,
  RotateCcw,
} from "lucide-react";

import {
  useSettingsStore,
  getSettingsErrorMessage,
} from "../../../store/settings.store";

import {
  DEFAULT_APPLICATION_PREFERENCES,
} from "../../../types/settings.types";

import type {
  ApplicationPreferences as PreferencesType,
  InterfaceTheme,
  DateFormat,
  TimeFormat,
  DefaultAnalyticsPeriod,
  WorkflowLayoutDirection,
  UpdatePreferencesInput,
} from "../../../types/settings.types";

import {
  SettingsCard,
  SettingsField,
  SettingsButton,
  SettingsToggle,
  SettingsAlert,
  SettingsFormActions,
  SettingsSkeleton,
  settingsSelectClass,
} from "./SettingsUI";

// ==========================================
// THEME OPTIONS
// ==========================================

const THEME_OPTIONS = [
  {
    value: "dark" as const,
    label: "Dark",
    description: "Dark workspace appearance",
    icon: Moon,
  },
  {
    value: "light" as const,
    label: "Light",
    description: "Bright workspace appearance",
    icon: Sun,
  },
  {
    value: "system" as const,
    label: "System",
    description: "Follow device appearance",
    icon: Monitor,
  },
];

// ==========================================
// ANALYTICS PERIOD OPTIONS
// ==========================================

const ANALYTICS_PERIODS = [
  {
    value: "24h" as const,
    label: "Last 24 hours",
  },
  {
    value: "7d" as const,
    label: "Last 7 days",
  },
  {
    value: "30d" as const,
    label: "Last 30 days",
  },
  {
    value: "90d" as const,
    label: "Last 90 days",
  },
];

// ==========================================
// DATE PREVIEW
// ==========================================

function formatDatePreview(
  format: DateFormat,
  timezone: string
): string {

  try {

    const parts =
      new Intl.DateTimeFormat(
        "en-GB",
        {
          year: "numeric",
          month: "2-digit",
          day: "2-digit",
          timeZone: timezone,
        }
      ).formatToParts(new Date());

    const day =
      parts.find(
        (part) => part.type === "day"
      )?.value ?? "";

    const month =
      parts.find(
        (part) => part.type === "month"
      )?.value ?? "";

    const year =
      parts.find(
        (part) => part.type === "year"
      )?.value ?? "";

    switch (format) {

      case "MM/DD/YYYY":
        return `${month}/${day}/${year}`;

      case "YYYY-MM-DD":
        return `${year}-${month}-${day}`;

      default:
        return `${day}/${month}/${year}`;
    }

  } catch {
    return "Unavailable";
  }
}

// ==========================================
// TIME PREVIEW
// ==========================================

function formatTimePreview(
  format: TimeFormat,
  timezone: string
): string {

  try {

    return new Intl.DateTimeFormat(
      "en-US",
      {
        hour: "2-digit",
        minute: "2-digit",
        hour12: format === "12h",
        timeZone: timezone,
      }
    ).format(new Date());

  } catch {
    return "Unavailable";
  }
}

// ==========================================
// THEME PREVIEW
// ==========================================

function ThemePreview({
  theme,
}: {
  theme: InterfaceTheme;
}) {

  const isLight = theme === "light";

  const shell =
    isLight
      ? "border-zinc-300 bg-zinc-100"
      : "border-zinc-700 bg-zinc-950";

  const sidebar =
    isLight
      ? "border-zinc-300 bg-white"
      : "border-zinc-800 bg-zinc-900";

  const content =
    isLight
      ? "bg-zinc-200"
      : "bg-zinc-800";

  return (
    <div
      aria-hidden="true"
      className={`flex h-24 overflow-hidden rounded-md border ${shell}`}
    >

      <div
        className={`w-1/4 space-y-2 border-r p-2 ${sidebar}`}
      >

        <div className="h-2 rounded bg-violet-500" />

        {[1, 2, 3].map((item) => (

          <div
            key={item}
            className={`h-1.5 rounded ${content}`}
          />

        ))}

      </div>

      <div className="flex-1 space-y-2 p-2.5">

        <div
          className={`h-2 w-2/3 rounded ${content}`}
        />

        <div className="grid grid-cols-2 gap-2">

          <div
            className={`h-6 rounded ${content}`}
          />

          <div
            className={`h-6 rounded ${content}`}
          />

        </div>

        <div
          className={`h-4 rounded ${content}`}
        />

      </div>

    </div>
  );
}

// ==========================================
// WORKFLOW LAYOUT PREVIEW
// ==========================================

function WorkflowLayoutPreview({
  direction,
}: {
  direction: WorkflowLayoutDirection;
}) {

  const horizontal =
    direction === "horizontal";

  return (
    <div
      aria-hidden="true"
      className={`flex h-32 items-center justify-center gap-2 rounded-lg border border-zinc-800 bg-zinc-950/60 p-3 ${
        horizontal
          ? "flex-row"
          : "flex-col"
      }`}
    >

      <div className="rounded-md border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1.5 text-[10px] text-emerald-400">

        Trigger

      </div>

      {horizontal ? (

        <ArrowRight
          size={13}
          className="text-zinc-600"
        />

      ) : (

        <ArrowDown
          size={13}
          className="text-zinc-600"
        />

      )}

      <div className="rounded-md border border-violet-500/30 bg-violet-500/10 px-2.5 py-1.5 text-[10px] text-violet-400">

        AI Agent

      </div>

      {horizontal ? (

        <ArrowRight
          size={13}
          className="text-zinc-600"
        />

      ) : (

        <ArrowDown
          size={13}
          className="text-zinc-600"
        />

      )}

      <div className="rounded-md border border-sky-500/30 bg-sky-500/10 px-2.5 py-1.5 text-[10px] text-sky-400">

        Output

      </div>

    </div>
  );
}

// ==========================================
// APPLICATION PREFERENCES COMPONENT
// ==========================================

export default function ApplicationPreferences() {

  const preferences = useSettingsStore(
    (state) => state.settings?.preferences
  );

  const timezone = useSettingsStore(
    (state) =>
      state.settings?.workspace.timezone ??
      "UTC"
  );

  const isLoading = useSettingsStore(
    (state) => state.isLoading
  );

  const isSaving = useSettingsStore(
    (state) => state.isSaving
  );

  const activeAction = useSettingsStore(
    (state) => state.activeAction
  );

  const updatePreferences = useSettingsStore(
    (state) => state.updatePreferences
  );

  const resetSettings = useSettingsStore(
    (state) => state.resetSettings
  );

  const [form, setForm] =
    useState<PreferencesType>({
      ...(preferences ??
        DEFAULT_APPLICATION_PREFERENCES),
    });

  const [error, setError] =
    useState<string | null>(null);

  const [confirmReset, setConfirmReset] =
    useState(false);

  // ========================================
  // SYNCHRONIZE SERVER PREFERENCES
  // ========================================

  useEffect(() => {

    if (preferences) {
      setForm({ ...preferences });
    }

    setError(null);
    setConfirmReset(false);

  }, [preferences]);

  // ========================================
  // LOADING STATE
  // ========================================

  if (!preferences) {

    if (isLoading) {
      return <SettingsSkeleton />;
    }

    return (
      <SettingsAlert
        type="info"
        message="Application preferences are unavailable. Refresh your account settings and try again."
      />
    );
  }

  // ========================================
  // FORM STATE
  // ========================================

  const isDirty =
    form.theme !== preferences.theme ||
    form.dateFormat !== preferences.dateFormat ||
    form.timeFormat !== preferences.timeFormat ||
    form.defaultAnalyticsPeriod !==
      preferences.defaultAnalyticsPeriod ||
    form.workflowLayout !==
      preferences.workflowLayout ||
    form.compactMode !== preferences.compactMode ||
    form.showWelcomeMessage !==
      preferences.showWelcomeMessage;

  const controlsDisabled =
    isSaving || isLoading;

  const isPreferencesSaving =
    isSaving &&
    activeAction === "preferences";

  const isResetting =
    isSaving &&
    activeAction === "reset";

  // ========================================
  // UPDATE PREFERENCE FIELD
  // ========================================

  const updateField = <
    K extends keyof PreferencesType,
  >(
    field: K,
    value: PreferencesType[K]
  ) => {

    setForm((previous) => ({
      ...previous,
      [field]: value,
    }));

    setError(null);
  };

  // ========================================
  // DISCARD CHANGES
  // ========================================

  const handleDiscard = () => {

    setForm({ ...preferences });

    setError(null);
    setConfirmReset(false);
  };

  // ========================================
  // SAVE PREFERENCES
  // ========================================

  const handleSave = async () => {

    setError(null);

    const input: UpdatePreferencesInput = {};

    if (form.theme !== preferences.theme) {
      input.theme = form.theme;
    }

    if (
      form.dateFormat !== preferences.dateFormat
    ) {
      input.dateFormat = form.dateFormat;
    }

    if (
      form.timeFormat !== preferences.timeFormat
    ) {
      input.timeFormat = form.timeFormat;
    }

    if (
      form.defaultAnalyticsPeriod !==
      preferences.defaultAnalyticsPeriod
    ) {
      input.defaultAnalyticsPeriod =
        form.defaultAnalyticsPeriod;
    }

    if (
      form.workflowLayout !==
      preferences.workflowLayout
    ) {
      input.workflowLayout =
        form.workflowLayout;
    }

    if (
      form.compactMode !==
      preferences.compactMode
    ) {
      input.compactMode = form.compactMode;
    }

    if (
      form.showWelcomeMessage !==
      preferences.showWelcomeMessage
    ) {
      input.showWelcomeMessage =
        form.showWelcomeMessage;
    }

    if (Object.keys(input).length === 0) {

      handleDiscard();

      return;
    }

    try {

      await updatePreferences(input);

    } catch (error) {

      setError(
        getSettingsErrorMessage(error)
      );
    }
  };

  // ========================================
  // RESET PREFERENCES
  // ========================================

  const handleReset = async () => {

    if (!confirmReset) {

      setConfirmReset(true);

      return;
    }

    setError(null);

    try {

      await resetSettings("preferences");

      setConfirmReset(false);

    } catch (error) {

      setError(
        getSettingsErrorMessage(error)
      );
    }
  };

  // ========================================
  // RENDER
  // ========================================

  return (
    <div className="space-y-6">

      {error && (

        <SettingsAlert
          type="error"
          message={error}
          onDismiss={() => setError(null)}
        />

      )}

      {/* APPEARANCE SETTINGS */}

      <SettingsCard
        title="Appearance"
        description="Choose your preferred application appearance."
        icon={<Palette size={20} />}
      >

        <div
          role="group"
          aria-label="Application theme"
          className="grid gap-3 sm:grid-cols-3"
        >

          {THEME_OPTIONS.map((theme) => {

            const Icon = theme.icon;

            const selected =
              form.theme === theme.value;

            return (

              <button
                key={theme.value}
                type="button"
                aria-pressed={selected}
                disabled={controlsDisabled}
                onClick={() =>
                  updateField(
                    "theme",
                    theme.value
                  )
                }
                className={`space-y-3 rounded-xl border p-3 text-left transition disabled:cursor-not-allowed disabled:opacity-50 ${
                  selected
                    ? "border-violet-500 bg-violet-500/5 ring-1 ring-violet-500/20"
                    : "border-zinc-800 bg-zinc-950/40 hover:border-zinc-600"
                }`}
              >

                <ThemePreview theme={theme.value} />

                <div className="flex items-center gap-2">

                  <Icon
                    size={16}
                    className={
                      selected
                        ? "text-violet-400"
                        : "text-zinc-500"
                    }
                  />

                  <span className="text-sm font-medium text-zinc-200">

                    {theme.label}

                  </span>

                </div>

                <p className="text-xs leading-relaxed text-zinc-500">

                  {theme.description}

                </p>

              </button>

            );
          })}

        </div>

        <SettingsAlert
          type="info"
          message="Theme preferences are saved to your account. Full application-wide light and system theme support will be connected during the integration stage."
        />

      </SettingsCard>

      {/* DATE AND TIME PREFERENCES */}

      <SettingsCard
        title="Date and time formats"
        description="Customize how dates and times should appear."
        icon={<CalendarDays size={20} />}
      >

        <div className="grid gap-5 sm:grid-cols-2">

          <SettingsField
            label="Date format"
            htmlFor="preferences-date-format"
          >

            <select
              id="preferences-date-format"
              value={form.dateFormat}
              disabled={controlsDisabled}
              className={settingsSelectClass}
              onChange={(event) =>
                updateField(
                  "dateFormat",
                  event.target.value as DateFormat
                )
              }
            >

              <option value="DD/MM/YYYY">

                DD/MM/YYYY

              </option>

              <option value="MM/DD/YYYY">

                MM/DD/YYYY

              </option>

              <option value="YYYY-MM-DD">

                YYYY-MM-DD

              </option>

            </select>

          </SettingsField>

          <SettingsField
            label="Time format"
            htmlFor="preferences-time-format"
          >

            <select
              id="preferences-time-format"
              value={form.timeFormat}
              disabled={controlsDisabled}
              className={settingsSelectClass}
              onChange={(event) =>
                updateField(
                  "timeFormat",
                  event.target.value as TimeFormat
                )
              }
            >

              <option value="12h">

                12-hour clock

              </option>

              <option value="24h">

                24-hour clock

              </option>

            </select>

          </SettingsField>

        </div>

        {/* DATE AND TIME PREVIEW */}

        <div className="grid gap-3 sm:grid-cols-2">

          <div className="rounded-lg border border-zinc-800 bg-zinc-950/40 p-4">

            <div className="flex items-center gap-2 text-xs text-zinc-500">

              <CalendarDays size={15} />

              Date preview

            </div>

            <p className="mt-2 text-xl font-semibold text-zinc-100">

              {formatDatePreview(
                form.dateFormat,
                timezone
              )}

            </p>

          </div>

          <div className="rounded-lg border border-zinc-800 bg-zinc-950/40 p-4">

            <div className="flex items-center gap-2 text-xs text-zinc-500">

              <Clock3 size={15} />

              Time preview

            </div>

            <p className="mt-2 text-xl font-semibold text-zinc-100">

              {formatTimePreview(
                form.timeFormat,
                timezone
              )}

            </p>

          </div>

        </div>

        <p className="text-xs text-zinc-500">

          Workspace timezone: {timezone}

        </p>

      </SettingsCard>

      {/* ANALYTICS PREFERENCES */}

      <SettingsCard
        title="Analytics preferences"
        description="Choose your preferred initial analytics reporting period."
        icon={<ChartNoAxesCombined size={20} />}
      >

        <SettingsField
          label="Default analytics period"
          htmlFor="preferences-analytics-period"
          description="The preferred initial date range for the Analytics dashboard."
        >

          <select
            id="preferences-analytics-period"
            value={form.defaultAnalyticsPeriod}
            disabled={controlsDisabled}
            className={settingsSelectClass}
            onChange={(event) =>
              updateField(
                "defaultAnalyticsPeriod",
                event.target.value as DefaultAnalyticsPeriod
              )
            }
          >

            {ANALYTICS_PERIODS.map((period) => (

              <option
                key={period.value}
                value={period.value}
              >

                {period.label}

              </option>

            ))}

          </select>

        </SettingsField>

      </SettingsCard>

      {/* WORKFLOW EDITOR PREFERENCES */}

      <SettingsCard
        title="Workflow editor preferences"
        description="Choose your preferred workflow graph orientation."
        icon={<Workflow size={20} />}
      >

        <div
          role="group"
          aria-label="Workflow layout direction"
          className="grid gap-3 sm:grid-cols-2"
        >

          {(
            [
              "horizontal",
              "vertical",
            ] as const
          ).map((direction) => (

            <button
              key={direction}
              type="button"
              aria-pressed={
                form.workflowLayout === direction
              }
              disabled={controlsDisabled}
              onClick={() =>
                updateField(
                  "workflowLayout",
                  direction
                )
              }
              className={`space-y-3 rounded-xl border p-3 text-left transition disabled:cursor-not-allowed disabled:opacity-50 ${
                form.workflowLayout === direction
                  ? "border-violet-500 bg-violet-500/5"
                  : "border-zinc-800 bg-zinc-950/40 hover:border-zinc-600"
              }`}
            >

              <WorkflowLayoutPreview
                direction={direction}
              />

              <div>

                <p className="text-sm font-medium capitalize text-zinc-200">

                  {direction}

                </p>

                <p className="mt-1 text-xs text-zinc-500">

                  {direction === "horizontal"
                    ? "Arrange nodes from left to right"
                    : "Arrange nodes from top to bottom"}

                </p>

              </div>

            </button>

          ))}

        </div>

        <SettingsAlert
          type="info"
          message="Changing the preferred workflow layout does not automatically rearrange existing saved workflow nodes."
        />

      </SettingsCard>

      {/* DASHBOARD PREFERENCES */}

      <SettingsCard
        title="Dashboard preferences"
        description="Customize your preferred dashboard display."
        icon={<LayoutDashboard size={20} />}
      >

        <SettingsToggle
          label="Compact mode"
          description="Prefer reduced spacing and a denser interface."
          checked={form.compactMode}
          disabled={controlsDisabled}
          onChange={(checked) =>
            updateField(
              "compactMode",
              checked
            )
          }
        />

        <SettingsToggle
          label="Show welcome message"
          description="Display the personalized welcome section on the dashboard."
          checked={form.showWelcomeMessage}
          disabled={controlsDisabled}
          onChange={(checked) =>
            updateField(
              "showWelcomeMessage",
              checked
            )
          }
        />

      </SettingsCard>

      {/* SAVE ALL APPLICATION PREFERENCES */}

      <div className="rounded-xl border border-zinc-800 bg-zinc-900/40 p-5">

        <SettingsFormActions
          isDirty={isDirty}
          isSaving={isPreferencesSaving}
          disabled={controlsDisabled}
          saveLabel="Save preferences"
          onSave={() => {
            void handleSave();
          }}
          onDiscard={handleDiscard}
        />

      </div>

      {/* RESET APPLICATION PREFERENCES */}

      <SettingsCard
        title="Restore application defaults"
        description="Restore appearance and interface preferences to their original values."
        icon={<RotateCcw size={20} />}
      >

        {confirmReset && (

          <SettingsAlert
            type="warning"
            message="All application preferences in this section will be restored to their default values."
          />

        )}

        <div className="flex flex-wrap items-center justify-end gap-2">

          {confirmReset && (

            <SettingsButton
              variant="secondary"
              disabled={controlsDisabled}
              onClick={() =>
                setConfirmReset(false)
              }
            >

              Cancel

            </SettingsButton>

          )}

          <SettingsButton
            variant="danger"
            loading={isResetting}
            disabled={controlsDisabled}
            icon={<RotateCcw size={15} />}
            onClick={() => {
              void handleReset();
            }}
          >

            {confirmReset
              ? "Confirm reset"
              : "Reset preferences"}

          </SettingsButton>

        </div>

      </SettingsCard>

    </div>
  );
}