import { useEffect, useState } from "react";

import {
  Building2,
  Globe,
  Clock3,
  RotateCcw,
  Info,
} from "lucide-react";

import {
  useSettingsStore,
  getSettingsErrorMessage,
} from "../../../store/settings.store";

import {
  DEFAULT_WORKSPACE_SETTINGS,
} from "../../../types/settings.types";

import type {
  WorkspaceSettings as WorkspaceSettingsType,
  UpdateWorkspaceInput,
} from "../../../types/settings.types";

import {
  SettingsCard,
  SettingsField,
  SettingsInput,
  SettingsButton,
  SettingsAlert,
  SettingsFormActions,
  SettingsSkeleton,
  settingsSelectClass,
  settingsTextareaClass,
} from "./SettingsUI";

// ==========================================
// COMMON TIMEZONES
// ==========================================

const COMMON_TIMEZONES = [
  "UTC",
  "Asia/Kolkata",
  "Asia/Dubai",
  "Asia/Singapore",
  "Asia/Tokyo",
  "Asia/Shanghai",
  "Asia/Hong_Kong",
  "Asia/Seoul",
  "Asia/Bangkok",
  "Asia/Kathmandu",
  "Europe/London",
  "Europe/Paris",
  "Europe/Berlin",
  "Europe/Rome",
  "Europe/Amsterdam",
  "America/New_York",
  "America/Chicago",
  "America/Denver",
  "America/Los_Angeles",
  "America/Toronto",
  "America/Sao_Paulo",
  "Australia/Sydney",
  "Australia/Melbourne",
  "Pacific/Auckland",
  "Africa/Johannesburg",
];

// ==========================================
// TIMEZONE UTILITIES
// ==========================================

function getBrowserTimezone(): string {
  try {
    return (
      Intl.DateTimeFormat()
        .resolvedOptions()
        .timeZone || "UTC"
    );
  } catch {
    return "UTC";
  }
}

function isValidTimezone(
  timezone: string
): boolean {
  try {
    new Intl.DateTimeFormat("en-US", {
      timeZone: timezone,
    });

    return true;
  } catch {
    return false;
  }
}

function getAvailableTimezones(
  selectedTimezone: string
): string[] {

  let supported: string[] = [];

  try {
    supported =
      Intl.supportedValuesOf("timeZone");
  } catch {
    supported = [];
  }

  return Array.from(
    new Set([
      "UTC",
      ...COMMON_TIMEZONES,
      ...supported,
      getBrowserTimezone(),
      selectedTimezone,
    ])
  )
    .filter(isValidTimezone)
    .sort((a, b) =>
      a.localeCompare(b)
    );
}

function formatTimezoneLabel(
  timezone: string
): string {

  return timezone.replace(/_/g, " ");
}

function formatTimezoneDate(
  timezone: string,
  date: Date
): string {

  try {
    return new Intl.DateTimeFormat(
      "en-GB",
      {
        weekday: "short",
        day: "numeric",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
        hour12: false,
        timeZone: timezone,
        timeZoneName: "short",
      }
    ).format(date);

  } catch {
    return "Invalid timezone";
  }
}

// ==========================================
// WORKSPACE SETTINGS COMPONENT
// ==========================================

