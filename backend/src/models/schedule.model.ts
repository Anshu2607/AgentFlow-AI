import mongoose, {
  Schema,
  Types,
  type Document,
} from "mongoose";

import {
  DEFAULT_CRON_EXPRESSION,
  DEFAULT_TIMEZONE,
  cronExpressionSchema,
  timezoneSchema,
} from "../triggers/schedule/schedule.validator.js";

// Schedule execution status.

export enum ScheduleRunStatus {

  NEVER_RUN = "never_run",

  RUNNING = "running",

  COMPLETED = "completed",

  FAILED = "failed",
}

// Schedule document interface.

export interface ISchedule extends Document {

  ownerId: Types.ObjectId;

  workflowId: Types.ObjectId;

  name: string;

  description: string;

  cronExpression: string;

  timezone: string;

  input: Record<string, unknown>;

  isActive: boolean;

  nextRunAt: Date | null;

  lastRunAt: Date | null;

  lastScheduledAt: Date | null;

  lastCompletedAt: Date | null;

  lastExecutionId: Types.ObjectId | null;

  lastRunStatus: ScheduleRunStatus;

  lastError: string | null;

  runCount: number;

  successCount: number;

  failureCount: number;

  // Distributed execution locking.

  lockToken: string | null;

  lockedUntil: Date | null;

  lockedBy: string | null;

  createdAt: Date;

  updatedAt: Date;
}

const scheduleSchema = new Schema<ISchedule>(

  {

    // Ownership.

    ownerId: {

      type: Schema.Types.ObjectId,

      ref: "User",

      required: true,

      immutable: true,
    },

    workflowId: {

      type: Schema.Types.ObjectId,

      ref: "Workflow",

      required: true,

      immutable: true,
    },

    // General information.

    name: {

      type: String,

      required: true,

      trim: true,

      minlength: 1,

      maxlength: 100,
    },

    description: {

      type: String,

      trim: true,

      maxlength: 500,

      default: "",
    },

    // Scheduling configuration.

    cronExpression: {

      type: String,

      required: true,

      trim: true,

      maxlength: 100,

      default: DEFAULT_CRON_EXPRESSION,

      validate: {

        validator: (value: string) => {

          return cronExpressionSchema
            .safeParse(value).success;
        },

        message: "Invalid cron expression.",
      },
    },

    timezone: {

      type: String,

      required: true,

      trim: true,

      maxlength: 100,

      default: DEFAULT_TIMEZONE,

      validate: {

        validator: (value: string) => {

          return timezoneSchema
            .safeParse(value).success;
        },

        message: "Invalid timezone.",
      },
    },

    input: {

      type: Schema.Types.Mixed,

      default: () => ({}),

      validate: {

        validator: (value: unknown) => {

          return (

            typeof value === "object" &&

            value !== null &&

            !Array.isArray(value)
          );
        },

        message:
          "Schedule input must be a JSON object.",
      },
    },

    // Activation status.

    isActive: {

      type: Boolean,

      default: false,

      required: true,
    },

    // Execution timestamps.

    nextRunAt: {

      type: Date,

      default: null,
    },

    lastRunAt: {

      type: Date,

      default: null,
    },

    lastScheduledAt: {

      type: Date,

      default: null,
    },

    lastCompletedAt: {

      type: Date,

      default: null,
    },

    // Associated workflow execution.

    lastExecutionId: {

      type: Schema.Types.ObjectId,

      ref: "Execution",

      default: null,
    },

    lastRunStatus: {

      type: String,

      enum: Object.values(
        ScheduleRunStatus
      ),

      default:
        ScheduleRunStatus.NEVER_RUN,

      required: true,
    },

    lastError: {

      type: String,

      maxlength: 1000,

      default: null,
    },

    // Execution statistics.

    runCount: {

      type: Number,

      min: 0,

      default: 0,

      required: true,
    },

    successCount: {

      type: Number,

      min: 0,

      default: 0,

      required: true,
    },

    failureCount: {

      type: Number,

      min: 0,

      default: 0,

      required: true,
    },

    // Distributed scheduler locking.

    lockToken: {

      type: String,

      default: null,

      select: false,
    },

    lockedUntil: {

      type: Date,

      default: null,

      select: false,
    },

    lockedBy: {

      type: String,

      default: null,

      select: false,
    },
  },

  {

    timestamps: true,

    versionKey: false,

    minimize: false,

    collection: "schedules",
  }
);

// One registered schedule per workflow.

scheduleSchema.index(

  {
    workflowId: 1,
  },

  {
    unique: true,
  }
);

// Retrieve schedules belonging to a user.

scheduleSchema.index({

  ownerId: 1,

  createdAt: -1,
});

// Filter active and inactive schedules.

scheduleSchema.index({

  ownerId: 1,

  isActive: 1,
});

// Efficiently retrieve due schedules.

scheduleSchema.index({

  isActive: 1,

  nextRunAt: 1,
});

// Identify expired execution locks.

scheduleSchema.index({

  lockedUntil: 1,
});

// Remove internal locking information
// from serialized API responses.

scheduleSchema.set("toJSON", {

  transform: (_document, returnedObject) => {

    const result =
      returnedObject as unknown as Record<string, unknown>;

    delete result.lockToken;

    delete result.lockedUntil;

    delete result.lockedBy;

    return result;
  },
});

scheduleSchema.set("toObject", {

  transform: (_document, returnedObject) => {

    const result =
      returnedObject as unknown as Record<string, unknown>;

    delete result.lockToken;

    delete result.lockedUntil;

    delete result.lockedBy;

    return result;
  },
});

const Schedule = mongoose.model<ISchedule>(

  "Schedule",

  scheduleSchema
);

export default Schedule;
