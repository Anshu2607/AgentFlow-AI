import { useAuthStore } from "../store/auth.store";
import { useSettingsStore } from "../store/settings.store";

import type {
  DateFormat,
  TimeFormat,
} from "../types/settings.types";

// ==========================================
// DATE AND TIME TYPES
// ==========================================

export type DateTimeValue =
  | string
  | number
  | Date
  | null
  | undefined;

export interface DateTimePreferences {
  timezone: string;
  dateFormat: DateFormat;
  timeFormat: TimeFormat;
}

export interface DateTimeFormatOptions {
  includeSeconds?: boolean;
  includeTimezone?: boolean;
  fallback?: string;
}

// ==========================================
// DEFAULT PREFERENCES
// ==========================================

export const DEFAULT_DATE_TIME_PREFERENCES:
  DateTimePreferences = {
    timezone: "UTC",
    dateFormat: "DD/MM/YYYY",
    timeFormat: "24h",
  };

// ==========================================
// TIMEZONE VALIDATION
// ==========================================

export function isValidTimezone(
  timezone: string
): boolean {
  try {
    new Intl.DateTimeFormat("en-US", {
      timeZone: timezone,
    });

    return true;
  } catch {
    return false;
  }
}

export function normalizeTimezone(
  timezone?: string
): string {
  if (timezone && isValidTimezone(timezone)) {
    return timezone;
  }

  return "UTC";
}

// ==========================================
// NORMALIZE DATE INPUT
// ==========================================

function normalizeDate(
  value: DateTimeValue
): Date | null {
  if (value == null || value === "") {
    return null;
  }

  const date =
    value instanceof Date
      ? new Date(value.getTime())
      : typeof value === "number"
        ? new Date(value)
        : new Date(value);

  return Number.isNaN(date.getTime())
    ? null
    : date;
}

// ==========================================
// GET CURRENT ACCOUNT PREFERENCES
// ==========================================

export function getDateTimePreferences():
  DateTimePreferences {

  const auth = useAuthStore.getState();
  const state = useSettingsStore.getState();

  const identity = auth.user as
    | {
        id?: string;
        _id?: string;
      }
    | null;

  const userId =
    identity?.id ??
    identity?._id ??
    null;

  if (
    !auth.isAuthenticated ||
    !userId ||
    userId !== state.ownerId ||
    !state.settings
  ) {
    return {
      ...DEFAULT_DATE_TIME_PREFERENCES,
    };
  }

  return {
    timezone: normalizeTimezone(
      state.settings.workspace.timezone
    ),

    dateFormat:
      state.settings.preferences.dateFormat,

    timeFormat:
      state.settings.preferences.timeFormat,
  };
}

// ==========================================
// REACTIVE DATE AND TIME PREFERENCES HOOK
// ==========================================

export function useDateTimePreferences():
  DateTimePreferences {

  const user = useAuthStore(
    (state) => state.user
  );

  const isAuthenticated = useAuthStore(
    (state) => state.isAuthenticated
  );

  const ownerId = useSettingsStore(
    (state) => state.ownerId
  );

  const settings = useSettingsStore(
    (state) => state.settings
  );

  const identity = user as
    | {
        id?: string;
        _id?: string;
      }
    | null;

  const userId =
    identity?.id ??
    identity?._id ??
    null;

  if (
    !isAuthenticated ||
    !userId ||
    userId !== ownerId ||
    !settings
  ) {
    return {
      ...DEFAULT_DATE_TIME_PREFERENCES,
    };
  }

  return {
    timezone: normalizeTimezone(
      settings.workspace.timezone
    ),

    dateFormat:
      settings.preferences.dateFormat,

    timeFormat:
      settings.preferences.timeFormat,
  };
}

// ==========================================
// FORMAT DATE
// ==========================================

export function formatDate(
  value: DateTimeValue,
  preferences = getDateTimePreferences(),
  fallback = "—"
): string {

  const date = normalizeDate(value);

  if (!date) {
    return fallback;
  }

  try {
    const parts =
      new Intl.DateTimeFormat("en-GB", {
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
        timeZone: normalizeTimezone(
          preferences.timezone
        ),
      }).formatToParts(date);

    const day =
      parts.find(
        (part) => part.type === "day"
      )?.value ?? "";

    const month =
      parts.find(
        (part) => part.type === "month"
      )?.value ?? "";

    const year =
      parts.find(
        (part) => part.type === "year"
      )?.value ?? "";

    if (!day || !month || !year) {
      return fallback;
    }

    switch (preferences.dateFormat) {
      case "MM/DD/YYYY":
        return `${month}/${day}/${year}`;

      case "YYYY-MM-DD":
        return `${year}-${month}-${day}`;

      default:
        return `${day}/${month}/${year}`;
    }
  } catch {
    return fallback;
  }
}

// ==========================================
// FORMAT TIME
// ==========================================

