import { Router } from "express";

import rateLimit from "express-rate-limit";

import {
  authenticate,
} from "../middleware/auth.middleware.js";

import {
  create,
  list,
  getById,
  update,
  remove,
  activate,
  deactivate,
} from "../controllers/workflow.controller.js";

import {
  execute,
  listWorkflowExecutions,
} from "../controllers/execution.controller.js";

const router = Router();

router.use(authenticate);

// Execution rate limiter

const executionLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 10,

  standardHeaders: true,
  legacyHeaders: false,

  message: {
    success: false,
    message:
      "Too many execution requests. Try again later.",
  },
});

// Workflow CRUD

router.post("/", create);

router.get("/", list);

router.get("/:id", getById);

router.patch("/:id", update);

router.delete("/:id", remove);

// Workflow lifecycle

router.post("/:id/activate", activate);

router.post("/:id/deactivate", deactivate);

// Workflow execution

router.post(
  "/:id/execute",
  executionLimiter,
  execute
);

router.get(
  "/:id/executions",
  listWorkflowExecutions
);

export default router;