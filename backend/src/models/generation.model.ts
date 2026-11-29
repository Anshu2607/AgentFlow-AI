import mongoose, { Schema } from "mongoose";

import {
  GenerationStatus,
} from "../types/generation.types.js";

const generationEventSchema = new Schema(
  {
    stage: {
      type: String,
      required: true,
    },

    attempt: {
      type: Number,
      required: true,
      min: 0,
    },

    message: {
      type: String,
      required: true,
    },

    timestamp: {
      type: String,
      required: true,
    },
  },
  {
    _id: false,
  }
);

const generationSchema = new Schema(
  {
    ownerId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    instruction: {
      type: String,
      required: true,
      trim: true,
      maxlength: 2000,
    },

    status: {
      type: String,
      enum: Object.values(GenerationStatus),
      default: GenerationStatus.GENERATING,
      required: true,
    },

    proposal: {
      type: Schema.Types.Mixed,
      default: null,
    },

    attempts: {
      type: Number,
      default: 0,
      min: 0,
    },

    errors: {
      type: [String],
      default: [],
    },

    history: {
      type: [generationEventSchema],
      default: [],
    },

    model: {
      type: String,
      default: null,
    },

    durationMs: {
      type: Number,
      min: 0,
    },

    workflowId: {
      type: Schema.Types.ObjectId,
      ref: "Workflow",
      default: null,
    },

    approvedAt: {
      type: Date,
    },

    rejectedAt: {
      type: Date,
    },

    completedAt: {
      type: Date,
    },
  },

  {
    timestamps: true,

    minimize: false,

    toJSON: {
      transform: (_doc, ret) => {
        Reflect.deleteProperty(ret, "__v");

        return ret;
      },
    },
  }
);

generationSchema.index({
  ownerId: 1,
  createdAt: -1,
});

generationSchema.index({
  ownerId: 1,
  status: 1,
  createdAt: -1,
});

const Generation = mongoose.model(
  "Generation",
  generationSchema
);

export default Generation;