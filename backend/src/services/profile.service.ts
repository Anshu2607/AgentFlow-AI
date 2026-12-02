import User from "../models/user.model.js";

import type {
  IUser,
} from "../models/user.model.js";

import {
  AppError,
} from "../middleware/error.middleware.js";

import type {
  UserProfile,
} from "../types/settings.types.js";

import {
  updateProfileSchema,
} from "../validators/settings.validator.js";

// ==========================================
// CONSTANTS
// ==========================================

const PROFILE_FIELDS =
  "_id name email avatar role isEmailVerified isActive lastLogin createdAt updatedAt";

// ==========================================
// USER ID VALIDATION
// ==========================================

export const validateProfileUserId = (
  userId: string
): string => {

  if (
    typeof userId !== "string" ||
    !/^[a-fA-F0-9]{24}$/.test(userId)
  ) {
    throw new AppError(
      401,
      "Invalid user identity"
    );
  }

  return userId.toLowerCase();
};

// ==========================================
// SAFE DATE SERIALIZATION
// ==========================================

const serializeOptionalDate = (
  value: Date | null | undefined
): string | null => {

  if (!value) {
    return null;
  }

  const date = new Date(value);

  if (!Number.isFinite(date.getTime())) {
    return null;
  }

  return date.toISOString();
};

// ==========================================
// SAFE PROFILE SERIALIZATION
// ==========================================

export const serializeUserProfile = (
  user: IUser
): UserProfile => {

  return {
    id: String(user._id),

    name: user.name,

    email: user.email,

    avatar: user.avatar ?? null,

    role: user.role,

    isEmailVerified:
      user.isEmailVerified,

    isActive:
      user.isActive,

    lastLogin:
      serializeOptionalDate(
        user.lastLogin
      ),

    createdAt:
      user.createdAt.toISOString(),

    updatedAt:
      user.updatedAt.toISOString(),
  };
};

// ==========================================
// RETRIEVE ACTIVE USER
// ==========================================

export const getActiveProfileUser = async (
  userId: string
): Promise<IUser> => {

  const normalizedUserId =
    validateProfileUserId(userId);

  const user = await User.findOne({
    _id: normalizedUserId,
    isActive: true,
  }).select(PROFILE_FIELDS);

  if (!user) {
    throw new AppError(
      401,
      "User account is unavailable"
    );
  }

  return user;
};

// ==========================================
// GET USER PROFILE
// ==========================================

const getProfile = async (
  userId: string
): Promise<UserProfile> => {

  const user =
    await getActiveProfileUser(userId);

  return serializeUserProfile(user);
};

// ==========================================
// UPDATE USER PROFILE
// ==========================================

const updateProfile = async (
  userId: string,
  input: unknown
): Promise<UserProfile> => {

  const normalizedUserId =
    validateProfileUserId(userId);

  // Validate all incoming profile fields.

  const validation =
    updateProfileSchema.safeParse(input);

  if (!validation.success) {

    const message =
      validation.error.issues

        .map((issue) => issue.message)

        .join("; ");

    throw new AppError(
      400,
      message || "Invalid profile data"
    );
  }

  const validatedInput =
    validation.data;

  // Explicitly allow only editable fields.

  const updates: {
    name?: string;
    avatar?: string | null;
  } = {};

  if (
    validatedInput.name !== undefined
  ) {
    updates.name =
      validatedInput.name;
  }

  if (
    validatedInput.avatar !== undefined
  ) {
    updates.avatar =
      validatedInput.avatar;
  }

  if (
    Object.keys(updates).length === 0
  ) {
    throw new AppError(
      400,
      "No profile fields were provided"
    );
  }

  // Atomically update the authenticated
  // user's active account.

  const updatedUser =
    await User.findOneAndUpdate(

      {
        _id: normalizedUserId,

        isActive: true,
      },

      {
        $set: updates,
      },

      {
        new: true,

        runValidators: true,

        upsert: false,
      }

    ).select(PROFILE_FIELDS);

  if (!updatedUser) {
    throw new AppError(
      401,
      "User account is unavailable"
    );
  }

  return serializeUserProfile(
    updatedUser
  );
};

// ==========================================
// REMOVE PROFILE AVATAR
// ==========================================

const removeAvatar = async (
  userId: string
): Promise<UserProfile> => {

  return updateProfile(
    userId,
    {
      avatar: null,
    }
  );
};

// ==========================================
// EXPORT PROFILE SERVICE
// ==========================================

export const profileService = {

  getProfile,

  updateProfile,

  removeAvatar,
};

export default profileService;