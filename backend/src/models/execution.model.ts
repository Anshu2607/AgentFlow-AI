import mongoose, { Schema } from "mongoose";

import {
  ExecutionStatus,
  ExecutionTrigger,
  NodeExecutionStatus,
} from "../types/execution.types.js";

import {
  RETRY_LIMITS,
} from "../workflows/retry/retry.constants.js";

// ==========================================
// RETRY ERROR SCHEMA
// ==========================================

const retryErrorSchema = new Schema(
  {
    category: {
      type: String,

      enum: [
        "network",
        "timeout",
        "rate_limit",
        "server_error",
        "authentication",
        "authorization",
        "validation",
        "configuration",
        "cancelled",
        "unknown",
      ],

      required: true,
    },

    code: {
      type: String,
      required: true,
      maxlength: 80,
    },

    message: {
      type: String,
      required: true,
      maxlength: 1000,
    },

    retryable: {
      type: Boolean,
      required: true,
    },

    statusCode: {
      type: Number,
      min: 100,
      max: 599,
    },

    retryAfterMs: {
      type: Number,
      min: 0,
    },

    deliveryUncertain: {
      type: Boolean,
      required: true,
    },
  },

  {
    _id: false,
    minimize: false,
  }
);

// ==========================================
// RETRY ATTEMPT SCHEMA
// ==========================================

const retryAttemptSchema = new Schema(
  {
    attemptNumber: {
      type: Number,

      required: true,

      min: 1,

      max: RETRY_LIMITS.MAX_ATTEMPTS,

      validate: {
        validator: Number.isInteger,
        message:
          "Attempt number must be an integer.",
      },
    },

    status: {
      type: String,

      enum: [
        "running",
        "completed",
        "failed",
        "cancelled",
      ],

      required: true,
    },

    startedAt: {
      type: String,
      required: true,
    },

    completedAt: {
      type: String,
    },

    durationMs: {
      type: Number,
      min: 0,
    },

    error: {
      type: retryErrorSchema,
      default: undefined,
    },

    nextRetryDelayMs: {
      type: Number,
      min: 0,
      max: RETRY_LIMITS.MAX_DELAY_MS,
    },
  },

  {
    _id: false,
    minimize: false,
  }
);

// ==========================================
// RETRY SUMMARY SCHEMA
// ==========================================

const retrySummarySchema = new Schema(
  {
    enabled: {
      type: Boolean,
      required: true,
    },

    safety: {
      type: String,

      enum: [
        "read_only",
        "idempotent",
        "non_idempotent",
        "unknown",
      ],

      required: true,
    },

    maxAttempts: {
      type: Number,
      required: true,
      min: 1,
      max: RETRY_LIMITS.MAX_ATTEMPTS,
    },

    totalAttempts: {
      type: Number,
      required: true,
      min: 0,
      max: RETRY_LIMITS.MAX_ATTEMPTS,
    },

    retryCount: {
      type: Number,
      required: true,
      min: 0,
      max: RETRY_LIMITS.MAX_ATTEMPTS - 1,
    },

    totalDurationMs: {
      type: Number,
      required: true,
      min: 0,
    },

    retriesExhausted: {
      type: Boolean,
      required: true,
      default: false,
    },
  },

  {
    _id: false,
    minimize: false,
  }
);

// ==========================================
// NODE EXECUTION RESULT SCHEMA
// ==========================================

const nodeResultSchema = new Schema(
  {
    nodeId: {
      type: String,
      required: true,
    },

    nodeLabel: {
      type: String,
      required: true,
    },

    status: {
      type: String,

      enum: Object.values(
        NodeExecutionStatus
      ),

      default:
        NodeExecutionStatus.PENDING,
    },

    input: {
      type: Schema.Types.Mixed,
    },

    output: {
      type: Schema.Types.Mixed,
    },

    error: {
      type: String,
    },

    // Structured execution error.

    errorDetails: {
      type: retryErrorSchema,
      default: undefined,
    },

    // Individual execution attempts.

    attempts: {
      type: [retryAttemptSchema],

      default: undefined,

      validate: {
        validator: (
          attempts: unknown[]
        ) =>

          attempts.length <=
          RETRY_LIMITS.MAX_ATTEMPTS,

        message:
          "Maximum retry attempt records exceeded.",
      },
    },

    // Aggregated retry information.

    retrySummary: {
      type: retrySummarySchema,
      default: undefined,
    },

    startedAt: {
      type: Date,
    },

    completedAt: {
      type: Date,
    },

    durationMs: {
      type: Number,
      min: 0,
    },
  },

  {
    _id: false,
    minimize: false,
  }
);

// ==========================================
// WORKFLOW SNAPSHOT SCHEMA
// ==========================================

const workflowSnapshotSchema = new Schema(
  {
    nodes: {
      type: [Schema.Types.Mixed],
      required: true,
    },

    edges: {
      type: [Schema.Types.Mixed],
      required: true,
    },
  },

  {
    _id: false,
    minimize: false,
  }
);

// ==========================================
// MAIN EXECUTION SCHEMA
// ==========================================

const executionSchema = new Schema(
  {
    workflowId: {
      type: Schema.Types.ObjectId,
      ref: "Workflow",
      required: true,
    },

    ownerId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    workflowName: {
      type: String,
      required: true,
    },

    workflowVersion: {
      type: Number,
      required: true,
      min: 1,
    },

    workflowSnapshot: {
      type: workflowSnapshotSchema,
      required: true,
    },

    status: {
      type: String,

      enum: Object.values(
        ExecutionStatus
      ),

      default:
        ExecutionStatus.PENDING,
    },

    trigger: {
      type: String,

      enum: Object.values(
        ExecutionTrigger
      ),

      default:
        ExecutionTrigger.MANUAL,
    },

    input: {
      type: Schema.Types.Mixed,
      default: () => ({}),
    },

    output: {
      type: Schema.Types.Mixed,
    },

    nodeResults: {
      type: [nodeResultSchema],
      default: [],
    },

    error: {
      type: String,
    },

    startedAt: {
      type: Date,
    },

    completedAt: {
      type: Date,
    },

    durationMs: {
      type: Number,
      min: 0,
    },
  },

  {
    timestamps: true,

    minimize: false,

    toJSON: {
      transform(_doc, ret) {

        Reflect.deleteProperty(
          ret,
          "__v"
        );

        return ret;
      },
    },
  }
);

// ==========================================
// DATABASE INDEXES
// ==========================================

// Retrieve a user's execution history.

executionSchema.index({
  ownerId: 1,
  createdAt: -1,
});

// Retrieve execution history for a workflow.

executionSchema.index({
  ownerId: 1,
  workflowId: 1,
  createdAt: -1,
});

// Filter executions by status.

executionSchema.index({
  ownerId: 1,
  status: 1,
  createdAt: -1,
});

// ==========================================
// EXPORT MODEL
// ==========================================

const Execution = mongoose.model(
  "Execution",
  executionSchema
);

export default Execution;