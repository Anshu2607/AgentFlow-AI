import { z } from "zod";

import {
  ExecutionStatus,
} from "../types/execution.types.js";

export const executeWorkflowSchema = z.object({
  input: z
    .record(z.string(), z.unknown())
    .default({}),
}).strict();

export const listExecutionSchema = z.object({
  page: z.coerce
    .number()
    .int()
    .min(1)
    .max(10000)
    .default(1),

  limit: z.coerce
    .number()
    .int()
    .min(1)
    .max(100)
    .default(10),

  status: z.nativeEnum(
    ExecutionStatus
  ).optional(),

  workflowId: z
    .string()
    .regex(/^[a-fA-F0-9]{24}$/)
    .optional(),
});

export type ExecuteWorkflowInput = z.infer<
  typeof executeWorkflowSchema
>;

export type ListExecutionInput = z.infer<
  typeof listExecutionSchema
>;