import { randomUUID } from "node:crypto";
import { hostname } from "node:os";

import {
  scheduleClaimService,
  SCHEDULE_LOCK_RENEWAL_MS,
  type ClaimedSchedule,
} from "./schedule-claim.service.js";

import {
  executeScheduledWorkflow,
} from "../../services/execution.service.js";

import {
  triggerNotificationService,
} from "../../services/trigger-notification.service.js";

import {
  ExecutionStatus,
} from "../../types/execution.types.js";

// ==========================================
// SCHEDULER CONFIGURATION
// ==========================================

const POLL_INTERVAL_MS = 5000;

const MAX_CONCURRENT_EXECUTIONS = 3;

const WORKER_ID =
  `${hostname()}-${process.pid}-${randomUUID()}`;

// ==========================================
// SCHEDULER STATUS
// ==========================================

interface SchedulerStatus {
  workerId: string;
  running: boolean;
  activeExecutions: number;
  maxConcurrentExecutions: number;
  pollIntervalMs: number;
  lastPollAt: string | null;
  claimedExecutions: number;
  completedExecutions: number;
  failedExecutions: number;
  recoveredClaims: number;
}

// ==========================================
// SCHEDULER WORKER
// ==========================================

class SchedulerWorker {

  private running = false;

  private timer:
    ReturnType<typeof setTimeout> | null = null;

  private tickPromise:
    Promise<void> | null = null;

  private activeExecutions =
    new Set<Promise<void>>();

  private lastPollAt: Date | null = null;

  private claimedExecutions = 0;

  private completedExecutions = 0;

  private failedExecutions = 0;

  private recoveredClaims = 0;

  // ========================================
  // START WORKER
  // ========================================

  start(): void {
    if (this.running) return;

    this.running = true;

    console.log(
      "----------------------------------------"
    );

    console.log(
      "AgentFlow Scheduler Worker Started"
    );

    console.log(
      `Worker ID: ${WORKER_ID}`
    );

    console.log(
      `Poll interval: ${POLL_INTERVAL_MS} ms`
    );

    console.log(
      `Maximum concurrent executions: ${MAX_CONCURRENT_EXECUTIONS}`
    );

    console.log(
      "----------------------------------------"
    );

    this.scheduleNextPoll(0);
  }

  // ========================================
  // SCHEDULE NEXT POLL
  // ========================================

  private scheduleNextPoll(
    delay = POLL_INTERVAL_MS
  ): void {

    if (!this.running) return;

    this.timer = setTimeout(() => {

      this.timer = null;

      const task = this.poll();

      this.tickPromise = task;

      void task
        .catch(() => {
          console.error(
            "Scheduler polling failed."
          );
        })
        .finally(() => {

          if (this.tickPromise === task) {
            this.tickPromise = null;
          }

          this.scheduleNextPoll();
        });

    }, delay);
  }

  // ========================================
  // POLL DUE SCHEDULES
  // ========================================

  private async poll(): Promise<void> {

    if (!this.running) return;

    this.lastPollAt = new Date();

    // Recover abandoned claims.

    const recovered =
      await scheduleClaimService
        .recoverExpiredClaims();

    if (recovered > 0) {

      this.recoveredClaims += recovered;

      console.warn(
        `[Scheduler] Recovered ${recovered} expired claim(s).`
      );
    }

    const availableSlots =
      MAX_CONCURRENT_EXECUTIONS -
      this.activeExecutions.size;

    if (availableSlots <= 0) return;

    // Claim available schedules.

    for (
      let slot = 0;
      slot < availableSlots;
      slot++
    ) {

      if (!this.running) break;

      const claim =
        await scheduleClaimService.claimNext(
          WORKER_ID
        );

      if (!claim) break;

      this.claimedExecutions++;

      this.launchExecution(claim);
    }
  }

  // ========================================
  // LAUNCH EXECUTION
  // ========================================

  private launchExecution(
    claim: ClaimedSchedule
  ): void {

    const task =
      this.processExecution(claim);

    this.activeExecutions.add(task);

    void task
      .catch(() => {
        console.error(
          `[Scheduler] Unable to process schedule ${claim.scheduleId}.`
        );
      })
      .finally(() => {
        this.activeExecutions.delete(task);
      });
  }

  // ========================================
  // PROCESS CLAIMED SCHEDULE
  // ========================================

