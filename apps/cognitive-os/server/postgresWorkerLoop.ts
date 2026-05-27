export type PostgresWorkerLoopStoppedReason = 'max_cycles' | 'max_failures' | 'idle_limit';

export interface PostgresWorkerLoopBatchRun {
  id: string;
  status: string;
}

export interface PostgresWorkerLoopBatchResult {
  claimedCount?: number;
  processedCount: number;
  run?: PostgresWorkerLoopBatchRun;
}

export interface PostgresWorkerLoopBatchContext {
  cycleIndex: number;
  now: string;
  workerName: string;
}

export interface PostgresWorkerLoopCycle {
  cycleIndex: number;
  startedAt: string;
  completedAt: string;
  claimedCount: number;
  processedCount: number;
  idle: boolean;
  runId?: string;
  runStatus?: string;
  errorMessage?: string;
}

export interface PostgresWorkerLoopResult<Result extends PostgresWorkerLoopBatchResult> {
  workerName: string;
  stoppedReason: PostgresWorkerLoopStoppedReason;
  cycles: PostgresWorkerLoopCycle[];
  results: Result[];
  claimedCount: number;
  processedCount: number;
  idleCycleCount: number;
  failedCycleCount: number;
}

export interface PostgresWorkerLoopOptions<Result extends PostgresWorkerLoopBatchResult> {
  idleBackoffMs?: number;
  maxConsecutiveFailures?: number;
  maxCycles?: number;
  now?: () => string;
  pollIntervalMs?: number;
  runBatch: (context: PostgresWorkerLoopBatchContext) => Promise<Result> | Result;
  sleep?: (durationMs: number) => Promise<void> | void;
  stopAfterIdleCycles?: number;
  workerName: string;
}

const defaultSleep = (durationMs: number) => new Promise<void>((resolve) => setTimeout(resolve, durationMs));

const errorMessage = (error: unknown) => (error instanceof Error ? error.message : 'worker cycle failed');

const shouldContinue = (cycleIndex: number, maxCycles: number, stoppedReason?: PostgresWorkerLoopStoppedReason) =>
  cycleIndex < maxCycles && !stoppedReason;

export async function runPostgresWorkerLoop<Result extends PostgresWorkerLoopBatchResult>({
  idleBackoffMs = 5000,
  maxConsecutiveFailures = 3,
  maxCycles = 1,
  now = () => new Date().toISOString(),
  pollIntervalMs = 1000,
  runBatch,
  sleep = defaultSleep,
  stopAfterIdleCycles,
  workerName,
}: PostgresWorkerLoopOptions<Result>): Promise<PostgresWorkerLoopResult<Result>> {
  const cycles: PostgresWorkerLoopCycle[] = [];
  const results: Result[] = [];
  let claimedCount = 0;
  let consecutiveFailures = 0;
  let failedCycleCount = 0;
  let idleCycleCount = 0;
  let processedCount = 0;
  let stoppedReason: PostgresWorkerLoopStoppedReason | undefined;

  for (let cycleIndex = 1; cycleIndex <= maxCycles; cycleIndex += 1) {
    const startedAt = now();

    try {
      const result = await runBatch({
        cycleIndex,
        now: startedAt,
        workerName,
      });
      const cycleClaimedCount = result.claimedCount ?? result.processedCount;
      const idle = cycleClaimedCount === 0 && result.processedCount === 0;

      consecutiveFailures = 0;
      claimedCount += cycleClaimedCount;
      processedCount += result.processedCount;
      idleCycleCount += idle ? 1 : 0;
      results.push(result);
      cycles.push({
        cycleIndex,
        claimedCount: cycleClaimedCount,
        completedAt: now(),
        idle,
        processedCount: result.processedCount,
        runId: result.run?.id,
        runStatus: result.run?.status,
        startedAt,
      });

      if (stopAfterIdleCycles && idleCycleCount >= stopAfterIdleCycles) {
        stoppedReason = 'idle_limit';
      }
    } catch (error) {
      consecutiveFailures += 1;
      failedCycleCount += 1;
      cycles.push({
        cycleIndex,
        claimedCount: 0,
        completedAt: now(),
        errorMessage: errorMessage(error),
        idle: false,
        processedCount: 0,
        startedAt,
      });

      if (consecutiveFailures >= maxConsecutiveFailures) {
        stoppedReason = 'max_failures';
      }
    }

    if (stoppedReason) {
      break;
    }

    if (shouldContinue(cycleIndex, maxCycles)) {
      const lastCycle = cycles[cycles.length - 1];
      await sleep(lastCycle?.idle ? idleBackoffMs : pollIntervalMs);
    }
  }

  return {
    claimedCount,
    cycles,
    failedCycleCount,
    idleCycleCount,
    processedCount,
    results,
    stoppedReason: stoppedReason ?? 'max_cycles',
    workerName,
  };
}
