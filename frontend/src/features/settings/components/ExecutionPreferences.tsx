   import { useEffect, useState } from "react";

import {
  Play,
  Activity,
  History,
  RotateCcw,
  ShieldCheck,
} from "lucide-react";

import {
  useSettingsStore,
  getSettingsErrorMessage,
} from "../../../store/settings.store";

import {
  DEFAULT_EXECUTION_PREFERENCES,
} from "../../../types/settings.types";

import type {
  ExecutionPreferences as ExecutionPreferencesType,
  UpdateExecutionPreferencesInput,
} from "../../../types/settings.types";

import {
  SettingsCard,
  SettingsButton,
  SettingsToggle,
  SettingsAlert,
  SettingsFormActions,
  SettingsSkeleton,
} from "./SettingsUI";

// ==========================================
// EXECUTION PREFERENCES COMPONENT
// ==========================================

export default function ExecutionPreferences() {

  const preferences = useSettingsStore(
    (state) => state.settings?.executionPreferences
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

  const updateExecutionPreferences =
    useSettingsStore(
      (state) => state.updateExecutionPreferences
    );

  const resetSettings = useSettingsStore(
    (state) => state.resetSettings
  );

  const [form, setForm] =
    useState<ExecutionPreferencesType>({
      ...(preferences ??
        DEFAULT_EXECUTION_PREFERENCES),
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
        message="Execution preferences are unavailable. Refresh your account settings and try again."
      />
    );
  }

  // ========================================
  // FORM STATE
  // ========================================

  const isDirty =
    form.confirmManualExecution !==
      preferences.confirmManualExecution ||
    form.openExecutionDetails !==
      preferences.openExecutionDetails ||
    form.showRetryAttempts !==
      preferences.showRetryAttempts ||
    form.showSkippedNodes !==
      preferences.showSkippedNodes;

  const controlsDisabled =
    isLoading || isSaving;

  const isExecutionSaving =
    isSaving && activeAction === "execution";

  const isResetting =
    isSaving && activeAction === "reset";

  // ========================================
  // UPDATE FORM FIELD
  // ========================================

  const updateField = (
    field: keyof ExecutionPreferencesType,
    value: boolean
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

    const input: UpdateExecutionPreferencesInput = {};

    if (
      form.confirmManualExecution !==
      preferences.confirmManualExecution
    ) {
      input.confirmManualExecution =
        form.confirmManualExecution;
    }

    if (
      form.openExecutionDetails !==
      preferences.openExecutionDetails
    ) {
      input.openExecutionDetails =
        form.openExecutionDetails;
    }

    if (
      form.showRetryAttempts !==
      preferences.showRetryAttempts
    ) {
      input.showRetryAttempts =
        form.showRetryAttempts;
    }

    if (
      form.showSkippedNodes !==
      preferences.showSkippedNodes
    ) {
      input.showSkippedNodes =
        form.showSkippedNodes;
    }

    if (Object.keys(input).length === 0) {
      handleDiscard();
      return;
    }

    try {
      await updateExecutionPreferences(input);
    } catch (error) {
      setError(
        getSettingsErrorMessage(error)
      );
    }
  };

  // ========================================
  // RESET EXECUTION PREFERENCES
  // ========================================

  const handleReset = async () => {

    if (!confirmReset) {
      setConfirmReset(true);
      return;
    }

    setError(null);

    try {
      await resetSettings(
        "executionPreferences"
      );

      setConfirmReset(false);

    } catch (error) {
      setError(
        getSettingsErrorMessage(error)
      );
    }
  };

  // ========================================
  // RENDER COMPONENT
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

      {/* MANUAL EXECUTION */}

      <SettingsCard
        title="Manual execution"
        description="Customize how manually triggered workflows are handled."
        icon={<Play size={20} />}
      >

        <SettingsToggle
          label="Confirm before manual execution"
          description="Show a confirmation prompt before starting a workflow manually."
          checked={form.confirmManualExecution}
          disabled={controlsDisabled}
          onChange={(checked) =>
            updateField(
              "confirmManualExecution",
              checked
            )
          }
        />

        <SettingsToggle
          label="Automatically open execution details"
          description="Open the execution details view after manually triggering a workflow."
          checked={form.openExecutionDetails}
          disabled={controlsDisabled}
          onChange={(checked) =>
            updateField(
              "openExecutionDetails",
              checked
            )
          }
        />

        {!form.confirmManualExecution && (
          <SettingsAlert
            type="warning"
            message="Disabling confirmation can make it easier to accidentally execute workflows that send messages or modify external data."
          />
        )}

      </SettingsCard>

      {/* EXECUTION MONITORING */}

      <SettingsCard
        title="Execution monitoring"
        description="Customize the information shown in execution details."
        icon={<Activity size={20} />}
      >

        <SettingsToggle
          label="Show retry attempts"
          description="Display individual retry attempts, failure reasons and retry delays in execution details."
          checked={form.showRetryAttempts}
          disabled={controlsDisabled}
          onChange={(checked) =>
            updateField(
              "showRetryAttempts",
              checked
            )
          }
        />

        <SettingsToggle
          label="Show skipped nodes"
          description="Include nodes that were skipped during workflow execution."
          checked={form.showSkippedNodes}
          disabled={controlsDisabled}
          onChange={(checked) =>
            updateField(
              "showSkippedNodes",
              checked
            )
          }
        />

      </SettingsCard>

      {/* DISPLAY PREVIEW */}

      <SettingsCard
        title="Execution details preview"
        description="Illustration of how your selected display preferences affect execution details."
        icon={<History size={20} />}
      >

        <div className="space-y-3 rounded-xl border border-zinc-800 bg-zinc-950/50 p-4">

          <div className="flex flex-wrap items-center justify-between gap-2">

            <span className="text-sm font-medium text-zinc-200">
              Example workflow execution
            </span>

            <span className="rounded-md bg-emerald-500/10 px-2 py-1 text-xs text-emerald-400">
              Completed
            </span>

          </div>

          <div className="flex items-center justify-between rounded-lg border border-zinc-800 p-3">

            <div>
              <p className="text-sm text-zinc-200">
                Manual Trigger
              </p>

              <p className="mt-1 text-xs text-zinc-500">
                Trigger node
              </p>
            </div>

            <span className="text-xs text-emerald-400">
              Completed
            </span>

          </div>

          <div className="rounded-lg border border-zinc-800 p-3">

            <div className="flex items-center justify-between">

              <div>
                <p className="text-sm text-zinc-200">
                  HTTP Request
                </p>

                <p className="mt-1 text-xs text-zinc-500">
                  Integration node
                </p>
              </div>

              <span className="text-xs text-emerald-400">
                Recovered
              </span>

            </div>

            {form.showRetryAttempts && (
              <div className="mt-3 space-y-2 border-t border-zinc-800 pt-3">

                <div className="flex items-center justify-between text-xs">
                  <span className="text-zinc-400">
                    Attempt 1
                  </span>

                  <span className="text-red-400">
                    Failed
                  </span>
                </div>

                <div className="flex items-center justify-between text-xs">
                  <span className="text-zinc-400">
                    Attempt 2
                  </span>

                  <span className="text-emerald-400">
                    Completed
                  </span>
                </div>

              </div>
            )}

          </div>

          {form.showSkippedNodes && (
            <div className="flex items-center justify-between rounded-lg border border-zinc-800 p-3">

              <div>
                <p className="text-sm text-zinc-400">
                  Conditional Branch
                </p>

                <p className="mt-1 text-xs text-zinc-600">
                  Unselected branch
                </p>
              </div>

              <span className="text-xs text-zinc-500">
                Skipped
              </span>

            </div>
          )}

        </div>

        <p className="text-xs text-zinc-600">
          Preview only. This is illustrative data,
          not an actual workflow execution.
        </p>

      </SettingsCard>

      {/* EXECUTION SAFETY */}

      <SettingsCard
        title="Execution safety"
        description="Understand the scope of execution preferences."
        icon={<ShieldCheck size={20} />}
      >

        <SettingsAlert
          type="info"
          message="These preferences control supported execution interface behaviour. They do not change workflow permissions, retry policies, execution timeouts or server-side safety checks."
        />

        <p className="text-sm leading-relaxed text-zinc-500">
          Hiding retry attempts or skipped nodes
          does not remove execution history from
          the database. Existing workflows retain
          their configured execution policies.
        </p>

        <p className="text-xs text-zinc-500">
          Application-wide execution preference
          integration is pending.
        </p>

      </SettingsCard>

      {/* SAVE ACTIONS */}

      <div className="rounded-xl border border-zinc-800 bg-zinc-900/40 p-5">

        <SettingsFormActions
          isDirty={isDirty}
          isSaving={isExecutionSaving}
          disabled={controlsDisabled}
          saveLabel="Save execution preferences"
          onSave={() => {
            void handleSave();
          }}
          onDiscard={handleDiscard}
        />

      </div>

      {/* RESET SETTINGS */}

      <SettingsCard
        title="Restore execution defaults"
        description="Restore execution interface preferences to their original values."
        icon={<RotateCcw size={20} />}
      >

        {confirmReset && (
          <SettingsAlert
            type="warning"
            message="All execution preferences will be restored to their default values. Workflow execution history will not be deleted."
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
              : "Reset execution preferences"}
          </SettingsButton>

        </div>

      </SettingsCard>

    </div>
  );
}