import { z } from "zod";

export const supportedAINodeTypes = [
  "manual_trigger",
  "ai_agent",
  "transform",
  "condition",
  "delay",
  "output",
] as const;

export const generatedNodeSchema = z.object({
  id: z.string(),

  type: z.enum(supportedAINodeTypes),

  label: z.string(),

  description: z.string(),

  position: z.object({
    x: z.number(),
    y: z.number(),
  }),

  configJson: z.string(),
});

export const generatedEdgeSchema = z.object({
  id: z.string(),

  source: z.string(),

  target: z.string(),

  sourceHandle: z.string(),

  label: z.string(),
});

export const generatedWorkflowSchema = z.object({
  supported: z.boolean(),

  name: z.string(),

  description: z.string(),

  explanation: z.string(),

  assumptions: z.array(z.string()),

  limitations: z.array(z.string()),

  exampleInputJson: z.string(),

  tags: z.array(z.string()),

  nodes: z.array(generatedNodeSchema),

  edges: z.array(generatedEdgeSchema),
});

export type GeneratedWorkflow = z.infer<
  typeof generatedWorkflowSchema
>;