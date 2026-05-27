import {
  runPostgresConnectorWorkerCommand,
  type PostgresConnectorWorkerBatchResult,
  type PostgresConnectorWorkerCommandOptions,
} from './postgresConnectorWorker';
import {
  createPostgresWorkerLoopShutdownSignal,
  runPostgresWorkerLoop,
  type PostgresWorkerLoopResult,
} from './postgresWorkerLoop';

export interface PostgresConnectorWorkerLoopCommandOptions {
  idleBackoffMs?: number;
  maxConsecutiveFailures?: number;
  maxCycles?: number;
  now?: () => string;
  pollIntervalMs?: number;
  runBatchCommand?: (
    options: Partial<PostgresConnectorWorkerCommandOptions>,
  ) => Promise<PostgresConnectorWorkerBatchResult>;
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

export async function runPostgresConnectorWorkerLoopCommand({
  idleBackoffMs = envNumber('WORKER_LOOP_IDLE_BACKOFF_MS', 5000),
  maxConsecutiveFailures = envNumber('WORKER_LOOP_MAX_FAILURES', 3),
  maxCycles = envNumber('WORKER_LOOP_MAX_CYCLES', Number.POSITIVE_INFINITY),
  now = () => new Date().toISOString(),
  pollIntervalMs = envNumber('WORKER_LOOP_POLL_INTERVAL_MS', 1000),
  runBatchCommand = runPostgresConnectorWorkerCommand,
  shutdownSignal,
  sleep,
  stopAfterIdleCycles = envNumber('WORKER_LOOP_STOP_AFTER_IDLE_CYCLES'),
  workerName = process.env.CONNECTOR_WORKER_LOOP_NAME ?? 'connector-postgres',
}: PostgresConnectorWorkerLoopCommandOptions = {}): Promise<PostgresWorkerLoopResult<PostgresConnectorWorkerBatchResult>> {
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
  runPostgresConnectorWorkerLoopCommand({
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
      console.error(error instanceof Error ? error.message : 'Postgres connector worker loop failed.');
      process.exitCode = 1;
    });
}
