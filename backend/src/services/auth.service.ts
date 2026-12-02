import User, {
  UserRole,
} from "../models/user.model.js";

import { AppError } from "../middleware/error.middleware.js";

import {
  hashPassword,
  comparePassword,
} from "../utils/password.js";

import {
  createSession,
  getCurrentTokenVersion,
} from "./session.service.js";

import type {
  RegisterInput,
  LoginInput,
} from "../validators/auth.validator.js";

// ==========================================
// REGISTER USER
// ==========================================

export const registerUser = async (
  input: RegisterInput
) => {

  const {
    name,
    email,
    password,
  } = input;

  // Check for an existing account.

  const existingUser =
    await User.findOne({
      email,
    });

  if (existingUser) {
    throw new AppError(
      409,
      "An account with this email already exists"
    );
  }

  // Securely hash the password.

  const hashedPassword =
    await hashPassword(password);

  try {

    // Create the account with its initial
    // authentication token version.

    const user = await User.create({
      name,

      email,

      password: hashedPassword,

      role: UserRole.USER,

      tokenVersion: 0,
    });

    const tokenVersion =
      getCurrentTokenVersion(
        user.tokenVersion
      );

    // Create the first authenticated session.

    const tokens =
      await createSession({
        userId: user.id,

        role: user.role,

        tokenVersion,
      });

    return {
      user: user.toJSON(),

      ...tokens,
    };

  } catch (error: unknown) {

    // Handle concurrent registration
    // attempts using the same email.

    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      error.code === 11000
    ) {
      throw new AppError(
        409,
        "An account with this email already exists"
      );
    }

    throw error;
  }
};

// ==========================================
// LOGIN USER
// ==========================================

export const loginUser = async (
  input: LoginInput
) => {

  const {
    email,
    password,
  } = input;

  // Explicitly retrieve the password hash.

  const user = await User.findOne({
    email,
  }).select("+password");

  if (!user) {
    throw new AppError(
      401,
      "Invalid email or password"
    );
  }

  // Verify the supplied password.

  const isPasswordValid =
    await comparePassword(
      password,
      user.password
    );

  if (!isPasswordValid) {
    throw new AppError(
      401,
      "Invalid email or password"
    );
  }

  if (!user.isActive) {
    throw new AppError(
      403,
      "Your account has been disabled"
    );
  }

  // Capture the account version associated
  // with the password that was verified.

  const tokenVersion =
    getCurrentTokenVersion(
      user.tokenVersion
    );

  // Support legacy user documents where
  // tokenVersion has not been persisted.

  const versionFilter =
    tokenVersion === 0

      ? {
          $or: [
            {
              tokenVersion: 0,
            },
            {
              tokenVersion: {
                $exists: false,
              },
            },
          ],
        }

      : {
          tokenVersion,
        };

  // Atomically update last login only if
  // the verified authentication state
  // has not changed concurrently.

  const updatedUser =
    await User.findOneAndUpdate(
      {
        _id: user._id,

        isActive: true,

        email: user.email,

        password: user.password,

        ...versionFilter,
      },

      {
        $set: {
          lastLogin: new Date(),
        },
      },

      {
        new: true,

        runValidators: true,
      }
    );

  if (!updatedUser) {
    throw new AppError(
      401,
      "Account authentication state changed. Please log in again."
    );
  }

  // Do not upgrade an old verified password
  // to a newer authentication token version.

  const tokens =
    await createSession({
      userId: updatedUser.id,

      role: updatedUser.role,

      tokenVersion,
    });

  return {
    user: updatedUser.toJSON(),

    ...tokens,
  };
};

// ==========================================
// GET CURRENT USER
// ==========================================

export const getCurrentUser = async (
  userId: string
) => {

  const user =
    await User.findById(userId);

  if (!user || !user.isActive) {
    throw new AppError(
      401,
      "User account is unavailable"
    );
  }

  return user.toJSON();
};