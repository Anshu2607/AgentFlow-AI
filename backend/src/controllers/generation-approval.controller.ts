import type {
  Request,
  Response,
  NextFunction,
} from "express";

import {
  approveGeneration,
  rejectGeneration,
} from "../services/generation-approval.service.js";

import {
  AppError,
} from "../middleware/error.middleware.js";

const getUserId = (
  req: Request
): string => {

  if (!req.user) {
    throw new AppError(
      401,
      "Authentication required"
    );
  }

  return req.user.userId;
};

const getGenerationId = (
  req: Request
): string => {

  const id = req.params.id;

  if (typeof id !== "string") {
    throw new AppError(
      400,
      "Invalid generation ID"
    );
  }

  return id;
};

// Approve proposal.

export const approve = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {

  try {

    const generation =
      await approveGeneration(
        getUserId(req),
        getGenerationId(req)
      );

    res.status(200).json({
      success: true,

      message:
        "Workflow proposal approved successfully",

      data: generation,
    });

  } catch (error) {
    next(error);
  }
};

// Reject proposal.

export const reject = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {

  try {

    const generation =
      await rejectGeneration(
        getUserId(req),
        getGenerationId(req)
      );

    res.status(200).json({
      success: true,

      message:
        "Workflow proposal rejected successfully",

      data: generation,
    });

  } catch (error) {
    next(error);
  }
};