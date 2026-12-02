import { useEffect, useState } from "react";

import { Link, useNavigate } from "react-router-dom";

import {
  Bell,
  BellOff,
  CheckCheck,
  Mail,
  MailOpen,
  RefreshCw,
  Trash2,
  Settings,
  Filter,
  ChevronLeft,
  ChevronRight,
  Loader2,
  AlertCircle,
  Inbox,
  X,
} from "lucide-react";

import { useNotifications } from "../hooks/useNotifications";
import { useAuthStore } from "../store/auth.store";
import { useSettingsStore } from "../store/settings.store";

import {
  NOTIFICATION_EVENT_TYPES,
  NOTIFICATION_EVENT_LABELS,
  NOTIFICATION_CONFIG,
} from "../types/notification.types";

import type {
  Notification,
  NotificationQueryParams,
  NotificationEventFilter,
  NotificationSeverityFilter,
  NotificationSourceFilter,
  NotificationReadFilter,
} from "../types/notification.types";

import {
  formatDateTime,
  useDateTimePreferences,
} from "../utils/dateTime.utils";

import NotificationItem from "../features/notifications/components/NotificationItem";
import ExecutionDetails from "../components/ExecutionDetails";

// ==========================================
// STYLES
// ==========================================

const secondaryButton =
  "inline-flex items-center justify-center gap-2 rounded-lg border border-zinc-800 bg-[#111113] px-4 py-2.5 text-xs font-medium text-zinc-400 transition hover:border-zinc-700 hover:text-white disabled:cursor-not-allowed disabled:opacity-40";

const selectClass =
  "w-full rounded-lg border border-zinc-800 bg-[#111113] px-3 py-2.5 text-sm outline-none focus:border-violet-500 disabled:opacity-50";

// ==========================================
// STATISTICS CARD
// ==========================================

