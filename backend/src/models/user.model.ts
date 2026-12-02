import mongoose, {
  Schema,
  type Document,
} from "mongoose";

export enum UserRole {
  USER = "user",
  ADMIN = "admin",
}

export interface IUser extends Document {
  name: string;
  email: string;
  password: string;
  role: UserRole;
  avatar: string | null;
  isEmailVerified: boolean;
  isActive: boolean;
  lastLogin: Date | null;
  tokenVersion: number;
  createdAt: Date;
  updatedAt: Date;
}

const userSchema = new Schema<IUser>(
  {
    name: {
      type: String,
      required: [true, "Name is required"],
      trim: true,
      minlength: 2,
      maxlength: 100,
    },

    email: {
      type: String,
      required: [true, "Email is required"],
      unique: true,
      lowercase: true,
      trim: true,
      match: [
        /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
        "Invalid email address",
      ],
    },

    password: {
      type: String,
      required: [true, "Password is required"],
      select: false,
    },

    role: {
      type: String,
      enum: Object.values(UserRole),
      default: UserRole.USER,
    },

    avatar: {
      type: String,
      default: null,
    },

    isEmailVerified: {
      type: Boolean,
      default: false,
    },

    isActive: {
      type: Boolean,
      default: true,
    },

    lastLogin: {
      type: Date,
      default: null,
    },

    // Authentication generation.
    // Increment after security-sensitive
    // account changes.

    tokenVersion: {
      type: Number,
      required: true,
      default: 0,
      min: 0,

      validate: {
        validator: (value: number) =>
          Number.isSafeInteger(value),

        message:
          "Token version must be a valid integer",
      },
    },
  },

  {
    timestamps: true,

    toJSON: {
      transform(_doc, ret) {
        Reflect.deleteProperty(ret, "password");
        Reflect.deleteProperty(ret, "tokenVersion");
        Reflect.deleteProperty(ret, "__v");

        return ret;
      },
    },
  }
);

const User = mongoose.model<IUser>(
  "User",
  userSchema
);

export default User;