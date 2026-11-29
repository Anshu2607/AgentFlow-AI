import dotenv from "dotenv";
import { z } from "zod";

dotenv.config();

const envSchema = z.object({
  PORT: z.coerce
    .number()
    .int()
    .min(1)
    .max(65535)
    .default(5000),

  NODE_ENV: z
    .enum(["development", "production", "test"])
    .default("development"),

  CLIENT_URL: z
    .string()
    .url()
    .default("http://localhost:5173"),

  MONGODB_URI: z
    .string()
    .refine(
      (value) =>
        value.startsWith("mongodb://") ||
        value.startsWith("mongodb+srv://"),
      "Invalid MongoDB connection URI"
    ),

  JWT_ACCESS_SECRET: z.string().min(64),

  JWT_REFRESH_SECRET: z.string().min(64),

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

}).refine(
  (data) =>
    data.JWT_ACCESS_SECRET !== data.JWT_REFRESH_SECRET,
  {
    message: "JWT secrets must be different",
    path: ["JWT_REFRESH_SECRET"],
  }
);

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error(
    "Invalid environment variables:",
    parsed.error.format()
  );

  process.exit(1);
}

export const env = parsed.data;