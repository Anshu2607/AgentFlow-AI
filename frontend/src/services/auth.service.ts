import axios from "axios";

import type {
  AuthResponse,
  LoginInput,
  RegisterInput,
  RefreshResponse,
  ProfileResponse,
} from "../types/auth.types";

const authApi = axios.create({
  baseURL:
    import.meta.env.VITE_API_URL ||
    "http://localhost:5000/api",

  withCredentials: true,

  timeout: 10000,

  headers: {
    "Content-Type": "application/json",
  },
});

export const authService = {
  async register(input: RegisterInput) {
    const response =
      await authApi.post<AuthResponse>(
        "/auth/register",
        input
      );

    return response.data;
  },

  async login(input: LoginInput) {
    const response =
      await authApi.post<AuthResponse>(
        "/auth/login",
        input
      );

    return response.data;
  },

  async refresh() {
    const response =
      await authApi.post<RefreshResponse>(
        "/auth/refresh"
      );

    return response.data;
  },

  async logout() {
    const response = await authApi.post(
      "/auth/logout"
    );

    return response.data;
  },

  async getProfile(accessToken: string) {
    const response =
      await authApi.get<ProfileResponse>(
        "/auth/me",
        {
          headers: {
            Authorization: `Bearer ${accessToken}`,
          },
        }
      );

    return response.data;
  },
};