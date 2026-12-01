import { Router } from "express";

import {
  createCredential,
  getCredentials,
  getCredentialById,
  updateCredential,
  deleteCredential,
} from "../controllers/credential.controller.js";

import {
  authenticate,
} from "../middleware/auth.middleware.js";

const router = Router();

// Protect all credential management endpoints.

router.use(authenticate);

// Prevent caching of credential responses.

router.use((_req, res, next) => {
  res.setHeader("Cache-Control", "no-store");
  next();
});

// Create a credential.

router.post("/", createCredential);

// Retrieve all owned credentials.

router.get("/", getCredentials);

// Retrieve credential metadata.

router.get("/:id", getCredentialById);

// Update credential information.

router.patch("/:id", updateCredential);

// Delete an owned credential.

router.delete("/:id", deleteCredential);

export default router;