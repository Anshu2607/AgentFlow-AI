import { randomUUID } from "node:crypto";

import { Types } from "mongoose";

import Schedule, {
  ScheduleRunStatus,
  type ISchedule,
} from "../../models/schedule.model.js";

import {
  scheduleCronService,
} from "./schedule-cron.service.js";

// Execution lock configuration.

export const SCHEDULE_LOCK_DURATION_MS =
  120000;

export const SCHEDULE_LOCK_RENEWAL_MS =
  30000;

export interface ClaimedSchedule {

  scheduleId: string;

  ownerId: string;

  workflowId: string;

  cronExpression: string;

  timezone: string;

  input: Record<string, unknown>;

  scheduledAt: Date;

  lockToken: string;
}

interface CompleteScheduleInput {

  scheduleId: string;

  lockToken: string;

  successful: boolean;

  executionId?: string;

  error?: string;
}

// Calculate the next scheduled occurrence.

const getNextOccurrence = (

  schedule: ISchedule,

  referenceDate: Date

): Date | null => {

  if (!schedule.isActive) {

    return null;
  }

  return scheduleCronService
    .calculateNextRunAfterExecution(

      schedule.cronExpression,

      schedule.timezone,

      schedule.lastScheduledAt ??
        referenceDate,

      referenceDate
    );
};

