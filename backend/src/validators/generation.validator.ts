import { z } from "zod";

import {
  GenerationStatus,
} from "../types/generation.types.js";

export const generateWorkflowSchema = z.object({

  instruction: z.string()
    .trim()
    .min(10, "Instruction is too short")
    .max(2000),

}).strict();

export const listGenerationsSchema = z.object({

  page: z.coerce.number()
    .int()
    .min(1)
    .max(10000)
    .default(1),

  limit: z.coerce.number()
    .int()
    .min(1)
    .max(100)
    .default(10),

  status: z.nativeEnum(
    GenerationStatus
  ).optional(),

});

export type GenerateWorkflowInput = z.infer<
  typeof generateWorkflowSchema
>;

export type ListGenerationsInput = z.infer<
  typeof listGenerationsSchema
>;