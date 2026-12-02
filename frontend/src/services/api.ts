import axios from "axios";

import type {
  InternalAxiosRequestConfig,
} from "axios";

import {
  useAuthStore,
} from "../store/auth.store";

// ==========================================
// API CONFIGURATION
// ==========================================

function resolveApiBaseUrl(): string {

  const configuredUrl =
    import.meta.env.VITE_API_URL?.trim();

  const fallbackUrl =
    import.meta.env.PROD
      ? "/api"
      : "http://localhost:5000/api";

  const value =
    configuredUrl || fallbackUrl;

  const url = new URL(
    value,
    window.location.origin
  );

  if (
    !["http:", "https:"].includes(url.protocol) ||
    url.username ||
    url.password ||
    url.search ||
    url.hash
  ) {
    throw new Error(
      "Invalid API URL configuration."
    );
  }

  if (
    import.meta.env.PROD &&
    url.protocol !== "https:"
  ) {
    throw new Error(
      "Production API connections require HTTPS."
    );
  }

  return url.href.replace(/\/+$/, "");
}

const API_BASE_URL =
  resolveApiBaseUrl();

// ==========================================
// REQUEST CONFIGURATION
// ==========================================

interface RetryRequestConfig
  extends InternalAxiosRequestConfig {

  _retry?: boolean;

  _authGeneration?: number;
}

// ==========================================
// AXIOS INSTANCE
// ==========================================

const api = axios.create({

  baseURL: API_BASE_URL,

  withCredentials: true,

  timeout: 10000,

  headers: {
    "Content-Type": "application/json",
  },
});

// ==========================================
// AUTHENTICATION ENDPOINT DETECTION
// ==========================================

const isAuthenticationEndpoint = (
  url?: string
): boolean => {

  if (!url) return false;

  const pathname = url
    .split("?")[0]
    ?.replace(/\/+$/, "") ?? "";

  return /\/?auth\/(login|register|refresh|logout)$/
    .test(pathname);
};

// ==========================================
// API DESTINATION VALIDATION
// ==========================================

function validateRequestDestination(
  request: RetryRequestConfig
): void {

  const requestUrl =
    request.url ?? "";

  // Prevent absolute URL overrides from
  // forwarding authentication to other hosts.

  if (
    /^[a-z][a-z\d+.-]*:/i.test(requestUrl) ||
    requestUrl.startsWith("//") ||
    requestUrl.includes("\\")
  ) {
    throw new Error(
      "Only relative API request URLs are permitted."
    );
  }

  if (
    request.baseURL !== API_BASE_URL
  ) {
    throw new Error(
      "API base URL override is not permitted."
    );
  }

  const destination = new URL(
    requestUrl.replace(/^\/+/, ""),
    `${API_BASE_URL}/`
  );

  const base = new URL(API_BASE_URL);

  const basePath =
    base.pathname.replace(/\/+$/, "");

  if (
    destination.origin !== base.origin ||
    (
      destination.pathname !== basePath &&
      !destination.pathname.startsWith(
        `${basePath}/`
      )
    )
  ) {
    throw new Error(
      "Request destination is outside the API."
    );
  }
}

// ==========================================
// REQUEST INTERCEPTOR
// ==========================================

api.interceptors.request.use(

  (config) => {

    const request =
      config as RetryRequestConfig;

    validateRequestDestination(request);

    const auth =
      useAuthStore.getState();

    if (request.signal?.aborted) {

      throw new axios.CanceledError(
        "Request cancelled."
      );
    }

    if (
      request._authGeneration === undefined
    ) {

      request._authGeneration =
        auth.authGeneration;
    }

    if (
      request._authGeneration !==
      auth.authGeneration
    ) {

      throw new axios.CanceledError(
        "Authentication state changed."
      );
    }

    const token = auth.accessToken;

    if (token) {

      request.headers.set(
        "Authorization",
        `Bearer ${token}`
      );

    } else if (request._retry) {

      request.headers.delete(
        "Authorization"
      );
    }

    return request;
  },

  (error) =>
    Promise.reject(error)
);

// ==========================================
// RESPONSE INTERCEPTOR
// ==========================================

api.interceptors.response.use(

  (response) => {

    const request =
      response.config as RetryRequestConfig;

    const currentGeneration =
      useAuthStore.getState().authGeneration;

    if (
      request._authGeneration !== undefined &&
      request._authGeneration !== currentGeneration
    ) {

      return Promise.reject(
        new axios.CanceledError(
          "Authentication state changed."
        )
      );
    }

    return response;
  },

  async (error: unknown) => {

    if (
      axios.isCancel(error) ||
      !axios.isAxiosError(error)
    ) {

      return Promise.reject(error);
    }

    const originalRequest =
      error.config as
        | RetryRequestConfig
        | undefined;

    if (!originalRequest) {

      return Promise.reject(error);
    }

    const auth =
      useAuthStore.getState();

    // Reject outdated account responses.

    if (
      originalRequest._authGeneration !== undefined &&
      originalRequest._authGeneration !==
        auth.authGeneration
    ) {

      return Promise.reject(
        new axios.CanceledError(
          "Authentication state changed."
        )
      );
    }

    // ======================================
    // AUTOMATIC TOKEN REFRESH
    // ======================================

    if (
      error.response?.status === 401 &&
      !originalRequest._retry &&
      auth.isAuthenticated &&
      !isAuthenticationEndpoint(
        originalRequest.url
      )
    ) {

      originalRequest._retry = true;

      const generation =
        auth.authGeneration;

      try {

        const currentToken =
          useAuthStore.getState().accessToken;

        const sentAuthorization =
          originalRequest.headers.get(
            "Authorization"
          );

        const token =
          currentToken &&
          sentAuthorization !==
            `Bearer ${currentToken}`

            ? currentToken

            : await useAuthStore
                .getState()
                .refreshAccessToken();

        const latestAuth =
          useAuthStore.getState();

        if (
          generation !==
            latestAuth.authGeneration ||
          !latestAuth.isAuthenticated
        ) {

          throw new axios.CanceledError(
            "Authentication state changed."
          );
        }

        if (originalRequest.signal?.aborted) {

          throw new axios.CanceledError(
            "Request cancelled."
          );
        }

        originalRequest.headers.set(
          "Authorization",
          `Bearer ${token}`
        );

        return api(originalRequest);

      } catch (refreshError) {

        if (
          !axios.isCancel(refreshError) &&
          generation ===
            useAuthStore.getState().authGeneration
        ) {

          useAuthStore.getState().clearAuth();
        }

        return Promise.reject(
          refreshError
        );
      }
    }

    return Promise.reject(error);
  }
);

// ==========================================
// EXPORT API CLIENT
// ==========================================

export default api;