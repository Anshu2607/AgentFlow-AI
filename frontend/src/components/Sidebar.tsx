import { useState } from "react";
import { NavLink } from "react-router-dom";

import {
  Clock3,
  BrainCircuit,
  LayoutDashboard,
  Workflow,
  Sparkles,
  Activity,
  Webhook,
  Plug,
  KeyRound,
  ChartNoAxesColumn,
  Settings,
  LogOut,
  Loader2,
  Bell,
  X,
} from "lucide-react";

import { useAuthStore } from "../store/auth.store";
import { useSettingsStore } from "../store/settings.store";
import { useNotificationStore } from "../store/notification.store";

interface SidebarProps {
  onClose: () => void;
}

const navigation = [
  {
    label: "Overview",
    path: "/dashboard",
    icon: LayoutDashboard,
  },
  {
    label: "Workflows",
    path: "/workflows",
    icon: Workflow,
  },
  {
    label: "AI Generator",
    path: "/ai-generator",
    icon: Sparkles,
  },
  {
    label: "Executions",
    path: "/executions",
    icon: Activity,
  },
  {
    label: "Schedules",
    path: "/schedules",
    icon: Clock3,
  },
  {
    label: "Webhooks",
    path: "/webhooks",
    icon: Webhook,
  },
  {
    label: "Integrations",
    path: "/integrations",
    icon: Plug,
  },
  {
    label: "Credentials",
    path: "/credentials",
    icon: KeyRound,
  },
  {
    label: "Analytics",
    path: "/analytics",
    icon: ChartNoAxesColumn,
  },
  {
    label: "Notifications",
    path: "/notifications",
    icon: Bell,
  },
];

