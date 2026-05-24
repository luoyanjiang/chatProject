import { describe, expect, it } from 'vitest';
import { createInitialCognitiveOsSnapshot } from '../src/domain/mockApi';
import { createCognitiveOsBackendService } from './backendService';
import { runExternalScannerServiceOnce } from './externalScannerService';
import { MemoryWorkspaceStore } from './workspaceStore';

describe('external scanner service', () => {
  it('runs outside the main service and posts normalized scan results to the webhook', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-21T12:00:00.000Z');
    const source = snapshot.externalInformationSources.find((item) => item.id === 'source-budget-report');

    expect(source).toBeDefined();

    const store = new MemoryWorkspaceStore({
      initialSnapshots: {
        'ws-scanner-service': {
          ...snapshot,
          externalInformationScanRuns: [],
        },
      },
      now: () => '2026-05-21T14:01:00.000Z',
    });
    const backend = createCognitiveOsBackendService({
      store,
      now: () => '2026-05-21T14:01:00.000Z',
    });

    const result = await runExternalScannerServiceOnce({
      callbackBaseUrl: 'http://localhost',
      callbackPath: '/api/external-scanner/webhooks/results',
      fetchFn: (input, init) => backend.handle(new Request(input, init)),
      now: () => '2026-05-21T14:00:00.000Z',
      source: source!,
      workspaceId: 'ws-scanner-service',
    });
    const reloaded = await store.getSnapshot('ws-scanner-service');

    expect(result).toMatchObject({
      responseStatus: 200,
      packet: {
        sourceId: source!.id,
        channelId: source!.channelId,
        status: 'succeeded',
      },
    });
    expect(reloaded.externalInformationScanRuns).toHaveLength(1);
    expect(reloaded.externalInformationScanRuns[0].createdBy).toBe('external_scanner_service');
  });

  it('polls enabled information sources from the main system resource API and posts each result back', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-21T12:00:00.000Z');
    const store = new MemoryWorkspaceStore({
      initialSnapshots: {
        'ws-scanner-cycle': {
          ...snapshot,
          externalInformationScanRuns: [],
        },
      },
      now: () => '2026-05-21T15:01:00.000Z',
    });
    const backend = createCognitiveOsBackendService({
      store,
      now: () => '2026-05-21T15:01:00.000Z',
    });

    const { runExternalScannerServiceCycle } = await import('./externalScannerService');
    const result = await runExternalScannerServiceCycle({
      backendBaseUrl: 'http://localhost',
      fetchFn: (input, init) => backend.handle(new Request(input, init)),
      now: () => '2026-05-21T15:00:00.000Z',
      workspaceId: 'ws-scanner-cycle',
    });
    const reloaded = await store.getSnapshot('ws-scanner-cycle');

    expect(result).toMatchObject({
      sourceCount: snapshot.externalInformationSources.length,
      enabledSourceCount: snapshot.externalInformationSources.filter((source) => source.enabled).length,
      succeededCount: snapshot.externalInformationSources.filter((source) => source.enabled).length,
      failedCount: 0,
    });
    expect(result.runs.every((run) => run.jobId)).toBe(true);
    expect(reloaded.externalInformationScanRuns).toHaveLength(
      snapshot.externalInformationSources.filter((source) => source.enabled).length,
    );
    expect(
      reloaded.externalScannerJobs.filter((job) => job.status === 'accepted'),
    ).toHaveLength(snapshot.externalInformationSources.filter((source) => source.enabled).length);
  });
});