  private async processExecution(
    claim: ClaimedSchedule
  ): Promise<void> {

    console.log(
      `[Scheduler] Claimed schedule ${claim.scheduleId}`
    );

    console.log(
      `[Scheduler] Scheduled occurrence: ${claim.scheduledAt.toISOString()}`
    );

    let lockLost = false;

    let heartbeatTask:
      Promise<void> | null = null;

    let successful = false;

    let executionId:
      string | undefined;

    let executionError:
      string | undefined;

    let executionInvoked = false;

    let executionReturned = false;

    // ======================================
    // RENEW EXECUTION LOCK
    // ======================================

    const renewLock = (): void => {

      if (
        lockLost ||
        heartbeatTask
      ) {
        return;
      }

      const task = (async () => {

        try {

          const renewed =
            await scheduleClaimService.renew(
              claim.scheduleId,
              claim.lockToken
            );

          if (!renewed) {

            lockLost = true;

            console.warn(
              `[Scheduler] Execution lock lost for ${claim.scheduleId}.`
            );
          }

        } catch {

          lockLost = true;

          console.error(
            `[Scheduler] Unable to renew execution lock for ${claim.scheduleId}.`
          );
        }

      })();

      heartbeatTask = task;

      void task.finally(() => {

        if (heartbeatTask === task) {
          heartbeatTask = null;
        }
      });
    };

    const heartbeat = setInterval(
      renewLock,
      SCHEDULE_LOCK_RENEWAL_MS
    );

    // ======================================
    // EXECUTE WORKFLOW
    // ======================================

    try {

      const ownsClaim =
        await scheduleClaimService.ownsClaim(
          claim.scheduleId,
          claim.lockToken
        );

      if (!ownsClaim || lockLost) {

        lockLost = true;

        console.warn(
          `[Scheduler] Invalid execution claim for ${claim.scheduleId}.`
        );

        return;
      }

      executionInvoked = true;

      const execution =
        await executeScheduledWorkflow(
          claim.ownerId,
          claim.workflowId,
          {
            cronExpression:
              claim.cronExpression,

            timezone:
              claim.timezone,

            input:
              claim.input,
          }
        );

      executionReturned = true;

      executionId = String(execution._id);

      successful =
        execution.status === ExecutionStatus.COMPLETED;

      if (!successful) {
        executionError =
          "Scheduled workflow failed. Review execution history.";
      }

    } catch {

      successful = false;

      executionError =
        "Scheduled workflow could not be executed. Verify workflow status and configuration.";

    } finally {

      clearInterval(heartbeat);

      if (heartbeatTask) {
        await heartbeatTask;
      }
    }

    // ======================================
    // PROTECT AGAINST OUTDATED WORKERS
    // ======================================

    if (lockLost) {

      console.warn(
        `[Scheduler] Completion skipped because the execution lock was lost: ${claim.scheduleId}`
      );

      return;
    }

    // ======================================
    // PERSIST FINAL SCHEDULE RESULT
    // ======================================

    const persisted =
      await scheduleClaimService.complete({
        scheduleId:
          claim.scheduleId,

        lockToken:
          claim.lockToken,

        successful,

        ...(executionId
          ? { executionId }
          : {}),

        ...(executionError
          ? { error: executionError }
          : {}),
      });

    if (!persisted) {

      console.warn(
        `[Scheduler] Unable to finalize schedule ${claim.scheduleId}.`
      );

      return;
    }

    // ======================================
    // UPDATE WORKER STATISTICS
    // ======================================

    if (successful) {

      this.completedExecutions++;

      console.log(
        `[Scheduler] Schedule completed: ${claim.scheduleId}`
      );

    } else {

      this.failedExecutions++;

      console.warn(
        `[Scheduler] Schedule failed: ${claim.scheduleId}`
      );

      // ====================================
      // PUBLISH INVOCATION FAILURE
      // ====================================

      // Existing failed execution results
      // already generate engine notifications.
      //
      // Notify here only when invocation
      // failed without returning a result.
      //
      // Publish only after successful
      // schedule finalization.

      if (
        executionInvoked &&
        !executionReturned
      ) {
        await triggerNotificationService
          .publishScheduleFailure({
            ownerId:
              claim.ownerId,

            workflowId:
              claim.workflowId,

            scheduleId:
              claim.scheduleId,

            scheduledAt:
              claim.scheduledAt,
          });
      }
    }
  }

  // ========================================
  // GRACEFUL SHUTDOWN
  // ========================================

  async stop(): Promise<void> {

    this.running = false;

    if (this.timer) {
      clearTimeout(this.timer);
      this.timer = null;
    }

    console.log(
      "[Scheduler] Stopping worker..."
    );

    if (this.tickPromise) {
      await Promise.allSettled([
        this.tickPromise,
      ]);
    }

    await Promise.allSettled(
      Array.from(this.activeExecutions)
    );

    console.log(
      "[Scheduler] Worker stopped."
    );
  }

  // ========================================
  // WORKER STATUS
  // ========================================

  getStatus(): SchedulerStatus {

    return {
      workerId:
        WORKER_ID,

      running:
        this.running,

      activeExecutions:
        this.activeExecutions.size,

      maxConcurrentExecutions:
        MAX_CONCURRENT_EXECUTIONS,

      pollIntervalMs:
        POLL_INTERVAL_MS,

      lastPollAt:
        this.lastPollAt?.toISOString() ??
        null,

      claimedExecutions:
        this.claimedExecutions,

      completedExecutions:
        this.completedExecutions,

      failedExecutions:
        this.failedExecutions,

      recoveredClaims:
        this.recoveredClaims,
    };
  }
}

export const schedulerWorker =
  new SchedulerWorker();