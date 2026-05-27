import { describe, expect, it } from 'vitest';
import { createInitialCognitiveOsSnapshot } from '../src/domain/mockApi';
import { createCognitiveOsBackendService } from './backendService';
import {
  readExternalScannerNodeServiceConfig,
  runExternalScannerNodeService,
} from './externalScannerNodeService';
import { MemoryWorkspaceStore } from './workspaceStore';

describe('external scanner node service entrypoint', () => {
  it('reads tenant and service account identity from environment', () => {
    expect(
      readExternalScannerNodeServiceConfig({
        COGNITIVE_OS_BACKEND_URL: 'http://backend.internal',
        COGNITIVE_OS_SCANNER_SERVICE_ACCOUNT_ID: 'svc-scanner',
        COGNITIVE_OS_TENANT_ID: 'tenant-acme',
        COGNITIVE_OS_WORKSPACE_ID: 'ws-prod',
      }),
    ).toEqual({
      backendBaseUrl: 'http://backend.internal',
      serviceAccountId: 'svc-scanner',
      tenantId: 'tenant-acme',
      workspaceId: 'ws-prod',
    });
  });

  it('passes service account environment into the scanner cycle', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-21T12:00:00.000Z');
    const source = snapshot.externalInformationSources.find((item) => item.id === 'source-budget-report');
    const job = snapshot.externalScannerJobs.find((item) => item.sourceId === source?.id);

    expect(source).toBeDefined();
    expect(job).toBeDefined();

    const store = new MemoryWorkspaceStore({
      initialSnapshots: {
        'ws-node-scanner-rbac': {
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
            id: 'rb-node-scanner-service-client',
            principalId: 'svc-scanner',
            principalType: 'service_account',
            role: 'external_service',
            scope: {
              id: 'ws-node-scanner-rbac',
              type: 'workspace',
            },
            tenantId: 'tenant-acme',
            workspaceId: 'ws-node-scanner-rbac',
          },
        ],
      },
      store,
      now: () => '2026-05-21T15:01:00.000Z',
    });

    const result = await runExternalScannerNodeService({
      env: {
        COGNITIVE_OS_BACKEND_URL: 'http://localhost',
        COGNITIVE_OS_SCANNER_SERVICE_ACCOUNT_ID: 'svc-scanner',
        COGNITIVE_OS_TENANT_ID: 'tenant-acme',
        COGNITIVE_OS_WORKSPACE_ID: 'ws-node-scanner-rbac',
      },
      fetchFn: (input, init) => backend.handle(new Request(input, init)),
      now: () => '2026-05-21T15:00:00.000Z',
    });
    const reloaded = await store.getSnapshot('ws-node-scanner-rbac');

    expect(result).toMatchObject({
      sourceCount: 1,
      succeededCount: 1,
      failedCount: 0,
    });
    expect(reloaded.externalInformationScanRuns[0].receivedBy).toBe('svc-scanner');
  });
});
