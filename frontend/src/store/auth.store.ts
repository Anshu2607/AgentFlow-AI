import { create } from "zustand";
import axios from "axios";

import { authService } from "../services/auth.service";

import type {
  User,
  LoginInput,
  RegisterInput,
} from "../types/auth.types";

interface AuthState {
  user: User | null;
  accessToken: string | null;

  isAuthenticated: boolean;
  isLoading: boolean;
  isInitialized: boolean;

  error: string | null;

  login: (input: LoginInput) => Promise<void>;

  register: (
    input: RegisterInput
  ) => Promise<void>;

  logout: () => Promise<void>;

  initialize: () => Promise<void>;

  refreshAccessToken: () => Promise<string>;

  clearAuth: () => void;

  clearError: () => void;
}

const getErrorMessage = (
  error: unknown
): string => {
  if (axios.isAxiosError(error)) {
    return (
      error.response?.data?.message ||
      "Unable to connect to the server"
    );
  }

  return "Something went wrong";
};

let refreshPromise: Promise<string> | null = null;

let initializationPromise: Promise<void> | null = null;

export const useAuthStore = create<AuthState>(
  (set, get) => ({
    user: null,
    accessToken: null,

    isAuthenticated: false,
    isLoading: false,
    isInitialized: false,

    error: null,

    login: async (input) => {
      set({
        isLoading: true,
        error: null,
      });

      try {
        const response =
          await authService.login(input);

        set({
          user: response.data.user,
          accessToken: response.data.accessToken,
          isAuthenticated: true,
          isInitialized: true,
          isLoading: false,
        });
      } catch (error) {
        set({
          error: getErrorMessage(error),
          isLoading: false,
        });

        throw error;
      }
    },

    register: async (input) => {
      set({
        isLoading: true,
        error: null,
      });

      try {
        const response =
          await authService.register(input);

        set({
          user: response.data.user,
          accessToken: response.data.accessToken,
          isAuthenticated: true,
          isInitialized: true,
          isLoading: false,
        });
      } catch (error) {
        set({
          error: getErrorMessage(error),
          isLoading: false,
        });

        throw error;
      }
    },

    refreshAccessToken: async () => {
      if (refreshPromise) {
        return refreshPromise;
      }

      refreshPromise = (async () => {
        try {
          const response =
            await authService.refresh();

          const token =
            response.data.accessToken;

          set({
            accessToken: token,
          });

          return token;
        } finally {
          refreshPromise = null;
        }
      })();

      return refreshPromise;
    },

    initialize: async () => {
      if (get().isInitialized) {
        return;
      }

      if (initializationPromise) {
        return initializationPromise;
      }

      initializationPromise = (async () => {
        set({ isLoading: true });

        try {
          const token =
            await get().refreshAccessToken();

          const response =
            await authService.getProfile(token);

          set({
            user: response.data,
            accessToken: token,
            isAuthenticated: true,
            error: null,
          });
        } catch {
          get().clearAuth();
        } finally {
          set({
            isInitialized: true,
            isLoading: false,
          });

          initializationPromise = null;
        }
      })();

      return initializationPromise;
    },

    logout: async () => {
      set({
        isLoading: true,
        error: null,
      });

      try {
        if (refreshPromise) {
          await refreshPromise.catch(() => {});
        }

        await authService.logout();

        get().clearAuth();
      } catch (error) {
        set({
          error: getErrorMessage(error),
        });

        throw error;
      } finally {
        set({
          isLoading: false,
        });
      }
    },

    clearAuth: () => {
      set({
        user: null,
        accessToken: null,
        isAuthenticated: false,
        error: null,
      });
    },

    clearError: () => {
      set({ error: null });
    },
  })
);