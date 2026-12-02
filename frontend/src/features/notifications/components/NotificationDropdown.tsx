import {
  useEffect,
  useId,
  useRef,
  useState,
} from "react";

import { useNavigate } from "react-router-dom";

import {
  Bell,
  BellOff,
  CheckCheck,
  RefreshCw,
  ArrowRight,
  AlertCircle,
  Loader2,
  X,
} from "lucide-react";

import { useNotifications } from "../../../hooks/useNotifications";

import { useAuthStore } from "../../../store/auth.store";

import ExecutionDetails from "../../../components/ExecutionDetails";

import NotificationItem from "./NotificationItem";

import type {
  Notification,
} from "../../../types/notification.types";

// ==========================================
// NOTIFICATION DROPDOWN
// ==========================================

export default function NotificationDropdown() {
  const navigate = useNavigate();

  const dropdownId = useId();

  const containerRef =
    useRef<HTMLDivElement>(null);

  const buttonRef =
    useRef<HTMLButtonElement>(null);

  const [isOpen, setIsOpen] =
    useState(false);

  const [
    selectedExecutionId,
    setSelectedExecutionId,
  ] = useState<string | null>(null);

  const authGeneration = useAuthStore(
    (state) => state.authGeneration
  );

  const {
    recentNotifications,
    unreadCount,
    unreadBadge,
    hasUnread,
    isInitialized,
    isRecentLoading,
    isCountLoading,
    isMutating,
    activeNotificationId,
    recentError,
    countError,
    mutationError,
    refreshDropdown,
    markAsRead,
    markAsUnread,
    markAllAsRead,
    removeNotification,
    clearError,
  } = useNotifications({
    polling: true,
    loadHistory: false,
  });

  // ========================================
  // RESET AFTER ACCOUNT CHANGE
  // ========================================

  useEffect(() => {
    setIsOpen(false);
    setSelectedExecutionId(null);
  }, [authGeneration]);

  // ========================================
  // REFRESH WHEN DROPDOWN OPENS
  // ========================================

  useEffect(() => {
    if (isOpen) {
      void refreshDropdown();
    }
  }, [isOpen, refreshDropdown]);

  // ========================================
  // OUTSIDE CLICK AND ESCAPE HANDLING
  // ========================================

  useEffect(() => {
    if (!isOpen) return;

    const handleOutsideClick = (
      event: PointerEvent
    ) => {
      if (
        event.target instanceof Node &&
        !containerRef.current?.contains(
          event.target
        )
      ) {
        setIsOpen(false);
      }
    };

    const handleEscape = (
      event: KeyboardEvent
    ) => {
      if (event.key === "Escape") {
        setIsOpen(false);
        buttonRef.current?.focus();
      }
    };

    document.addEventListener(
      "pointerdown",
      handleOutsideClick
    );

    document.addEventListener(
      "keydown",
      handleEscape
    );

    return () => {
      document.removeEventListener(
        "pointerdown",
        handleOutsideClick
      );

      document.removeEventListener(
        "keydown",
        handleEscape
      );
    };
  }, [isOpen]);

  // ========================================
  // HANDLE MUTATION ERRORS
  // ========================================

  const runAction = async (
    action: () => Promise<void>
  ) => {
    try {
      await action();
    } catch {
      // The Zustand store exposes
      // mutation errors to the UI.
    }
  };

  // ========================================
  // OPEN RELATED NOTIFICATION RESOURCE
  // ========================================

  const handleOpenNotification = async (
    notification: Notification
  ) => {
    if (isMutating) return;

    const generation =
      useAuthStore.getState().authGeneration;

    const metadata =
      notification.metadata ?? {};

    if (!notification.isRead) {
      try {
        await markAsRead(notification.id);
      } catch {
        // Reading failure should not prevent
        // navigation to the related resource.
      }
    }

    const currentAuth =
      useAuthStore.getState();

    if (
      !currentAuth.isAuthenticated ||
      currentAuth.authGeneration !== generation
    ) {
      return;
    }

    setIsOpen(false);

    if (metadata.executionId) {
      setSelectedExecutionId(
        metadata.executionId
      );
      return;
    }

    if (metadata.workflowId) {
      navigate(
        `/workflow-editor?id=${encodeURIComponent(
          metadata.workflowId
        )}`
      );
      return;
    }

    if (metadata.webhookId) {
      navigate("/webhooks");
      return;
    }

    if (metadata.scheduleId) {
      navigate("/schedules");
      return;
    }

    navigate("/notifications");
  };

  // ========================================
  // DELETE NOTIFICATION
  // ========================================

  const handleDelete = (
    notificationId: string
  ) => {
    if (isMutating) return;

    if (
      !window.confirm(
        "Delete this notification?"
      )
    ) {
      return;
    }

    void runAction(() =>
      removeNotification(notificationId)
    );
  };

  const isRefreshing =
    isRecentLoading || isCountLoading;

  const error =
    mutationError ??
    recentError ??
    countError;

  // ========================================
  // RENDER
  // ========================================

  return (
    <>
      <div
        ref={containerRef}
        className="relative shrink-0"
      >
        {/* NOTIFICATION BELL */}

        <button
          ref={buttonRef}
          type="button"
          aria-label={
            unreadCount > 0
              ? `Notifications, ${unreadCount} unread`
              : "Notifications"
          }
          aria-expanded={isOpen}
          aria-controls={dropdownId}
          title="Notifications"
          onClick={() => {
            setIsOpen((previous) => !previous);
          }}
          className={`relative flex h-10 w-10 items-center justify-center rounded-xl transition-colors ${
            isOpen
              ? "bg-violet-500/10 text-violet-400"
              : "text-zinc-400 hover:bg-zinc-800 hover:text-white"
          }`}
        >
          <Bell size={20} />

          {unreadBadge && (
            <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full border-2 border-[#09090b] bg-violet-600 px-1 text-[9px] font-semibold text-white">
              {unreadBadge}
            </span>
          )}
        </button>

        {/* DROPDOWN PANEL */}

        {isOpen && (
          <section
            id={dropdownId}
            aria-label="Recent notifications"
            className="fixed inset-x-3 top-[70px] z-40 overflow-hidden rounded-2xl border border-zinc-800 bg-[#111113] shadow-2xl sm:absolute sm:inset-x-auto sm:right-0 sm:top-full sm:mt-3 sm:w-[400px]"
          >
            {/* HEADER */}

            <div className="border-b border-zinc-800 p-4">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <h2 className="font-semibold">
                    Notifications
                  </h2>

                  <p className="mt-1 text-xs text-zinc-500">
                    {countError
                      ? "Unread count unavailable"
                      : unreadCount > 0
                        ? `${unreadCount} unread notification${unreadCount === 1 ? "" : "s"}`
                        : "You're all caught up"}
                  </p>
                </div>

                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    title="Refresh notifications"
                    aria-label="Refresh notifications"
                    disabled={
                      isRefreshing ||
                      isMutating
                    }
                    onClick={() =>
                      void refreshDropdown()
                    }
                    className="rounded-lg p-2 text-zinc-500 hover:bg-zinc-800 hover:text-white disabled:opacity-40"
                  >
                    <RefreshCw
                      size={16}
                      className={
                        isRefreshing
                          ? "animate-spin"
                          : ""
                      }
                    />
                  </button>

                  <button
                    type="button"
                    aria-label="Close notifications"
                    onClick={() => {
                      setIsOpen(false);
                      buttonRef.current?.focus();
                    }}
                    className="rounded-lg p-2 text-zinc-500 hover:bg-zinc-800 hover:text-white"
                  >
                    <X size={17} />
                  </button>
                </div>
              </div>

              {/* MARK ALL AS READ */}

              {hasUnread && (
                <button
                  type="button"
                  disabled={isMutating}
                  onClick={() =>
                    void runAction(
                      markAllAsRead
                    )
                  }
                  className="mt-4 flex items-center gap-2 text-xs font-medium text-violet-400 hover:text-violet-300 disabled:opacity-40"
                >
                  <CheckCheck size={15} />
                  Mark all as read
                </button>
              )}
            </div>

            {/* ERROR MESSAGE */}

            {error && (
              <div
                role="alert"
                className="m-3 flex items-start gap-2 rounded-lg border border-red-500/20 bg-red-500/5 p-3 text-xs text-red-400"
              >
                <AlertCircle
                  size={15}
                  className="shrink-0"
                />

                <span className="flex-1 break-words">
                  {error}
                </span>

                <button
                  type="button"
                  aria-label="Dismiss error"
                  onClick={clearError}
                >
                  <X size={14} />
                </button>
              </div>
            )}

            {/* NOTIFICATION LIST */}

            <div className="max-h-[min(430px,55vh)] overflow-y-auto">
              {(!isInitialized ||
                isRecentLoading) &&
              recentNotifications.length === 0 ? (
                <div className="flex min-h-44 items-center justify-center">
                  <Loader2
                    size={25}
                    className="animate-spin text-violet-400"
                  />
                </div>
              ) : recentNotifications.length === 0 ? (
                <div className="px-5 py-10 text-center">
                  <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-zinc-800/60">
                    <BellOff
                      size={24}
                      className="text-zinc-500"
                    />
                  </div>

                  <h3 className="mt-4 text-sm font-medium">
                    {recentError
                      ? "Unable to load notifications"
                      : "No notifications"}
                  </h3>

                  <p className="mt-2 text-xs leading-relaxed text-zinc-500">
                    {recentError
                      ? "Refresh to try again."
                      : "Workflow alerts and execution updates will appear here."}
                  </p>
                </div>
              ) : (
                recentNotifications.map(
                  (notification) => (
                    <NotificationItem
                      key={notification.id}
                      notification={notification}
                      compact
                      disabled={isMutating}
                      isBusy={
                        isMutating &&
                        activeNotificationId ===
                          notification.id
                      }
                      onOpen={(item) =>
                        void handleOpenNotification(
                          item
                        )
                      }
                      onMarkRead={(id) =>
                        void runAction(() =>
                          markAsRead(id)
                        )
                      }
                      onMarkUnread={(id) =>
                        void runAction(() =>
                          markAsUnread(id)
                        )
                      }
                      onDelete={handleDelete}
                    />
                  )
                )
              )}
            </div>

            {/* FOOTER */}

            <div className="border-t border-zinc-800 p-3">
              <button
                type="button"
                onClick={() => {
                  setIsOpen(false);
                  navigate("/notifications");
                }}
                className="flex w-full items-center justify-center gap-2 rounded-lg bg-violet-500/10 px-4 py-3 text-xs font-medium text-violet-400 transition hover:bg-violet-500/20"
              >
                View all notifications

                <ArrowRight size={15} />
              </button>
            </div>
          </section>
        )}
      </div>

      {/* RELATED EXECUTION DETAILS */}

      {selectedExecutionId && (
        <ExecutionDetails
          executionId={selectedExecutionId}
          onClose={() =>
            setSelectedExecutionId(null)
          }
        />
      )}
    </>
  );
}