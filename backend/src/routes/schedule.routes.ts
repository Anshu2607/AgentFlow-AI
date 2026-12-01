import { Router } from "express";

import rateLimit from "express-rate-limit";

import {
  authenticate,
} from "../middleware/auth.middleware.js";

import {
  createSchedule,
  getSchedules,
  getScheduleById,
  updateSchedule,
  deleteSchedule,
  previewSchedule,
} from "../controllers/schedule.controller.js";

const router = Router();

// Require authentication for every schedule endpoint.

router.use(authenticate);

// Prevent caching of private schedule data.

router.use((_req, res, next) => {

  res.setHeader(
    "Cache-Control",
    "no-store"
  );

  next();
});

// General schedule management rate limit.

const scheduleManagementLimiter = rateLimit({

  windowMs: 60 * 1000,

  max: 60,

  standardHeaders: true,

  legacyHeaders: false,

  message: {

    success: false,

    message:
      "Too many schedule requests. Please try again later.",
  },
});

// Limit expensive cron preview calculations.

const schedulePreviewLimiter = rateLimit({

  windowMs: 60 * 1000,

  max: 20,

  standardHeaders: true,

  legacyHeaders: false,

  message: {

    success: false,

    message:
      "Too many schedule preview requests.",
  },
});

// Limit schedule creation requests.

const scheduleCreationLimiter = rateLimit({

  windowMs: 60 * 1000,

  max: 10,

  standardHeaders: true,

  legacyHeaders: false,

  message: {

    success: false,

    message:
      "Too many schedule creation requests.",
  },
});

router.use(scheduleManagementLimiter);

// Preview upcoming execution times.

router.post(

  "/preview",

  schedulePreviewLimiter,

  previewSchedule
);

// Register a schedule.

router.post(

  "/",

  scheduleCreationLimiter,

  createSchedule
);

// List schedules.

router.get(

  "/",

  getSchedules
);

// Retrieve a schedule.

router.get(

  "/:id",

  getScheduleById
);

// Update, enable or disable a schedule.

router.patch(

  "/:id",

  updateSchedule
);

// Delete a schedule.

router.delete(

  "/:id",

  deleteSchedule
);

export default router;