export function formatTime(
  value: DateTimeValue,
  preferences = getDateTimePreferences(),
  options: DateTimeFormatOptions = {}
): string {

  const fallback = options.fallback ?? "—";
  const date = normalizeDate(value);

  if (!date) {
    return fallback;
  }

  try {
    const formatOptions:
      Intl.DateTimeFormatOptions = {
        hour: "2-digit",
        minute: "2-digit",

        hourCycle:
          preferences.timeFormat === "12h"
            ? "h12"
            : "h23",

        timeZone: normalizeTimezone(
          preferences.timezone
        ),
      };

    if (options.includeSeconds) {
      formatOptions.second = "2-digit";
    }

    if (options.includeTimezone) {
      formatOptions.timeZoneName = "short";
    }

    return new Intl.DateTimeFormat(
      "en-US",
      formatOptions
    ).format(date);

  } catch {
    return fallback;
  }
}

// ==========================================
// FORMAT DATE AND TIME
// ==========================================

export function formatDateTime(
  value: DateTimeValue,
  preferences = getDateTimePreferences(),
  options: DateTimeFormatOptions = {}
): string {

  const fallback = options.fallback ?? "—";
  const date = normalizeDate(value);

  if (!date) {
    return fallback;
  }

  const formattedDate =
    formatDate(date, preferences, fallback);

  const formattedTime =
    formatTime(date, preferences, options);

  if (
    formattedDate === fallback ||
    formattedTime === fallback
  ) {
    return fallback;
  }

  return `${formattedDate}, ${formattedTime}`;
}

// ==========================================
// FORMAT SHORT DATE
// ==========================================

export function formatShortDate(
  value: DateTimeValue,
  preferences = getDateTimePreferences(),
  fallback = "—"
): string {

  const date = normalizeDate(value);

  if (!date) {
    return fallback;
  }

  try {
    return new Intl.DateTimeFormat(
      preferences.dateFormat === "MM/DD/YYYY"
        ? "en-US"
        : "en-GB",
      {
        day: "numeric",
        month: "short",
        year: "numeric",
        timeZone: normalizeTimezone(
          preferences.timezone
        ),
      }
    ).format(date);

  } catch {
    return fallback;
  }
}

// ==========================================
// FORMAT RELATIVE TIME
// ==========================================

export function formatRelativeTime(
  value: DateTimeValue,
  referenceTime: Date = new Date()
): string {

  const date = normalizeDate(value);

  if (
    !date ||
    Number.isNaN(referenceTime.getTime())
  ) {
    return "—";
  }

  const differenceSeconds =
    (date.getTime() -
      referenceTime.getTime()) / 1000;

  const absoluteSeconds =
    Math.abs(differenceSeconds);

  if (absoluteSeconds < 30) {
    return differenceSeconds > 0
      ? "In a moment"
      : "Just now";
  }

  const units: Array<{
    unit: Intl.RelativeTimeFormatUnit;
    seconds: number;
  }> = [
    { unit: "year", seconds: 31536000 },
    { unit: "month", seconds: 2592000 },
    { unit: "week", seconds: 604800 },
    { unit: "day", seconds: 86400 },
    { unit: "hour", seconds: 3600 },
    { unit: "minute", seconds: 60 },
    { unit: "second", seconds: 1 },
  ];

  const selected =
    units.find(
      (item) =>
        absoluteSeconds >= item.seconds
    ) ?? {
      unit: "second" as const,
      seconds: 1,
    };

  const amount = Math.trunc(
    differenceSeconds /
      selected.seconds
  );

  return new Intl.RelativeTimeFormat(
    "en",
    {
      numeric: "always",
    }
  ).format(amount, selected.unit);
}

// ==========================================
// FORMAT DURATION
// ==========================================

export function formatDuration(
  milliseconds: number | null | undefined
): string {

  if (
    milliseconds == null ||
    !Number.isFinite(milliseconds) ||
    milliseconds < 0
  ) {
    return "—";
  }

  if (milliseconds < 1000) {
    return `${Math.round(milliseconds)} ms`;
  }

  if (milliseconds < 60000) {
    return `${(milliseconds / 1000).toFixed(2)} s`;
  }

  const totalSeconds =
    Math.floor(milliseconds / 1000);

  const hours =
    Math.floor(totalSeconds / 3600);

  const minutes =
    Math.floor((totalSeconds % 3600) / 60);

  const seconds =
    totalSeconds % 60;

  if (hours > 0) {
    return `${hours}h ${minutes}m ${seconds}s`;
  }

  return `${minutes}m ${seconds}s`;
}

// ==========================================
// FORMAT UTC ISO TIMESTAMP
// ==========================================

export function toUtcISOString(
  value: DateTimeValue
): string | null {

  const date = normalizeDate(value);

  return date
    ? date.toISOString()
    : null;
}