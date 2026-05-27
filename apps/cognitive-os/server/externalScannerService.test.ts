import { describe, expect, it } from 'vitest';
import { createInitialCognitiveOsSnapshot } from '../src/domain/mockApi';
import { createCognitiveOsBackendService } from './backendService';
import { runExternalScannerServiceCycle, runExternalScannerServiceOnce } from './externalScannerService';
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

  it('sends scanner service account identity when posting results to enterprise backend', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-21T12:00:00.000Z');
    const source = snapshot.externalInformationSources.find((item) => item.id === 'source-budget-report');

    expect(source).toBeDefined();

    const store = new MemoryWorkspaceStore({
      initialSnapshots: {
        'ws-scanner-service-account': {
          ...snapshot,
          externalInformationScanRuns: [],
        },
      },
      now: () => '2026-05-21T14:01:00.000Z',
    });
    const backend = createCognitiveOsBackendService({
      enterpriseAccess: {
        tenantId: 'tenant-acme',
        roleBindings: [
          {
            allowedActions: ['scanner.result_ingest'],
            id: 'rb-scanner-service-client',
            principalId: 'svc-scanner',
            principalType: 'service_account',
            role: 'external_service',
            scope: {
              id: 'ws-scanner-service-account',
              type: 'workspace',
            },
            tenantId: 'tenant-acme',
            workspaceId: 'ws-scanner-service-account',
          },
        ],
      },
      store,
      now: () => '2026-05-21T14:01:00.000Z',
    });

    const result = await runExternalScannerServiceOnce({
      callbackBaseUrl: 'http://localhost',
      callbackPath: '/api/external-scanner/webhooks/results',
      fetchFn: (input, init) => backend.handle(new Request(input, init)),
      now: () => '2026-05-21T14:00:00.000Z',
      serviceAccountId: 'svc-scanner',
      source: source!,
      tenantId: 'tenant-acme',
      workspaceId: 'ws-scanner-service-account',
    });
    const reloaded = await store.getSnapshot('ws-scanner-service-account');

    expect(result.responseStatus).toBe(200);
    expect(reloaded.externalInformationScanRuns).toHaveLength(1);
    expect(reloaded.externalInformationScanRuns[0].receivedBy).toBe('svc-scanner');
  });

  it('uses scanner service account identity when polling enterprise source and job resources', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-21T12:00:00.000Z');
    const source = snapshot.externalInformationSources.find((item) => item.id === 'source-budget-report');
    const job = snapshot.externalScannerJobs.find((item) => item.sourceId === source?.id);

    expect(source).toBeDefined();
    expect(job).toBeDefined();

    const store = new MemoryWorkspaceStore({
      initialSnapshots: {
        'ws-scanner-cycle-rbac': {
          ...snapshot,
          externalInformationScanRuns: [],
          externalInformationSources: [source!],
          externalScannerJobs: [job!],
        },
      },
      now: () => '2026-05-21T15:01:00.000Z',
    });
    const backend = createCognitiveOsBackendService({
      enterpriseAccess: {
        tenantId: 'tenant-acme',
        roleBindings: [
          {
            allowedActions: ['scanner.source_manage', 'scanner.job_run', 'scanner.result_ingest'],
            id: 'rb-scanner-cycle-service-client',
            principalId: 'svc-scanner',
            principalType: 'service_account',
            role: 'external_service',
            scope: {
              id: 'ws-scanner-cycle-rbac',
              type: 'workspace',
            },
            tenantId: 'tenant-acme',
            workspaceId: 'ws-scanner-cycle-rbac',
          },
        ],
      },
      store,
      now: () => '2026-05-21T15:01:00.000Z',
    });

    const result = await runExternalScannerServiceCycle({
      backendBaseUrl: 'http://localhost',
      fetchFn: (input, init) => backend.handle(new Request(input, init)),
      now: () => '2026-05-21T15:00:00.000Z',
      serviceAccountId: 'svc-scanner',
      tenantId: 'tenant-acme',
      workspaceId: 'ws-scanner-cycle-rbac',
    });
    const reloaded = await store.getSnapshot('ws-scanner-cycle-rbac');

    expect(result).toMatchObject({
      sourceCount: 1,
      enabledSourceCount: 1,
      succeededCount: 1,
      failedCount: 0,
    });
    expect(reloaded.externalInformationScanRuns).toHaveLength(1);
    expect(reloaded.externalInformationScanRuns[0].receivedBy).toBe('svc-scanner');
    expect(reloaded.externalScannerJobs[0]).toMatchObject({
      id: job!.id,
      status: 'accepted',
    });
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

  it('runs source preflight and skips blocked sources before posting webhook results', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-21T12:00:00.000Z');
    const source = snapshot.externalInformationSources.find((item) => item.id === 'source-budget-report');
    const blockedSource = {
      ...source!,
      contentLicense: 'restricted' as const,
      id: 'source-blocked-paid-report',
      legalBasis: 'public_low_risk' as const,
      name: '付费研报镜像',
      riskFlags: ['paid_content' as const],
      robotsStatus: 'disallowed' as const,
      sourcePolicyReason: 'robots disallowed and paid content',
      url: 'https://example.com/paid-report',
    };
    const store = new MemoryWorkspaceStore({
      initialSnapshots: {
        'ws-scanner-preflight': {
          ...snapshot,
          externalInformationScanRuns: [],
          externalInformationSources: [blockedSource],
          externalScannerJobs: [],
        },
      },
      now: () => '2026-05-21T15:01:00.000Z',
    });
    const backend = createCognitiveOsBackendService({
      store,
      now: () => '2026-05-21T15:01:00.000Z',
    });
    const postedCallbacks: string[] = [];
    const { runExternalScannerServiceCycle } = await import('./externalScannerService');

    const result = await runExternalScannerServiceCycle({
      backendBaseUrl: 'http://localhost',
      fetchFn: (input, init) => {
        if (String(input).includes('/api/external-scanner/webhooks/results')) {
          postedCallbacks.push(String(init?.body ?? ''));
        }

        return backend.handle(new Request(input, init));
      },
      now: () => '2026-05-21T15:00:00.000Z',
      tenantId: 'tenant-acme',
      workspaceId: 'ws-scanner-preflight',
    });
    const reloaded = await store.getSnapshot('ws-scanner-preflight');

    expect(result).toMatchObject({
      sourceCount: 1,
      enabledSourceCount: 1,
      succeededCount: 0,
      failedCount: 0,
    });
    expect(result.preflightDecisions).toEqual([
      expect.objectContaining({
        gate: 'blocked',
        sourceId: 'source-blocked-paid-report',
      }),
    ]);
    expect(result.blockedAudits).toEqual([
      expect.objectContaining({
        action: 'external_scanner.source_blocked',
        sourceId: 'source-blocked-paid-report',
      }),
    ]);
    expect(postedCallbacks).toHaveLength(0);
    expect(reloaded.externalInformationScanRuns).toHaveLength(0);
    expect(reloaded.auditEvents).toContainEqual(
      expect.objectContaining({
        action: 'external_scanner.source_blocked',
        actor: 'external-scanner-service',
        targetId: 'source-blocked-paid-report',
        targetType: 'ExternalInformationSource',
      }),
    );
  });
});
