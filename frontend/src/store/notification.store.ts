import { create } from "zustand";
import axios from "axios";

import { notificationService } from "../services/notification.service";
import { useAuthStore } from "./auth.store";

import {
  NOTIFICATION_CONFIG,
  DEFAULT_NOTIFICATION_PAGINATION,
} from "../types/notification.types";

import type {
  Notification,
  NotificationPagination,
  NotificationQueryParams,
} from "../types/notification.types";

// ==========================================
// STORE INTERFACE
// ==========================================

interface NotificationState {
  ownerId: string | null;

  notifications: Notification[];
  recentNotifications: Notification[];

  unreadCount: number;
  totalCount: number;

  pagination: NotificationPagination;
  query: NotificationQueryParams;

  isInitialized: boolean;
  isLoading: boolean;
  isRecentLoading: boolean;
  isCountLoading: boolean;
  isMutating: boolean;

  activeNotificationId: string | null;

  error: string | null;
  recentError: string | null;
  countError: string | null;
  mutationError: string | null;

  lastUpdated: string | null;

  initialize: (ownerId: string) => Promise<void>;

  fetchNotifications: (
    query?: NotificationQueryParams
  ) => Promise<void>;

  fetchRecent: () => Promise<void>;

  fetchCounts: () => Promise<void>;

  refresh: () => Promise<void>;

  setQuery: (
    query: NotificationQueryParams
  ) => Promise<void>;

  setPage: (page: number) => Promise<void>;

  resetFilters: () => Promise<void>;

  markAsRead: (
    notificationId: string
  ) => Promise<void>;

  markAsUnread: (
    notificationId: string
  ) => Promise<void>;

  markAllAsRead: () => Promise<void>;

  removeNotification: (
    notificationId: string
  ) => Promise<void>;

  clearReadNotifications: () => Promise<void>;

  clearError: () => void;

  clearStore: () => void;
}

// ==========================================
// REQUEST MANAGEMENT
// ==========================================

let storeGeneration = 0;

let listController: AbortController | null = null;

let recentController: AbortController | null = null;

let countController: AbortController | null = null;

let initializationPromise: Promise<void> | null = null;

// ==========================================
// DEFAULT QUERY
// ==========================================

function createDefaultQuery(): NotificationQueryParams {
  return {
    page: 1,
    limit: NOTIFICATION_CONFIG.DEFAULT_PAGE_SIZE,
  };
}

// ==========================================
// INITIAL STATE
// ==========================================

function createInitialState() {
  return {
    ownerId: null,

    notifications: [] as Notification[],

    recentNotifications: [] as Notification[],

    unreadCount: 0,
    totalCount: 0,

    pagination: {
      ...DEFAULT_NOTIFICATION_PAGINATION,
    },

    query: createDefaultQuery(),

    isInitialized: false,
    isLoading: false,
    isRecentLoading: false,
    isCountLoading: false,
    isMutating: false,

    activeNotificationId: null,

    error: null,
    recentError: null,
    countError: null,
    mutationError: null,

    lastUpdated: null,
  };
}

// ==========================================
// AUTHENTICATED OWNER
// ==========================================

function getAuthenticatedOwnerId(): string | null {
  const auth = useAuthStore.getState();

  if (!auth.isAuthenticated || !auth.user) {
    return null;
  }

  const user = auth.user as {
    id?: string;
    _id?: string;
  };

  return user.id ?? user._id ?? null;
}

// ==========================================
// ERROR HANDLING
// ==========================================

function getErrorMessage(
  error: unknown,
  fallback: string
): string {
  if (axios.isAxiosError(error)) {
    const message =
      error.response?.data?.message;

    return typeof message === "string"
      ? message
      : fallback;
  }

  return error instanceof Error
    ? error.message
    : fallback;
}

// ==========================================
// REQUEST CANCELLATION
// ==========================================

function cancelReadRequests(): void {
  listController?.abort();
  recentController?.abort();
  countController?.abort();

  listController = null;
  recentController = null;
  countController = null;
}

// ==========================================
// REQUEST IDENTITY
// ==========================================

interface RequestIdentity {
  ownerId: string;
  generation: number;
  authGeneration: number;
}

function captureIdentity():
  RequestIdentity | null {

  const ownerId =
    useNotificationStore.getState().ownerId;

  if (
    !ownerId ||
    ownerId !== getAuthenticatedOwnerId()
  ) {
    return null;
  }

  return {
    ownerId,

    generation: storeGeneration,

    authGeneration:
      useAuthStore.getState().authGeneration,
  };
}

function isCurrentIdentity(
  identity: RequestIdentity
): boolean {
  return (
    identity.generation === storeGeneration &&
    identity.ownerId ===
      useNotificationStore.getState().ownerId &&
    identity.ownerId ===
      getAuthenticatedOwnerId() &&
    identity.authGeneration ===
      useAuthStore.getState().authGeneration
  );
}

// ==========================================
// NORMALIZE QUERY
// ==========================================

