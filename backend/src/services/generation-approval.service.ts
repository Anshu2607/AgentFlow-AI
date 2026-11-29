import mongoose from "mongoose";

import Generation from "../models/generation.model.js";
import Workflow from "../models/workflow.model.js";

import {
  GenerationStatus,
} from "../types/generation.types.js";

import {
  WorkflowStatus,
} from "../types/workflow.types.js";

import {
  AppError,
} from "../middleware/error.middleware.js";

import {
  createWorkflowSchema,
} from "../validators/workflow.validator.js";

import {
  validateWorkflowGraph,
} from "../workflows/graph.validator.js";

import {
  validateAllNodeConfigurations,
} from "../workflows/node-config.validator.js";

import {
  getGenerationById,
} from "./generation.service.js";

// Validate generation ID.

const validateGenerationId = (
  generationId: string
): void => {

  if (
    !mongoose.isObjectIdOrHexString(
      generationId
    )
  ) {
    throw new AppError(
      400,
      "Invalid generation ID"
    );
  }
};

// Validate and normalize a stored AI proposal.

const validateProposal = (
  proposal: unknown
) => {

  if (
    typeof proposal !== "object" ||
    proposal === null ||
    !("workflow" in proposal) ||
    !("supported" in proposal) ||
    proposal.supported !== true
  ) {
    throw new AppError(
      400,
      "No valid workflow proposal available"
    );
  }

  const rawWorkflow = proposal.workflow;

  if (
    typeof rawWorkflow !== "object" ||
    rawWorkflow === null ||
    Array.isArray(rawWorkflow)
  ) {
    throw new AppError(
      400,
      "Invalid workflow proposal"
    );
  }

  const workflowData =
    rawWorkflow as Record<string, unknown>;

  // Normalize optional edge properties.
  // MongoDB may persist undefined values as null.

  const normalizedWorkflow = {

    ...workflowData,

    edges: Array.isArray(workflowData.edges)
      ? workflowData.edges.map((edge: unknown) => {

          if (
            typeof edge !== "object" ||
            edge === null ||
            Array.isArray(edge)
          ) {
            return edge;
          }

          const edgeData =
            edge as Record<string, unknown>;

          return {

            ...edgeData,

            sourceHandle:
              edgeData.sourceHandle ?? undefined,

            targetHandle:
              edgeData.targetHandle ?? undefined,

            label:
              edgeData.label ?? undefined,
          };
        })

      : workflowData.edges,
  };

  // Validate the normalized workflow using Zod.

  const parsed =
    createWorkflowSchema.safeParse(
      normalizedWorkflow
    );

  if (!parsed.success) {

    const validationErrors =
      parsed.error.issues
        .map(
          (issue) =>
            `${issue.path.join(".")}: ${issue.message}`
        )
        .join("; ");

    throw new AppError(
      400,
      `Stored workflow proposal is invalid: ${validationErrors}`
    );
  }

  const workflow = parsed.data;

  // Validate workflow graph structure.

  const graphValidation =
    validateWorkflowGraph(
      workflow.nodes,
      workflow.edges,
      true
    );

  // Validate individual node configurations.

  const configValidation =
    validateAllNodeConfigurations(
      workflow.nodes
    );

  const errors = [

    ...graphValidation.errors,

    ...configValidation.errors,
  ];

  if (
    !graphValidation.valid ||
    !configValidation.valid
  ) {

    throw new AppError(
      400,
      errors.join("; ") ||
        "Workflow validation failed"
    );
  }

  return workflow;
};

// Check whether MongoDB returned a duplicate key error.

const isDuplicateKeyError = (
  error: unknown
): boolean => {

  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    error.code === 11000
  );
};

// Approve an AI-generated workflow proposal.

