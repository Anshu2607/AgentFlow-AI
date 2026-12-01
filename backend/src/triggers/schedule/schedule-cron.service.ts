import {
  CronExpressionParser,
} from "cron-parser";

import {
  cronExpressionSchema,
  timezoneSchema,
  previewScheduleSchema,
  type PreviewScheduleInput,
} from "./schedule.validator.js";

export interface SchedulePreviewItem {

  scheduledAt: string;

  localTime: string;

  timezone: string;
}

export interface SchedulePreviewResult {

  cronExpression: string;

  timezone: string;

  nextRunAt: string;

  upcomingRuns: SchedulePreviewItem[];
}

export class ScheduleCronError extends Error {

  constructor(message: string) {

    super(message);

    this.name = "ScheduleCronError";
  }
}

// Validate reference date.

const validateReferenceDate = (
  referenceDate: Date
): void => {

  if (
    !(referenceDate instanceof Date) ||
    !Number.isFinite(referenceDate.getTime())
  ) {

    throw new ScheduleCronError(
      "Invalid scheduling reference date."
    );
  }
};

// Construct a validated cron iterator.

const createCronIterator = (

  cronExpression: string,

  timezone: string,

  referenceDate: Date

) => {

  validateReferenceDate(referenceDate);

  const expressionResult =
    cronExpressionSchema.safeParse(
      cronExpression
    );

  if (!expressionResult.success) {

    throw new ScheduleCronError(
      "Invalid cron expression."
    );
  }

  const timezoneResult =
    timezoneSchema.safeParse(timezone);

  if (!timezoneResult.success) {

    throw new ScheduleCronError(
      "Invalid or unsupported timezone."
    );
  }

  try {

    return CronExpressionParser.parse(

      expressionResult.data,

      {

        currentDate: referenceDate.toISOString(),

        tz: timezoneResult.data,

        // Keep hashed cron expressions deterministic.

        hashSeed: expressionResult.data,
      }
    );

  } catch {

    throw new ScheduleCronError(
      "Unable to parse schedule configuration."
    );
  }
};

// Calculate the next execution after a reference date.

export const calculateNextRun = (

  cronExpression: string,

  timezone: string,

  referenceDate: Date = new Date()

): Date => {

  const iterator = createCronIterator(

    cronExpression,

    timezone,

    referenceDate
  );

  try {

    const nextRun = iterator
      .next()
      .toDate();

    if (
      !Number.isFinite(nextRun.getTime()) ||
      nextRun.getTime() <= referenceDate.getTime()
    ) {

      throw new Error(
        "Invalid next execution date."
      );
    }

    return nextRun;

  } catch {

    throw new ScheduleCronError(
      "Unable to calculate the next scheduled execution."
    );
  }
};

// Calculate multiple upcoming executions.

export const calculateUpcomingRuns = (

  cronExpression: string,

  timezone: string,

  count = 5,

  referenceDate: Date = new Date()

): Date[] => {

  if (
    !Number.isInteger(count) ||
    count < 1 ||
    count > 10
  ) {

    throw new ScheduleCronError(
      "Preview count must be between 1 and 10."
    );
  }

  const iterator = createCronIterator(

    cronExpression,

    timezone,

    referenceDate
  );

  const upcomingRuns: Date[] = [];

  let previousTimestamp =
    referenceDate.getTime();

  try {

    for (let index = 0; index < count; index++) {

      const nextRun = iterator
        .next()
        .toDate();

      if (
        !Number.isFinite(nextRun.getTime()) ||
        nextRun.getTime() <= previousTimestamp
      ) {

        throw new Error(
          "Invalid scheduled execution date."
        );
      }

      upcomingRuns.push(nextRun);

      previousTimestamp =
        nextRun.getTime();
    }

    return upcomingRuns;

  } catch {

    throw new ScheduleCronError(
      "Unable to calculate upcoming scheduled executions."
    );
  }
};

// Convert a UTC execution date into a local display time.

export const formatScheduledTime = (

  date: Date,

  timezone: string

): string => {

  validateReferenceDate(date);

  const timezoneResult =
    timezoneSchema.safeParse(timezone);

  if (!timezoneResult.success) {

    throw new ScheduleCronError(
      "Invalid timezone."
    );
  }

  return new Intl.DateTimeFormat(

    "en-GB",

    {

      timeZone: timezoneResult.data,

      year: "numeric",

      month: "short",

      day: "2-digit",

      weekday: "short",

      hour: "2-digit",

      minute: "2-digit",

      second: "2-digit",

      hourCycle: "h23",

      timeZoneName: "short",
    }

  ).format(date);
};

// Generate a frontend-friendly schedule preview.

export const previewSchedule = (

  input: PreviewScheduleInput,

  referenceDate: Date = new Date()

): SchedulePreviewResult => {

  const result =
    previewScheduleSchema.safeParse(input);

  if (!result.success) {

    throw new ScheduleCronError(
      result.error.issues
        .map((issue) => issue.message)
        .join("; ")
    );
  }

  const {

    cronExpression,

    timezone,

    count,

  } = result.data;

  const upcomingDates =
    calculateUpcomingRuns(

      cronExpression,

      timezone,

      count,

      referenceDate
    );

  const upcomingRuns =
    upcomingDates.map((date) => ({

      scheduledAt: date.toISOString(),

      localTime: formatScheduledTime(
        date,
        timezone
      ),

      timezone,
    }));

  return {

    cronExpression,

    timezone,

    nextRunAt:
      upcomingDates[0]!.toISOString(),

    upcomingRuns,
  };
};

// Determine whether a schedule is due.

export const isScheduleDue = (

  nextRunAt: Date | null,

  referenceDate: Date = new Date()

): boolean => {

  validateReferenceDate(referenceDate);

  if (!nextRunAt) {

    return false;
  }

  validateReferenceDate(nextRunAt);

  return (
    nextRunAt.getTime() <=
    referenceDate.getTime()
  );
};

// Calculate the next occurrence after an execution.
//
// Missed occurrences are skipped instead of replaying
// every occurrence accumulated during downtime.

export const calculateNextRunAfterExecution = (

  cronExpression: string,

  timezone: string,

  scheduledAt: Date,

  completedAt: Date = new Date()

): Date => {

  validateReferenceDate(scheduledAt);

  validateReferenceDate(completedAt);

  const referenceDate = new Date(

    Math.max(

      scheduledAt.getTime(),

      completedAt.getTime()
    )
  );

  return calculateNextRun(

    cronExpression,

    timezone,

    referenceDate
  );
};

// Export reusable scheduling service.

export const scheduleCronService = {

  calculateNextRun,

  calculateUpcomingRuns,

  formatScheduledTime,

  previewSchedule,

  isScheduleDue,

  calculateNextRunAfterExecution,
};