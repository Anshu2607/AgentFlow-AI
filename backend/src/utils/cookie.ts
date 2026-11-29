import type {
  Response,
  CookieOptions,
} from "express";

import { env } from "../config/env.js";

const COOKIE_NAME = "refreshToken";

const cookieOptions: CookieOptions = {
  httpOnly: true,

  secure: env.NODE_ENV === "production",

  sameSite: "strict",

  path: "/api/auth",
};

export const setRefreshCookie = (
  res: Response,
  refreshToken: string
): void => {
  res.cookie(
    COOKIE_NAME,
    refreshToken,
    {
      ...cookieOptions,
      maxAge: 7 * 24 * 60 * 60 * 1000,
    }
  );
};

export const clearRefreshCookie = (
  res: Response
): void => {
  res.clearCookie(
    COOKIE_NAME,
    cookieOptions
  );
};