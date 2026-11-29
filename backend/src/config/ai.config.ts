import "dotenv/config";

import { z } from "zod";

const aiConfigSchema = z.object({
  GOOGLE_API_KEY: z
    .string()
    .trim()
    .min(1, "Google API key is required"),

  GEMINI_MODEL: z
    .string()
    .trim()
    .min(1)
    .default("gemini-3.6-flash"),

  AI_MAX_OUTPUT_TOKENS: z.coerce
    .number()
    .int()
    .min(256)
    .max(16384)
    .default(4096),

  AI_TIMEOUT_MS: z.coerce
    .number()
    .int()
    .min(1000)
    .max(120000)
    .default(45000),

  AI_MAX_RETRIES: z.coerce
    .number()
    .int()
    .min(0)
    .max(3)
    .default(2),
});

export type AIConfig = z.infer<
  typeof aiConfigSchema
>;

let cachedConfig: AIConfig | undefined;

export const getAIConfig = (): AIConfig => {
  if (cachedConfig) {
    return cachedConfig;
  }

  const result = aiConfigSchema.safeParse(
    process.env
  );

  if (!result.success) {
    const errors = result.error.issues
      .map(
        (issue) =>
          `${issue.path.join(".")}: ${issue.message}`
      )
      .join("; ");

    throw new Error(
      `Invalid AI configuration: ${errors}`
    );
  }

  cachedConfig = result.data;

  return cachedConfig;
};