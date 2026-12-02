import mongoose, { Schema } from "mongoose";

import {
  NodeType,
  WorkflowStatus,
} from "../types/workflow.types.js";

import type {
  WorkflowNode,
  WorkflowEdge,
} from "../types/workflow.types.js";

import type {
  RetryPolicy,
} from "../workflows/retry/retry.types.js";

import {
  RETRY_LIMITS,
  RETRYABLE_ERROR_CATEGORIES,
} from "../workflows/retry/retry.constants.js";

import {
  validateRetryPolicy,
} from "../workflows/retry/retry-policy.validator.js";

import {
  determineOperationSafety,
} from "../workflows/retry/retry-safety.js";

// ==========================================
// WORKFLOW INTERFACE
// ==========================================

export interface IWorkflow {

  ownerId: mongoose.Types.ObjectId;

  name: string;

  description: string;

  status: WorkflowStatus;

  nodes: WorkflowNode[];

  edges: WorkflowEdge[];

  version: number;

  tags: string[];

  createdAt: Date;

  updatedAt: Date;
}

// ==========================================
// RETRY POLICY SCHEMA
// ==========================================

const retryPolicySchema = new Schema<RetryPolicy>(
  {

    enabled: {
      type: Boolean,
      default: false,
      required: true,
    },

    maxAttempts: {
      type: Number,

      required: true,

      min: RETRY_LIMITS.MIN_ATTEMPTS,

      max: RETRY_LIMITS.MAX_ATTEMPTS,

      default:
        RETRY_LIMITS.DEFAULT_ATTEMPTS,

      validate: {
        validator: Number.isInteger,
        message:
          "Maximum attempts must be an integer.",
      },
    },

    strategy: {
      type: String,

      enum: [
        "fixed",
        "exponential",
      ],

      default: "exponential",

      required: true,
    },

    initialDelayMs: {
      type: Number,

      required: true,

      min: RETRY_LIMITS.MIN_DELAY_MS,

      max: RETRY_LIMITS.MAX_DELAY_MS,

      default:
        RETRY_LIMITS.DEFAULT_INITIAL_DELAY_MS,

      validate: {
        validator: Number.isInteger,
        message:
          "Initial delay must be an integer.",
      },
    },

    maxDelayMs: {
      type: Number,

      required: true,

      min: RETRY_LIMITS.MIN_DELAY_MS,

      max: RETRY_LIMITS.MAX_DELAY_MS,

      default:
        RETRY_LIMITS.DEFAULT_MAX_DELAY_MS,

      validate: {
        validator: Number.isInteger,
        message:
          "Maximum delay must be an integer.",
      },
    },

    backoffMultiplier: {
      type: Number,

      required: true,

      min:
        RETRY_LIMITS.MIN_BACKOFF_MULTIPLIER,

      max:
        RETRY_LIMITS.MAX_BACKOFF_MULTIPLIER,

      default:
        RETRY_LIMITS.DEFAULT_BACKOFF_MULTIPLIER,
    },

    jitter: {
      type: Boolean,

      default: true,

      required: true,
    },

    retryableCategories: {
      type: [String],

      enum: [
        ...RETRYABLE_ERROR_CATEGORIES,
      ],

      default: () => [
        ...RETRYABLE_ERROR_CATEGORIES,
      ],

      required: true,
    },
  },

  {
    _id: false,

    minimize: false,
  }
);

// ==========================================
// WORKFLOW NODE SCHEMA
// ==========================================

const nodeSchema = new Schema<WorkflowNode>(
  {

    id: {
      type: String,

      required: true,
    },

    type: {
      type: String,

      enum: Object.values(NodeType),

      required: true,
    },

    label: {
      type: String,

      required: true,

      trim: true,

      maxlength: 100,
    },

    description: {
      type: String,

      maxlength: 500,
    },

    position: {

      x: {
        type: Number,

        required: true,
      },

      y: {
        type: Number,

        required: true,
      },
    },

    config: {
      type: Schema.Types.Mixed,

      default: () => ({}),
    },

    // Optional retry configuration.

    retryPolicy: {

      type: retryPolicySchema,

      default: undefined,
    },
  },

  {
    _id: false,

    minimize: false,
  }
);

// ==========================================
// VALIDATE NODE RETRY POLICY
// ==========================================

nodeSchema.pre("validate", function () {

  // Existing workflow nodes may not
  // contain a retry policy.

  if (this.retryPolicy === undefined) {

    return;
  }

  // Convert the Mongoose node document
  // into a plain JavaScript object.
  //
  // RetryPolicy itself is a TypeScript
  // interface and does not expose toObject().

  const plainNode = this.toObject();

  const policyObject =
    plainNode.retryPolicy;

  // Validate the plain retry configuration.

  const validation =
    validateRetryPolicy(
      policyObject
    );

  if (
    !validation.valid ||
    !validation.policy
  ) {

    this.invalidate(

      "retryPolicy",

      validation.errors.join("; ")
    );

    return;
  }

  // Disabled retry policies preserve
  // the existing execution behaviour.

  if (!validation.policy.enabled) {

    return;
  }

  // Verify whether the node can safely
  // execute multiple times.

  const safety =
    determineOperationSafety(

      this.type,

      this.config
    );

  if (
    safety !== "read_only" &&
    safety !== "idempotent"
  ) {

    this.invalidate(

      "retryPolicy.enabled",

      "Automatic retries are not supported for this node or operation."
    );
  }
});

// ==========================================
// WORKFLOW EDGE SCHEMA
// ==========================================

const edgeSchema = new Schema<WorkflowEdge>(
  {

    id: {
      type: String,

      required: true,
    },

    source: {
      type: String,

      required: true,
    },

    target: {
      type: String,

      required: true,
    },

    sourceHandle: {
      type: String,
    },

    targetHandle: {
      type: String,
    },

    label: {
      type: String,

      maxlength: 100,
    },
  },

  {
    _id: false,
  }
);

// ==========================================
// MAIN WORKFLOW SCHEMA
// ==========================================

const workflowSchema = new Schema<IWorkflow>(
  {

    ownerId: {
      type: Schema.Types.ObjectId,

      ref: "User",

      required: true,
    },

    name: {
      type: String,

      required: true,

      trim: true,

      minlength: 2,

      maxlength: 100,
    },

    description: {
      type: String,

      default: "",

      maxlength: 1000,
    },

    status: {
      type: String,

      enum: Object.values(WorkflowStatus),

      default: WorkflowStatus.DRAFT,
    },

    nodes: {
      type: [nodeSchema],

      default: [],
    },

    edges: {
      type: [edgeSchema],

      default: [],
    },

    version: {
      type: Number,

      default: 1,

      min: 1,
    },

    tags: {
      type: [String],

      default: [],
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

// Optimize user-specific workflow queries.

workflowSchema.index({

  ownerId: 1,

  updatedAt: -1,
});

// Optimize filtering by workflow status.

workflowSchema.index({

  ownerId: 1,

  status: 1,

  updatedAt: -1,
});

// ==========================================
// EXPORT MODEL
// ==========================================

const Workflow = mongoose.model<IWorkflow>(

  "Workflow",

  workflowSchema
);

export default Workflow;