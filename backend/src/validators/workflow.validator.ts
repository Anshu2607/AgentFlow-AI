import { z } from "zod";

import {
  NodeType,
} from "../types/workflow.types.js";

import {
  retryPolicySchema,
} from "../workflows/retry/retry-policy.validator.js";

import {
  determineOperationSafety,
} from "../workflows/retry/retry-safety.js";

// ==========================================
// WORKFLOW NODE SCHEMA
// ==========================================

const nodeSchema = z
  .object({

    id: z
      .string()
      .trim()
      .min(1)
      .max(100),

    type: z.nativeEnum(NodeType),

    label: z
      .string()
      .trim()
      .min(1)
      .max(100),

    description: z
      .string()
      .max(500)
      .optional(),

    position: z.object({

      x: z.number().finite(),

      y: z.number().finite(),
    }),

    config: z
      .record(
        z.string(),
        z.unknown()
      )
      .default({}),

    // Optional retry policy.
    //
    // Older workflows do not need to
    // include retry configuration.

    retryPolicy:
      retryPolicySchema.optional(),
  })

  // ========================================
  // VALIDATE NODE RETRY SAFETY
  // ========================================

  .superRefine(
    (node, context) => {

      const retryPolicy =
        node.retryPolicy;

      // Nodes without an enabled retry policy
      // retain their existing behaviour.

      if (!retryPolicy?.enabled) {
        return;
      }

      const safety =
        determineOperationSafety(

          node.type,

          node.config
        );

      // Only verified read-only or
      // idempotent operations may enable
      // automatic retries.

      if (
        safety !== "read_only" &&
        safety !== "idempotent"
      ) {

        context.addIssue({

          code: z.ZodIssueCode.custom,

          path: [
            "retryPolicy",
            "enabled",
          ],

          message:
            "Automatic retries are not supported for this node or operation because repeated execution may produce unintended side effects.",
        });
      }
    }
  );

// ==========================================
// WORKFLOW EDGE SCHEMA
// ==========================================

const edgeSchema = z.object({

  id: z
    .string()
    .trim()
    .min(1)
    .max(100),

  source: z
    .string()
    .trim()
    .min(1)
    .max(100),

  target: z
    .string()
    .trim()
    .min(1)
    .max(100),

  sourceHandle: z
    .string()
    .max(100)
    .optional(),

  targetHandle: z
    .string()
    .max(100)
    .optional(),

  label: z
    .string()
    .max(100)
    .optional(),
});

// ==========================================
// CREATE WORKFLOW SCHEMA
// ==========================================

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
        z
          .string()
          .trim()
          .min(1)
          .max(30)
      )
      .max(10)
      .default([]),
  })

  .strict();

// ==========================================
// UPDATE WORKFLOW SCHEMA
// ==========================================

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
        z
          .string()
          .trim()
          .min(1)
          .max(30)
      )
      .max(10)
      .optional(),
  })

  .strict()

  .refine(
    (data) =>
      Object.keys(data).length > 0,

    {
      message:
        "At least one field must be provided",
    }
  );

// ==========================================
// INFERRED REQUEST TYPES
// ==========================================

export type CreateWorkflowInput = z.infer<
  typeof createWorkflowSchema
>;

export type UpdateWorkflowInput = z.infer<
  typeof updateWorkflowSchema
>;