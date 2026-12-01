import { Types } from "mongoose";

import { isDeepStrictEqual } from "node:util";

import Schedule, {
  type ISchedule,
} from "../../models/schedule.model.js";

import Workflow from "../../models/workflow.model.js";

import {
  createScheduleSchema,
  updateScheduleSchema,
  listScheduleQuerySchema,
  scheduleTriggerConfigSchema,
  scheduleIdSchema,
  previewScheduleSchema,
  type CreateScheduleInput,
  type UpdateScheduleInput,
  type ScheduleListQuery,
  type PreviewScheduleInput,
  type ScheduleTriggerConfig,
} from "./schedule.validator.js";

import {
  scheduleCronService,
  ScheduleCronError,
} from "./schedule-cron.service.js";

// Schedule service error.

export class ScheduleServiceError extends Error {

  constructor(

    public readonly statusCode: number,

    message: string

  ) {

    super(message);

    this.name = "ScheduleServiceError";
  }
}

// Validate owner identifier.

const validateOwnerId = (
  ownerId: string
): Types.ObjectId => {

  if (
    !/^[a-fA-F0-9]{24}$/.test(ownerId)
  ) {

    throw new ScheduleServiceError(

      401,

      "Invalid user identity."
    );
  }

  return new Types.ObjectId(ownerId);
};

// Validate schedule identifier.

const validateScheduleId = (
  scheduleId: string
): Types.ObjectId => {

  const result =
    scheduleIdSchema.safeParse(scheduleId);

  if (!result.success) {

    throw new ScheduleServiceError(

      400,

      "Invalid schedule ID."
    );
  }

  return new Types.ObjectId(result.data);
};

// Remove internal locking information.

const sanitizeSchedule = (
  schedule: ISchedule
) => {

  return {

    _id: schedule._id,

    ownerId: schedule.ownerId,

    workflowId: schedule.workflowId,

    name: schedule.name,

    description: schedule.description,

    cronExpression: schedule.cronExpression,

    timezone: schedule.timezone,

    input: schedule.input,

    isActive: schedule.isActive,

    nextRunAt: schedule.nextRunAt,

    lastRunAt: schedule.lastRunAt,

    lastScheduledAt: schedule.lastScheduledAt,

    lastCompletedAt: schedule.lastCompletedAt,

    lastExecutionId: schedule.lastExecutionId,

    lastRunStatus: schedule.lastRunStatus,

    lastError: schedule.lastError,

    runCount: schedule.runCount,

    successCount: schedule.successCount,

    failureCount: schedule.failureCount,

    createdAt: schedule.createdAt,

    updatedAt: schedule.updatedAt,
  };
};

// Convert validation failures into readable messages.

const getValidationMessage = (
  issues: { message: string }[]
): string => {

  return issues
    .map((issue) => issue.message)
    .join("; ");
};

// Retrieve and validate an owned schedule workflow.

const getScheduleWorkflow = async (

  ownerId: Types.ObjectId,

  workflowId: Types.ObjectId,

  requireActive = false

) => {

  const workflow = await Workflow.findOne({

    _id: workflowId,

    ownerId,
  });

  if (!workflow) {

    throw new ScheduleServiceError(

      404,

      "Workflow not found."
    );
  }

  const status =
    String(workflow.status);

  if (status === "archived") {

    throw new ScheduleServiceError(

      400,

      "Archived workflows cannot be scheduled."
    );
  }

  if (
    requireActive &&
    status !== "active"
  ) {

    throw new ScheduleServiceError(

      409,

      "Activate the workflow before enabling its schedule."
    );
  }

  const triggers = workflow.nodes.filter(

    (node) =>
      String(node.type).endsWith("_trigger")
  );

  if (
    triggers.length !== 1 ||
    String(triggers[0]?.type) !==
      "schedule_trigger"
  ) {

    throw new ScheduleServiceError(

      400,

      "Workflow must contain exactly one Schedule Trigger."
    );
  }

  const result =
    scheduleTriggerConfigSchema.safeParse(

      triggers[0]?.config
    );

  if (!result.success) {

    throw new ScheduleServiceError(

      400,

      getValidationMessage(
        result.error.issues
      )
    );
  }

  return {

    workflow,

    configuration: result.data,
  };
};

// Compare schedule configuration with workflow configuration.

const configurationsMatch = (

  schedule: {

    cronExpression: string;

    timezone: string;

    input: Record<string, unknown>;
  },

  configuration: ScheduleTriggerConfig

): boolean => {

  return (

    schedule.cronExpression ===
      configuration.cronExpression &&

    schedule.timezone ===
      configuration.timezone &&

    isDeepStrictEqual(

      schedule.input,

      configuration.input
    )
  );
};

// Calculate upcoming execution safely.

