import { afterEach, describe, expect, it } from 'vitest';
import { createInitialCognitiveOsSnapshot } from '../src/domain/mockApi';
import { createActionApprovalOutboxItem } from '../src/domain/workflowOutbox';
import { startCognitiveOsServer, type CognitiveOsServerRuntime } from './nodeServer';
import { MemoryWorkspaceStore } from './workspaceStore';

const runtimes: CognitiveOsServerRuntime[] = [];

const waitFor = async (predicate: () => Promise<boolean>, timeoutMs = 500) => {
  const startedAt = Date.now();

  while (Date.now() - startedAt < timeoutMs) {
    if (await predicate()) {
      return;
    }

    await new Promise((resolve) => {
      setTimeout(resolve, 10);
    });
  }

  throw new Error('Timed out waiting for predicate');
};

afterEach(async () => {
  await Promise.all(runtimes.splice(0).map((runtime) => runtime.close()));
});

describe('cognitive os node server', () => {
  it('can run the backend worker on an interval', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-21T12:00:00.000Z');
    const action = snapshot.actions.find((item) => item.id === 'action-3') ?? snapshot.actions[0];
    const store = new MemoryWorkspaceStore({
      initialSnapshots: {
        'ws-interval-worker': {
          ...snapshot,
          workflowOutboxItems: [
            createActionApprovalOutboxItem(action, 'channel-admin', 'approve', '2026-05-21T12:01:00.000Z'),
          ],
        },
      },
      now: () => '2026-05-21T12:05:00.000Z',
    });

    const runtime = await startCognitiveOsServer({
      port: 0,
      store,
      workerIntervalMs: 10,
      now: () => '2026-05-21T12:05:00.000Z',
    });
    runtimes.push(runtime);

    await waitFor(async () => {
      const reloaded = await store.getSnapshot('ws-interval-worker');

      return reloaded.workflowOutboxItems[0]?.status === 'succeeded';
    });

    const reloaded = await store.getSnapshot('ws-interval-worker');
    expect(reloaded.workflowOutboxWorkerRuns[0]).toMatchObject({
      triggeredBy: 'backend-interval-worker',
    });
  });
});
