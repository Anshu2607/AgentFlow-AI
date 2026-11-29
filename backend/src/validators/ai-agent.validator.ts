import { z } from "zod";

export const aiAgentConfigSchema = z.object({

  systemPrompt: z.string()
    .trim()
    .min(10)
    .max(4000),

  instruction: z.string()
    .trim()
    .min(5)
    .max(4000),

  outputFormat: z.enum([
    "text",
    "json",
  ]).default("text"),

  inputField: z.string()
    .max(200)
    .refine(
      (path) =>
        !path.split(".").some(
          (part) =>
            ["__proto__", "prototype", "constructor"]
              .includes(part)
        ),
      "Unsafe property path"
    )
    .optional(),

  includeMetadata: z.boolean()
    .default(false),

}).strict();

export type AIAgentConfig = z.infer<
  typeof aiAgentConfigSchema
>;