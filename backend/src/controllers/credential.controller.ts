import type {
  Request,
  Response,
  NextFunction,
} from "express";

import {
  credentialService,
} from "../services/credential.service.js";

// Create a new encrypted credential.

export const createCredential = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const ownerId = req.user?.userId;

    if (!ownerId) {
      res.status(401).json({
        success: false,
        message: "Authentication required.",
      });

      return;
    }

    const credential =
      await credentialService.create(
        ownerId,
        req.body
      );

    res.status(201).json({
      success: true,
      message: "Credential created successfully.",
      data: credential,
    });

  } catch (error) {
    next(error);
  }
};

// Retrieve all credentials owned by the user.

export const getCredentials = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const ownerId = req.user?.userId;

    if (!ownerId) {
      res.status(401).json({
        success: false,
        message: "Authentication required.",
      });

      return;
    }

    const result =
      await credentialService.getAll(
        ownerId,
        req.query
      );

    res.status(200).json({
      success: true,
      data: result,
    });

  } catch (error) {
    next(error);
  }
};

// Retrieve metadata of a specific credential.

export const getCredentialById = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const ownerId = req.user?.userId;

    if (!ownerId) {
      res.status(401).json({
        success: false,
        message: "Authentication required.",
      });

      return;
    }

    const credentialId = String(req.params.id);

    const credential =
      await credentialService.getById(
        ownerId,
        credentialId
      );

    res.status(200).json({
      success: true,
      data: credential,
    });

  } catch (error) {
    next(error);
  }
};

// Update credential metadata or replace secrets.

export const updateCredential = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const ownerId = req.user?.userId;

    if (!ownerId) {
      res.status(401).json({
        success: false,
        message: "Authentication required.",
      });

      return;
    }

    const credentialId = String(req.params.id);

    const credential =
      await credentialService.update(
        ownerId,
        credentialId,
        req.body
      );

    res.status(200).json({
      success: true,
      message: "Credential updated successfully.",
      data: credential,
    });

  } catch (error) {
    next(error);
  }
};

// Delete an owned credential.

export const deleteCredential = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const ownerId = req.user?.userId;

    if (!ownerId) {
      res.status(401).json({
        success: false,
        message: "Authentication required.",
      });

      return;
    }

    const credentialId = String(req.params.id);

    await credentialService.remove(
      ownerId,
      credentialId
    );

    res.status(200).json({
      success: true,
      message: "Credential deleted successfully.",
    });

  } catch (error) {
    next(error);
  }
};