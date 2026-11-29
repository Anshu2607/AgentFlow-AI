import mongoose from "mongoose";

import Workflow from "../models/workflow.model.js";

import { AppError } from "../middleware/error.middleware.js";

import { WorkflowStatus } from "../types/workflow.types.js";

import {
  validateWorkflowGraph,
} from "../workflows/graph.validator.js";

import type {
  CreateWorkflowInput,
  UpdateWorkflowInput,
} from "../validators/workflow.validator.js";

interface ListWorkflowOptions {
  page: number;
  limit: number;
  search?: string;
  status?: WorkflowStatus;
}

// Validate workflow ID
const validateId = (id: string): void => {
  if (!mongoose.isObjectIdOrHexString(id)) {
    throw new AppError(400, "Invalid workflow ID");
  }
};

// Escape regular expression characters
const escapeRegex = (value: string): string => {
  return value.replace(
    /[.*+?^${}()|[\]\\]/g,
    "\\$&"
  );
};

// Create workflow
export const createWorkflow = async (
  ownerId: string,
  input: CreateWorkflowInput
) => {
  const validation = validateWorkflowGraph(
    input.nodes,
    input.edges
  );

  if (!validation.valid) {
    throw new AppError(
      400,
      validation.errors.join("; ")
    );
  }

  const workflow = await Workflow.create({
    ...input,
    ownerId,
    status: WorkflowStatus.DRAFT,
    version: 1,
  });

  return workflow.toJSON();
};

// Get all workflows belonging to a user
export const getWorkflows = async (
  ownerId: string,
  options: ListWorkflowOptions
) => {
  const {
    page,
    limit,
    search,
    status,
  } = options;

  const filter: Record<string, unknown> = {
    ownerId,
  };

  if (status) {
    filter.status = status;
  }

  if (search?.trim()) {
    const pattern = escapeRegex(search.trim());

    filter.$or = [
      {
        name: {
          $regex: pattern,
          $options: "i",
        },
      },
      {
        description: {
          $regex: pattern,
          $options: "i",
        },
      },
    ];
  }

  const skip = (page - 1) * limit;

  const [workflows, total] = await Promise.all([
    Workflow.find(filter)
      .sort({ updatedAt: -1, _id: -1 })
      .skip(skip)
      .limit(limit)
      .select("-__v")
      .lean(),

    Workflow.countDocuments(filter),
  ]);

  return {
    workflows,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
      hasNextPage: page * limit < total,
      hasPreviousPage: page > 1,
    },
  };
};

// Get a single workflow
export const getWorkflowById = async (
  ownerId: string,
  workflowId: string
) => {
  validateId(workflowId);

  const workflow = await Workflow.findOne({
    _id: workflowId,
    ownerId,
  });

  if (!workflow) {
    throw new AppError(
      404,
      "Workflow not found"
    );
  }

  return workflow;
};

// Update workflow
export const updateWorkflow = async (
  ownerId: string,
  workflowId: string,
  input: UpdateWorkflowInput
) => {
  const workflow = await getWorkflowById(
    ownerId,
    workflowId
  );

  if (workflow.status !== WorkflowStatus.DRAFT) {
    throw new AppError(
      409,
      "Only draft workflows can be edited"
    );
  }

  const nodes = input.nodes ?? workflow.nodes;
  const edges = input.edges ?? workflow.edges;

  const validation = validateWorkflowGraph(
    nodes,
    edges
  );

  if (!validation.valid) {
    throw new AppError(
      400,
      validation.errors.join("; ")
    );
  }

  const updatedWorkflow =
    await Workflow.findOneAndUpdate(
      {
        _id: workflowId,
        ownerId,
        status: WorkflowStatus.DRAFT,
        version: workflow.version,
      },
      {
        $set: input,
        $inc: { version: 1 },
      },
      {
        new: true,
        runValidators: true,
      }
    );

  if (!updatedWorkflow) {
    throw new AppError(
      409,
      "Workflow changed. Reload and try again."
    );
  }

  return updatedWorkflow.toJSON();
};

// Delete workflow
export const deleteWorkflow = async (
  ownerId: string,
  workflowId: string
): Promise<void> => {
  const workflow = await getWorkflowById(
    ownerId,
    workflowId
  );

  if (workflow.status === WorkflowStatus.ACTIVE) {
    throw new AppError(
      409,
      "Deactivate the workflow before deleting it"
    );
  }

  const result = await Workflow.deleteOne({
    _id: workflowId,
    ownerId,
    version: workflow.version,
    status: workflow.status,
  });

  if (result.deletedCount !== 1) {
    throw new AppError(
      409,
      "Workflow changed. Reload and try again."
    );
  }
};

// Activate workflow
export const activateWorkflow = async (
  ownerId: string,
  workflowId: string
) => {
  const workflow = await getWorkflowById(
    ownerId,
    workflowId
  );

  if (workflow.status !== WorkflowStatus.DRAFT) {
    throw new AppError(
      409,
      "Only draft workflows can be activated"
    );
  }

  const validation = validateWorkflowGraph(
    workflow.nodes,
    workflow.edges,
    true
  );

  if (!validation.valid) {
    throw new AppError(
      400,
      validation.errors.join("; ")
    );
  }

  const updatedWorkflow =
    await Workflow.findOneAndUpdate(
      {
        _id: workflowId,
        ownerId,
        version: workflow.version,
        status: WorkflowStatus.DRAFT,
      },
      {
        $set: {
          status: WorkflowStatus.ACTIVE,
        },
        $inc: {
          version: 1,
        },
      },
      {
        new: true,
        runValidators: true,
      }
    );

  if (!updatedWorkflow) {
    throw new AppError(
      409,
      "Workflow changed. Reload and try again."
    );
  }

  return updatedWorkflow.toJSON();
};

// Deactivate workflow
export const deactivateWorkflow = async (
  ownerId: string,
  workflowId: string
) => {
  const workflow = await getWorkflowById(
    ownerId,
    workflowId
  );

  if (workflow.status !== WorkflowStatus.ACTIVE) {
    throw new AppError(
      409,
      "Only active workflows can be deactivated"
    );
  }

  const updatedWorkflow =
    await Workflow.findOneAndUpdate(
      {
        _id: workflowId,
        ownerId,
        version: workflow.version,
        status: WorkflowStatus.ACTIVE,
      },
      {
        $set: {
          status: WorkflowStatus.DRAFT,
        },
        $inc: {
          version: 1,
        },
      },
      {
        new: true,
        runValidators: true,
      }
    );

  if (!updatedWorkflow) {
    throw new AppError(
      409,
      "Workflow changed. Reload and try again."
    );
  }

  return updatedWorkflow.toJSON();
};