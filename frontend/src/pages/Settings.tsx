import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";

import {
  Settings as SettingsIcon,
  UserRound,
  ShieldCheck,
  Building2,
  Palette,
  Activity,
  Bell,
  RefreshCw,
  RotateCcw,
  ChevronRight,
  Clock3,
  Database,
} from "lucide-react";

import { useAuthStore } from "../store/auth.store";

import {
  useSettingsStore,
  getSettingsErrorMessage,
} from "../store/settings.store";

import {
  formatDateTime,
  useDateTimePreferences,
} from "../utils/dateTime.utils";

import ProfileSettings from "../features/settings/components/ProfileSettings";
import AccountSecuritySettings from "../features/settings/components/AccountSecuritySettings";
import WorkspaceSettings from "../features/settings/components/WorkspaceSettings";
import ApplicationPreferences from "../features/settings/components/ApplicationPreferences";
import ExecutionPreferences from "../features/settings/components/ExecutionPreferences";
import NotificationPreferences from "../features/settings/components/NotificationPreferences";

import {
  SettingsCard,
  SettingsButton,
  SettingsAlert,
  SettingsSkeleton,
} from "../features/settings/components/SettingsUI";

type SettingsTab =
  | "profile"
  | "security"
  | "workspace"
  | "preferences"
  | "execution"
  | "notifications";

const SETTINGS_TABS = [
  {
    id: "profile" as const,
    label: "My profile",
    description: "Personal information",
    icon: UserRound,
  },
  {
    id: "security" as const,
    label: "Account security",
    description: "Password and authentication",
    icon: ShieldCheck,
  },
  {
    id: "workspace" as const,
    label: "Workspace",
    description: "Workspace configuration",
    icon: Building2,
  },
  {
    id: "preferences" as const,
    label: "Appearance & preferences",
    description: "Customize your experience",
    icon: Palette,
  },
  {
    id: "execution" as const,
    label: "Execution preferences",
    description: "Workflow execution behaviour",
    icon: Activity,
  },
  {
    id: "notifications" as const,
    label: "Notifications",
    description: "Channels and event preferences",
    icon: Bell,
  },
];

function resolveTab(value: string | null): SettingsTab {
  return (
    SETTINGS_TABS.find((tab) => tab.id === value)?.id ??
    "profile"
  );
}

