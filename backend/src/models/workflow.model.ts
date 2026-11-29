import mongoose, { Schema } from "mongoose";

import {
  NodeType,
  WorkflowStatus,
} from "../types/workflow.types.js";

import type {
  WorkflowNode,
  WorkflowEdge,
} from "../types/workflow.types.js";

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
  },
  {
    _id: false,
    minimize: false,
  }
);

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
        Reflect.deleteProperty(ret, "__v");

        return ret;
      },
    },
  }
);

// Optimize user-specific workflow queries
workflowSchema.index({
  ownerId: 1,
  updatedAt: -1,
});

// Optimize filtering by workflow status
workflowSchema.index({
  ownerId: 1,
  status: 1,
  updatedAt: -1,
});

const Workflow = mongoose.model<IWorkflow>(
  "Workflow",
  workflowSchema
);

export default Workflow;