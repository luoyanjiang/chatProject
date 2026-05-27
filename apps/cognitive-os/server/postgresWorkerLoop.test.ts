import { describe, expect, it } from 'vitest';
import { createPostgresWorkerLoopShutdownSignal, runPostgresWorkerLoop } from './postgresWorkerLoop';

describe('Postgres worker loop', () => {
  it('runs batches until max cycles and backs off longer after idle cycles', async () => {
    const sleeps: number[] = [];
    const nowValues = [
      '2026-05-27T10:00:00.000Z',
      '2026-05-27T10:00:01.000Z',
      '2026-05-27T10:00:02.000Z',
      '2026-05-27T10:00:03.000Z',
    ];
    let nowIndex = 0;

    const result = await runPostgresWorkerLoop({
      idleBackoffMs: 5000,
      maxCycles: 3,
      now: () => nowValues[nowIndex++] ?? '2026-05-27T10:00:09.000Z',
      pollIntervalMs: 1000,
      runBatch: async ({ cycleIndex, now }) => ({
        processedCount: cycleIndex === 1 ? 0 : 2,
        claimedCount: cycleIndex === 1 ? 0 : 2,
        run: {
          id: `run-${cycleIndex}`,
          status: cycleIndex === 1 ? 'idle' : 'completed',
        },
        observedAt: now,
      }),
      sleep: async (durationMs) => {
        sleeps.push(durationMs);
      },
      workerName: 'workflow-outbox-postgres',
    });

    expect(result).toMatchObject({
      claimedCount: 4,
      failedCycleCount: 0,
      idleCycleCount: 1,
      processedCount: 4,
      stoppedReason: 'max_cycles',
      workerName: 'workflow-outbox-postgres',
    });
    expect(result.cycles.map((cycle) => cycle.runId)).toEqual(['run-1', 'run-2', 'run-3']);
    expect(result.cycles.map((cycle) => cycle.idle)).toEqual([true, false, false]);
    expect(sleeps).toEqual([5000, 1000]);
  });

  it('stops after the configured idle cycle limit', async () => {
    const sleeps: number[] = [];

    const result = await runPostgresWorkerLoop({
      idleBackoffMs: 3000,
      maxCycles: 10,
      now: () => '2026-05-27T10:05:00.000Z',
      pollIntervalMs: 1000,
      runBatch: async ({ cycleIndex }) => ({
        processedCount: 0,
        run: {
          id: `idle-run-${cycleIndex}`,
          status: 'idle',
        },
      }),
      sleep: async (durationMs) => {
        sleeps.push(durationMs);
      },
      stopAfterIdleCycles: 2,
      workerName: 'connector-postgres',
    });

    expect(result.stoppedReason).toBe('idle_limit');
    expect(result.cycles).toHaveLength(2);
    expect(result.idleCycleCount).toBe(2);
    expect(sleeps).toEqual([3000]);
  });

  it('records transient failures and stops at max consecutive failures', async () => {
    const sleeps: number[] = [];
    let attempts = 0;

    const result = await runPostgresWorkerLoop({
      maxConsecutiveFailures: 2,
      maxCycles: 5,
      now: () => '2026-05-27T10:10:00.000Z',
      pollIntervalMs: 1000,
      runBatch: async () => {
        attempts += 1;
        throw new Error(`database unavailable ${attempts}`);
      },
      sleep: async (durationMs) => {
        sleeps.push(durationMs);
      },
      workerName: 'workflow-outbox-postgres',
    });

    expect(result).toMatchObject({
      failedCycleCount: 2,
      processedCount: 0,
      stoppedReason: 'max_failures',
    });
    expect(result.cycles.map((cycle) => cycle.errorMessage)).toEqual([
      'database unavailable 1',
      'database unavailable 2',
    ]);
    expect(sleeps).toEqual([1000]);
  });

  it('stops gracefully after the current batch when a shutdown signal is aborted', async () => {
    const abortController = new AbortController();
    const sleeps: Array<{ durationMs: number; aborted: boolean }> = [];

    const result = await runPostgresWorkerLoop({
      maxCycles: 5,
      now: () => '2026-05-27T10:15:00.000Z',
      pollIntervalMs: 1000,
      runBatch: async ({ cycleIndex, shutdownSignal }) => {
        if (cycleIndex === 1) {
          abortController.abort('SIGTERM');
        }

        return {
          claimedCount: 1,
          processedCount: 1,
          run: {
            id: `shutdown-run-${cycleIndex}`,
            status: 'completed',
          },
          observedShutdown: shutdownSignal.aborted,
        };
      },
      shutdownSignal: abortController.signal,
      sleep: async (durationMs, shutdownSignal) => {
        sleeps.push({
          aborted: shutdownSignal.aborted,
          durationMs,
        });
      },
      workerName: 'workflow-outbox-postgres',
    });

    expect(result).toMatchObject({
      claimedCount: 1,
      processedCount: 1,
      shutdownRequested: true,
      stoppedReason: 'shutdown_signal',
    });
    expect(result.cycles).toHaveLength(1);
    expect(result.cycles[0]).toMatchObject({
      cycleIndex: 1,
      runId: 'shutdown-run-1',
    });
    expect(sleeps).toEqual([]);
  });

  it('creates a shutdown signal from SIGTERM and SIGINT process events', () => {
    const handlers: Partial<Record<NodeJS.Signals, () => void>> = {};
    const signal = createPostgresWorkerLoopShutdownSignal({
      once: (eventName: NodeJS.Signals, listener: () => void) => {
        handlers[eventName] = listener;

        return undefined;
      },
    });

    expect(signal.aborted).toBe(false);
    expect(Object.keys(handlers).sort()).toEqual(['SIGINT', 'SIGTERM']);

    handlers.SIGTERM?.();

    expect(signal.aborted).toBe(true);
    expect(signal.reason).toBe('SIGTERM');
  });
});
