import type {
  Request,
  Response,
  NextFunction,
} from "express";

import { z } from "zod";

import {
  createWorkflowSchema,
  updateWorkflowSchema,
} from "../validators/workflow.validator.js";

import * as workflowService
  from "../services/workflow.service.js";

import { AppError }
  from "../middleware/error.middleware.js";

import { WorkflowStatus }
  from "../types/workflow.types.js";

const listQuerySchema = z.object({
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

  search: z.string()
    .trim()
    .max(100)
    .optional(),

  status: z.nativeEnum(
    WorkflowStatus
  ).optional(),
});

const getUserId = (req: Request): string => {
  if (!req.user) {
    throw new AppError(
      401,
      "Authentication required"
    );
  }

  return req.user.userId;
};

const getWorkflowId = (
  req: Request
): string => {
  const id = req.params.id;

  if (typeof id !== "string") {
    throw new AppError(
      400,
      "Invalid workflow ID"
    );
  }

  return id;
};

// Create
export const create = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const validation =
      createWorkflowSchema.safeParse(req.body);

    if (!validation.success) {
      res.status(400).json({
        success: false,
        message: "Validation failed",
        errors: validation.error.issues,
      });

      return;
    }

    const workflow =
      await workflowService.createWorkflow(
        getUserId(req),
        validation.data
      );

    res.status(201).json({
      success: true,
      message: "Workflow created successfully",
      data: workflow,
    });
  } catch (error) {
    next(error);
  }
};

// List
export const list = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const validation =
      listQuerySchema.safeParse(req.query);

    if (!validation.success) {
      res.status(400).json({
        success: false,
        message: "Invalid query parameters",
        errors: validation.error.issues,
      });

      return;
    }

    const result =
      await workflowService.getWorkflows(
        getUserId(req),
        validation.data
      );

    res.status(200).json({
      success: true,
      message: "Workflows retrieved successfully",
      data: result,
    });
  } catch (error) {
    next(error);
  }
};

// Get single workflow
export const getById = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const workflow =
      await workflowService.getWorkflowById(
        getUserId(req),
        getWorkflowId(req)
      );

    res.status(200).json({
      success: true,
      message: "Workflow retrieved successfully",
      data: workflow.toJSON(),
    });
  } catch (error) {
    next(error);
  }
};

// Update
export const update = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const validation =
      updateWorkflowSchema.safeParse(req.body);

    if (!validation.success) {
      res.status(400).json({
        success: false,
        message: "Validation failed",
        errors: validation.error.issues,
      });

      return;
    }

    const workflow =
      await workflowService.updateWorkflow(
        getUserId(req),
        getWorkflowId(req),
        validation.data
      );

    res.status(200).json({
      success: true,
      message: "Workflow updated successfully",
      data: workflow,
    });
  } catch (error) {
    next(error);
  }
};

// Delete
export const remove = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    await workflowService.deleteWorkflow(
      getUserId(req),
      getWorkflowId(req)
    );

    res.status(200).json({
      success: true,
      message: "Workflow deleted successfully",
    });
  } catch (error) {
    next(error);
  }
};

// Activate
export const activate = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const workflow =
      await workflowService.activateWorkflow(
        getUserId(req),
        getWorkflowId(req)
      );

    res.status(200).json({
      success: true,
      message: "Workflow activated successfully",
      data: workflow,
    });
  } catch (error) {
    next(error);
  }
};

// Deactivate
export const deactivate = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const workflow =
      await workflowService.deactivateWorkflow(
        getUserId(req),
        getWorkflowId(req)
      );

    res.status(200).json({
      success: true,
      message: "Workflow deactivated successfully",
      data: workflow,
    });
  } catch (error) {
    next(error);
  }
};