export default function WorkspaceSettings() {

  const workspace = useSettingsStore(
    (state) => state.settings?.workspace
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

  const updateWorkspace = useSettingsStore(
    (state) => state.updateWorkspace
  );

  const resetSettings = useSettingsStore(
    (state) => state.resetSettings
  );

  const [form, setForm] =
    useState<WorkspaceSettingsType>({
      ...(workspace ??
        DEFAULT_WORKSPACE_SETTINGS),
    });

  const [error, setError] =
    useState<string | null>(null);

  const [confirmReset, setConfirmReset] =
    useState(false);

  const [currentTime, setCurrentTime] =
    useState(() => new Date());

  // ========================================
  // SYNCHRONIZE SERVER SETTINGS
  // ========================================

  useEffect(() => {

    if (workspace) {
      setForm({ ...workspace });
    }

    setError(null);
    setConfirmReset(false);

  }, [workspace]);

  // ========================================
  // TIMEZONE PREVIEW CLOCK
  // ========================================

  useEffect(() => {

    const interval = window.setInterval(
      () => setCurrentTime(new Date()),
      1000
    );

    return () =>
      window.clearInterval(interval);

  }, []);

  // ========================================
  // LOADING STATE
  // ========================================

  if (!workspace) {

    if (isLoading) {
      return <SettingsSkeleton />;
    }

    return (
      <SettingsAlert
        type="info"
        message="Workspace settings are unavailable. Refresh your account settings and try again."
      />
    );
  }

  // ========================================
  // FORM STATE
  // ========================================

  const isDirty =
    form.name !== workspace.name ||
    form.description !== workspace.description ||
    form.timezone !== workspace.timezone;

  const controlsDisabled =
    isLoading || isSaving;

  const isWorkspaceSaving =
    isSaving &&
    activeAction === "workspace";

  const isResetting =
    isSaving &&
    activeAction === "reset";

  const browserTimezone =
    getBrowserTimezone();

  const timezones =
    getAvailableTimezones(form.timezone);

  // ========================================
  // UPDATE FORM FIELD
  // ========================================

  const updateField = (
    field: keyof WorkspaceSettingsType,
    value: string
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

    setForm({ ...workspace });

    setError(null);
    setConfirmReset(false);
  };

  // ========================================
  // SAVE WORKSPACE SETTINGS
  // ========================================

  const handleSave = async () => {

    setError(null);

    const name = form.name.trim();

    const description =
      form.description.trim();

    const timezone =
      form.timezone.trim();

    if (
      name.length < 2 ||
      name.length > 100
    ) {
      setError(
        "Workspace name must contain between 2 and 100 characters."
      );

      return;
    }

    if (description.length > 500) {

      setError(
        "Workspace description cannot exceed 500 characters."
      );

      return;
    }

    if (!isValidTimezone(timezone)) {

      setError(
        "Please select a valid timezone."
      );

      return;
    }

    const input: UpdateWorkspaceInput = {};

    if (name !== workspace.name) {
      input.name = name;
    }

    if (
      description !== workspace.description
    ) {
      input.description = description;
    }

    if (
      timezone !== workspace.timezone
    ) {
      input.timezone = timezone;
    }

    if (Object.keys(input).length === 0) {

      handleDiscard();

      return;
    }

    try {

      await updateWorkspace(input);

    } catch (error) {

      setError(
        getSettingsErrorMessage(error)
      );
    }
  };

  // ========================================
  // RESET WORKSPACE
  // ========================================

  const handleReset = async () => {

    if (!confirmReset) {
      setConfirmReset(true);
      return;
    }

    setError(null);

    try {

      await resetSettings("workspace");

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

      {/* WORKSPACE INFORMATION */}

      <SettingsCard
        title="Workspace information"
        description="Customize your personal AgentFlow workspace."
        icon={<Building2 size={20} />}
        footer={
          <SettingsFormActions
            isDirty={isDirty}
            isSaving={isWorkspaceSaving}
            disabled={controlsDisabled}
            onSave={() => {
              void handleSave();
            }}
            onDiscard={handleDiscard}
          />
        }
      >

        {error && (
          <SettingsAlert
            type="error"
            message={error}
            onDismiss={() => setError(null)}
          />
        )}

        {/* WORKSPACE IDENTITY */}

        <div className="flex items-center gap-4 rounded-xl border border-zinc-800 bg-zinc-950/40 p-4">

          <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl border border-violet-500/20 bg-violet-500/10 text-violet-400">

            <Building2 size={26} />

          </div>

          <div className="min-w-0">

            <h3 className="truncate font-semibold text-zinc-100">

              {workspace.name}

            </h3>

            <p className="mt-1 text-xs text-zinc-500">

              Personal workspace

            </p>

          </div>

        </div>

        {/* WORKSPACE NAME */}

        <SettingsField
          label="Workspace name"
          htmlFor="workspace-name"
          required
          description="Choose a recognizable name for your workspace."
        >

          <SettingsInput
            id="workspace-name"
            value={form.name}
            maxLength={100}
            disabled={controlsDisabled}
            placeholder="My Workspace"
            onChange={(event) =>
              updateField(
                "name",
                event.target.value
              )
            }
          />

        </SettingsField>

        {/* WORKSPACE DESCRIPTION */}

        <SettingsField
          label="Workspace description"
          htmlFor="workspace-description"
          description="Describe the purpose of your workspace."
        >

          <textarea
            id="workspace-description"
            value={form.description}
            rows={4}
            maxLength={500}
            disabled={controlsDisabled}
            placeholder="Describe your automation workspace..."
            className={settingsTextareaClass}
            onChange={(event) =>
              updateField(
                "description",
                event.target.value
              )
            }
          />

          <p className="text-right text-xs text-zinc-600">

            {form.description.length}/500

          </p>

        </SettingsField>

        {/* WORKSPACE TIMEZONE */}

        <SettingsField
          label="Workspace timezone"
          htmlFor="workspace-timezone"
          required
          description="Your preferred timezone for supported workspace date and time displays."
        >

          <select
            id="workspace-timezone"
            value={form.timezone}
            disabled={controlsDisabled}
            className={settingsSelectClass}
            onChange={(event) =>
              updateField(
                "timezone",
                event.target.value
              )
            }
          >

            {timezones.map((timezone) => (

              <option
                key={timezone}
                value={timezone}
              >

                {formatTimezoneLabel(timezone)}

              </option>

            ))}

          </select>

        </SettingsField>

        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-zinc-800 bg-zinc-950/40 p-4">

          <div className="flex items-center gap-3">

            <Globe
              size={18}
              className="text-violet-400"
            />

            <div>

              <p className="text-sm text-zinc-200">
                Browser timezone
              </p>

              <p className="mt-1 text-xs text-zinc-500">

                {formatTimezoneLabel(
                  browserTimezone
                )}

              </p>

            </div>

          </div>

          <SettingsButton
            variant="secondary"
            disabled={
              controlsDisabled ||
              form.timezone === browserTimezone
            }
            onClick={() =>
              updateField(
                "timezone",
                browserTimezone
              )
            }
          >

            Use browser timezone

          </SettingsButton>

        </div>

        {/* LIVE TIMEZONE PREVIEW */}

        <div className="rounded-xl border border-violet-500/15 bg-violet-500/5 p-4">

          <div className="flex items-center gap-2 text-violet-400">

            <Clock3 size={17} />

            <span className="text-xs font-medium">

              Timezone preview

            </span>

          </div>

          <p className="mt-3 text-lg font-semibold text-zinc-100">

            {formatTimezoneDate(
              form.timezone,
              currentTime
            )}

          </p>

          <p className="mt-2 text-xs text-zinc-500">

            {formatTimezoneLabel(form.timezone)}

          </p>

        </div>

      </SettingsCard>

      {/* WORKSPACE BEHAVIOUR */}

      <SettingsCard
        title="Workspace behaviour"
        description="Understand how workspace preferences affect your application."
        icon={<Info size={20} />}
      >

        <SettingsAlert
          type="info"
          message="Changing the workspace timezone does not modify existing workflow schedules. Scheduled workflows retain their individually configured timezones."
        />

        <p className="text-sm leading-relaxed text-zinc-500">

          Your workspace settings belong to your
          account and are stored securely in the
          database.

          Changing workspace information does not
          delete or modify your workflows,
          credentials or execution history.

        </p>

      </SettingsCard>

      {/* RESET WORKSPACE SETTINGS */}

      <SettingsCard
        title="Restore workspace defaults"
        description="Reset workspace information without affecting your workflows."
        icon={<RotateCcw size={20} />}
      >

        {confirmReset && (

          <SettingsAlert
            type="warning"
            message="This will restore the workspace name, description and timezone to their original defaults."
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
              : "Reset workspace"}

          </SettingsButton>

        </div>

      </SettingsCard>

    </div>
  );
}