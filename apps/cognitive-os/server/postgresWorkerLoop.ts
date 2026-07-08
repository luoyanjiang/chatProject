export type PostgresWorkerLoopStoppedReason = 'max_cycles' | 'max_failures' | 'idle_limit' | 'shutdown_signal';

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
  shutdownSignal: AbortSignal;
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
  shutdownRequested: boolean;
}

export interface PostgresWorkerLoopOptions<Result extends PostgresWorkerLoopBatchResult> {
  idleBackoffMs?: number;
  maxConsecutiveFailures?: number;
  maxCycles?: number;
  now?: () => string;
  pollIntervalMs?: number;
  runBatch: (context: PostgresWorkerLoopBatchContext) => Promise<Result> | Result;
  shutdownSignal?: AbortSignal;
  sleep?: (durationMs: number, shutdownSignal: AbortSignal) => Promise<void> | void;
  stopAfterIdleCycles?: number;
  workerName: string;
}

export interface PostgresWorkerLoopProcessLike {
  once: (eventName: NodeJS.Signals, listener: () => void) => unknown;
}

const defaultSleep = (durationMs: number, shutdownSignal: AbortSignal) =>
  new Promise<void>((resolve) => {
    if (shutdownSignal.aborted) {
      resolve();
      return;
    }

    const timeout = setTimeout(resolve, durationMs);
    shutdownSignal.addEventListener(
      'abort',
      () => {
        clearTimeout(timeout);
        resolve();
      },
      { once: true },
    );
  });

const errorMessage = (error: unknown) => (error instanceof Error ? error.message : 'worker cycle failed');

const shouldContinue = (cycleIndex: number, maxCycles: number, stoppedReason?: PostgresWorkerLoopStoppedReason) =>
  cycleIndex < maxCycles && !stoppedReason;

export function createPostgresWorkerLoopShutdownSignal(
  processLike: PostgresWorkerLoopProcessLike = process,
): AbortSignal {
  const controller = new AbortController();
  const abort = (signal: NodeJS.Signals) => {
    if (!controller.signal.aborted) {
      controller.abort(signal);
    }
  };

  processLike.once('SIGTERM', () => abort('SIGTERM'));
  processLike.once('SIGINT', () => abort('SIGINT'));

  return controller.signal;
}

export async function runPostgresWorkerLoop<Result extends PostgresWorkerLoopBatchResult>({
  idleBackoffMs = 5000,
  maxConsecutiveFailures = 3,
  maxCycles = 1,
  now = () => new Date().toISOString(),
  pollIntervalMs = 1000,
  runBatch,
  shutdownSignal = new AbortController().signal,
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
    if (shutdownSignal.aborted) {
      stoppedReason = 'shutdown_signal';
      break;
    }

    const startedAt = now();

    try {
      const result = await runBatch({
        cycleIndex,
        now: startedAt,
        shutdownSignal,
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

      if (shutdownSignal.aborted) {
        stoppedReason = 'shutdown_signal';
      }
    } catch (error) {
      consecutiveFailures += 1;
      failedCycleCount += 1;
      // 打印失败 cycle 的真实错误。此前只把 errorMessage 存进 cycles[](对外不可见),
      // 导致 worker 反复 failed→max_failures 退出却查不到任何原因。至少输出一行到 stderr。
      console.error(
        `[${workerName}] cycle ${cycleIndex} failed: ${errorMessage(error)}`,
        error instanceof Error && error.stack ? error.stack : error,
      );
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
      await sleep(lastCycle?.idle ? idleBackoffMs : pollIntervalMs, shutdownSignal);

      if (shutdownSignal.aborted) {
        stoppedReason = 'shutdown_signal';
        break;
      }
    }
  }

  return {
    claimedCount,
    cycles,
    failedCycleCount,
    idleCycleCount,
    processedCount,
    results,
    shutdownRequested: shutdownSignal.aborted,
    stoppedReason: stoppedReason ?? 'max_cycles',
    workerName,
  };
}
