import mongoose from "mongoose";

import Execution from "../models/execution.model.js";

import {
  AppError,
} from "../middleware/error.middleware.js";

import type {
  ListExecutionInput,
} from "../validators/execution.validator.js";

const validateId = (id: string): void => {
  if (!mongoose.isObjectIdOrHexString(id)) {
    throw new AppError(
      400,
      "Invalid resource ID"
    );
  }
};

// Retrieve execution history

export const getExecutions = async (
  ownerId: string,
  options: ListExecutionInput
) => {
  const {
    page,
    limit,
    status,
    workflowId,
  } = options;

  const filter: Record<string, unknown> = {
    ownerId,
  };

  if (status) {
    filter.status = status;
  }

  if (workflowId) {
    validateId(workflowId);

    filter.workflowId = workflowId;
  }

  const skip = (page - 1) * limit;

  const [executions, total] =
    await Promise.all([
      Execution.find(filter)
        .sort({
          createdAt: -1,
          _id: -1,
        })
        .skip(skip)
        .limit(limit)
        .select(
          "-workflowSnapshot -nodeResults -input -output -__v"
        )
        .lean(),

      Execution.countDocuments(filter),
    ]);

  return {
    executions,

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

// Retrieve a particular execution

export const getExecutionById = async (
  ownerId: string,
  executionId: string
) => {
  validateId(executionId);

  const execution = await Execution.findOne({
    _id: executionId,
    ownerId,
  });

  if (!execution) {
    throw new AppError(
      404,
      "Execution not found"
    );
  }

  return execution.toJSON();
};