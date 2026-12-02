import { useState } from "react";

import {
  Link,
  useLocation,
} from "react-router-dom";

import {
  Menu,
  ChevronRight,
} from "lucide-react";

import { useAuthStore } from "../store/auth.store";
import { useSettingsStore } from "../store/settings.store";

import NotificationDropdown from "../features/notifications/components/NotificationDropdown";

interface HeaderProps {
  onMenuClick: () => void;
}

// ==========================================
// PAGE TITLES
// ==========================================

const pageTitles: Record<string, string> = {
  "/dashboard": "Overview",
  "/workflows": "Workflows",
  "/workflow-editor": "Workflow Editor",
  "/ai-generator": "AI Generator",
  "/executions": "Executions",
  "/schedules": "Schedules",
  "/webhooks": "Webhooks",
  "/integrations": "Integrations",
  "/credentials": "Credentials",
  "/analytics": "Analytics",
  "/notifications": "Notifications",
  "/settings": "Settings",
};

// ==========================================
// HEADER COMPONENT
// ==========================================

export default function Header({
  onMenuClick,
}: HeaderProps) {
  const location = useLocation();

  const user = useAuthStore(
    (state) => state.user
  );

  const isAuthenticated = useAuthStore(
    (state) => state.isAuthenticated
  );

  const ownerId = useSettingsStore(
    (state) => state.ownerId
  );

  const settings = useSettingsStore(
    (state) => state.settings
  );

  const profile = useSettingsStore(
    (state) => state.profile
  );

  const [failedAvatar, setFailedAvatar] =
    useState<string | null>(null);

  const identity = user as
    | {
        id?: string;
        _id?: string;
      }
    | null;

  const userId =
    identity?.id ??
    identity?._id ??
    null;

  const ownsSettings =
    isAuthenticated &&
    Boolean(
      userId &&
      userId === ownerId
    );

  const currentProfile =
    ownsSettings &&
    profile?.id === userId
      ? profile
      : null;

  const workspaceName =
    ownsSettings
      ? settings?.workspace.name ??
        "My Workspace"
      : "My Workspace";

  const compactMode =
    ownsSettings
      ? settings?.preferences.compactMode ??
        false
      : false;

  const displayName =
    currentProfile?.name ??
    user?.name ??
    "User";

  const avatar =
    currentProfile?.avatar ?? null;

  const role =
    currentProfile?.role ??
    user?.role ??
    "user";

  const pageTitle =
    pageTitles[location.pathname] ||
    "Workspace";

  return (
    <header
      className={`relative z-30 flex shrink-0 items-center justify-between gap-3 border-b border-zinc-800 bg-[#09090b] px-4 sm:px-7 ${
        compactMode
          ? "h-14"
          : "h-16"
      }`}
    >

      {/* WORKSPACE BREADCRUMB */}

      <div className="flex min-w-0 items-center gap-3">

        <button
          type="button"
          onClick={onMenuClick}
          aria-label="Open sidebar"
          className="shrink-0 p-2 text-zinc-400 hover:text-white lg:hidden"
        >
          <Menu size={22} />
        </button>

        <div className="flex min-w-0 items-center gap-2 text-sm">

          <Link
            to="/dashboard"
            title={workspaceName}
            className="hidden max-w-[180px] truncate text-zinc-500 hover:text-violet-400 sm:inline"
          >
            {workspaceName}
          </Link>

          <ChevronRight
            size={14}
            className="hidden shrink-0 text-zinc-600 sm:block"
          />

          <span className="truncate font-medium">
            {pageTitle}
          </span>

        </div>

      </div>

      {/* HEADER ACTIONS */}

      <div className="flex shrink-0 items-center gap-2 sm:gap-4">

        {/* NOTIFICATION CENTER */}

        {isAuthenticated && (
          <NotificationDropdown />
        )}

        {/* SEPARATOR */}

        <div
          aria-hidden="true"
          className="h-7 w-px bg-zinc-800"
        />

        {/* ACCOUNT INFORMATION */}

        <div className="hidden text-right md:block">

          <p className="max-w-[160px] truncate text-xs font-medium">
            {displayName}
          </p>

          <p className="mt-1 text-[11px] capitalize text-zinc-500">
            {role} account
          </p>

        </div>

        {/* PROFILE AVATAR */}

        <Link
          to="/settings"
          title="Open account settings"
          aria-label="Open account settings"
          className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-full bg-violet-600 text-sm font-semibold text-white"
        >

          {avatar && failedAvatar !== avatar ? (

            <img
              src={avatar}
              alt="Profile avatar"
              referrerPolicy="no-referrer"
              className="h-full w-full object-cover"
              onError={() =>
                setFailedAvatar(avatar)
              }
            />

          ) : (

            displayName
              .trim()
              .charAt(0)
              .toUpperCase() || "U"

          )}

        </Link>

      </div>

    </header>
  );
}