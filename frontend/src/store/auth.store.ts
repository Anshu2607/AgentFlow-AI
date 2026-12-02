import { create } from "zustand";
import axios from "axios";

import { authService } from "../services/auth.service";
import { useSettingsStore } from "./settings.store";

import type {
  User,
  LoginInput,
  RegisterInput,
} from "../types/auth.types";

import type {
  UserProfile,
} from "../types/settings.types";

// ==========================================
// AUTHENTICATION STATE
// ==========================================

interface AuthState {
  user: User | null;
  accessToken: string | null;

  isAuthenticated: boolean;
  isLoading: boolean;
  isInitialized: boolean;

  error: string | null;

  authGeneration: number;

  login: (input: LoginInput) => Promise<void>;

  register: (
    input: RegisterInput
  ) => Promise<void>;

  logout: () => Promise<void>;

  initialize: () => Promise<void>;

  refreshAccessToken: () => Promise<string>;

  updateUserProfile: (
    profile: UserProfile
  ) => void;

  clearAuth: () => void;

  clearError: () => void;
}

// ==========================================
// ERROR HANDLING
// ==========================================

const getErrorMessage = (
  error: unknown
): string => {
  if (axios.isAxiosError(error)) {
    const message =
      error.response?.data?.message;

    if (typeof message === "string") {
      return message;
    }

    return "Unable to connect to the server";
  }

  if (error instanceof Error) {
    return error.message;
  }

  return "Something went wrong";
};

// ==========================================
// USER ID NORMALIZATION
// ==========================================

const getUserId = (
  user: User | null
): string | null => {
  if (!user) return null;

  const identity = user as User & {
    id?: string;
    _id?: string;
  };

  return identity.id ?? identity._id ?? null;
};

// ==========================================
// REQUEST LIFECYCLE
// ==========================================

let refreshPromise: Promise<string> | null =
  null;

let initializationPromise: Promise<void> | null =
  null;

// ==========================================
// AUTHENTICATION STORE
// ==========================================

