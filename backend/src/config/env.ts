import dotenv from "dotenv";
import { z } from "zod";

dotenv.config();

// ==========================================
// ENVIRONMENT VALIDATION
// ==========================================

const clientOriginSchema = z
  .string()
  .url()
  .refine((value) => {
    try {
      const url = new URL(value);

      return (
        ["http:", "https:"].includes(url.protocol) &&
        !url.username &&
        !url.password &&
        !url.search &&
        !url.hash &&
        url.pathname === "/"
      );

    } catch {
      return false;
    }
  }, "CLIENT_URL must be a valid HTTP or HTTPS origin")
  .transform((value) => new URL(value).origin);

const secretSchema = z
  .string()
  .min(64)
  .refine(
    (value) => new Set(value).size >= 16,
    "JWT secret must contain sufficient character diversity"
  );

const envSchema = z.object({

  PORT: z.coerce
    .number()
    .int()
    .min(1)
    .max(65535)
    .default(5000),

  NODE_ENV: z
    .enum([
      "development",
      "production",
      "test",
    ])
    .default("development"),

  CLIENT_URL: clientOriginSchema
    .default("http://localhost:5173"),

  MONGODB_URI: z
    .string()
    .min(1)
    .refine(
      (value) =>
        value.startsWith("mongodb://") ||
        value.startsWith("mongodb+srv://"),
      "Invalid MongoDB connection URI"
    ),

  JWT_ACCESS_SECRET: secretSchema,

  JWT_REFRESH_SECRET: secretSchema,

  JWT_ACCESS_EXPIRES_IN: z
    .literal("15m")
    .default("15m"),

  JWT_REFRESH_EXPIRES_IN: z
    .literal("7d")
    .default("7d"),

  BCRYPT_SALT_ROUNDS: z.coerce
    .number()
    .int()
    .min(10)
    .max(15)
    .default(12),

  TRUST_PROXY_HOPS: z.coerce
    .number()
    .int()
    .min(0)
    .max(5)
    .default(0),

  API_RATE_LIMIT_WINDOW_MS: z.coerce
    .number()
    .int()
    .min(1000)
    .max(3600000)
    .default(60000),

  API_RATE_LIMIT_MAX: z.coerce
    .number()
    .int()
    .min(10)
    .max(10000)
    .default(300),

}).superRefine((data, context) => {

  // Access and refresh tokens must use
  // different signing secrets.

  if (
    data.JWT_ACCESS_SECRET ===
    data.JWT_REFRESH_SECRET
  ) {
    context.addIssue({
      code: "custom",

      path: ["JWT_REFRESH_SECRET"],

      message:
        "JWT access and refresh secrets must be different",
    });
  }

  // Production frontend must use HTTPS.

  if (data.NODE_ENV === "production") {

    if (!data.CLIENT_URL.startsWith("https://")) {

      context.addIssue({
        code: "custom",

        path: ["CLIENT_URL"],

        message:
          "Production CLIENT_URL must use HTTPS",
      });
    }
  }
});

// ==========================================
// VALIDATE ENVIRONMENT
// ==========================================

const parsed =
  envSchema.safeParse(process.env);

if (!parsed.success) {

  // Never print raw environment values.

  console.error(
    "Invalid environment configuration:"
  );

  for (const issue of parsed.error.issues) {

    console.error(
      `- ${issue.path.join(".")}: ${issue.message}`
    );
  }

  process.exit(1);
}

// ==========================================
// EXPORT CONFIGURATION
// ==========================================

export const env = parsed.data;