export const approveGeneration = async (
  ownerId: string,
  generationId: string
) => {

  validateGenerationId(generationId);

  // Retrieve generation belonging to the current user.

  let generation = await Generation.findOne({

    _id: generationId,

    ownerId,
  });

  if (!generation) {

    throw new AppError(
      404,
      "Generation not found"
    );
  }

  // Idempotency: return existing approved generation.

  if (
    generation.status ===
    GenerationStatus.APPROVED
  ) {

    return getGenerationById(
      ownerId,
      generationId
    );
  }

  // Only pending or interrupted approvals are allowed.

  if (
    generation.status !==
      GenerationStatus.PENDING_APPROVAL &&
    generation.status !==
      GenerationStatus.APPROVING
  ) {

    throw new AppError(
      409,
      "This generation cannot be approved"
    );
  }

  // Revalidate the stored proposal before creating
  // an executable workflow definition.

  const workflowInput =
    validateProposal(
      generation.proposal
    );

  // Atomically claim the generation and reserve
  // a unique workflow ID.

  if (
    generation.status ===
    GenerationStatus.PENDING_APPROVAL
  ) {

    const reservedWorkflowId =
      new mongoose.Types.ObjectId();

    const claimed =
      await Generation.findOneAndUpdate(

        {
          _id: generationId,

          ownerId,

          status:
            GenerationStatus.PENDING_APPROVAL,
        },

        {
          $set: {

            status:
              GenerationStatus.APPROVING,

            workflowId:
              reservedWorkflowId,
          },
        },

        {
          new: true,

          runValidators: true,
        }
      );

    // Another request may have already claimed
    // the same generation.

    generation =
      claimed ??
      await Generation.findOne({

        _id: generationId,

        ownerId,
      });
  }

  // Verify generation still exists.

  if (!generation) {

    throw new AppError(
      404,
      "Generation not found"
    );
  }

  // Another request may have completed approval.

  if (
    generation.status ===
    GenerationStatus.APPROVED
  ) {

    return getGenerationById(
      ownerId,
      generationId
    );
  }

  // Ensure generation is in the approving state.

  if (
    generation.status !==
      GenerationStatus.APPROVING ||
    !generation.workflowId
  ) {

    throw new AppError(
      409,
      "Generation approval is unavailable"
    );
  }

  // Explicitly convert the stored workflow ID
  // into a valid Mongoose ObjectId.

  const reservedId =
    String(generation.workflowId);

  if (
    !mongoose.isObjectIdOrHexString(
      reservedId
    )
  ) {

    throw new AppError(
      500,
      "Invalid reserved workflow ID"
    );
  }

  const workflowId =
    new mongoose.Types.ObjectId(
      reservedId
    );

  // Create workflow using the reserved ID.
  // Repeated attempts use the same ID.

  try {

    await Workflow.create({

      _id: workflowId,

      ownerId,

      name:
        workflowInput.name,

      description:
        workflowInput.description,

      tags:
        workflowInput.tags,

      nodes:
        workflowInput.nodes,

      edges:
        workflowInput.edges,

      status:
        WorkflowStatus.DRAFT,

      version: 1,
    });

  } catch (error) {

    // Propagate unexpected database errors.

    if (!isDuplicateKeyError(error)) {

      throw error;
    }

    // If the workflow already exists, a previous
    // approval attempt may have created it.

    const existingWorkflow =
      await Workflow.findOne({

        _id: workflowId,

        ownerId,
      });

    if (!existingWorkflow) {

      throw error;
    }
  }

  // Complete the approval lifecycle.

  await Generation.updateOne(

    {
      _id: generationId,

      ownerId,

      status:
        GenerationStatus.APPROVING,

      workflowId,
    },

    {
      $set: {

        status:
          GenerationStatus.APPROVED,

        approvedAt:
          new Date(),
      },
    },

    {
      runValidators: true,
    }
  );

  // Return the updated generation.

  return getGenerationById(
    ownerId,
    generationId
  );
};

// Reject an AI-generated workflow proposal.

export const rejectGeneration = async (
  ownerId: string,
  generationId: string
) => {

  validateGenerationId(generationId);

  // Atomically reject only pending proposals.

  const generation =
    await Generation.findOneAndUpdate(

      {
        _id: generationId,

        ownerId,

        status:
          GenerationStatus.PENDING_APPROVAL,
      },

      {
        $set: {

          status:
            GenerationStatus.REJECTED,

          rejectedAt:
            new Date(),
        },
      },

      {
        new: true,

        runValidators: true,
      }
    );

  if (generation) {

    return generation.toJSON();
  }

  // Determine why rejection was unsuccessful.

  const existingGeneration =
    await Generation.findOne({

      _id: generationId,

      ownerId,
    });

  if (!existingGeneration) {

    throw new AppError(
      404,
      "Generation not found"
    );
  }

  // Idempotency: repeated rejection returns
  // the existing rejected generation.

  if (
    existingGeneration.status ===
    GenerationStatus.REJECTED
  ) {

    return existingGeneration.toJSON();
  }

  // Approved, approving, failed and unsupported
  // proposals cannot be rejected.

  throw new AppError(
    409,
    "This generation cannot be rejected"
  );
};