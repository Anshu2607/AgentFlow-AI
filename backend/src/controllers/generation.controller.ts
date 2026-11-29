import type {
  Request,
  Response,
  NextFunction,
} from "express";

import {
  AppError,
} from "../middleware/error.middleware.js";

import {
  generateWorkflowSchema,
  listGenerationsSchema,
} from "../validators/generation.validator.js";

import {
  generateWorkflow,
  getGenerations,
  getGenerationById,
} from "../services/generation.service.js";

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

// Generate workflow proposal.

export const generate = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {

  try {

    const validation =
      generateWorkflowSchema.safeParse(
        req.body
      );

    if (!validation.success) {

      res.status(400).json({

        success: false,

        message: "Invalid generation request",

        errors: validation.error.issues,
      });

      return;
    }

    const generation =
      await generateWorkflow(

        getUserId(req),

        validation.data
      );

    res.status(201).json({

      success: true,

      message: "AI generation recorded",

      data: generation,
    });

  } catch (error) {

    next(error);
  }
};

// Retrieve generation history.

export const list = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {

  try {

    const validation =
      listGenerationsSchema.safeParse(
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

    const result = await getGenerations(

      getUserId(req),

      validation.data
    );

    res.status(200).json({

      success: true,

      message:
        "Generation history retrieved successfully",

      data: result,
    });

  } catch (error) {

    next(error);
  }
};

// Retrieve generation details.

export const getById = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {

  try {

    const id = req.params.id;

    if (typeof id !== "string") {

      throw new AppError(
        400,
        "Invalid generation ID"
      );
    }

    const generation =
      await getGenerationById(

        getUserId(req),

        id
      );

    res.status(200).json({

      success: true,

      message:
        "Generation retrieved successfully",

      data: generation,
    });

  } catch (error) {

    next(error);
  }
};