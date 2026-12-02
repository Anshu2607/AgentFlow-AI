import { useCallback, useEffect } from "react";

import { useAuthStore } from "../store/auth.store";
import { useNotificationStore } from "../store/notification.store";

import {
  NOTIFICATION_CONFIG,
  DEFAULT_NOTIFICATION_PAGINATION,
} from "../types/notification.types";

import type {
  Notification,
} from "../types/notification.types";

interface UseNotificationsOptions {
  polling?: boolean;
  pollingIntervalMs?: number;
  loadHistory?: boolean;
  refreshRecentOnFocus?: boolean;
}

interface PollingConsumer {
  interval: number;
  polling: boolean;
  loadHistory: boolean;
  refreshOnFocus: boolean;
}

const EMPTY_NOTIFICATIONS: Notification[] = [];

const DEFAULT_INTERVAL =
  NOTIFICATION_CONFIG.POLLING_INTERVAL_MS;

const consumers = new Map<symbol, PollingConsumer>();

let pollingTimer:
  ReturnType<typeof setInterval> | null = null;

let activeInterval: number | null = null;

let pollingGeneration = 0;
let pollingInProgress = false;
let listenersAttached = false;

// ==========================================
// AUTHENTICATED USER
// ==========================================

function getUserId(user: unknown): string | null {
  if (typeof user !== "object" || user === null) {
    return null;
  }

  const identity = user as {
    id?: unknown;
    _id?: unknown;
  };

  if (typeof identity.id === "string") {
    return identity.id;
  }

  if (typeof identity._id === "string") {
    return identity._id;
  }

  return null;
}

// ==========================================
// POLLING
// ==========================================

async function pollNotifications(): Promise<void> {
  if (
    pollingInProgress ||
    document.visibilityState !== "visible" ||
    !navigator.onLine
  ) {
    return;
  }

  const auth = useAuthStore.getState();
  const store = useNotificationStore.getState();

  const userId = getUserId(auth.user);

  if (
    !auth.isAuthenticated ||
    !userId ||
    store.ownerId !== userId ||
    !store.isInitialized ||
    store.isMutating
  ) {
    return;
  }

  const generation = pollingGeneration;
  const authGeneration = auth.authGeneration;

  pollingInProgress = true;

  try {
    const shouldLoadHistory = Array.from(
      consumers.values()
    ).some((consumer) => consumer.loadHistory);

    const requests: Promise<void>[] = [];

    if (!store.isCountLoading) {
      requests.push(store.fetchCounts());
    }

    if (!store.isRecentLoading) {
      requests.push(store.fetchRecent());
    }

    if (shouldLoadHistory && !store.isLoading) {
      requests.push(store.fetchNotifications());
    }

    await Promise.allSettled(requests);

  } finally {
    if (
      generation === pollingGeneration &&
      authGeneration ===
        useAuthStore.getState().authGeneration
    ) {
      pollingInProgress = false;
    }
  }
}

// ==========================================
// FOCUS AND CONNECTIVITY EVENTS
// ==========================================

function handleFocus(): void {
  const refreshEnabled = Array.from(
    consumers.values()
  ).some((consumer) => consumer.refreshOnFocus);

  if (refreshEnabled) {
    void pollNotifications();
  }
}

function handleVisibility(): void {
  if (document.visibilityState === "visible") {
    handleFocus();
  }
}

function handleOnline(): void {
  if (consumers.size > 0) {
    void pollNotifications();
  }
}

function attachListeners(): void {
  if (listenersAttached) return;

  window.addEventListener("focus", handleFocus);
  window.addEventListener("online", handleOnline);

  document.addEventListener(
    "visibilitychange",
    handleVisibility
  );

  listenersAttached = true;
}

function removeListeners(): void {
  if (!listenersAttached) return;

  window.removeEventListener("focus", handleFocus);
  window.removeEventListener("online", handleOnline);

  document.removeEventListener(
    "visibilitychange",
    handleVisibility
  );

  listenersAttached = false;
}

// ==========================================
// SHARED TIMER
// ==========================================

function stopTimer(): void {
  if (pollingTimer !== null) {
    clearInterval(pollingTimer);
    pollingTimer = null;
  }

  activeInterval = null;
}

function synchronizePolling(): void {
  const pollingIntervals = Array.from(
    consumers.values()
  )
    .filter((consumer) => consumer.polling)
    .map((consumer) => consumer.interval);

  if (pollingIntervals.length === 0) {
    stopTimer();
  } else {
    const interval = Math.min(...pollingIntervals);

    if (
      pollingTimer === null ||
      activeInterval !== interval
    ) {
      stopTimer();

      activeInterval = interval;

      pollingTimer = setInterval(() => {
        void pollNotifications();
      }, interval);
    }
  }

  if (consumers.size > 0) {
    attachListeners();
  } else {
    removeListeners();
  }
}

// ==========================================
// ACCOUNT ISOLATION
// ==========================================

useAuthStore.subscribe((state, previousState) => {
  const currentUserId = getUserId(state.user);
  const previousUserId = getUserId(previousState.user);

  if (
    state.authGeneration !== previousState.authGeneration ||
    currentUserId !== previousUserId ||
    state.isAuthenticated !== previousState.isAuthenticated
  ) {
    pollingGeneration++;
    pollingInProgress = false;

    stopTimer();

    useNotificationStore.getState().clearStore();
  }
});

