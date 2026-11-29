import { Router } from "express";

import {
  authenticate,
} from "../middleware/auth.middleware.js";

import {
  getDashboard,
} from "../controllers/dashboard.controller.js";

const router = Router();

router.use(authenticate);

router.get("/stats", getDashboard);

export default router;