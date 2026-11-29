import type {
  Request,
  Response,
  NextFunction,
} from "express";

import {
  executeWorkflowSchema,
  listExecutionSchema,
} from "../validators/execution.validator.js";

import {
  executeWorkflow,
} from "../services/execution.service.js";

import {
  getExecutions,
  getExecutionById,
} from "../services/execution-history.service.js";

import {
  AppError,
} from "../middleware/error.middleware.js";

const getUserId = (req: Request): string => {
  if (!req.user) {
    throw new AppError(
      401,
      "Authentication required"
    );
  }

  return req.user.userId;
};

const getResourceId = (
  req: Request
): string => {
  const id = req.params.id;

  if (typeof id !== "string") {
    throw new AppError(
      400,
      "Invalid resource ID"
    );
  }

  return id;
};

// Execute workflow

export const execute = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const validation =
      executeWorkflowSchema.safeParse(
        req.body ?? {}
      );

    if (!validation.success) {
      res.status(400).json({
        success: false,
        message: "Invalid execution input",
        errors: validation.error.issues,
      });

      return;
    }

    const execution = await executeWorkflow(
      getUserId(req),
      getResourceId(req),
      validation.data.input
    );

    res.status(201).json({
      success: true,
      message: "Workflow execution recorded",
      data: execution,
    });

  } catch (error) {
    next(error);
  }
};

// List all executions

export const listExecutions = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const validation =
      listExecutionSchema.safeParse(
        req.query
      );

    if (!validation.success) {
      res.status(400).json({
        success: false,
        message: "Invalid query parameters",
        errors: validation.error.issues,
      });

      return;
    }

    const result = await getExecutions(
      getUserId(req),
      validation.data
    );

    res.status(200).json({
      success: true,
      message: "Executions retrieved successfully",
      data: result,
    });

  } catch (error) {
    next(error);
  }
};

// Get execution details

export const getExecution = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const execution =
      await getExecutionById(
        getUserId(req),
        getResourceId(req)
      );

    res.status(200).json({
      success: true,
      message: "Execution retrieved successfully",
      data: execution,
    });

  } catch (error) {
    next(error);
  }
};

// Retrieve workflow-specific executions

export const listWorkflowExecutions = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const validation =
      listExecutionSchema.safeParse({
        ...req.query,
        workflowId: getResourceId(req),
      });

    if (!validation.success) {
      res.status(400).json({
        success: false,
        message: "Invalid query parameters",
        errors: validation.error.issues,
      });

      return;
    }

    const result = await getExecutions(
      getUserId(req),
      validation.data
    );

    res.status(200).json({
      success: true,
      message:
        "Workflow executions retrieved successfully",
      data: result,
    });

  } catch (error) {
    next(error);
  }
};