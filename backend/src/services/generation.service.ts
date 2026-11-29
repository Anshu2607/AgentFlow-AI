import mongoose from "mongoose";

import Generation from "../models/generation.model.js";

import {
  GenerationStatus,
} from "../types/generation.types.js";

import {
  workflowAgent,
} from "../agents/workflow-agent.js";

import {
  AppError,
} from "../middleware/error.middleware.js";

import type {
  GenerateWorkflowInput,
  ListGenerationsInput,
} from "../validators/generation.validator.js";

// Generate an AI workflow proposal.

export const generateWorkflow = async (
  ownerId: string,
  input: GenerateWorkflowInput
) => {

  const startedAt = Date.now();

  // Create generation record before calling AI.

  const generation = await Generation.create({

    ownerId,

    instruction: input.instruction,

    status: GenerationStatus.GENERATING,
  });

  try {

    // Execute LangGraph planning and repair.

    const result = await workflowAgent.generate(
      input.instruction
    );

    let status: GenerationStatus;

    switch (result.status) {

      case "completed":

        status =
          result.proposal?.workflow
            ? GenerationStatus.PENDING_APPROVAL
            : GenerationStatus.FAILED;

        break;

      case "unsupported":

        status = GenerationStatus.UNSUPPORTED;

        break;

      default:

        status = GenerationStatus.FAILED;
    }

    // Persist AI planning result.

    await Generation.updateOne(

      {
        _id: generation._id,
        ownerId,
        status: GenerationStatus.GENERATING,
      },

      {
        $set: {

          status,

          proposal:
            status === GenerationStatus.PENDING_APPROVAL ||
            status === GenerationStatus.UNSUPPORTED
              ? result.proposal
              : null,

          attempts: result.attempts,

          errors: result.errors,

          history: result.history,

          model:
            result.proposal?.model ?? null,

          durationMs: result.durationMs,

          completedAt: new Date(),
        },
      }
    );

  } catch (error) {

    // Avoid exposing provider credentials or
    // internal API error details.

    const message =
      error instanceof Error &&
      (
        error.name === "TimeoutError" ||
        error.name === "AbortError"
      )

        ? "AI generation request timed out"

        : "Unable to generate workflow";

    await Generation.updateOne(

      {
        _id: generation._id,
        ownerId,
        status: GenerationStatus.GENERATING,
      },

      {
        $set: {

          status: GenerationStatus.FAILED,

          errors: [message],

          durationMs:
            Date.now() - startedAt,

          completedAt: new Date(),
        },
      }
    );
  }

  return getGenerationById(
    ownerId,
    generation.id
  );
};

// Retrieve generation history.

export const getGenerations = async (
  ownerId: string,
  options: ListGenerationsInput
) => {

  const {
    page,
    limit,
    status,
  } = options;

  const filter: Record<string, unknown> = {
    ownerId,
  };

  if (status) {
    filter.status = status;
  }

  const skip = (page - 1) * limit;

  const [generations, total] =
    await Promise.all([

      Generation.find(filter)

        .sort({
          createdAt: -1,
          _id: -1,
        })

        .skip(skip)

        .limit(limit)

        .select(
          "-proposal -history -__v"
        )

        .lean(),

      Generation.countDocuments(filter),

    ]);

  return {

    generations,

    pagination: {

      page,

      limit,

      total,

      totalPages:
        Math.ceil(total / limit),

      hasNextPage:
        page * limit < total,

      hasPreviousPage:
        page > 1,
    },
  };
};

// Retrieve an individual generation.

export const getGenerationById = async (
  ownerId: string,
  generationId: string
) => {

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

  const generation = await Generation.findOne({

    _id: generationId,

    ownerId,
  });

  if (!generation) {

    throw new AppError(
      404,
      "Generation not found"
    );
  }

  return generation.toJSON();
};