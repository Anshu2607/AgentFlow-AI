import { Router } from "express";

import {
  authenticate,
} from "../middleware/auth.middleware.js";

import {
  listExecutions,
  getExecution,
} from "../controllers/execution.controller.js";

// ==========================================
// EXECUTION ROUTER
// ==========================================

const router = Router();

// ==========================================
// AUTHENTICATION
// ==========================================

router.use(authenticate);

// ==========================================
// LIST ALL EXECUTIONS
// GET /api/executions
// ==========================================

router.get(
  "/",
  listExecutions
);

// ==========================================
// GET EXECUTION DETAILS
// GET /api/executions/:id
// ==========================================

router.get(
  "/:id",
  getExecution
);

// ==========================================
// EXPORT ROUTER
// ==========================================

export default router;