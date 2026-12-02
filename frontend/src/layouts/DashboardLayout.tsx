import { useEffect, useState } from "react";
import { Outlet } from "react-router-dom";
import { AlertCircle, X } from "lucide-react";

import Sidebar from "../components/Sidebar";
import Header from "../components/Header";

import { useAuthStore } from "../store/auth.store";
import { useSettingsStore } from "../store/settings.store";

import {
  DEFAULT_APPLICATION_PREFERENCES,
} from "../types/settings.types";

import type {
  InterfaceTheme,
} from "../types/settings.types";

// ==========================================
// RESOLVE APPLICATION THEME
// ==========================================

function resolveTheme(
  theme: InterfaceTheme
): "dark" | "light" {
  if (theme === "system") {
    return window.matchMedia(
      "(prefers-color-scheme: light)"
    ).matches
      ? "light"
      : "dark";
  }

  return theme;
}

// ==========================================
// DASHBOARD LAYOUT
// ==========================================

export default function DashboardLayout() {
  const [sidebarOpen, setSidebarOpen] =
    useState(false);

  // ========================================
  // AUTHENTICATION STATE
  // ========================================

  const error = useAuthStore(
    (state) => state.error
  );

  const clearError = useAuthStore(
    (state) => state.clearError
  );

  const authUser = useAuthStore(
    (state) => state.user
  );

  // ========================================
  // SETTINGS STATE
  // ========================================

  const ownerId = useSettingsStore(
    (state) => state.ownerId
  );

  const settings = useSettingsStore(
    (state) => state.settings
  );

  const identity = authUser as
    | {
        id?: string;
        _id?: string;
      }
    | null;

  const userId =
    identity?.id ??
    identity?._id ??
    null;

  const preferences =
    userId &&
    userId === ownerId &&
    settings
      ? settings.preferences
      : DEFAULT_APPLICATION_PREFERENCES;

  const theme = preferences.theme;

  const compactMode =
    preferences.compactMode;

  // ========================================
  // GLOBAL THEME INTEGRATION
  // ========================================

  useEffect(() => {
    const root =
      document.documentElement;

    const mediaQuery =
      window.matchMedia(
        "(prefers-color-scheme: light)"
      );

    const applyTheme = () => {
      const resolved =
        resolveTheme(theme);

      root.setAttribute(
        "data-theme",
        resolved
      );

      root.style.colorScheme =
        resolved;
    };

    applyTheme();

    if (theme === "system") {
      mediaQuery.addEventListener(
        "change",
        applyTheme
      );
    }

    return () => {
      mediaQuery.removeEventListener(
        "change",
        applyTheme
      );

      root.removeAttribute(
        "data-theme"
      );

      root.style.removeProperty(
        "color-scheme"
      );
    };
  }, [theme]);

  // ========================================
  // GLOBAL COMPACT MODE
  // ========================================

  useEffect(() => {
    const root =
      document.documentElement;

    root.setAttribute(
      "data-density",
      compactMode
        ? "compact"
        : "comfortable"
    );

    return () => {
      root.removeAttribute(
        "data-density"
      );
    };
  }, [compactMode]);

  // ========================================
  // RENDER APPLICATION SHELL
  // ========================================

  return (
    <div className="agentflow-shell flex h-screen overflow-hidden">

      {/* MOBILE NAVIGATION OVERLAY */}

      {sidebarOpen && (
        <button
          type="button"
          aria-label="Close navigation"
          onClick={() =>
            setSidebarOpen(false)
          }
          className="fixed inset-0 z-30 bg-black/60 lg:hidden"
        />
      )}

      {/* SIDEBAR */}

      <div
        className={`fixed inset-y-0 left-0 z-40 shrink-0 transition-transform duration-200 lg:static lg:translate-x-0 ${
          sidebarOpen
            ? "translate-x-0"
            : "-translate-x-full"
        }`}
      >
        <Sidebar
          onClose={() =>
            setSidebarOpen(false)
          }
        />
      </div>

      {/* MAIN APPLICATION AREA */}

      <div className="flex min-w-0 flex-1 flex-col">

        <Header
          onMenuClick={() =>
            setSidebarOpen(true)
          }
        />

        <main className="flex-1 overflow-y-auto">

          <div
            className={`agentflow-page mx-auto max-w-[1600px] ${
              compactMode
                ? "p-3 sm:p-4 lg:p-5"
                : "p-4 sm:p-7 lg:p-8"
            }`}
          >

            {/* GLOBAL AUTHENTICATION ERROR */}

            {error && (
              <div
                role="alert"
                className="mb-5 flex items-center gap-3 rounded-lg border border-red-500/20 bg-red-500/10 p-3 text-sm text-red-400"
              >

                <AlertCircle
                  size={18}
                  className="shrink-0"
                />

                <span className="flex-1">
                  {error}
                </span>

                <button
                  type="button"
                  onClick={clearError}
                  aria-label="Dismiss error"
                >
                  <X size={17} />
                </button>

              </div>
            )}

            {/* ACTIVE APPLICATION PAGE */}

            <Outlet />

          </div>

        </main>

      </div>

    </div>
  );
}