const getNextRun = (

  cronExpression: string,

  timezone: string,

  referenceDate = new Date()

): Date => {

  try {

    return scheduleCronService
      .calculateNextRun(

        cronExpression,

        timezone,

        referenceDate
      );

  } catch (error) {

    if (error instanceof ScheduleCronError) {

      throw new ScheduleServiceError(

        400,

        error.message
      );
    }

    throw error;
  }
};

// Detect duplicate MongoDB records.

const isDuplicateKeyError = (
  error: unknown
): boolean => {

  return (

    typeof error === "object" &&

    error !== null &&

    "code" in error &&

    error.code === 11000
  );
};

// Schedule management service.

export const scheduleService = {

  // Initialize required MongoDB indexes.

  async initialize(): Promise<void> {

    await Schedule.createIndexes();
  },

  // Register a schedule.

  async create(

    ownerId: string,

    input: CreateScheduleInput

  ) {

    const ownerObjectId =
      validateOwnerId(ownerId);

    const parsed =
      createScheduleSchema.safeParse(input);

    if (!parsed.success) {

      throw new ScheduleServiceError(

        400,

        getValidationMessage(
          parsed.error.issues
        )
      );
    }

    const data = parsed.data;

    const workflowObjectId =
      new Types.ObjectId(data.workflowId);

    const { configuration } =
      await getScheduleWorkflow(

        ownerObjectId,

        workflowObjectId
      );

    if (
      !configurationsMatch(
        data,
        configuration
      )
    ) {

      throw new ScheduleServiceError(

        400,

        "Schedule configuration must match the saved workflow trigger."
      );
    }

    // Ensure the cron expression produces a future date.

    getNextRun(

      configuration.cronExpression,

      configuration.timezone
    );

    const existingSchedule =
      await Schedule.exists({

        workflowId: workflowObjectId,
      });

    if (existingSchedule) {

      throw new ScheduleServiceError(

        409,

        "This workflow already has a registered schedule."
      );
    }

    try {

      const schedule = await Schedule.create({

        ownerId: ownerObjectId,

        workflowId: workflowObjectId,

        name: data.name,

        description: data.description,

        cronExpression:
          configuration.cronExpression,

        timezone:
          configuration.timezone,

        input:
          configuration.input,

        isActive: false,

        nextRunAt: null,
      });

      return sanitizeSchedule(schedule);

    } catch (error) {

      if (isDuplicateKeyError(error)) {

        throw new ScheduleServiceError(

          409,

          "This workflow already has a registered schedule."
        );
      }

      throw error;
    }
  },

  // Retrieve schedules with pagination.

  async getAll(

    ownerId: string,

    input: ScheduleListQuery

  ) {

    const ownerObjectId =
      validateOwnerId(ownerId);

    const {

      page,

      limit,

      workflowId,

      isActive,

    } = input;

    // The controller must validate raw query parameters.
    // This additional check protects direct service calls.

    if (

      !Number.isSafeInteger(page) ||

      page < 1 ||

      !Number.isSafeInteger(limit) ||

      limit < 1 ||

      limit > 100 ||

      !Number.isSafeInteger(
        (page - 1) * limit
      )

    ) {

      throw new ScheduleServiceError(

        400,

        "Invalid pagination parameters."
      );
    }

    if (

      workflowId !== undefined &&

      !/^[a-fA-F0-9]{24}$/.test(workflowId)

    ) {

      throw new ScheduleServiceError(

        400,

        "Invalid workflow ID."
      );
    }

    if (

      isActive !== undefined &&

      typeof isActive !== "boolean"

    ) {

      throw new ScheduleServiceError(

        400,

        "Invalid schedule status."
      );
    }

    const filter = {

      ownerId: ownerObjectId,

      ...(workflowId

        ? {
            workflowId:
              new Types.ObjectId(workflowId),
          }

        : {}),

      ...(isActive !== undefined

        ? { isActive }

        : {}),
    };

    const skip =
      (page - 1) * limit;

    const [schedules, total] =
      await Promise.all([

        Schedule.find(filter)

          .sort({

            createdAt: -1,

            _id: -1,
          })

          .skip(skip)

          .limit(limit),

        Schedule.countDocuments(filter),
      ]);

    const totalPages =
      Math.ceil(total / limit);

    return {

      schedules: schedules.map(

        (schedule) =>
          sanitizeSchedule(schedule)
      ),

      pagination: {

        page,

        limit,

        total,

        totalPages,

        hasNextPage:
          page < totalPages,

        hasPreviousPage:
          page > 1,
      },
    };
  },

  // Retrieve a specific schedule.

  async getById(

    ownerId: string,

    scheduleId: string

  ) {

    const ownerObjectId =
      validateOwnerId(ownerId);

    const scheduleObjectId =
      validateScheduleId(scheduleId);

    const schedule =
      await Schedule.findOne({

        _id: scheduleObjectId,

        ownerId: ownerObjectId,
      });

    if (!schedule) {

      throw new ScheduleServiceError(

        404,

        "Schedule not found."
      );
    }

    return sanitizeSchedule(schedule);
  },

  // Update schedule metadata or activation status.

  async update(

    ownerId: string,

    scheduleId: string,

    input: UpdateScheduleInput

  ) {

    const ownerObjectId =
      validateOwnerId(ownerId);

    const scheduleObjectId =
      validateScheduleId(scheduleId);

    const parsed =
      updateScheduleSchema.safeParse(input);

    if (!parsed.success) {

      throw new ScheduleServiceError(

        400,

        getValidationMessage(
          parsed.error.issues
        )
      );
    }

    const data = parsed.data;

    const existing =
      await Schedule.findOne({

        _id: scheduleObjectId,

        ownerId: ownerObjectId,

      }).select(

        "+lockToken +lockedUntil +lockedBy"
      );

    if (!existing) {

      throw new ScheduleServiceError(

        404,

        "Schedule not found."
      );
    }

    const updateFields: Record<
      string,
      unknown
    > = {};

    if (data.name !== undefined) {

      updateFields.name =
        data.name;
    }

    if (data.description !== undefined) {

      updateFields.description =
        data.description;
    }

    // Enable schedule.

    if (data.isActive === true) {

      const { configuration } =
        await getScheduleWorkflow(

          ownerObjectId,

          existing.workflowId,

          true
        );

      const configurationChanged =
        !configurationsMatch(

          existing,

          configuration
        );

      if (

        !existing.isActive ||

        configurationChanged ||

        !existing.nextRunAt

      ) {

        updateFields.cronExpression =
          configuration.cronExpression;

        updateFields.timezone =
          configuration.timezone;

        updateFields.input =
          configuration.input;

        updateFields.nextRunAt =
          getNextRun(

            configuration.cronExpression,

            configuration.timezone
          );
      }

      updateFields.isActive = true;
    }

    // Disable future scheduled executions.

    if (data.isActive === false) {

      updateFields.isActive = false;

      updateFields.nextRunAt = null;
    }

    // Avoid overwriting an execution claim
    // while changing scheduling configuration.

    const now = new Date();

    const lockFilter =
      data.isActive === true

        ? {

            $or: [

              { lockedUntil: null },

              { lockedUntil: { $lte: now } },
            ],
          }

        : {};

    const updated =
      await Schedule.findOneAndUpdate(

        {

          _id: scheduleObjectId,

          ownerId: ownerObjectId,

          updatedAt: existing.updatedAt,

          ...lockFilter,
        },

        {

          $set: updateFields,
        },

        {

          new: true,

          runValidators: true,
        }
      );

    if (!updated) {

      throw new ScheduleServiceError(

        409,

        "Schedule changed or is currently executing. Refresh and try again."
      );
    }

    return sanitizeSchedule(updated);
  },

  // Delete a registered schedule.

  async remove(

    ownerId: string,

    scheduleId: string

  ): Promise<void> {

    const ownerObjectId =
      validateOwnerId(ownerId);

    const scheduleObjectId =
      validateScheduleId(scheduleId);

    const existing =
      await Schedule.findOne({

        _id: scheduleObjectId,

        ownerId: ownerObjectId,
      });

    if (!existing) {

      throw new ScheduleServiceError(

        404,

        "Schedule not found."
      );
    }

    if (existing.isActive) {

      throw new ScheduleServiceError(

        409,

        "Disable the schedule before deleting it."
      );
    }

    const deleted =
      await Schedule.findOneAndDelete({

        _id: scheduleObjectId,

        ownerId: ownerObjectId,

        isActive: false,

        $or: [

          { lockedUntil: null },

          {

            lockedUntil: {

              $lte: new Date(),
            },
          },
        ],
      });

    if (!deleted) {

      throw new ScheduleServiceError(

        409,

        "Schedule is currently executing or has changed."
      );
    }
  },

  // Preview upcoming executions without creating a schedule.

  preview(input: PreviewScheduleInput) {

    const parsed =
      previewScheduleSchema.safeParse(input);

    if (!parsed.success) {

      throw new ScheduleServiceError(

        400,

        getValidationMessage(
          parsed.error.issues
        )
      );
    }

    try {

      return scheduleCronService
        .previewSchedule(parsed.data);

    } catch (error) {

      if (error instanceof ScheduleCronError) {

        throw new ScheduleServiceError(

          400,

          error.message
        );
      }

      throw error;
    }
  },

  // Validate raw HTTP query parameters.

  parseListQuery(input: unknown): ScheduleListQuery {

    const result =
      listScheduleQuerySchema.safeParse(input);

    if (!result.success) {

      throw new ScheduleServiceError(

        400,

        getValidationMessage(
          result.error.issues
        )
      );
    }

    return result.data;
  },
};