export const useAuthStore = create<AuthState>(
  (set, get) => {

    // ======================================
    // INVALIDATE PREVIOUS ACCOUNT STATE
    // ======================================

    const invalidateAccountState = (): number => {

      const generation =
        get().authGeneration + 1;

      refreshPromise = null;
      initializationPromise = null;

      useSettingsStore
        .getState()
        .clearStore();

      set({
        authGeneration: generation,
        user: null,
        accessToken: null,
        isAuthenticated: false,
      });

      return generation;
    };

    // ======================================
    // INITIALIZE ACCOUNT SETTINGS
    // ======================================

    const initializeSettings = (
      user: User
    ): void => {

      const userId = getUserId(user);

      if (!userId) return;

      void useSettingsStore
        .getState()
        .initialize(userId)
        .catch(() => {
          // Settings errors are handled by
          // the settings store.
          //
          // A settings loading failure
          // must not invalidate a valid login.
        });
    };

    // ======================================
    // STORE STATE AND ACTIONS
    // ======================================

    return {

      user: null,
      accessToken: null,

      isAuthenticated: false,
      isLoading: false,
      isInitialized: false,

      error: null,

      authGeneration: 0,

      // ====================================
      // LOGIN
      // ====================================

      login: async (input) => {

        if (get().isLoading) {
          throw new Error(
            "Another authentication request is in progress."
          );
        }

        const pendingRefresh =
          refreshPromise;

        const generation =
          invalidateAccountState();

        set({
          isLoading: true,
          error: null,
        });

        try {

          if (pendingRefresh) {
            await pendingRefresh.catch(
              () => {}
            );
          }

          const response =
            await authService.login(input);

          if (
            generation !==
            get().authGeneration
          ) {
            throw new Error(
              "Authentication state changed."
            );
          }

          const user =
            response.data.user;

          set({
            user,

            accessToken:
              response.data.accessToken,

            isAuthenticated: true,
            isInitialized: true,
            isLoading: false,
          });

          initializeSettings(user);

        } catch (error) {

          if (
            generation ===
            get().authGeneration
          ) {
            set({
              error: getErrorMessage(error),
              isLoading: false,
              isInitialized: true,
            });
          }

          throw error;
        }
      },

      // ====================================
      // REGISTER
      // ====================================

      register: async (input) => {

        if (get().isLoading) {
          throw new Error(
            "Another authentication request is in progress."
          );
        }

        const pendingRefresh =
          refreshPromise;

        const generation =
          invalidateAccountState();

        set({
          isLoading: true,
          error: null,
        });

        try {

          if (pendingRefresh) {
            await pendingRefresh.catch(
              () => {}
            );
          }

          const response =
            await authService.register(input);

          if (
            generation !==
            get().authGeneration
          ) {
            throw new Error(
              "Authentication state changed."
            );
          }

          const user =
            response.data.user;

          set({
            user,

            accessToken:
              response.data.accessToken,

            isAuthenticated: true,
            isInitialized: true,
            isLoading: false,
          });

          initializeSettings(user);

        } catch (error) {

          if (
            generation ===
            get().authGeneration
          ) {
            set({
              error: getErrorMessage(error),
              isLoading: false,
              isInitialized: true,
            });
          }

          throw error;
        }
      },

      // ====================================
      // REFRESH ACCESS TOKEN
      // ====================================

      refreshAccessToken: async () => {

        if (refreshPromise) {
          return refreshPromise;
        }

        const generation =
          get().authGeneration;

        const request = (async () => {

          try {

            const response =
              await authService.refresh();

            if (
              generation !==
              get().authGeneration
            ) {
              throw new Error(
                "Authentication state changed."
              );
            }

            const token =
              response.data.accessToken;

            if (
              typeof token !== "string" ||
              !token.trim()
            ) {
              throw new Error(
                "Invalid access token received."
              );
            }

            set({
              accessToken: token,
            });

            return token;

          } finally {

            if (
              generation ===
              get().authGeneration
            ) {
              refreshPromise = null;
            }
          }

        })();

        refreshPromise = request;

        return request;
      },

      // ====================================
      // INITIALIZE AUTHENTICATION
      // ====================================

      initialize: async () => {

        if (get().isInitialized) {
          return;
        }

        if (initializationPromise) {
          return initializationPromise;
        }

        const generation =
          get().authGeneration;

        const request = (async () => {

          set({
            isLoading: true,
          });

          try {

            const token =
              await get().refreshAccessToken();

            if (
              generation !==
              get().authGeneration
            ) {
              return;
            }

            const response =
              await authService.getProfile(
                token
              );

            if (
              generation !==
              get().authGeneration
            ) {
              return;
            }

            const user =
              response.data;

            set({
              user,

              accessToken: token,

              isAuthenticated: true,

              error: null,
            });

            initializeSettings(user);

          } catch {

            if (
              generation ===
              get().authGeneration
            ) {
              get().clearAuth();
            }

          } finally {

            if (
              generation ===
              get().authGeneration
            ) {
              set({
                isInitialized: true,
                isLoading: false,
              });

              initializationPromise = null;
            }
          }

        })();

        initializationPromise = request;

        return request;
      },

      // ====================================
      // SYNCHRONIZE USER PROFILE
      // ====================================

      updateUserProfile: (profile) => {

        const state = get();

        if (
          !state.user ||
          !state.isAuthenticated
        ) {
          return;
        }

        const currentUserId =
          getUserId(state.user);

        if (
          currentUserId !== profile.id
        ) {
          return;
        }

        set({
          user: {

            ...state.user,

            name: profile.name,

            email: profile.email,

            avatar: profile.avatar,

            isEmailVerified:
              profile.isEmailVerified,

            lastLogin:
              profile.lastLogin,

            updatedAt:
              profile.updatedAt,
          },
        });
      },

      // ====================================
      // LOGOUT
      // ====================================

      logout: async () => {

        if (get().isLoading) {
          throw new Error(
            "Another authentication request is in progress."
          );
        }

        const generation =
          get().authGeneration;

        set({
          isLoading: true,
          error: null,
        });

        try {

          const pendingRefresh =
            refreshPromise;

          if (pendingRefresh) {
            await pendingRefresh.catch(
              () => {}
            );
          }

          await authService.logout();

        } catch (error) {

          if (
            generation ===
            get().authGeneration
          ) {

            get().clearAuth();

            set({
              error:
                getErrorMessage(error),
            });
          }

          throw error;

        } finally {

          if (
            generation ===
            get().authGeneration
          ) {
            get().clearAuth();
          }
        }
      },

      // ====================================
      // CLEAR AUTHENTICATION
      // ====================================

      clearAuth: () => {

        invalidateAccountState();

        set({
          isAuthenticated: false,
          isInitialized: true,
          isLoading: false,
          error: null,
        });
      },

      // ====================================
      // CLEAR ERROR
      // ====================================

      clearError: () => {
        set({
          error: null,
        });
      },
    };
  }
);

// ==========================================
// SETTINGS PROFILE SYNCHRONIZATION
// ==========================================

useSettingsStore.subscribe(
  (state, previousState) => {

    if (
      state.profile &&
      state.profile !== previousState.profile
    ) {
      useAuthStore
        .getState()
        .updateUserProfile(
          state.profile
        );
    }
  }
);