import {
  CheckCircle2,
  AlertCircle,
  AlertTriangle,
  RefreshCw,
  Webhook,
  Clock3,
  Bell,
  Check,
  Mail,
  Trash2,
  ArrowUpRight,
  Loader2,
} from "lucide-react";

import {
  formatDateTime,
  useDateTimePreferences,
} from "../../../utils/dateTime.utils";

import {
  NOTIFICATION_EVENT_LABELS,
} from "../../../types/notification.types";

import type {
  Notification,
  NotificationEventType,
} from "../../../types/notification.types";

interface NotificationItemProps {
  notification: Notification;
  compact?: boolean;
  disabled?: boolean;
  isBusy?: boolean;

  onOpen?: (
    notification: Notification
  ) => void;

  onMarkRead?: (
    notificationId: string
  ) => void;

  onMarkUnread?: (
    notificationId: string
  ) => void;

  onDelete?: (
    notificationId: string
  ) => void;
}

// ==========================================
// NOTIFICATION EVENT STYLES
// ==========================================

const eventStyles = {
  workflow_completed: {
    icon: CheckCircle2,
    color: "text-emerald-400",
    background: "bg-emerald-500/10",
  },

  workflow_failed: {
    icon: AlertCircle,
    color: "text-red-400",
    background: "bg-red-500/10",
  },

  workflow_recovered: {
    icon: RefreshCw,
    color: "text-emerald-400",
    background: "bg-emerald-500/10",
  },

  retries_exhausted: {
    icon: AlertTriangle,
    color: "text-amber-400",
    background: "bg-amber-500/10",
  },

  webhook_failed: {
    icon: Webhook,
    color: "text-red-400",
    background: "bg-red-500/10",
  },

  schedule_failed: {
    icon: Clock3,
    color: "text-orange-400",
    background: "bg-orange-500/10",
  },
} satisfies Record<
  NotificationEventType,
  {
    icon: typeof Bell;
    color: string;
    background: string;
  }
>;

const fallbackStyle = {
  icon: Bell,
  color: "text-violet-400",
  background: "bg-violet-500/10",
};

const actionButton =
  "rounded-md p-2 text-zinc-500 transition hover:bg-zinc-800 hover:text-white disabled:cursor-not-allowed disabled:opacity-40";

// ==========================================
// NOTIFICATION ITEM
// ==========================================

export default function NotificationItem({
  notification,
  compact = false,
  disabled = false,
  isBusy = false,
  onOpen,
  onMarkRead,
  onMarkUnread,
  onDelete,
}: NotificationItemProps) {
  const dateTimePreferences =
    useDateTimePreferences();

  const style =
    eventStyles[notification.eventType] ??
    fallbackStyle;

  const Icon = style.icon;

  const isDisabled =
    disabled || isBusy;

  const canOpen =
    Boolean(onOpen);

  const timestamp = formatDateTime(
    notification.createdAt,
    dateTimePreferences
  );

  const metadata = notification.metadata ?? {};

  const handleOpen = () => {
    if (!isDisabled) {
      onOpen?.(notification);
    }
  };

  return (
    <article
      className={`relative flex min-w-0 items-start gap-3 border-b border-zinc-800 transition-colors last:border-b-0 ${
        compact ? "p-3" : "p-4 sm:p-5"
      } ${
        notification.isRead
          ? "hover:bg-zinc-800/20"
          : "bg-violet-500/5 hover:bg-violet-500/10"
      }`}
    >
      {/* EVENT ICON */}

      <div
        className={`flex shrink-0 items-center justify-center rounded-xl ${
          compact ? "h-9 w-9" : "h-11 w-11"
        } ${style.background}`}
      >
        <Icon
          size={compact ? 17 : 21}
          className={style.color}
        />
      </div>

      {/* NOTIFICATION CONTENT */}

      <div className="min-w-0 flex-1">
        <div className="flex items-start gap-2">
          {canOpen ? (
            <button
              type="button"
              disabled={isDisabled}
              onClick={handleOpen}
              className="min-w-0 flex-1 text-left text-sm font-medium break-words transition hover:text-violet-400 disabled:opacity-60"
            >
              {notification.title}
            </button>
          ) : (
            <p className="min-w-0 flex-1 break-words text-sm font-medium">
              {notification.title}
            </p>
          )}

          {!notification.isRead && (
            <span
              aria-label="Unread notification"
              className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-violet-500"
            />
          )}
        </div>

        <p
          className={`mt-1 break-words text-xs leading-relaxed text-zinc-400 ${
            compact ? "line-clamp-3" : ""
          }`}
        >
          {notification.message}
        </p>

        {/* EVENT METADATA */}

        {!compact && (
          <div className="mt-3 flex flex-wrap gap-2">
            <span
              className={`rounded-md px-2 py-1 text-[10px] ${style.background} ${style.color}`}
            >
              {NOTIFICATION_EVENT_LABELS[
                notification.eventType
              ] ?? notification.eventType}
            </span>

            {metadata.workflowName && (
              <span className="max-w-full truncate rounded-md bg-zinc-800 px-2 py-1 text-[10px] text-zinc-400">
                {metadata.workflowName}
              </span>
            )}

            {(metadata.retryCount ?? 0) > 0 && (
              <span className="rounded-md bg-violet-500/10 px-2 py-1 text-[10px] text-violet-400">
                {metadata.retryCount} retries
              </span>
            )}
          </div>
        )}

        {/* TIMESTAMP AND ACTIONS */}

        <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
          <time
            dateTime={notification.createdAt}
            className="text-[11px] text-zinc-500"
          >
            {timestamp}
          </time>

          <div className="flex items-center gap-1">
            {isBusy ? (
              <Loader2
                size={16}
                className="animate-spin text-violet-400"
              />
            ) : (
              <>
                {!notification.isRead &&
                  onMarkRead && (
                    <button
                      type="button"
                      title="Mark as read"
                      aria-label="Mark notification as read"
                      disabled={isDisabled}
                      onClick={() =>
                        onMarkRead(notification.id)
                      }
                      className={actionButton}
                    >
                      <Check size={15} />
                    </button>
                  )}

                {notification.isRead &&
                  onMarkUnread && (
                    <button
                      type="button"
                      title="Mark as unread"
                      aria-label="Mark notification as unread"
                      disabled={isDisabled}
                      onClick={() =>
                        onMarkUnread(notification.id)
                      }
                      className={actionButton}
                    >
                      <Mail size={15} />
                    </button>
                  )}

                {canOpen && (
                  <button
                    type="button"
                    title="Open related details"
                    aria-label="Open related details"
                    disabled={isDisabled}
                    onClick={handleOpen}
                    className={actionButton}
                  >
                    <ArrowUpRight size={15} />
                  </button>
                )}

                {onDelete && (
                  <button
                    type="button"
                    title="Delete notification"
                    aria-label="Delete notification"
                    disabled={isDisabled}
                    onClick={() =>
                      onDelete(notification.id)
                    }
                    className={`${actionButton} hover:text-red-400`}
                  >
                    <Trash2 size={15} />
                  </button>
                )}
              </>
            )}
          </div>
        </div>
      </div>
    </article>
  );
}