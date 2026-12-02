import { z } from "zod";

import {
  NotificationEventType,
  NotificationSeverity,
  NotificationSource,
  NOTIFICATION_LIMITS,
} from "../types/notification.types.js";

export const notificationIdSchema = z
  .string()
  .regex(
    /^[a-fA-F0-9]{24}$/,
    "Invalid notification ID."
  )
  .transform((value) => value.toLowerCase());

export const notificationParamsSchema = z
  .object({
    notificationId: notificationIdSchema,
  })
  .strict();

function positiveIntegerQuery(maximum: number) {
  return z
    .string()
    .regex(/^[1-9]\d*$/, "Expected a positive integer.")
    .transform(Number)
    .pipe(
      z.number().int().min(1).max(maximum)
    );
}

export const listNotificationsSchema = z
  .object({
    page: positiveIntegerQuery(100001).optional(),

    limit: positiveIntegerQuery(
      NOTIFICATION_LIMITS.MAX_PAGE_SIZE
    ).optional(),

    isRead: z
      .enum(["true", "false"])
      .transform((value) => value === "true")
      .optional(),

    eventType: z
      .nativeEnum(NotificationEventType)
      .optional(),

    severity: z
      .nativeEnum(NotificationSeverity)
      .optional(),

    source: z
      .nativeEnum(NotificationSource)
      .optional(),
  })
  .strict()
  .superRefine((query, context) => {
    const page = query.page ?? 1;

    const limit =
      query.limit ??
      NOTIFICATION_LIMITS.DEFAULT_PAGE_SIZE;

    if ((page - 1) * limit > 100000) {
      context.addIssue({
        code: "custom",
        path: ["page"],
        message: "Requested notification page is too large.",
      });
    }
  });

export const updateNotificationReadSchema = z
  .object({
    isRead: z.boolean(),
  })
  .strict();

export const clearReadNotificationsSchema = z
  .object({
    confirm: z.literal(true),
  })
  .strict();

export const emptyNotificationBodySchema = z
  .object({})
  .strict();

export type ListNotificationsInput =
  z.infer<typeof listNotificationsSchema>;

export type NotificationParamsInput =
  z.infer<typeof notificationParamsSchema>;

export type UpdateNotificationReadInput =
  z.infer<typeof updateNotificationReadSchema>;

export type ClearReadNotificationsInput =
  z.infer<typeof clearReadNotificationsSchema>;