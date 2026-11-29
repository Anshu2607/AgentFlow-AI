import mongoose, { Schema } from "mongoose";

import {
  ExecutionStatus,
  ExecutionTrigger,
  NodeExecutionStatus,
} from "../types/execution.types.js";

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
      enum: Object.values(NodeExecutionStatus),
      default: NodeExecutionStatus.PENDING,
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
      enum: Object.values(ExecutionStatus),
      default: ExecutionStatus.PENDING,
    },

    trigger: {
      type: String,
      enum: Object.values(ExecutionTrigger),
      default: ExecutionTrigger.MANUAL,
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
        Reflect.deleteProperty(ret, "__v");
        return ret;
      },
    },
  }
);

// Retrieve a user's execution history
executionSchema.index({
  ownerId: 1,
  createdAt: -1,
});

// Retrieve execution history for a workflow
executionSchema.index({
  ownerId: 1,
  workflowId: 1,
  createdAt: -1,
});

// Filter executions by status
executionSchema.index({
  ownerId: 1,
  status: 1,
  createdAt: -1,
});

const Execution = mongoose.model(
  "Execution",
  executionSchema
);

export default Execution;