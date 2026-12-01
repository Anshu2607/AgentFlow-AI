import type {
  Request,
  Response,
  NextFunction,
} from "express";

import {
  scheduleService,
  ScheduleServiceError,
} from "../triggers/schedule/schedule.service.js";

const getOwnerId = (
  req: Request
): string => {

  const ownerId = req.user?.userId;

  if (!ownerId) {
    throw new ScheduleServiceError(
      401,
      "Authentication required."
    );
  }

  return ownerId;
};

const getScheduleId = (
  req: Request
): string => {

  const id = req.params.id;

  if (
    typeof id !== "string" ||
    !id.trim()
  ) {
    throw new ScheduleServiceError(
      400,
      "Schedule ID is required."
    );
  }

  return id;
};

// Handle schedule-specific errors.

const handleScheduleError = (
  error: unknown,
  res: Response,
  next: NextFunction
): void => {

  if (error instanceof ScheduleServiceError) {

    res.status(error.statusCode).json({

      success: false,

      message: error.message,
    });

    return;
  }

  next(error);
};

// POST /api/schedules

export const createSchedule = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {

  try {

    const ownerId = getOwnerId(req);

    const schedule =
      await scheduleService.create(
        ownerId,
        req.body
      );

    res.status(201).json({

      success: true,

      message: "Schedule created successfully.",

      data: schedule,
    });

  } catch (error) {

    handleScheduleError(
      error,
      res,
      next
    );
  }
};

// GET /api/schedules

export const getSchedules = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {

  try {

    const ownerId = getOwnerId(req);

    const query =
      scheduleService.parseListQuery(
        req.query
      );

    const result =
      await scheduleService.getAll(
        ownerId,
        query
      );

    res.status(200).json({

      success: true,

      message: "Schedules retrieved successfully.",

      data: result,
    });

  } catch (error) {

    handleScheduleError(
      error,
      res,
      next
    );
  }
};

// GET /api/schedules/:id

export const getScheduleById = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {

  try {

    const ownerId = getOwnerId(req);

    const scheduleId = getScheduleId(req);

    const schedule =
      await scheduleService.getById(
        ownerId,
        scheduleId
      );

    res.status(200).json({

      success: true,

      message: "Schedule retrieved successfully.",

      data: schedule,
    });

  } catch (error) {

    handleScheduleError(
      error,
      res,
      next
    );
  }
};

// PATCH /api/schedules/:id

export const updateSchedule = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {

  try {

    const ownerId = getOwnerId(req);

    const scheduleId = getScheduleId(req);

    const schedule =
      await scheduleService.update(
        ownerId,
        scheduleId,
        req.body
      );

    res.status(200).json({

      success: true,

      message: "Schedule updated successfully.",

      data: schedule,
    });

  } catch (error) {

    handleScheduleError(
      error,
      res,
      next
    );
  }
};

// DELETE /api/schedules/:id

export const deleteSchedule = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {

  try {

    const ownerId = getOwnerId(req);

    const scheduleId = getScheduleId(req);

    await scheduleService.remove(
      ownerId,
      scheduleId
    );

    res.status(200).json({

      success: true,

      message: "Schedule deleted successfully.",

      data: null,
    });

  } catch (error) {

    handleScheduleError(
      error,
      res,
      next
    );
  }
};

// POST /api/schedules/preview

export const previewSchedule = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {

  try {

    getOwnerId(req);

    const result =
      scheduleService.preview(
        req.body
      );

    res.status(200).json({

      success: true,

      message: "Schedule preview generated successfully.",

      data: result,
    });

  } catch (error) {

    handleScheduleError(
      error,
      res,
      next
    );
  }
};