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
} from "./session.service.js";

import type {
  RegisterInput,
  LoginInput,
} from "../validators/auth.validator.js";

// Register user
export const registerUser = async (
  input: RegisterInput
) => {
  const { name, email, password } = input;

  const existingUser = await User.findOne({
    email,
  });

  if (existingUser) {
    throw new AppError(
      409,
      "An account with this email already exists"
    );
  }

  const hashedPassword =
    await hashPassword(password);

  try {
    const user = await User.create({
      name,
      email,
      password: hashedPassword,
      role: UserRole.USER,
    });

    const tokens = await createSession({
      userId: user.id,
      role: user.role,
    });

    return {
      user: user.toJSON(),
      ...tokens,
    };

  } catch (error: unknown) {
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

// Login user
export const loginUser = async (
  input: LoginInput
) => {
  const { email, password } = input;

  const user = await User.findOne({
    email,
  }).select("+password");

  if (!user) {
    throw new AppError(
      401,
      "Invalid email or password"
    );
  }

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

  user.lastLogin = new Date();

  await user.save();

  const tokens = await createSession({
    userId: user.id,
    role: user.role,
  });

  return {
    user: user.toJSON(),
    ...tokens,
  };
};

// Get current user
export const getCurrentUser = async (
  userId: string
) => {
  const user = await User.findById(userId);

  if (!user || !user.isActive) {
    throw new AppError(
      401,
      "User account is unavailable"
    );
  }

  return user.toJSON();
};