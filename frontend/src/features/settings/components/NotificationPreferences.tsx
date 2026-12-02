import { useEffect, useState } from "react";
import { Link } from "react-router-dom";

import {
  Bell,
  BellRing,
  Mail,
  Activity,
  Webhook,
  CalendarClock,
  RotateCcw,
  Info,
  ArrowUpRight,
} from "lucide-react";

import {
  useSettingsStore,
  getSettingsErrorMessage,
} from "../../../store/settings.store";

import {
  DEFAULT_NOTIFICATION_PREFERENCES,
} from "../../../types/settings.types";

import type {
  NotificationPreferences as NotificationPreferencesType,
  UpdateNotificationPreferencesInput,
} from "../../../types/settings.types";

import {
  SettingsCard,
  SettingsButton,
  SettingsToggle,
  SettingsAlert,
  SettingsFormActions,
  SettingsSkeleton,
} from "./SettingsUI";

type NotificationEventField =
  | "workflowCompleted"
  | "workflowFailed"
  | "workflowRecovered"
  | "retriesExhausted"
  | "webhookFailed"
  | "scheduleFailed";

interface NotificationEventOption {
  field: NotificationEventField;
  label: string;
  description: string;
}

const WORKFLOW_EVENTS: NotificationEventOption[] = [
  {
    field: "workflowCompleted",
    label: "Workflow completed",
    description:
      "Receive a notification when a workflow finishes successfully.",
  },
  {
    field: "workflowFailed",
    label: "Workflow failed",
    description:
      "Receive a notification when a workflow terminates with an error.",
  },
  {
    field: "workflowRecovered",
    label: "Workflow recovered",
    description:
      "Receive a notification when a completed workflow contains nodes recovered through retries.",
  },
  {
    field: "retriesExhausted",
    label: "Retry attempts exhausted",
    description:
      "Receive a notification when nodes exhaust their configured retry attempts.",
  },
];

const TRIGGER_EVENTS: NotificationEventOption[] = [
  {
    field: "webhookFailed",
    label: "Webhook execution failed",
    description:
      "Receive alerts for failed webhook-triggered executions.",
  },
  {
    field: "scheduleFailed",
    label: "Scheduled execution failed",
    description:
      "Receive alerts for failed scheduled executions.",
  },
];

const ALL_EVENT_FIELDS = [
  ...WORKFLOW_EVENTS.map((event) => event.field),
  ...TRIGGER_EVENTS.map((event) => event.field),
];

