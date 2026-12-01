import assert from "node:assert/strict";

import {
  scheduleCronService,
  ScheduleCronError,
} from "./schedule-cron.service.js";

let passed = 0;

let failed = 0;

const test = (

  name: string,

  callback: () => void

) => {

  try {

    callback();

    passed++;

    console.log(`PASS: ${name}`);

  } catch (error) {

    failed++;

    console.error(`FAIL: ${name}`);

    console.error(error);
  }
};

const referenceDate = new Date(
  "2026-12-01T00:00:00.000Z"
);

// Test 1: Every minute.

test("Calculate next minute", () => {

  const nextRun =
    scheduleCronService.calculateNextRun(

      "* * * * *",

      "UTC",

      referenceDate
    );

  assert.equal(

    nextRun.toISOString(),

    "2026-12-01T00:01:00.000Z"
  );
});

// Test 2: Every 15 minutes.

test("Calculate next 15-minute interval", () => {

  const nextRun =
    scheduleCronService.calculateNextRun(

      "*/15 * * * *",

      "UTC",

      referenceDate
    );

  assert.equal(

    nextRun.toISOString(),

    "2026-12-01T00:15:00.000Z"
  );
});

// Test 3: Daily execution in UTC.

test("Calculate daily UTC schedule", () => {

  const nextRun =
    scheduleCronService.calculateNextRun(

      "0 9 * * *",

      "UTC",

      referenceDate
    );

  assert.equal(

    nextRun.toISOString(),

    "2026-12-01T09:00:00.000Z"
  );
});

// Test 4: Indian timezone.

test("Calculate daily schedule in Asia/Kolkata", () => {

  const nextRun =
    scheduleCronService.calculateNextRun(

      "0 9 * * *",

      "Asia/Kolkata",

      referenceDate
    );

  assert.equal(

    nextRun.toISOString(),

    "2026-12-01T03:30:00.000Z"
  );
});

// Test 5: Upcoming executions.

test("Generate five upcoming executions", () => {

  const upcomingRuns =
    scheduleCronService.calculateUpcomingRuns(

      "*/10 * * * *",

      "UTC",

      5,

      referenceDate
    );

  assert.equal(upcomingRuns.length, 5);

  assert.deepEqual(

    upcomingRuns.map(
      (date) => date.toISOString()
    ),

    [

      "2026-12-01T00:10:00.000Z",

      "2026-12-01T00:20:00.000Z",

      "2026-12-01T00:30:00.000Z",

      "2026-12-01T00:40:00.000Z",

      "2026-12-01T00:50:00.000Z",
    ]
  );
});

// Test 6: Invalid cron expression.

test("Reject invalid cron expression", () => {

  assert.throws(

    () =>
      scheduleCronService.calculateNextRun(

        "invalid cron",

        "UTC",

        referenceDate
      ),

    ScheduleCronError
  );
});

// Test 7: Reject six-field expressions.

test("Reject second-based scheduling", () => {

  assert.throws(

    () =>
      scheduleCronService.calculateNextRun(

        "* * * * * *",

        "UTC",

        referenceDate
      ),

    ScheduleCronError
  );
});

// Test 8: Invalid timezone.

test("Reject invalid timezone", () => {

  assert.throws(

    () =>
      scheduleCronService.calculateNextRun(

        "0 9 * * *",

        "Invalid/Timezone",

        referenceDate
      ),

    ScheduleCronError
  );
});

// Test 9: Schedule is due.

test("Identify due schedule", () => {

  assert.equal(

    scheduleCronService.isScheduleDue(

      new Date("2026-11-30T23:59:00.000Z"),

      referenceDate
    ),

    true
  );
});

// Test 10: Schedule is not due.

test("Identify future schedule", () => {

  assert.equal(

    scheduleCronService.isScheduleDue(

      new Date("2026-12-01T00:01:00.000Z"),

      referenceDate
    ),

    false
  );
});

// Test 11: Disabled schedule with no next run.

test("Handle missing next execution", () => {

  assert.equal(

    scheduleCronService.isScheduleDue(

      null,

      referenceDate
    ),

    false
  );
});

// Test 12: Skip missed executions.

test("Skip missed occurrences after execution", () => {

  const nextRun =
    scheduleCronService
      .calculateNextRunAfterExecution(

        "* * * * *",

        "UTC",

        new Date(
          "2026-12-01T00:00:00.000Z"
        ),

        new Date(
          "2026-12-01T00:05:30.000Z"
        )
      );

  assert.equal(

    nextRun.toISOString(),

    "2026-12-01T00:06:00.000Z"
  );
});

// Test 13: Preview response.

test("Generate schedule preview response", () => {

  const preview =
    scheduleCronService.previewSchedule(

      {

        cronExpression: "0 9 * * *",

        timezone: "Asia/Kolkata",

        count: 3,
      },

      referenceDate
    );

  assert.equal(

    preview.upcomingRuns.length,

    3
  );

  assert.equal(

    preview.nextRunAt,

    "2026-12-01T03:30:00.000Z"
  );

  assert.equal(

    preview.timezone,

    "Asia/Kolkata"
  );
});

// Test 14: Invalid preview count.

test("Reject excessive preview count", () => {

  assert.throws(

    () =>
      scheduleCronService.calculateUpcomingRuns(

        "* * * * *",

        "UTC",

        100,

        referenceDate
      ),

    ScheduleCronError
  );
});

// Test 15: Daylight saving transition.

test("Maintain local schedule across DST transition", () => {

  const upcomingRuns =
    scheduleCronService.calculateUpcomingRuns(

      "0 9 * * *",

      "America/New_York",

      2,

      new Date("2026-03-07T00:00:00.000Z")
    );

  assert.deepEqual(

    upcomingRuns.map(
      (date) => date.toISOString()
    ),

    [

      "2026-03-07T14:00:00.000Z",

      "2026-03-08T13:00:00.000Z",
    ]
  );
});

// Test 16: Invalid reference date.

test("Reject invalid reference date", () => {

  assert.throws(

    () =>
      scheduleCronService.calculateNextRun(

        "0 9 * * *",

        "UTC",

        new Date("invalid")
      ),

    ScheduleCronError
  );
});

// Final test report.

console.log("\n================================");

console.log(`Passed: ${passed}`);

console.log(`Failed: ${failed}`);

console.log("================================");

if (failed > 0) {

  process.exitCode = 1;
}