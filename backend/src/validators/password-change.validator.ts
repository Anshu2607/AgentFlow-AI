import { z } from "zod";

import {
  registerSchema,
  loginSchema,
} from "./auth.validator.js";

// ==========================================
// EXISTING PASSWORD POLICIES
// ==========================================

const currentPasswordSchema =
  loginSchema.shape.password;

const newPasswordSchema =
  registerSchema.shape.password;

// ==========================================
// CHANGE PASSWORD SCHEMA
// ==========================================

export const changePasswordSchema = z
  .object({

    currentPassword:
      currentPasswordSchema,

    newPassword:
      newPasswordSchema,

    confirmPassword: z
      .string()
      .min(
        1,
        "Password confirmation is required"
      )
      .refine(
        (value) =>
          Buffer.byteLength(value, "utf8") <= 72,

        "Password confirmation exceeds bcrypt's 72-byte limit"
      ),

  })
  .strict()
  .superRefine((input, context) => {

    // New password and confirmation
    // must match exactly.

    if (
      input.newPassword !==
      input.confirmPassword
    ) {

      context.addIssue({
        code: "custom",

        path: ["confirmPassword"],

        message:
          "New password and confirmation do not match",
      });
    }

    // Prevent direct password reuse.

    if (
      input.currentPassword ===
      input.newPassword
    ) {

      context.addIssue({
        code: "custom",

        path: ["newPassword"],

        message:
          "New password must be different from your current password",
      });
    }
  });

// ==========================================
// VALIDATED REQUEST TYPE
// ==========================================

export type ValidatedChangePasswordInput =
  z.infer<typeof changePasswordSchema>;