import {
  runPostgresWorkflowOutboxWorkerCommand,
  type PostgresWorkflowOutboxWorkerCommandOptions,
} from './postgresWorkflowOutboxWorker';
import {
  createPostgresWorkerLoopShutdownSignal,
  runPostgresWorkerLoop,
  type PostgresWorkerLoopResult,
} from './postgresWorkerLoop';
import type { WorkflowOutboxWorkerBatchResult } from '../src/domain/workflowOutbox';

export interface PostgresWorkflowOutboxWorkerLoopCommandOptions {
  idleBackoffMs?: number;
  maxConsecutiveFailures?: number;
  maxCycles?: number;
  now?: () => string;
  pollIntervalMs?: number;
  runBatchCommand?: (
    options: Partial<PostgresWorkflowOutboxWorkerCommandOptions>,
  ) => Promise<WorkflowOutboxWorkerBatchResult>;
  shutdownSignal?: AbortSignal;
  sleep?: (durationMs: number, shutdownSignal: AbortSignal) => Promise<void> | void;
  stopAfterIdleCycles?: number;
  workerName?: string;
}

const envNumber = (key: string, fallback?: number) => {
  const value = process.env[key];

  if (!value) {
    return fallback;
  }

  const parsed = Number(value);

  return Number.isFinite(parsed) ? parsed : fallback;
};

export async function runPostgresWorkflowOutboxWorkerLoopCommand({
  idleBackoffMs = envNumber('WORKER_LOOP_IDLE_BACKOFF_MS', 5000),
  maxConsecutiveFailures = envNumber('WORKER_LOOP_MAX_FAILURES', 3),
  maxCycles = envNumber('WORKER_LOOP_MAX_CYCLES', Number.POSITIVE_INFINITY),
  now = () => new Date().toISOString(),
  pollIntervalMs = envNumber('WORKER_LOOP_POLL_INTERVAL_MS', 1000),
  runBatchCommand = runPostgresWorkflowOutboxWorkerCommand,
  shutdownSignal,
  sleep,
  stopAfterIdleCycles = envNumber('WORKER_LOOP_STOP_AFTER_IDLE_CYCLES'),
  workerName = process.env.OUTBOX_WORKER_LOOP_NAME ?? 'workflow-outbox-postgres',
}: PostgresWorkflowOutboxWorkerLoopCommandOptions = {}): Promise<
  PostgresWorkerLoopResult<WorkflowOutboxWorkerBatchResult>
> {
  return runPostgresWorkerLoop({
    idleBackoffMs,
    maxConsecutiveFailures,
    maxCycles,
    now,
    pollIntervalMs,
    runBatch: ({ now: cycleNow }) => runBatchCommand({ now: cycleNow }),
    shutdownSignal,
    sleep,
    stopAfterIdleCycles,
    workerName,
  });
}

const isMainModule = () => process.argv[1] && import.meta.url.endsWith(process.argv[1]);

if (isMainModule()) {
  runPostgresWorkflowOutboxWorkerLoopCommand({
    shutdownSignal: createPostgresWorkerLoopShutdownSignal(),
  })
    .then((result) => {
      console.log(
        JSON.stringify(
          {
            claimedCount: result.claimedCount,
            cycles: result.cycles.length,
            failedCycleCount: result.failedCycleCount,
            idleCycleCount: result.idleCycleCount,
            processedCount: result.processedCount,
            shutdownRequested: result.shutdownRequested,
            stoppedReason: result.stoppedReason,
            workerName: result.workerName,
          },
          null,
          2,
        ),
      );
    })
    .catch((error: unknown) => {
      console.error(error instanceof Error ? error.message : 'Postgres workflow outbox worker loop failed.');
      process.exitCode = 1;
    });
}
