import { describe, expect, it } from 'vitest';
import { createInitialCognitiveOsSnapshot } from './mockApi';
import {
  buildProductionPipeline,
  buildProjectHandoffPayload,
  buildProjectInitiationPackage,
  buildProjectManagementAdapterPayload,
  buildProjectManagementConnectorJob,
  buildProjectManagementConnectorRequest,
} from './selectors';
import { createProjectHandoffOutboxItem } from './workflowOutbox';
import { buildProjectHandoffOperationTimeline } from './handoffOperations';

describe('project handoff operation timeline', () => {
  it('shows the full approved-project handoff chain from approval to external receipt', () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-21T15:00:00.000Z');
    const idea = snapshot.ideas.find((item) => item.id === 'idea-roi') ?? snapshot.ideas[0];
    const projectPackage = {
      ...buildProjectInitiationPackage(idea),
      status: 'approved' as const,
    };
    const handoff = {
      ...buildProjectHandoffPayload(projectPackage, buildProductionPipeline(projectPackage)),
      status: 'sent' as const,
    };
    const outboxItem = {
      ...createProjectHandoffOutboxItem(projectPackage, 'generic', '2026-05-21T15:10:00.000Z'),
      status: 'succeeded' as const,
      completedAt: '2026-05-21T15:11:00.000Z',
    };
    const request = buildProjectManagementConnectorRequest(buildProjectManagementAdapterPayload(handoff, 'generic'));
    const connectorJob = {
      ...buildProjectManagementConnectorJob(request),
      status: 'succeeded' as const,
      receipt: {
        id: 'receipt-1',
        requestId: request.id,
        adapterPayloadId: request.adapterPayloadId,
        targetSystem: 'generic' as const,
        status: 'accepted' as const,
        idempotencyKey: request.idempotencyKey,
        attempt: 1,
        submittedAt: '2026-05-21T15:12:00.000Z',
        externalProjectId: 'remote-project-42',
        externalItemIds: [],
        externalDocumentIds: [],
      },
    };

    const timeline = buildProjectHandoffOperationTimeline({
      connectorJob,
      handoffPayload: handoff,
      projectPackage,
      targetSystem: 'generic',
      workflowOutboxItems: [outboxItem],
    });

    expect(timeline).toMatchObject({
      health: 'healthy',
      completedCount: 4,
      currentStepLabel: '外部系统已回执',
      externalProjectId: 'remote-project-42',
    });
    expect(timeline.steps.map((step) => [step.key, step.status])).toEqual([
      ['approval', 'done'],
      ['outbox', 'done'],
      ['connector', 'done'],
      ['receipt', 'done'],
    ]);
  });

  it('surfaces blocked connector jobs as the active operational failure point', () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-21T15:00:00.000Z');
    const idea = snapshot.ideas.find((item) => item.id === 'idea-roi') ?? snapshot.ideas[0];
    const projectPackage = {
      ...buildProjectInitiationPackage(idea),
      status: 'approved' as const,
    };
    const handoff = buildProjectHandoffPayload(projectPackage, buildProductionPipeline(projectPackage));
    const outboxItem = {
      ...createProjectHandoffOutboxItem(projectPackage, 'plane', '2026-05-21T15:10:00.000Z'),
      status: 'succeeded' as const,
    };
    const request = buildProjectManagementConnectorRequest(buildProjectManagementAdapterPayload(handoff, 'plane'));
    const connectorJob = {
      ...buildProjectManagementConnectorJob(request),
      status: 'blocked' as const,
      lastErrorMessage: 'Plane connector requires baseUrl, workspaceSlug, and apiKey.',
    };

    const timeline = buildProjectHandoffOperationTimeline({
      connectorJob,
      handoffPayload: handoff,
      projectPackage,
      targetSystem: 'plane',
      workflowOutboxItems: [outboxItem],
    });

    expect(timeline).toMatchObject({
      health: 'blocked',
      completedCount: 2,
      currentStepLabel: '连接器作业阻塞',
      blocker: 'Plane connector requires baseUrl, workspaceSlug, and apiKey.',
    });
    expect(timeline.steps.map((step) => [step.key, step.status])).toEqual([
      ['approval', 'done'],
      ['outbox', 'done'],
      ['connector', 'blocked'],
      ['receipt', 'pending'],
    ]);
  });
});
