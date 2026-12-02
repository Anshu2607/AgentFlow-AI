import {
  formatDateTime,
  useDateTimePreferences,
} from "../../../utils/dateTime.utils";
import {
  Save,
  Loader2,
  CheckCircle2,
  AlertCircle,
  FilePenLine,
  Database,
  Lock,
  Clock3,
  CloudDownload,
} from "lucide-react";

import type {
  PersistenceStatus,
} from "../hooks/useWorkflowPersistence";

interface WorkflowSaveToolbarProps {
  workflowId: string | null;
  version: number;
  status: PersistenceStatus;
  lastSavedAt: string | null;
  isPersisted: boolean;
  isReadOnly: boolean;
  hasUnsavedChanges: boolean;
  saving: boolean;
  loading: boolean;
  onSave: () => void;
}

export default function WorkflowSaveToolbar({
  workflowId,
  version,
  status,
  lastSavedAt,
  isPersisted,
  isReadOnly,
  hasUnsavedChanges,
  saving,
  loading,
  onSave,
}: WorkflowSaveToolbarProps) {
  const dateTimePreferences = useDateTimePreferences();

  const statusOptions = {
    idle: {
      label: "New Workflow",
      icon: FilePenLine,
      color: "text-zinc-400",
    },
    unsaved: {
      label: "Unsaved Changes",
      icon: FilePenLine,
      color: "text-amber-400",
    },
    saving: {
      label: "Saving Workflow",
      icon: Loader2,
      color: "text-violet-400",
    },
    saved: {
      label: "All Changes Saved",
      icon: CheckCircle2,
      color: "text-emerald-400",
    },
    loading: {
      label: "Loading Workflow",
      icon: CloudDownload,
      color: "text-blue-400",
    },
    error: {
      label: "Persistence Error",
      icon: AlertCircle,
      color: "text-red-400",
    },
  };

  const currentStatus = statusOptions[status];

  const StatusIcon = currentStatus.icon;

  const formattedDate = lastSavedAt
    ? formatDateTime(lastSavedAt, dateTimePreferences)
    : null;

  const disableSave =
    saving ||
    loading ||
    isReadOnly ||
    (isPersisted && !hasUnsavedChanges);

  return (
    <section className="space-y-4 rounded-2xl border border-zinc-800 bg-zinc-900/60 p-4">

      <div className="flex flex-wrap items-center justify-between gap-4">

        <div className="flex items-center gap-3">

          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-violet-500/20 bg-violet-500/10">

            <Database
              size={21}
              className="text-violet-400"
            />

          </div>

          <div>
            <h2 className="text-sm font-semibold text-white">
              Workflow Persistence
            </h2>

            <div
              role="status"
              className={`mt-1 flex items-center gap-1.5 text-xs ${currentStatus.color}`}
            >
              <StatusIcon
                size={14}
                className={saving ? "animate-spin" : ""}
              />

              {currentStatus.label}
            </div>

          </div>

        </div>

        <button
          type="button"
          disabled={disableSave}
          onClick={onSave}
          className="flex items-center justify-center gap-2 rounded-xl bg-violet-600 px-5 py-3 text-sm font-medium text-white transition hover:bg-violet-500 disabled:cursor-not-allowed disabled:opacity-40"
        >

          {saving ? (
            <Loader2
              size={17}
              className="animate-spin"
            />
          ) : (
            <Save size={17} />
          )}

          {saving
            ? "Saving..."
            : isPersisted
              ? "Update Workflow"
              : "Save Workflow"}

        </button>

      </div>

      {isReadOnly && (
        <div className="flex items-start gap-3 rounded-xl border border-amber-500/20 bg-amber-500/5 p-3">

          <Lock
            size={17}
            className="shrink-0 text-amber-400"
          />

          <p className="text-xs leading-relaxed text-amber-300">
            This workflow is read-only. Only draft
            workflows can be updated.
          </p>

        </div>
      )}

      <div className="grid gap-3 sm:grid-cols-3">

        <div className="min-w-0 rounded-xl border border-zinc-800 bg-zinc-950/60 p-3">

          <p className="text-xs text-zinc-500">
            Workflow ID
          </p>

          <p
            title={workflowId ?? undefined}
            className="mt-2 truncate font-mono text-xs text-zinc-300"
          >
            {workflowId ?? "Not generated yet"}
          </p>

        </div>

        <div className="rounded-xl border border-zinc-800 bg-zinc-950/60 p-3">

          <p className="text-xs text-zinc-500">
            Workflow Version
          </p>

          <p className="mt-2 text-sm font-semibold text-violet-400">
            {isPersisted ? `v${version}` : "Not saved"}
          </p>

        </div>

        <div className="rounded-xl border border-zinc-800 bg-zinc-950/60 p-3">

          <p className="flex items-center gap-1.5 text-xs text-zinc-500">
            <Clock3 size={13} />
            Last Saved
          </p>

          <p className="mt-2 text-xs text-zinc-300">
            {formattedDate ?? "Never saved"}
          </p>

        </div>

      </div>

    </section>
  );
}