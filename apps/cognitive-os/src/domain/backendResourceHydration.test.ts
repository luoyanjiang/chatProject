import { describe, expect, it } from 'vitest';
import { createInitialCognitiveOsSnapshot } from './mockApi';
import { hydrateSnapshotWithBackendResources } from './backendResourceHydration';

describe('backend resource hydration', () => {
  it('merges resource API responses into the snapshot compatibility model', () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-21T12:00:00.000Z');
    const nextChannels = snapshot.channels.map((channel) =>
      channel.id === 'channel-sales'
        ? {
            ...channel,
            summary: '从真实资源 API 刷新的频道摘要。',
          }
        : channel,
    );
    const nextMessages = [
      {
        ...snapshot.channelMessages[0],
        id: 'message-resource-api',
        content: '资源 API 已经成为前端读取频道消息的来源。',
      },
    ];

    const hydrated = hydrateSnapshotWithBackendResources(snapshot, {
      channelMessages: nextMessages,
      channels: nextChannels,
      ideas: snapshot.ideas.slice(0, 1),
      workerOperations: {
        backendWorkerCycles: [
          {
            id: 'cycle-resource-api',
            triggeredBy: 'resource-api',
            startedAt: '2026-05-21T12:05:00.000Z',
            completedAt: '2026-05-21T12:05:00.000Z',
            workspaceCount: 1,
            outboxProcessedCount: 2,
            connectorProcessedCount: 1,
            connectorSucceededCount: 1,
            connectorFailedCount: 0,
            workspaceResults: [],
          },
        ],
        connectorJobs: [
          {
            id: 'job-resource-api',
            requestId: 'request-resource-api',
            adapterPayloadId: 'payload-resource-api',
            targetSystem: 'generic',
            status: 'queued',
            attempt: 0,
            maxAttempts: 3,
            idempotencyKey: 'resource-api-job',
            queuedAt: '2026-05-21T12:05:00.000Z',
            updatedAt: '2026-05-21T12:05:00.000Z',
            retryable: false,
          },
        ],
        workflowOutboxItems: [],
        workflowOutboxWorkerRuns: [],
        agentRuntimeRuns: [
          {
            id: 'agent-run-resource-api',
            taskKind: 'daily_summary',
            actor: 'AI 讨论主持',
            status: 'succeeded',
            startedAt: '2026-05-21T12:05:00.000Z',
            completedAt: '2026-05-21T12:05:00.000Z',
            channelId: 'channel-sales',
            inputRefs: ['channel:channel-sales'],
            outputRefs: ['message-resource-api'],
            riskLevel: 'L1',
            approvalStatus: 'not_required',
          },
        ],
      },
    });

    expect(hydrated.channels.find((channel) => channel.id === 'channel-sales')?.summary).toBe(
      '从真实资源 API 刷新的频道摘要。',
    );
    expect(hydrated.channelMessages).toEqual(nextMessages);
    expect(hydrated.ideas).toHaveLength(1);
    expect(hydrated.backendWorkerCycles[0].id).toBe('cycle-resource-api');
    expect(hydrated.connectorJobs['job-resource-api']).toMatchObject({
      id: 'job-resource-api',
      status: 'queued',
    });
    expect(hydrated.agentRuntimeRuns[0]).toMatchObject({
      id: 'agent-run-resource-api',
      taskKind: 'daily_summary',
    });
  });

  it('hydrates external scanner resources returned by the backend resource API', () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-21T12:00:00.000Z');
    const nextSources = snapshot.externalInformationSources.map((source) =>
      source.id === 'source-budget-report'
        ? {
            ...source,
            lastScannedAt: '2026-05-21T13:00:00.000Z',
          }
        : source,
    );
    const nextJobs = [
      {
        ...snapshot.externalScannerJobs[0],
        id: 'external-scan-job-from-backend',
        status: 'accepted' as const,
      },
    ];
    const nextRuns = [
      {
        ...snapshot.externalInformationScanRuns[0],
        id: 'scan-run-from-webhook',
        receivedAt: '2026-05-21T13:05:00.000Z',
      },
    ];

    const hydrated = hydrateSnapshotWithBackendResources(snapshot, {
      externalInformationScanRuns: nextRuns,
      externalInformationSources: nextSources,
      externalScannerJobs: nextJobs,
    });

    expect(hydrated.externalInformationSources.find((source) => source.id === 'source-budget-report')?.lastScannedAt).toBe(
      '2026-05-21T13:00:00.000Z',
    );
    expect(hydrated.externalScannerJobs).toEqual(nextJobs);
    expect(hydrated.externalInformationScanRuns).toEqual(nextRuns);
  });
});