function normalizeQuery(
  query: NotificationQueryParams
): NotificationQueryParams {
  const page =
    Number.isSafeInteger(query.page) &&
    (query.page ?? 0) > 0
      ? query.page!
      : 1;

  const limit =
    Number.isSafeInteger(query.limit) &&
    (query.limit ?? 0) > 0
      ? Math.min(
          query.limit!,
          NOTIFICATION_CONFIG.MAX_PAGE_SIZE
        )
      : NOTIFICATION_CONFIG.DEFAULT_PAGE_SIZE;

  return {
    page,
    limit,

    ...(typeof query.isRead === "boolean"
      ? { isRead: query.isRead }
      : {}),

    ...(query.eventType !== undefined
      ? { eventType: query.eventType }
      : {}),

    ...(query.severity !== undefined
      ? { severity: query.severity }
      : {}),

    ...(query.source !== undefined
      ? { source: query.source }
      : {}),
  };
}

// ==========================================
// NOTIFICATION STORE
// ==========================================

export const useNotificationStore =
  create<NotificationState>((set, get) => ({
    ...createInitialState(),

    // ======================================
    // INITIALIZE ACCOUNT
    // ======================================

    initialize: async (ownerId) => {
      if (
        !ownerId ||
        ownerId !== getAuthenticatedOwnerId()
      ) {
        return;
      }

      if (get().ownerId !== ownerId) {
        get().clearStore();

        set({
          ownerId,
        });
      }

      if (initializationPromise) {
        return initializationPromise;
      }

      if (get().isInitialized) {
        return;
      }

      const identity = captureIdentity();

      if (!identity) return;

      const task = (async () => {
        await Promise.all([
          get().fetchCounts(),
          get().fetchRecent(),
        ]);

        if (isCurrentIdentity(identity)) {
          set({
            isInitialized: true,
          });
        }
      })();

      initializationPromise = task;

      try {
        await task;
      } finally {
        if (initializationPromise === task) {
          initializationPromise = null;
        }
      }
    },

    // ======================================
    // FETCH NOTIFICATION HISTORY
    // ======================================

    fetchNotifications: async (
      requestedQuery
    ) => {
      const identity = captureIdentity();

      if (!identity || get().isMutating) {
        return;
      }

      const query = normalizeQuery(
        requestedQuery ?? get().query
      );

      listController?.abort();

      const controller = new AbortController();

      listController = controller;

      set({
        query,
        isLoading: true,
        error: null,
      });

      try {
        const result =
          await notificationService.getAll(
            query,
            controller.signal
          );

        if (
          !isCurrentIdentity(identity) ||
          controller.signal.aborted ||
          listController !== controller
        ) {
          return;
        }

        // Move to the last valid page when
        // deletion or expiry removes a page.

        if (
          (query.page ?? 1) > 1 &&
          (query.page ?? 1) >
            Math.max(1, result.pagination.totalPages)
        ) {
          await get().fetchNotifications({
            ...query,

            page: Math.max(
              1,
              result.pagination.totalPages
            ),
          });

          return;
        }

        set({
          notifications: result.notifications,

          pagination: result.pagination,

          unreadCount: result.unreadCount,

          lastUpdated: new Date().toISOString(),
        });

      } catch (error) {
        if (
          isCurrentIdentity(identity) &&
          !controller.signal.aborted &&
          listController === controller &&
          !axios.isCancel(error)
        ) {
          set({
            error: getErrorMessage(
              error,
              "Unable to retrieve notifications."
            ),
          });
        }

      } finally {
        if (
          isCurrentIdentity(identity) &&
          listController === controller
        ) {
          listController = null;

          set({
            isLoading: false,
          });
        }
      }
    },

    // ======================================
    // FETCH RECENT NOTIFICATIONS
    // ======================================

    fetchRecent: async () => {
      const identity = captureIdentity();

      if (
        !identity ||
        get().isMutating ||
        recentController
      ) {
        return;
      }

      const controller = new AbortController();

      recentController = controller;

      set({
        isRecentLoading: true,
        recentError: null,
      });

      try {
        const result =
          await notificationService.getAll(
            {
              page: 1,

              limit:
                NOTIFICATION_CONFIG.DROPDOWN_LIMIT,
            },

            controller.signal
          );

        if (
          !isCurrentIdentity(identity) ||
          controller.signal.aborted ||
          recentController !== controller
        ) {
          return;
        }

        set({
          recentNotifications:
            result.notifications,

          unreadCount:
            result.unreadCount,

          totalCount:
            result.pagination.total,

          lastUpdated:
            new Date().toISOString(),
        });

      } catch (error) {
        if (
          isCurrentIdentity(identity) &&
          !controller.signal.aborted &&
          recentController === controller &&
          !axios.isCancel(error)
        ) {
          set({
            recentError: getErrorMessage(
              error,
              "Unable to retrieve recent notifications."
            ),
          });
        }

      } finally {
        if (
          isCurrentIdentity(identity) &&
          recentController === controller
        ) {
          recentController = null;

          set({
            isRecentLoading: false,
          });
        }
      }
    },

    // ======================================
    // FETCH NOTIFICATION COUNTS
    // ======================================

    fetchCounts: async () => {
      const identity = captureIdentity();

      if (
        !identity ||
        get().isMutating ||
        countController
      ) {
        return;
      }

      const controller = new AbortController();

      countController = controller;

      set({
        isCountLoading: true,
        countError: null,
      });

      try {
        const result =
          await notificationService.getCounts(
            controller.signal
          );

        if (
          !isCurrentIdentity(identity) ||
          controller.signal.aborted ||
          countController !== controller
        ) {
          return;
        }

        set({
          unreadCount: result.unreadCount,

          totalCount: result.totalCount,
        });

      } catch (error) {
        if (
          isCurrentIdentity(identity) &&
          !controller.signal.aborted &&
          countController === controller &&
          !axios.isCancel(error)
        ) {
          set({
            countError: getErrorMessage(
              error,
              "Unable to retrieve notification counts."
            ),
          });
        }

      } finally {
        if (
          isCurrentIdentity(identity) &&
          countController === controller
        ) {
          countController = null;

          set({
            isCountLoading: false,
          });
        }
      }
    },

    // ======================================
    // REFRESH NOTIFICATION DATA
    // ======================================

    refresh: async () => {
      if (!captureIdentity() || get().isMutating) {
        return;
      }

      await Promise.all([
        get().fetchNotifications(),
        get().fetchRecent(),
        get().fetchCounts(),
      ]);
    },

    // ======================================
    // FILTERS
    // ======================================

    setQuery: async (query) => {
      if (get().isMutating) return;

      await get().fetchNotifications({
        ...query,
        page: 1,
      });
    },

    setPage: async (page) => {
      if (
        get().isMutating ||
        !Number.isSafeInteger(page) ||
        page < 1
      ) {
        return;
      }

      await get().fetchNotifications({
        ...get().query,
        page,
      });
    },

    resetFilters: async () => {
      if (get().isMutating) return;

      await get().fetchNotifications(
        createDefaultQuery()
      );
    },

    // ======================================
    // MARK AS READ
    // ======================================

    markAsRead: async (notificationId) => {
      await executeMutation(
        notificationId,

        () =>
          notificationService.markAsRead(
            notificationId
          ),

        "Unable to mark notification as read."
      );
    },

    // ======================================
    // MARK AS UNREAD
    // ======================================

    markAsUnread: async (notificationId) => {
      await executeMutation(
        notificationId,

        () =>
          notificationService.markAsUnread(
            notificationId
          ),

        "Unable to mark notification as unread."
      );
    },

    // ======================================
    // MARK ALL AS READ
    // ======================================

    markAllAsRead: async () => {
      await executeMutation(
        null,

        () =>
          notificationService.markAllAsRead(),

        "Unable to mark all notifications as read."
      );
    },

    // ======================================
    // DELETE NOTIFICATION
    // ======================================

    removeNotification: async (
      notificationId
    ) => {
      await executeMutation(
        notificationId,

        () =>
          notificationService.remove(
            notificationId
          ),

        "Unable to delete notification."
      );
    },

    // ======================================
    // CLEAR READ NOTIFICATIONS
    // ======================================

    clearReadNotifications: async () => {
      await executeMutation(
        null,

        () =>
          notificationService.clearRead(),

        "Unable to clear read notifications."
      );
    },

    // ======================================
    // CLEAR ERRORS
    // ======================================

    clearError: () => {
      set({
        error: null,
        recentError: null,
        countError: null,
        mutationError: null,
      });
    },

    // ======================================
    // RESET ACCOUNT STATE
    // ======================================

    clearStore: () => {
      storeGeneration++;

      cancelReadRequests();

      initializationPromise = null;

      set(createInitialState());
    },
  }));

