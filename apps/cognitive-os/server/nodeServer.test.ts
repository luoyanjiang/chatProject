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

  it('can serve resource routes from the memory resource database runtime mode', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-21T12:00:00.000Z');
    const channel = snapshot.channels.find((item) => item.id === 'channel-sales') ?? snapshot.channels[0];
    const store = new MemoryWorkspaceStore({
      initialSnapshots: {
        'ws-resource-db': snapshot,
      },
      now: () => '2026-05-21T12:00:00.000Z',
    });

    const runtime = await startCognitiveOsServer({
      port: 0,
      store,
      resourceRepositoryMode: 'memory-resource-db',
      now: () => '2026-05-21T12:05:00.000Z',
    });
    runtimes.push(runtime);

    const baseUrl = `http://127.0.0.1:${runtime.port}`;
    const listResponse = await fetch(`${baseUrl}/api/workspaces/ws-resource-db/resources/channels`);
    const listedChannels = (await listResponse.json()) as Array<{ id: string; name: string }>;

    expect(listResponse.status).toBe(200);
    expect(listedChannels.map((item) => item.id)).toContain(channel.id);

    const mutationResponse = await fetch(`${baseUrl}/api/workspaces/ws-resource-db/resource-mutations/run-batch`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
      },
      body: JSON.stringify({
        id: 'resource-db-runtime-channel-update',
        idempotencyKey: 'resource-db-runtime:channel-sales:update',
        operation: 'node_runtime_resource_database_update',
        startedAt: '2026-05-21T12:05:00.000Z',
        steps: [
          {
            id: 'patch-channel-name',
            operation: 'patch',
            tableName: 'channels',
            resourceId: channel.id,
            patch: {
              name: '资源数据库运行时频道',
            },
          },
        ],
      }),
    });
    const mutationBody = (await mutationResponse.json()) as { receipt?: { status: string } };

    expect(mutationResponse.status).toBe(200);
    expect(mutationBody.receipt).toMatchObject({ status: 'succeeded' });

    const detailResponse = await fetch(`${baseUrl}/api/workspaces/ws-resource-db/resources/channels/${channel.id}`);
    const updatedChannel = (await detailResponse.json()) as { id: string; name: string };

    expect(detailResponse.status).toBe(200);
    expect(updatedChannel).toMatchObject({
      id: channel.id,
      name: '资源数据库运行时频道',
    });

    const snapshotAfterMutation = await store.getSnapshot('ws-resource-db');
    expect(snapshotAfterMutation.channels.find((item) => item.id === channel.id)?.name).toBe(channel.name);
  });
});