export default function Sidebar({
  onClose,
}: SidebarProps) {
  const user = useAuthStore((state) => state.user);

  const isAuthenticated = useAuthStore(
    (state) => state.isAuthenticated
  );

  const logout = useAuthStore((state) => state.logout);
  const isLoading = useAuthStore((state) => state.isLoading);

  const ownerId = useSettingsStore((state) => state.ownerId);
  const settings = useSettingsStore((state) => state.settings);
  const profile = useSettingsStore((state) => state.profile);

  const notificationOwnerId = useNotificationStore(
    (state) => state.ownerId
  );

  const unreadCount = useNotificationStore(
    (state) => state.unreadCount
  );

  const [failedAvatar, setFailedAvatar] =
    useState<string | null>(null);

  const identity = user as {
    id?: string;
    _id?: string;
  } | null;

  const userId =
    identity?.id ?? identity?._id ?? null;

  const ownsSettings =
    isAuthenticated &&
    Boolean(userId && userId === ownerId);

  const ownsNotifications =
    isAuthenticated &&
    Boolean(userId && userId === notificationOwnerId);

  const unreadBadge =
    ownsNotifications && unreadCount > 0
      ? unreadCount > 99
        ? "99+"
        : String(unreadCount)
      : null;

  const currentProfile =
    ownsSettings && profile?.id === userId
      ? profile
      : null;

  const workspaceName =
    ownsSettings
      ? settings?.workspace.name ?? "My Workspace"
      : "My Workspace";

  const workspaceDescription =
    ownsSettings
      ? settings?.workspace.description ?? ""
      : "";

  const compactMode =
    ownsSettings
      ? settings?.preferences.compactMode ?? false
      : false;

  const displayName =
    currentProfile?.name ?? user?.name ?? "User";

  const displayEmail =
    currentProfile?.email ?? user?.email ?? "";

  const avatar = currentProfile?.avatar ?? null;

  const initials =
    displayName
      .trim()
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((name) => name.charAt(0))
      .join("")
      .toUpperCase() || "U";

  const handleLogout = async () => {
    try {
      await logout();
    } catch {
      // Authentication errors are handled by the store.
    }
  };

  const linkClass = ({
    isActive,
  }: {
    isActive: boolean;
  }) =>
    `flex items-center gap-3 rounded-lg px-3 text-sm font-medium transition-colors ${
      compactMode ? "py-2" : "py-2.5"
    } ${
      isActive
        ? "bg-violet-500/10 text-violet-400"
        : "text-zinc-400 hover:bg-zinc-800/60 hover:text-white"
    }`;

  return (
    <aside className="flex h-full w-64 flex-col border-r border-zinc-800 bg-[#111113]">

      {/* APPLICATION BRANDING */}

      <div className="flex h-20 shrink-0 items-center gap-3 border-b border-zinc-800 px-5">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-violet-600 text-white">
          <BrainCircuit size={23} />
        </div>

        <div className="min-w-0 flex-1">
          <h1 className="font-semibold tracking-tight">
            AgentFlow AI
          </h1>

          <p className="mt-0.5 text-[11px] text-zinc-500">
            Automation workspace
          </p>
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label="Close sidebar"
          className="text-zinc-400 lg:hidden"
        >
          <X size={20} />
        </button>
      </div>

      {/* CURRENT WORKSPACE */}

      <div
        className={`border-b border-zinc-800 ${
          compactMode ? "p-3" : "p-4"
        }`}
      >
        <NavLink
          to="/settings"
          onClick={onClose}
          title={workspaceDescription || workspaceName}
          className="flex items-center gap-3 rounded-lg border border-zinc-800 bg-zinc-950/40 p-3 transition hover:border-violet-500/40"
        >
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-violet-500/10 text-sm font-semibold text-violet-400">
            {workspaceName.trim().charAt(0).toUpperCase() || "W"}
          </div>

          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium">
              {workspaceName}
            </p>

            <p className="mt-1 truncate text-[11px] text-zinc-500">
              {workspaceDescription || "Personal workspace"}
            </p>
          </div>

          <Settings
            size={15}
            className="shrink-0 text-zinc-500"
          />
        </NavLink>
      </div>

      {/* MAIN NAVIGATION */}

      <nav
        aria-label="Main navigation"
        className={`flex-1 overflow-y-auto ${
          compactMode ? "p-3" : "p-4"
        }`}
      >
        <p className="mb-3 px-3 text-[11px] font-medium uppercase tracking-wider text-zinc-500">
          Workspace
        </p>

        <div className="space-y-1">
          {navigation.map((item) => (
            <NavLink
              key={item.path}
              to={item.path}
              onClick={onClose}
              className={linkClass}
            >
              <item.icon size={19} className="shrink-0" />

              <span className="min-w-0 flex-1">
                {item.label}
              </span>

              {item.path === "/notifications" && unreadBadge && (
                <span
                  aria-label={`${unreadCount} unread notifications`}
                  className="flex h-5 min-w-5 items-center justify-center rounded-full bg-violet-600 px-1.5 text-[10px] font-semibold text-white"
                >
                  {unreadBadge}
                </span>
              )}
            </NavLink>
          ))}
        </div>

        {/* PREFERENCES */}

        <div
          className={`border-t border-zinc-800 ${
            compactMode ? "mt-4 pt-3" : "mt-6 pt-5"
          }`}
        >
          <p className="mb-3 px-3 text-[11px] font-medium uppercase tracking-wider text-zinc-500">
            Preferences
          </p>

          <NavLink
            to="/settings"
            onClick={onClose}
            className={linkClass}
          >
            <Settings size={19} />
            Settings
          </NavLink>
        </div>
      </nav>

      {/* USER ACCOUNT */}

      <div
        className={`shrink-0 border-t border-zinc-800 ${
          compactMode ? "p-3" : "p-4"
        }`}
      >
        <NavLink
          to="/settings"
          onClick={onClose}
          className="mb-4 flex items-center gap-3 rounded-lg"
        >
          <div className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-full bg-violet-500/15 text-sm font-semibold text-violet-400">
            {avatar && failedAvatar !== avatar ? (
              <img
                src={avatar}
                alt="Profile avatar"
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover"
                onError={() => setFailedAvatar(avatar)}
              />
            ) : (
              initials
            )}
          </div>

          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium">
              {displayName}
            </p>

            <p className="mt-1 truncate text-xs text-zinc-500">
              {displayEmail}
            </p>
          </div>
        </NavLink>

        <button
          type="button"
          onClick={() => void handleLogout()}
          disabled={isLoading}
          className="flex w-full items-center justify-center gap-2 rounded-lg border border-zinc-800 px-3 py-2.5 text-sm text-zinc-400 transition-colors hover:bg-red-500/5 hover:text-red-400 disabled:opacity-50"
        >
          {isLoading ? (
            <Loader2 size={17} className="animate-spin" />
          ) : (
            <LogOut size={17} />
          )}

          Sign out
        </button>
      </div>
    </aside>
  );
}