export default function Settings() {
  const [searchParams, setSearchParams] = useSearchParams();

  const activeTab = resolveTab(searchParams.get("tab"));

  const authUser = useAuthStore((state) => state.user);

  const isAuthenticated = useAuthStore(
    (state) => state.isAuthenticated
  );

  const authGeneration = useAuthStore(
    (state) => state.authGeneration
  );

  const ownerId = useSettingsStore((state) => state.ownerId);
  const profile = useSettingsStore((state) => state.profile);
  const settings = useSettingsStore((state) => state.settings);

  const isLoading = useSettingsStore(
    (state) => state.isLoading
  );

  const isSaving = useSettingsStore(
    (state) => state.isSaving
  );

  const isInitialized = useSettingsStore(
    (state) => state.isInitialized
  );

  const activeAction = useSettingsStore(
    (state) => state.activeAction
  );

  const error = useSettingsStore((state) => state.error);

  const successMessage = useSettingsStore(
    (state) => state.successMessage
  );

  const lastUpdated = useSettingsStore(
    (state) => state.lastUpdated
  );

  const requiresReauthentication = useSettingsStore(
    (state) => state.requiresReauthentication
  );

  const initialize = useSettingsStore(
    (state) => state.initialize
  );

  const refresh = useSettingsStore(
    (state) => state.refresh
  );

  const resetSettings = useSettingsStore(
    (state) => state.resetSettings
  );

  const clearMessages = useSettingsStore(
    (state) => state.clearMessages
  );

  const clearError = useSettingsStore(
    (state) => state.clearError
  );

  const clearSuccessMessage = useSettingsStore(
    (state) => state.clearSuccessMessage
  );

  const dateTimePreferences = useDateTimePreferences();

  const [confirmResetAll, setConfirmResetAll] =
    useState(false);

  const [localError, setLocalError] =
    useState<string | null>(null);

  const identity = authUser as {
    id?: string;
    _id?: string;
  } | null;

  const userId =
    identity?.id ?? identity?._id ?? null;

  useEffect(() => {
    if (!isAuthenticated || !userId) return;

    void initialize(userId).catch(() => {});
  }, [
    isAuthenticated,
    userId,
    authGeneration,
    initialize,
  ]);

  useEffect(() => {
    setConfirmResetAll(false);
    setLocalError(null);
  }, [authGeneration, activeTab]);

  useEffect(() => {
    if (!successMessage) return;

    const timeout = window.setTimeout(
      clearSuccessMessage,
      5000
    );

    return () => window.clearTimeout(timeout);
  }, [successMessage, clearSuccessMessage]);

  const controlsDisabled =
    isLoading ||
    isSaving ||
    requiresReauthentication;

  const isAccountReady = Boolean(
    isAuthenticated &&
    userId &&
    userId === ownerId &&
    profile?.id === userId &&
    settings
  );

  const currentTab = SETTINGS_TABS.find(
    (tab) => tab.id === activeTab
  );

  const workspaceName = isAccountReady
    ? settings?.workspace.name ?? "My Workspace"
    : "My Workspace";

  const handleTabChange = (tab: SettingsTab) => {
    if (controlsDisabled || tab === activeTab) return;

    if (
      !window.confirm(
        "Switch settings sections? Any unsaved changes will be discarded."
      )
    ) {
      return;
    }

    clearMessages();
    setLocalError(null);
    setConfirmResetAll(false);

    setSearchParams((previous) => {
      const next = new URLSearchParams(previous);

      next.set("tab", tab);

      return next;
    }, { replace: true });
  };

  const handleRefresh = async () => {
    if (controlsDisabled || !userId) return;

    if (
      isAccountReady &&
      !window.confirm(
        "Refresh account settings? Unsaved changes will be discarded."
      )
    ) {
      return;
    }

    setLocalError(null);
    setConfirmResetAll(false);

    const generation =
      useAuthStore.getState().authGeneration;

    try {
      if (ownerId !== userId) {
        await initialize(userId);
      } else {
        await refresh();
      }
    } catch (requestError) {
      if (
        useAuthStore.getState().authGeneration === generation
      ) {
        setLocalError(getSettingsErrorMessage(requestError));
      }
    }
  };

  const handleResetAll = async () => {
    if (controlsDisabled || !isAccountReady) return;

    if (!confirmResetAll) {
      setConfirmResetAll(true);
      return;
    }

    setLocalError(null);

    const generation =
      useAuthStore.getState().authGeneration;

    try {
      await resetSettings("all");

      if (
        useAuthStore.getState().authGeneration === generation
      ) {
        setConfirmResetAll(false);
      }
    } catch (requestError) {
      if (
        useAuthStore.getState().authGeneration === generation
      ) {
        setLocalError(getSettingsErrorMessage(requestError));
      }
    }
  };

  const renderActiveSection = () => {
    switch (activeTab) {
      case "security":
        return <AccountSecuritySettings />;

      case "workspace":
        return <WorkspaceSettings />;

      case "preferences":
        return <ApplicationPreferences />;

      case "execution":
        return <ExecutionPreferences />;

      case "notifications":
        return <NotificationPreferences />;

      case "profile":
      default:
        return <ProfileSettings />;
    }
  };

  return (
    <div className="mx-auto max-w-[1500px] space-y-6 p-4 sm:p-6">

      {/* PAGE HEADER */}

      <header className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-violet-500/20 bg-violet-500/10 text-violet-400">
            <SettingsIcon size={25} />
          </div>

          <div>
            <h1 className="text-2xl font-semibold tracking-tight">
              Settings
            </h1>

            <p className="mt-1 text-sm text-zinc-500">
              Manage your account, workspace and application preferences.
            </p>
          </div>
        </div>

        <SettingsButton
          variant="secondary"
          loading={isLoading}
          disabled={
            isSaving ||
            !userId ||
            requiresReauthentication
          }
          icon={<RefreshCw size={16} />}
          onClick={() => void handleRefresh()}
        >
          Refresh settings
        </SettingsButton>
      </header>

      {/* ACCOUNT SUMMARY */}

      {isAccountReady && profile && (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {[
            {
              label: "Signed in as",
              value: profile.name,
              icon: UserRound,
              color: "text-violet-400",
              background: "bg-violet-500/10",
            },
            {
              label: "Current workspace",
              value: workspaceName,
              icon: Building2,
              color: "text-sky-400",
              background: "bg-sky-500/10",
            },
            {
              label: "Settings storage",
              value: isInitialized
                ? "Account synchronized"
                : "Refresh required",
              icon: Database,
              color: "text-emerald-400",
              background: "bg-emerald-500/10",
            },
          ].map((item) => {
            const Icon = item.icon;

            return (
              <div
                key={item.label}
                className="flex items-center gap-3 rounded-xl border border-zinc-800 bg-zinc-900/40 p-4"
              >
                <div
                  className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg ${item.background} ${item.color}`}
                >
                  <Icon size={20} />
                </div>

                <div className="min-w-0">
                  <p className="text-xs text-zinc-500">
                    {item.label}
                  </p>

                  <p className="mt-1 truncate text-sm font-medium">
                    {item.value}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* STATUS MESSAGES */}

      {successMessage && isAccountReady && (
        <SettingsAlert
          type="success"
          message={successMessage}
          onDismiss={clearSuccessMessage}
        />
      )}

      {(localError || (ownerId === userId && error)) && (
        <SettingsAlert
          type="error"
          message={
            localError ??
            error ??
            "Unable to load settings."
          }
          onDismiss={() => {
            setLocalError(null);
            clearError();
          }}
        />
      )}

      {requiresReauthentication && (
        <SettingsAlert
          type="warning"
          message="Your account security information has changed. Please log in again."
        />
      )}

      {/* SETTINGS LAYOUT */}

      <div className="grid items-start gap-6 lg:grid-cols-[260px_minmax(0,1fr)]">

        <aside className="space-y-4 lg:sticky lg:top-6">

          <nav
            aria-label="Settings sections"
            className="overflow-hidden rounded-xl border border-zinc-800 bg-zinc-900/40"
          >
            <div className="border-b border-zinc-800 px-4 py-4">
              <p className="text-xs font-semibold uppercase tracking-wider text-zinc-500">
                Settings sections
              </p>
            </div>

            <div className="space-y-1 p-2">
              {SETTINGS_TABS.map((tab) => {
                const Icon = tab.icon;
                const selected = activeTab === tab.id;

                return (
                  <button
                    key={tab.id}
                    type="button"
                    aria-current={selected ? "page" : undefined}
                    disabled={controlsDisabled}
                    onClick={() => handleTabChange(tab.id)}
                    className={`flex w-full items-center gap-3 rounded-lg px-3 py-3 text-left transition disabled:cursor-not-allowed disabled:opacity-60 ${
                      selected
                        ? "bg-violet-500/10 text-violet-400 ring-1 ring-violet-500/15"
                        : "text-zinc-400 hover:bg-zinc-800/70 hover:text-zinc-200"
                    }`}
                  >
                    <Icon size={19} className="shrink-0" />

                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium">
                        {tab.label}
                      </p>

                      <p className="mt-1 text-xs text-zinc-500">
                        {tab.description}
                      </p>
                    </div>

                    {selected && (
                      <ChevronRight
                        size={15}
                        className="shrink-0"
                      />
                    )}
                  </button>
                );
              })}
            </div>
          </nav>

          {/* SYNCHRONIZATION STATUS */}

          {isAccountReady && (
            <div className="space-y-2 rounded-xl border border-zinc-800 bg-zinc-900/40 p-4">
              <div className="flex items-center gap-2 text-zinc-400">
                <Clock3 size={15} />

                <p className="text-xs font-medium">
                  Last synchronized
                </p>
              </div>

              <p className="text-sm">
                {lastUpdated
                  ? formatDateTime(
                      lastUpdated,
                      dateTimePreferences,
                      { includeSeconds: true }
                    )
                  : "Not synchronized"}
              </p>

              <p className="text-xs text-zinc-500">
                {dateTimePreferences.timezone}
              </p>
            </div>
          )}

        </aside>

        {/* ACTIVE SETTINGS SECTION */}

        <main className="min-w-0 space-y-6">
          <div>
            <h2 className="text-lg font-semibold">
              {currentTab?.label}
            </h2>

            <p className="mt-1 text-sm text-zinc-500">
              {currentTab?.description}
            </p>
          </div>

          {isLoading && (!isAccountReady || !isInitialized) ? (
            <SettingsSkeleton />
          ) : !isAccountReady ? (
            <SettingsCard
              title="Settings unavailable"
              description="Your account settings could not be loaded."
              icon={<SettingsIcon size={20} />}
            >
              <SettingsButton
                disabled={!userId || controlsDisabled}
                icon={<RefreshCw size={16} />}
                onClick={() => void handleRefresh()}
              >
                Retry loading settings
              </SettingsButton>
            </SettingsCard>
          ) : (
            <div key={`${userId}-${authGeneration}-${activeTab}`}>
              {renderActiveSection()}
            </div>
          )}

          {/* GLOBAL RESET */}

          {isAccountReady && (
            <SettingsCard
              title="Restore all settings"
              description="Restore workspace and application preferences to their original defaults."
              icon={<RotateCcw size={20} />}
            >
              <p className="text-sm leading-relaxed text-zinc-500">
                This resets workspace information, appearance,
                execution preferences and notification preferences.
                Your profile, password, workflows, credentials,
                notifications and execution history will not be deleted.
              </p>

              {confirmResetAll && (
                <SettingsAlert
                  type="warning"
                  message="Confirm that you want to restore all four settings sections to their defaults."
                />
              )}

              <div className="flex flex-wrap justify-end gap-2">
                {confirmResetAll && (
                  <SettingsButton
                    variant="secondary"
                    disabled={controlsDisabled}
                    onClick={() => setConfirmResetAll(false)}
                  >
                    Cancel
                  </SettingsButton>
                )}

                <SettingsButton
                  variant="danger"
                  loading={
                    isSaving &&
                    activeAction === "reset" &&
                    confirmResetAll
                  }
                  disabled={controlsDisabled}
                  icon={<RotateCcw size={15} />}
                  onClick={() => void handleResetAll()}
                >
                  {confirmResetAll
                    ? "Confirm reset all"
                    : "Reset all preferences"}
                </SettingsButton>
              </div>
            </SettingsCard>
          )}
        </main>

      </div>

      <footer className="border-t border-zinc-800 pt-5">
        <p className="text-center text-xs text-zinc-600">
          AgentFlow AI · Account and workspace settings
        </p>
      </footer>

    </div>
  );
}