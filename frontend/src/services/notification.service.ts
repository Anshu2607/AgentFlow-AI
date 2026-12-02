import api from "./api";

import type {
  ApiResponse,
} from "../types/workflow.types";

import type {
  Notification,
  NotificationQueryParams,
  NotificationListResponse,
  NotificationCountResponse,
  UnreadNotificationCountResponse,
  NotificationUpdateResponse,
  NotificationDeleteResponse,
  UpdateNotificationReadInput,
  ClearReadNotificationsInput,
} from "../types/notification.types";

// ==========================================
// API CONFIGURATION
// ==========================================

const BASE_PATH = "/notifications";

function notificationPath(
  notificationId: string
): string {
  return `${BASE_PATH}/${encodeURIComponent(
    notificationId
  )}`;
}

// ==========================================
// NOTIFICATION SERVICE
// ==========================================

export const notificationService = {

  // ========================================
  // GET NOTIFICATION HISTORY
  // ========================================

  async getAll(
    params: NotificationQueryParams = {},
    signal?: AbortSignal
  ): Promise<NotificationListResponse> {

    const response = await api.get<
      ApiResponse<NotificationListResponse>
    >(
      BASE_PATH,
      {
        params,

        ...(signal ? { signal } : {}),
      }
    );

    return response.data.data;
  },

  // ========================================
  // GET INDIVIDUAL NOTIFICATION
  // ========================================

  async getById(
    notificationId: string,
    signal?: AbortSignal
  ): Promise<Notification> {

    const response = await api.get<
      ApiResponse<Notification>
    >(
      notificationPath(notificationId),
      {
        ...(signal ? { signal } : {}),
      }
    );

    return response.data.data;
  },

  // ========================================
  // GET TOTAL AND UNREAD COUNTS
  // ========================================

  async getCounts(
    signal?: AbortSignal
  ): Promise<NotificationCountResponse> {

    const response = await api.get<
      ApiResponse<NotificationCountResponse>
    >(
      `${BASE_PATH}/counts`,
      {
        ...(signal ? { signal } : {}),
      }
    );

    return response.data.data;
  },

  // ========================================
  // GET UNREAD COUNT
  // ========================================

  async getUnreadCount(
    signal?: AbortSignal
  ): Promise<number> {

    const response = await api.get<
      ApiResponse<UnreadNotificationCountResponse>
    >(
      `${BASE_PATH}/unread-count`,
      {
        ...(signal ? { signal } : {}),
      }
    );

    return response.data.data.unreadCount;
  },

  // ========================================
  // UPDATE READ STATUS
  // ========================================

  async setReadStatus(
    notificationId: string,
    isRead: boolean
  ): Promise<NotificationUpdateResponse> {

    const input: UpdateNotificationReadInput = {
      isRead,
    };

    const response = await api.patch<
      ApiResponse<NotificationUpdateResponse>
    >(
      `${notificationPath(notificationId)}/read`,
      input
    );

    return response.data.data;
  },

  // ========================================
  // MARK AS READ
  // ========================================

  async markAsRead(
    notificationId: string
  ): Promise<NotificationUpdateResponse> {

    return notificationService.setReadStatus(
      notificationId,
      true
    );
  },

  // ========================================
  // MARK AS UNREAD
  // ========================================

  async markAsUnread(
    notificationId: string
  ): Promise<NotificationUpdateResponse> {

    return notificationService.setReadStatus(
      notificationId,
      false
    );
  },

  // ========================================
  // MARK ALL AS READ
  // ========================================

  async markAllAsRead():
    Promise<NotificationUpdateResponse> {

    const response = await api.patch<
      ApiResponse<NotificationUpdateResponse>
    >(
      `${BASE_PATH}/read-all`,
      {}
    );

    return response.data.data;
  },

  // ========================================
  // DELETE NOTIFICATION
  // ========================================

  async remove(
    notificationId: string
  ): Promise<NotificationDeleteResponse> {

    const response = await api.delete<
      ApiResponse<NotificationDeleteResponse>
    >(
      notificationPath(notificationId)
    );

    return response.data.data;
  },

  // ========================================
  // CLEAR READ NOTIFICATIONS
  // ========================================

  async clearRead():
    Promise<NotificationDeleteResponse> {

    const input: ClearReadNotificationsInput = {
      confirm: true,
    };

    const response = await api.post<
      ApiResponse<NotificationDeleteResponse>
    >(
      `${BASE_PATH}/clear-read`,
      input
    );

    return response.data.data;
  },
};

export default notificationService;