// ==========================================
// NOTIFICATION HOOK
// ==========================================

export function useNotifications(
  options: UseNotificationsOptions = {}
) {
  const {
    polling = true,
    pollingIntervalMs = DEFAULT_INTERVAL,
    loadHistory = false,
    refreshRecentOnFocus = true,
  } = options;

  const user = useAuthStore((state) => state.user);

  const isAuthenticated = useAuthStore(
    (state) => state.isAuthenticated
  );

  const authGeneration = useAuthStore(
    (state) => state.authGeneration
  );

  const userId = getUserId(user);

  const store = useNotificationStore();

  const initialize = store.initialize;
  const fetchNotifications = store.fetchNotifications;
  const fetchRecent = store.fetchRecent;
  const fetchCounts = store.fetchCounts;

  const ownsNotifications =
    isAuthenticated &&
    userId !== null &&
    userId === store.ownerId;

  // ========================================
  // INITIALIZE ACCOUNT DATA
  // ========================================

  useEffect(() => {
    if (!isAuthenticated || !userId) return;

    let cancelled = false;

    const initializeNotifications = async () => {
      try {
        await initialize(userId);

        if (
          cancelled ||
          useAuthStore.getState().authGeneration !==
            authGeneration
        ) {
          return;
        }

        if (loadHistory) {
          await fetchNotifications();
        }
      } catch {
        // Notification request errors are exposed by the store.
      }
    };

    void initializeNotifications();

    return () => {
      cancelled = true;
    };

  }, [
    isAuthenticated,
    userId,
    authGeneration,
    loadHistory,
    initialize,
    fetchNotifications,
  ]);

  // ========================================
  // REGISTER SHARED POLLING CONSUMER
  // ========================================

  useEffect(() => {
    if (
      !isAuthenticated ||
      !userId ||
      !ownsNotifications
    ) {
      return;
    }

    const consumerId = Symbol("notification-consumer");

    const interval = Math.max(
      15000,
      Number.isFinite(pollingIntervalMs)
        ? pollingIntervalMs
        : DEFAULT_INTERVAL
    );

    consumers.set(consumerId, {
      interval,
      polling,
      loadHistory,
      refreshOnFocus: refreshRecentOnFocus,
    });

    synchronizePolling();

    return () => {
      consumers.delete(consumerId);
      synchronizePolling();
    };

  }, [
    polling,
    pollingIntervalMs,
    loadHistory,
    refreshRecentOnFocus,
    isAuthenticated,
    userId,
    authGeneration,
    ownsNotifications,
  ]);

  // ========================================
  // DROPDOWN REFRESH
  // ========================================

  const refreshDropdown = useCallback(async () => {
    if (!ownsNotifications) return;

    await Promise.all([
      fetchRecent(),
      fetchCounts(),
    ]);
  }, [
    ownsNotifications,
    fetchRecent,
    fetchCounts,
  ]);

  const unreadCount = ownsNotifications
    ? store.unreadCount
    : 0;

  const unreadBadge = unreadCount > 0
    ? unreadCount > 99
      ? "99+"
      : String(unreadCount)
    : null;

  // ========================================
  // PUBLIC HOOK INTERFACE
  // ========================================

  return {
    ownerId: ownsNotifications
      ? store.ownerId
      : null,

    notifications: ownsNotifications
      ? store.notifications
      : EMPTY_NOTIFICATIONS,

    recentNotifications: ownsNotifications
      ? store.recentNotifications
      : EMPTY_NOTIFICATIONS,

    unreadCount,

    totalCount: ownsNotifications
      ? store.totalCount
      : 0,

    unreadBadge,

    hasUnread: unreadCount > 0,

    pagination: ownsNotifications
      ? store.pagination
      : DEFAULT_NOTIFICATION_PAGINATION,

    query: ownsNotifications
      ? store.query
      : {
          page: 1,
          limit: NOTIFICATION_CONFIG.DEFAULT_PAGE_SIZE,
        },

    isInitialized:
      ownsNotifications && store.isInitialized,

    isLoading:
      ownsNotifications && store.isLoading,

    isRecentLoading:
      ownsNotifications && store.isRecentLoading,

    isCountLoading:
      ownsNotifications && store.isCountLoading,

    isMutating:
      ownsNotifications && store.isMutating,

    activeNotificationId: ownsNotifications
      ? store.activeNotificationId
      : null,

    error: ownsNotifications
      ? store.error
      : null,

    recentError: ownsNotifications
      ? store.recentError
      : null,

    countError: ownsNotifications
      ? store.countError
      : null,

    mutationError: ownsNotifications
      ? store.mutationError
      : null,

    lastUpdated: ownsNotifications
      ? store.lastUpdated
      : null,

    fetchNotifications,
    fetchRecent,
    fetchCounts,

    refresh: store.refresh,

    refreshDropdown,

    setQuery: store.setQuery,
    setPage: store.setPage,
    resetFilters: store.resetFilters,

    markAsRead: store.markAsRead,
    markAsUnread: store.markAsUnread,
    markAllAsRead: store.markAllAsRead,

    removeNotification: store.removeNotification,

    clearReadNotifications:
      store.clearReadNotifications,

    clearError: store.clearError,
  };
}

export default useNotifications;