export default function NotificationPreferences() {
  const preferences = useSettingsStore(
    (state) => state.settings?.notificationPreferences
  );

  const profile = useSettingsStore(
    (state) => state.profile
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

  const requiresReauthentication = useSettingsStore(
    (state) => state.requiresReauthentication
  );

  const updateNotificationPreferences = useSettingsStore(
    (state) => state.updateNotificationPreferences
  );

  const resetSettings = useSettingsStore(
    (state) => state.resetSettings
  );

  const [form, setForm] =
    useState<NotificationPreferencesType>({
      ...(preferences ?? DEFAULT_NOTIFICATION_PREFERENCES),
    });

  const [error, setError] =
    useState<string | null>(null);

  const [confirmReset, setConfirmReset] =
    useState(false);

  useEffect(() => {
    setForm({
      ...(preferences ?? DEFAULT_NOTIFICATION_PREFERENCES),
    });

    setError(null);
    setConfirmReset(false);
  }, [preferences]);

  if (!preferences) {
    return isLoading ? (
      <SettingsSkeleton />
    ) : (
      <SettingsAlert
        type="info"
        message="Notification preferences are unavailable. Refresh your account settings."
      />
    );
  }

  const preferenceFields = Object.keys(
    DEFAULT_NOTIFICATION_PREFERENCES
  ) as Array<keyof NotificationPreferencesType>;

  const isDirty = preferenceFields.some(
    (field) => form[field] !== preferences[field]
  );

  const controlsDisabled =
    isLoading ||
    isSaving ||
    requiresReauthentication;

  const enabledEvents = ALL_EVENT_FIELDS.filter(
    (field) => form[field]
  ).length;

  const updateField = (
    field: keyof NotificationPreferencesType,
    value: boolean
  ) => {
    setForm((previous) => ({
      ...previous,
      [field]: value,
    }));

    setError(null);
    setConfirmReset(false);
  };

  const setAllEvents = (enabled: boolean) => {
    setForm((previous) => {
      const next = { ...previous };

      for (const field of ALL_EVENT_FIELDS) {
        next[field] = enabled;
      }

      return next;
    });

    setError(null);
    setConfirmReset(false);
  };

  const handleDiscard = () => {
    setForm({ ...preferences });
    setError(null);
    setConfirmReset(false);
  };

  const handleSave = async () => {
    if (controlsDisabled) return;

    setError(null);

    const input: UpdateNotificationPreferencesInput = {};

    for (const field of preferenceFields) {
      if (form[field] !== preferences[field]) {
        input[field] = form[field];
      }
    }

    if (Object.keys(input).length === 0) {
      return;
    }

    try {
      await updateNotificationPreferences(input);
    } catch (requestError) {
      setError(getSettingsErrorMessage(requestError));
    }
  };

  const handleReset = async () => {
    if (controlsDisabled) return;

    if (!confirmReset) {
      setConfirmReset(true);
      return;
    }

    setError(null);

    try {
      await resetSettings("notificationPreferences");
      setConfirmReset(false);
    } catch (requestError) {
      setError(getSettingsErrorMessage(requestError));
    }
  };

  return (
    <div className="space-y-6">

      {/* DELIVERY STATUS */}

      <SettingsAlert
        type={preferences.inAppEnabled ? "info" : "warning"}
        message={
          preferences.inAppEnabled
            ? "In-app delivery is enabled. New supported workflow events can generate notifications according to your saved preferences."
            : "In-app delivery is disabled. Existing notification history remains available."
        }
      />

      {error && (
        <SettingsAlert
          type="error"
          message={error}
          onDismiss={() => setError(null)}
        />
      )}

      {isDirty && (
        <SettingsAlert
          type="info"
          message="You have unsaved notification preferences. Save changes to apply them to future events."
        />
      )}

      {/* NOTIFICATION OVERVIEW */}

      <SettingsCard
        title="Notification overview"
        description="Manage notification delivery and event subscriptions."
        icon={<BellRing size={20} />}
      >
        <div className="grid gap-3 sm:grid-cols-3">

          <div className="rounded-lg border border-zinc-800 bg-zinc-950/40 p-4">
            <Bell
              size={19}
              className="text-violet-400"
            />

            <p className="mt-3 text-xs text-zinc-500">
              In-app preference
            </p>

            <p
              className={`mt-1 text-lg font-semibold ${
                form.inAppEnabled
                  ? "text-violet-400"
                  : "text-zinc-500"
              }`}
            >
              {form.inAppEnabled ? "Enabled" : "Disabled"}
            </p>
          </div>

          <div className="rounded-lg border border-zinc-800 bg-zinc-950/40 p-4">
            <Activity
              size={19}
              className="text-sky-400"
            />

            <p className="mt-3 text-xs text-zinc-500">
              Selected events
            </p>

            <p className="mt-1 text-lg font-semibold">
              {enabledEvents}/{ALL_EVENT_FIELDS.length}
            </p>
          </div>

          <div className="rounded-lg border border-zinc-800 bg-zinc-950/40 p-4">
            <Mail
              size={19}
              className="text-zinc-500"
            />

            <p className="mt-3 text-xs text-zinc-500">
              Email delivery
            </p>

            <p className="mt-1 text-sm font-medium text-amber-400">
              Not available
            </p>
          </div>

        </div>

        <Link
          to="/notifications"
          onClick={(event) => {
            if (
              isDirty &&
              !window.confirm(
                "Leave settings and discard unsaved notification preferences?"
              )
            ) {
              event.preventDefault();
            }
          }}
          className="inline-flex items-center gap-2 rounded-lg bg-violet-500/10 px-4 py-2.5 text-sm text-violet-400 hover:bg-violet-500/20"
        >
          Open Notification Center
          <ArrowUpRight size={16} />
        </Link>
      </SettingsCard>

      {/* DELIVERY CHANNELS */}

      <SettingsCard
        title="Notification channels"
        description="Choose how notifications are delivered."
        icon={<Bell size={20} />}
      >
        <SettingsToggle
          label="In-app notifications"
          description="Allow new alerts to appear in the notification bell and Notification Center."
          checked={form.inAppEnabled}
          disabled={controlsDisabled}
          onChange={(checked) =>
            updateField("inAppEnabled", checked)
          }
        />

        <SettingsToggle
          label="Email notifications"
          description="Automatic account email notifications are not currently supported."
          checked={false}
          disabled
          onChange={() => {}}
        />

        {form.emailEnabled && (
          <SettingsButton
            variant="secondary"
            disabled={controlsDisabled}
            onClick={() =>
              updateField("emailEnabled", false)
            }
          >
            Clear saved email preference
          </SettingsButton>
        )}

        <div className="flex items-start gap-3 rounded-lg border border-zinc-800 bg-zinc-950/40 p-4">
          <Mail
            size={18}
            className="shrink-0 text-zinc-500"
          />

          <div className="min-w-0">
            <p className="text-sm font-medium">
              Account email address
            </p>

            <p className="mt-1 break-all text-sm text-zinc-500">
              {profile?.email ?? "Unavailable"}
            </p>

            <p className="mt-2 text-xs text-zinc-500">
              Email notifications require a separate delivery
              service and verified account email addresses.
            </p>
          </div>
        </div>

        {!form.inAppEnabled && (
          <SettingsAlert
            type="warning"
            message="Disabling in-app delivery will prevent new notifications after saving. Existing notifications and event selections will be preserved."
          />
        )}
      </SettingsCard>

      {/* WORKFLOW EVENTS */}

      <SettingsCard
        title="Workflow execution notifications"
        description="Subscribe to important execution events."
        icon={<Activity size={20} />}
      >
        {WORKFLOW_EVENTS.map((event) => (
          <SettingsToggle
            key={event.field}
            label={event.label}
            description={event.description}
            checked={form[event.field]}
            disabled={controlsDisabled}
            onChange={(checked) =>
              updateField(event.field, checked)
            }
          />
        ))}
      </SettingsCard>

      {/* TRIGGER EVENTS */}

      <SettingsCard
        title="Trigger notifications"
        description="Manage webhook and scheduled execution alerts."
        icon={<Webhook size={20} />}
      >
        {TRIGGER_EVENTS.map((event) => (
          <SettingsToggle
            key={event.field}
            label={event.label}
            description={event.description}
            checked={form[event.field]}
            disabled={controlsDisabled}
            onChange={(checked) =>
              updateField(event.field, checked)
            }
          />
        ))}
      </SettingsCard>

      {/* QUICK ACTIONS */}

      <SettingsCard
        title="Event subscription controls"
        description="Enable or disable event subscriptions together."
        icon={<CalendarClock size={20} />}
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-zinc-400">
            {enabledEvents} of {ALL_EVENT_FIELDS.length} events selected
          </p>

          <div className="flex flex-wrap gap-2">
            <SettingsButton
              variant="secondary"
              disabled={
                controlsDisabled ||
                enabledEvents === ALL_EVENT_FIELDS.length
              }
              onClick={() => setAllEvents(true)}
            >
              Enable all events
            </SettingsButton>

            <SettingsButton
              variant="secondary"
              disabled={controlsDisabled || enabledEvents === 0}
              onClick={() => setAllEvents(false)}
            >
              Disable all events
            </SettingsButton>
          </div>
        </div>
      </SettingsCard>

      {/* DELIVERY BEHAVIOUR */}

      <SettingsCard
        title="Notification behaviour"
        description="Understand how your preferences affect delivery."
        icon={<Info size={20} />}
      >
        <div className="space-y-3 text-sm leading-relaxed text-zinc-500">
          <p>
            Saved preferences are checked when supported events
            generate notifications.
          </p>

          <p>
            Notification counts and recent alerts refresh
            automatically while the application is active.
          </p>

          <p>
            Notifications are retained for up to 90 days unless
            manually deleted earlier.
          </p>

          <p>
            These preferences do not modify workflow execution
            behaviour, retry policies or existing Email and Slack
            integration nodes.
          </p>
        </div>
      </SettingsCard>

      {/* SAVE ACTIONS */}

      <div className="rounded-xl border border-zinc-800 bg-zinc-900/40 p-5">
        <SettingsFormActions
          isDirty={isDirty}
          isSaving={isSaving && activeAction === "notifications"}
          disabled={controlsDisabled}
          saveLabel="Save notification preferences"
          onSave={() => void handleSave()}
          onDiscard={handleDiscard}
        />
      </div>

      {/* RESET DEFAULTS */}

      <SettingsCard
        title="Restore notification defaults"
        description="Restore delivery preferences without deleting notification history."
        icon={<RotateCcw size={20} />}
      >
        {confirmReset && (
          <SettingsAlert
            type="warning"
            message="Confirm that you want to restore all notification preferences to their defaults."
          />
        )}

        <div className="flex flex-wrap justify-end gap-2">
          {confirmReset && (
            <SettingsButton
              variant="secondary"
              disabled={controlsDisabled}
              onClick={() => setConfirmReset(false)}
            >
              Cancel
            </SettingsButton>
          )}

          <SettingsButton
            variant="danger"
            loading={isSaving && activeAction === "reset"}
            disabled={controlsDisabled}
            icon={<RotateCcw size={15} />}
            onClick={() => void handleReset()}
          >
            {confirmReset
              ? "Confirm reset"
              : "Reset notification preferences"}
          </SettingsButton>
        </div>
      </SettingsCard>

    </div>
  );
}