function StatCard({
  label,
  value,
  icon: Icon,
  color,
  background,
}: {
  label: string;
  value: number | string;
  icon: typeof Bell;
  color: string;
  background: string;
}) {
  return (
    <div className="flex items-center gap-4 rounded-xl border border-zinc-800 bg-[#111113] p-5">
      <div
        className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl ${background}`}
      >
        <Icon size={23} className={color} />
      </div>

      <div className="min-w-0">
        <p className="text-xs text-zinc-500">
          {label}
        </p>

        <p className={`mt-2 text-2xl font-semibold ${color}`}>
          {value}
        </p>
      </div>
    </div>
  );
}

// ==========================================
// NOTIFICATION CENTER
// ==========================================

export default function Notifications() {
  const navigate = useNavigate();

  const user = useAuthStore((state) => state.user);

  const authGeneration = useAuthStore(
    (state) => state.authGeneration
  );

  const settingsOwnerId = useSettingsStore(
    (state) => state.ownerId
  );

  const settings = useSettingsStore(
    (state) => state.settings
  );

  const dateTimePreferences = useDateTimePreferences();

  const {
    notifications,
    unreadCount,
    totalCount,
    pagination,
    query,
    isInitialized,
    isLoading,
    isCountLoading,
    isMutating,
    activeNotificationId,
    error,
    countError,
    mutationError,
    lastUpdated,
    refresh,
    setQuery,
    setPage,
    resetFilters,
    markAsRead,
    markAsUnread,
    markAllAsRead,
    removeNotification,
    clearReadNotifications,
    clearError,
  } = useNotifications({
    polling: false,
    loadHistory: true,
    refreshRecentOnFocus: false,
  });

  const [selectedExecutionId, setSelectedExecutionId] =
    useState<string | null>(null);

  // The header manages shared notification polling.
  // This page loads the complete filtered history.

  const identity = user as {
    id?: string;
    _id?: string;
  } | null;

  const userId =
    identity?.id ?? identity?._id ?? null;

  const inAppEnabled =
    userId &&
    settingsOwnerId === userId
      ? settings?.notificationPreferences.inAppEnabled ?? true
      : true;

  useEffect(() => {
    setSelectedExecutionId(null);
  }, [authGeneration]);

  // ========================================
  // FILTER VALUES
  // ========================================

  const readFilter: NotificationReadFilter =
    query.isRead === true
      ? "read"
      : query.isRead === false
        ? "unread"
        : "all";

  const eventFilter: NotificationEventFilter =
    query.eventType ?? "all";

  const severityFilter: NotificationSeverityFilter =
    query.severity ?? "all";

  const sourceFilter: NotificationSourceFilter =
    query.source ?? "all";

  const hasFilters =
    readFilter !== "all" ||
    eventFilter !== "all" ||
    severityFilter !== "all" ||
    sourceFilter !== "all";

  const isRefreshing =
    isLoading || isCountLoading;

  const displayError =
    mutationError ?? error ?? countError;

  const readCount =
    Math.max(0, totalCount - unreadCount);

  // ========================================
  // ACTION HANDLER
  // ========================================

  const runAction = async (
    action: () => Promise<void>
  ) => {
    try {
      await action();
    } catch {
      // Mutation errors are exposed by the store.
    }
  };

  // ========================================
  // UPDATE FILTERS
  // ========================================

  const applyFilters = (
    nextRead: NotificationReadFilter,
    nextEvent: NotificationEventFilter,
    nextSeverity: NotificationSeverityFilter,
    nextSource: NotificationSourceFilter
  ) => {
    const nextQuery: NotificationQueryParams = {
      page: 1,
      limit: query.limit ?? NOTIFICATION_CONFIG.DEFAULT_PAGE_SIZE,
    };

    if (nextRead !== "all") {
      nextQuery.isRead = nextRead === "read";
    }

    if (nextEvent !== "all") {
      nextQuery.eventType = nextEvent;
    }

    if (nextSeverity !== "all") {
      nextQuery.severity = nextSeverity;
    }

    if (nextSource !== "all") {
      nextQuery.source = nextSource;
    }

    void setQuery(nextQuery);
  };

  // ========================================
  // OPEN RELATED RESOURCE
  // ========================================

  const handleOpenNotification = async (
    notification: Notification
  ) => {
    if (isMutating) return;

    const generation =
      useAuthStore.getState().authGeneration;

    if (!notification.isRead) {
      try {
        await markAsRead(notification.id);
      } catch {
        // Allow inspection even if marking read fails.
      }
    }

    const currentAuth = useAuthStore.getState();

    if (
      !currentAuth.isAuthenticated ||
      currentAuth.authGeneration !== generation
    ) {
      return;
    }

    const metadata = notification.metadata ?? {};

    if (metadata.executionId) {
      setSelectedExecutionId(metadata.executionId);
      return;
    }

    if (metadata.workflowId) {
      navigate(
        `/workflow-editor?id=${encodeURIComponent(metadata.workflowId)}`
      );
      return;
    }

    if (metadata.webhookId) {
      navigate("/webhooks");
      return;
    }

    if (metadata.scheduleId) {
      navigate("/schedules");
    }
  };

  const hasRelatedResource = (
    notification: Notification
  ): boolean => {
    const metadata = notification.metadata;

    return Boolean(
      metadata?.executionId ||
      metadata?.workflowId ||
      metadata?.webhookId ||
      metadata?.scheduleId
    );
  };

  // ========================================
  // DELETE OPERATIONS
  // ========================================

  const handleDelete = (notificationId: string) => {
    if (isMutating) return;

    if (!window.confirm("Delete this notification?")) {
      return;
    }

    void runAction(() =>
      removeNotification(notificationId)
    );
  };

  const handleClearRead = () => {
    if (isMutating) return;

    if (
      !window.confirm(
        "Delete all read notifications? Unread notifications will be preserved."
      )
    ) {
      return;
    }

    void runAction(clearReadNotifications);
  };

  // ========================================
  // RENDER
  // ========================================

  return (
    <div className="min-w-0 space-y-6">

      {/* PAGE HEADER */}

      <header className="flex flex-col justify-between gap-4 xl:flex-row xl:items-center">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight">
            Notification Center
          </h1>

          <p className="mt-2 text-sm text-zinc-400">
            Monitor workflow events, execution alerts and automation updates.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={isRefreshing || isMutating}
            onClick={() => void refresh()}
            className={secondaryButton}
          >
            <RefreshCw
              size={16}
              className={isRefreshing ? "animate-spin" : ""}
            />
            Refresh
          </button>

          <Link
            to="/settings?tab=notifications"
            className={secondaryButton}
          >
            <Settings size={16} />
            Preferences
          </Link>

          <button
            type="button"
            disabled={isMutating || unreadCount === 0}
            onClick={() => void runAction(markAllAsRead)}
            className="inline-flex items-center gap-2 rounded-lg bg-violet-600 px-4 py-2.5 text-xs font-medium text-white transition hover:bg-violet-500 disabled:opacity-40"
          >
            <CheckCheck size={17} />
            Mark all as read
          </button>
        </div>
      </header>

      {/* DELIVERY STATUS */}

      {!inAppEnabled && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-500/20 bg-amber-500/5 p-4">
          <div className="flex items-start gap-3">
            <BellOff
              size={21}
              className="shrink-0 text-amber-400"
            />

            <div>
              <p className="text-sm font-medium text-amber-400">
                In-app notifications are disabled
              </p>

              <p className="mt-1 text-xs text-zinc-400">
                New notifications will not be delivered.
                Existing notification history remains available.
              </p>
            </div>
          </div>

          <Link
            to="/settings?tab=notifications"
            className="text-xs font-medium text-violet-400"
          >
            Manage preferences
          </Link>
        </div>
      )}

      {/* NOTIFICATION STATISTICS */}

      <section className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard
          label="Total notifications"
          value={isInitialized && !countError ? totalCount : "—"}
          icon={Inbox}
          color="text-violet-400"
          background="bg-violet-500/10"
        />

        <StatCard
          label="Unread notifications"
          value={isInitialized && !countError ? unreadCount : "—"}
          icon={Mail}
          color="text-blue-400"
          background="bg-blue-500/10"
        />

        <StatCard
          label="Read notifications"
          value={isInitialized && !countError ? readCount : "—"}
          icon={MailOpen}
          color="text-emerald-400"
          background="bg-emerald-500/10"
        />
      </section>

      {/* ERROR MESSAGE */}

      {displayError && (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-xl border border-red-500/20 bg-red-500/5 p-4 text-sm text-red-400"
        >
          <AlertCircle size={19} className="shrink-0" />

          <span className="flex-1 wrap-break-word">
            {displayError}
          </span>

          <button
            type="button"
            aria-label="Dismiss notification error"
            onClick={clearError}
          >
            <X size={17} />
          </button>
        </div>
      )}

      {/* NOTIFICATION FILTERS */}

      <section className="space-y-4 rounded-xl border border-zinc-800 bg-[#111113] p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Filter size={16} className="text-violet-400" />

            <h2 className="text-sm font-medium">
              Filter notifications
            </h2>
          </div>

          {hasFilters && (
            <button
              type="button"
              disabled={isMutating}
              onClick={() => void resetFilters()}
              className="text-xs text-violet-400 hover:text-violet-300 disabled:opacity-40"
            >
              Reset filters
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">

          <select
            aria-label="Filter by read status"
            value={readFilter}
            disabled={isMutating}
            onChange={(event) =>
              applyFilters(
                event.target.value as NotificationReadFilter,
                eventFilter,
                severityFilter,
                sourceFilter
              )
            }
            className={selectClass}
          >
            <option value="all">All notifications</option>
            <option value="unread">Unread</option>
            <option value="read">Read</option>
          </select>

          <select
            aria-label="Filter by event type"
            value={eventFilter}
            disabled={isMutating}
            onChange={(event) =>
              applyFilters(
                readFilter,
                event.target.value as NotificationEventFilter,
                severityFilter,
                sourceFilter
              )
            }
            className={selectClass}
          >
            <option value="all">All events</option>

            {NOTIFICATION_EVENT_TYPES.map((eventType) => (
              <option key={eventType} value={eventType}>
                {NOTIFICATION_EVENT_LABELS[eventType]}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by severity"
            value={severityFilter}
            disabled={isMutating}
            onChange={(event) =>
              applyFilters(
                readFilter,
                eventFilter,
                event.target.value as NotificationSeverityFilter,
                sourceFilter
              )
            }
            className={selectClass}
          >
            <option value="all">All severities</option>
            <option value="info">Information</option>
            <option value="success">Success</option>
            <option value="warning">Warning</option>
            <option value="error">Error</option>
          </select>

          <select
            aria-label="Filter by source"
            value={sourceFilter}
            disabled={isMutating}
            onChange={(event) =>
              applyFilters(
                readFilter,
                eventFilter,
                severityFilter,
                event.target.value as NotificationSourceFilter
              )
            }
            className={selectClass}
          >
            <option value="all">All sources</option>
            <option value="execution">Workflow execution</option>
            <option value="webhook">Webhook</option>
            <option value="schedule">Scheduled workflow</option>
            <option value="system">System</option>
          </select>

        </div>
      </section>

      {/* HISTORY HEADER */}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-semibold">
            Notification history
          </h2>

          <p className="mt-1 text-xs text-zinc-500">
            {pagination.total} matching notification
            {pagination.total === 1 ? "" : "s"}
          </p>
        </div>

        <button
          type="button"
          disabled={isMutating || readCount === 0 || Boolean(countError)}
          onClick={handleClearRead}
          className={`${secondaryButton} hover:text-red-400`}
        >
          <Trash2 size={15} />
          Clear read notifications
        </button>
      </div>

      {/* NOTIFICATION HISTORY */}

      {isLoading || !isInitialized ? (
        <div className="flex min-h-72 items-center justify-center">
          <Loader2
            size={29}
            className="animate-spin text-violet-400"
          />
        </div>
      ) : error ? (
        <div className="rounded-xl border border-zinc-800 bg-[#111113] p-10 text-center">
          <AlertCircle size={30} className="mx-auto text-red-400" />

          <h3 className="mt-4 font-semibold">
            Unable to load notifications
          </h3>

          <button
            type="button"
            onClick={() => void refresh()}
            className={`${secondaryButton} mt-5`}
          >
            <RefreshCw size={15} />
            Try again
          </button>
        </div>
      ) : notifications.length === 0 ? (
        <div className="rounded-xl border border-dashed border-zinc-800 bg-[#111113] px-6 py-16 text-center">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-violet-500/10">
            <Bell size={29} className="text-violet-400" />
          </div>

          <h3 className="mt-5 font-semibold">
            {hasFilters
              ? "No matching notifications"
              : "No notifications yet"}
          </h3>

          <p className="mt-2 text-sm text-zinc-500">
            {hasFilters
              ? "Try changing your notification filters."
              : "Workflow alerts and automation updates will appear here."}
          </p>

          {hasFilters && (
            <button
              type="button"
              onClick={() => void resetFilters()}
              className={`${secondaryButton} mt-5`}
            >
              Reset filters
            </button>
          )}
        </div>
      ) : (
        <div className="overflow-hidden rounded-xl border border-zinc-800 bg-[#111113]">
          {notifications.map((notification) => (
            <NotificationItem
              key={notification.id}
              notification={notification}
              disabled={isMutating}
              isBusy={
                isMutating &&
                activeNotificationId === notification.id
              }
              {...(
                hasRelatedResource(notification)
                  ? {
                      onOpen: (item: Notification) =>
                        void handleOpenNotification(item),
                    }
                  : {}
              )}
              onMarkRead={(id) =>
                void runAction(() => markAsRead(id))
              }
              onMarkUnread={(id) =>
                void runAction(() => markAsUnread(id))
              }
              onDelete={handleDelete}
            />
          ))}
        </div>
      )}

      {/* PAGINATION */}

      {!isLoading && !error && pagination.totalPages > 1 && (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs text-zinc-500">
            Page {pagination.page} of {pagination.totalPages}
          </p>

          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={
                !pagination.hasPreviousPage ||
                isMutating
              }
              onClick={() =>
                void setPage(Math.max(1, pagination.page - 1))
              }
              className={secondaryButton}
            >
              <ChevronLeft size={16} />
              Previous
            </button>

            <button
              type="button"
              disabled={
                !pagination.hasNextPage ||
                isMutating
              }
              onClick={() =>
                void setPage(pagination.page + 1)
              }
              className={secondaryButton}
            >
              Next
              <ChevronRight size={16} />
            </button>
          </div>
        </div>
      )}

      {/* RETENTION INFORMATION */}

      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-zinc-500">
        <p>
          Notifications are retained for{" "}
          {NOTIFICATION_CONFIG.RETENTION_DAYS} days.
        </p>

        {lastUpdated && (
          <p>
            Last synchronized:{" "}
            {formatDateTime(lastUpdated, dateTimePreferences)}
          </p>
        )}
      </div>

      {/* EXECUTION DETAILS */}

      {selectedExecutionId && (
        <ExecutionDetails
          executionId={selectedExecutionId}
          onClose={() => setSelectedExecutionId(null)}
        />
      )}

    </div>
  );
}