export const scheduleClaimService = {

  // Find and atomically claim a due schedule.

  async claimNext(

    workerId: string

  ): Promise<ClaimedSchedule | null> {

    const now = new Date();

    const candidate =
      await Schedule.findOne({

        isActive: true,

        nextRunAt: {

          $ne: null,

          $lte: now,
        },

        lockToken: null,

      }).sort({

        nextRunAt: 1,

        _id: 1,
      });

    if (!candidate?.nextRunAt) {

      return null;
    }

    const scheduledAt =
      candidate.nextRunAt;

    const lockToken =
      randomUUID();

    const lockedUntil = new Date(

      now.getTime() +
        SCHEDULE_LOCK_DURATION_MS
    );

    // Compare-and-set prevents multiple workers
    // from claiming the same occurrence.

    const claimed =
      await Schedule.findOneAndUpdate(

        {

          _id: candidate._id,

          isActive: true,

          nextRunAt: scheduledAt,

          lockToken: null,
        },

        {

          $set: {

            lockToken,

            lockedBy: workerId,

            lockedUntil,

            lastScheduledAt: scheduledAt,

            lastRunAt: now,

            lastCompletedAt: null,

            lastExecutionId: null,

            lastRunStatus:
              ScheduleRunStatus.RUNNING,

            lastError: null,

            // Remove the claimed occurrence
            // from the due schedule queue.

            nextRunAt: null,
          },

          $inc: {

            runCount: 1,
          },
        },

        {

          new: true,

          runValidators: true,
        }

      ).select(

        "+lockToken +lockedUntil +lockedBy"
      );

    if (!claimed) {

      return null;
    }

    return {

      scheduleId: String(claimed._id),

      ownerId: String(claimed.ownerId),

      workflowId: String(claimed.workflowId),

      cronExpression:
        claimed.cronExpression,

      timezone:
        claimed.timezone,

      input:
        claimed.input,

      scheduledAt,

      lockToken,
    };
  },

  // Renew an existing execution lock.

  async renew(

    scheduleId: string,

    lockToken: string

  ): Promise<boolean> {

    const now = new Date();

    const result =
      await Schedule.updateOne(

        {

          _id: scheduleId,

          lockToken,

          lockedUntil: {

            $gt: now,
          },

          lastRunStatus:
            ScheduleRunStatus.RUNNING,
        },

        {

          $set: {

            lockedUntil: new Date(

              now.getTime() +
                SCHEDULE_LOCK_DURATION_MS
            ),
          },
        }
      );

    return result.matchedCount === 1;
  },

  // Verify that a worker still owns a valid claim.

  async ownsClaim(

    scheduleId: string,

    lockToken: string

  ): Promise<boolean> {

    const result =
      await Schedule.exists({

        _id: scheduleId,

        lockToken,

        lockedUntil: {

          $gt: new Date(),
        },

        lastRunStatus:
          ScheduleRunStatus.RUNNING,
      });

    return result !== null;
  },

  // Complete a scheduled execution
  // and calculate its next occurrence.

  async complete(

    input: CompleteScheduleInput

  ): Promise<boolean> {

    // Retry if activation status changes while
    // completion is being persisted.

    for (let attempt = 0; attempt < 3; attempt++) {

      const now = new Date();

      const schedule =
        await Schedule.findOne({

          _id: input.scheduleId,

          lockToken: input.lockToken,

          lockedUntil: {

            $gt: now,
          },

          lastRunStatus:
            ScheduleRunStatus.RUNNING,
        });

      if (!schedule) {

        return false;
      }

      let nextRunAt: Date | null = null;

      let disableSchedule = false;

      try {

        nextRunAt = getNextOccurrence(

          schedule,

          now
        );

      } catch {

        disableSchedule = true;
      }

      const executionId =

        input.executionId &&

        /^[a-fA-F0-9]{24}$/.test(
          input.executionId
        )

          ? new Types.ObjectId(
              input.executionId
            )

          : null;

      const lastError =

        disableSchedule

          ? "Unable to calculate the next occurrence. Schedule disabled."

          : input.successful

            ? null

            : (
                input.error ??
                "Scheduled workflow execution failed."
              ).slice(0, 1000);

      const result =
        await Schedule.updateOne(

          {

            _id: input.scheduleId,

            lockToken: input.lockToken,

            isActive: schedule.isActive,

            lockedUntil: {

              $gt: new Date(),
            },

            lastRunStatus:
              ScheduleRunStatus.RUNNING,
          },

          {

            $set: {

              lastRunStatus:
                input.successful

                  ? ScheduleRunStatus.COMPLETED

                  : ScheduleRunStatus.FAILED,

              lastCompletedAt: now,

              lastExecutionId: executionId,

              lastError,

              nextRunAt:
                disableSchedule
                  ? null
                  : nextRunAt,

              ...(disableSchedule

                ? { isActive: false }

                : {}),

              lockToken: null,

              lockedUntil: null,

              lockedBy: null,
            },

            $inc: {

              successCount:
                input.successful ? 1 : 0,

              failureCount:
                input.successful ? 0 : 1,
            },
          }
        );

      if (result.matchedCount === 1) {

        return true;
      }
    }

    return false;
  },

  // Recover expired execution claims.
  //
  // Do not replay the same occurrence because
  // the previous worker may have performed
  // external side effects before crashing.

  async recoverExpiredClaims(

    limit = 50

  ): Promise<number> {

    const now = new Date();

    const expiredSchedules =
      await Schedule.find({

        lockToken: {

          $ne: null,
        },

        lockedUntil: {

          $ne: null,

          $lte: now,
        },

        lastRunStatus:
          ScheduleRunStatus.RUNNING,

      })

        .select(
          "+lockToken +lockedUntil +lockedBy"
        )

        .sort({

          lockedUntil: 1,
        })

        .limit(limit);

    let recoveredCount = 0;

    for (const schedule of expiredSchedules) {

      if (!schedule.lockToken) {

        continue;
      }

      let nextRunAt: Date | null = null;

      let disableSchedule = false;

      try {

        nextRunAt = getNextOccurrence(

          schedule,

          now
        );

      } catch {

        disableSchedule = true;
      }

      // Recover only if the original claim
      // is still expired and unchanged.

      const result =
        await Schedule.updateOne(

          {

            _id: schedule._id,

            lockToken: schedule.lockToken,

            isActive: schedule.isActive,

            lockedUntil: {

              $lte: now,
            },

            lastRunStatus:
              ScheduleRunStatus.RUNNING,
          },

          {

            $set: {

              lastRunStatus:
                ScheduleRunStatus.FAILED,

              lastCompletedAt: now,

              lastError:

                disableSchedule

                  ? "Execution lock expired and the next occurrence could not be calculated."

                  : "Execution lock expired. Previous execution outcome is unknown.",

              nextRunAt:
                disableSchedule
                  ? null
                  : nextRunAt,

              ...(disableSchedule

                ? { isActive: false }

                : {}),

              lockToken: null,

              lockedUntil: null,

              lockedBy: null,
            },

            $inc: {

              failureCount: 1,
            },
          }
        );

      if (result.matchedCount === 1) {

        recoveredCount++;
      }
    }

    return recoveredCount;
  },
};