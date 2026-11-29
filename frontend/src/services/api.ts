import axios from "axios";

import type {
  InternalAxiosRequestConfig,
} from "axios";

import { useAuthStore } from "../store/auth.store";

interface RetryRequestConfig
  extends InternalAxiosRequestConfig {
  _retry?: boolean;
}

const api = axios.create({
  baseURL:
    import.meta.env.VITE_API_URL ||
    "http://localhost:5000/api",

  withCredentials: true,

  timeout: 10000,

  headers: {
    "Content-Type": "application/json",
  },
});

// Request interceptor
api.interceptors.request.use(
  (config) => {
    const token =
      useAuthStore.getState().accessToken;

    if (token) {
      config.headers.set(
        "Authorization",
        `Bearer ${token}`
      );
    }

    return config;
  },

  (error) => Promise.reject(error)
);

// Response interceptor
api.interceptors.response.use(
  (response) => response,

  async (error) => {
    const originalRequest =
      error.config as
        | RetryRequestConfig
        | undefined;

    if (
      error.response?.status === 401 &&
      originalRequest &&
      !originalRequest._retry &&
      useAuthStore.getState().isAuthenticated
    ) {
      originalRequest._retry = true;

      try {
        const currentToken =
          useAuthStore.getState().accessToken;

        const sentAuthorization =
          originalRequest.headers.get(
            "Authorization"
          );

        const token =
          currentToken &&
          sentAuthorization !== `Bearer ${currentToken}`
            ? currentToken
            : await useAuthStore
                .getState()
                .refreshAccessToken();

        originalRequest.headers.set(
          "Authorization",
          `Bearer ${token}`
        );
      } catch (refreshError) {
        useAuthStore.getState().clearAuth();

        return Promise.reject(refreshError);
      }

      return api(originalRequest);
    }

    return Promise.reject(error);
  }
);

export default api;