// ==========================================
// SHARED MUTATION HANDLER
// ==========================================

async function executeMutation(
  notificationId: string | null,

  operation: () => Promise<{
    unreadCount: number;
  }>,

  fallbackMessage: string
): Promise<void> {
  const store =
    useNotificationStore.getState();

  const identity = captureIdentity();

  if (!identity) {
    throw new Error(
      "Notification account is unavailable."
    );
  }

  if (store.isMutating) {
    throw new Error(
      "Another notification operation is in progress."
    );
  }

  // Prevent stale reads from overwriting
  // mutation results.

  cancelReadRequests();

  useNotificationStore.setState({
    isMutating: true,

    isLoading: false,
    isRecentLoading: false,
    isCountLoading: false,

    activeNotificationId:
      notificationId,

    mutationError: null,
  });

  try {
    const result = await operation();

    if (!isCurrentIdentity(identity)) {
      return;
    }

    useNotificationStore.setState({
      unreadCount: result.unreadCount,

      isMutating: false,

      activeNotificationId: null,
    });

    // Reload authoritative database state.

    await useNotificationStore
      .getState()
      .refresh();

  } catch (error) {
    if (isCurrentIdentity(identity)) {
      useNotificationStore.setState({
        mutationError: getErrorMessage(
          error,
          fallbackMessage
        ),

        isMutating: false,

        activeNotificationId: null,
      });

      throw error;
    }
  }
}

export default useNotificationStore;