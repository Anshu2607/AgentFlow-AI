import { z } from "zod";

import {
  NodeType,
} from "../types/workflow.types.js";

const nodeSchema = z.object({
  id: z.string().trim().min(1).max(100),

  type: z.nativeEnum(NodeType),

  label: z.string().trim().min(1).max(100),

  description: z.string().max(500).optional(),

  position: z.object({
    x: z.number().finite(),
    y: z.number().finite(),
  }),

  config: z
    .record(z.string(), z.unknown())
    .default({}),
});

const edgeSchema = z.object({
  id: z.string().trim().min(1).max(100),

  source: z.string().trim().min(1).max(100),

  target: z.string().trim().min(1).max(100),

  sourceHandle: z.string().max(100).optional(),

  targetHandle: z.string().max(100).optional(),

  label: z.string().max(100).optional(),
});

export const createWorkflowSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(2)
      .max(100),

    description: z
      .string()
      .trim()
      .max(1000)
      .default(""),

    nodes: z
      .array(nodeSchema)
      .max(100)
      .default([]),

    edges: z
      .array(edgeSchema)
      .max(300)
      .default([]),

    tags: z
      .array(
        z.string().trim().min(1).max(30)
      )
      .max(10)
      .default([]),
  })
  .strict();

export const updateWorkflowSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(2)
      .max(100)
      .optional(),

    description: z
      .string()
      .trim()
      .max(1000)
      .optional(),

    nodes: z
      .array(nodeSchema)
      .max(100)
      .optional(),

    edges: z
      .array(edgeSchema)
      .max(300)
      .optional(),

    tags: z
      .array(
        z.string().trim().min(1).max(30)
      )
      .max(10)
      .optional(),
  })
  .strict()
  .refine(
    (data) => Object.keys(data).length > 0,
    {
      message: "At least one field must be provided",
    }
  );

export type CreateWorkflowInput = z.infer<
  typeof createWorkflowSchema
>;

export type UpdateWorkflowInput = z.infer<
  typeof updateWorkflowSchema
>;