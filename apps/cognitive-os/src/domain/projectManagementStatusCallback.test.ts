import { describe, expect, it } from 'vitest';
import { createInitialCognitiveOsSnapshot } from './mockApi';
import {
  applyProjectManagementStatusCallback,
  projectManagementStatusCallbackExample,
  projectManagementStatusCallbackJsonSchema,
  type ProjectManagementStatusCallback,
} from './projectManagementStatusCallback';
import {
  buildProductionPipeline,
  buildProductionWorkOrders,
  buildProjectHandoffPayload,
  buildProjectInitiationPackage,
  buildProjectManagementAdapterPayload,
  buildProjectManagementConnectorJob,
  buildProjectManagementConnectorRequest,
} from './selectors';

describe('project management status callback', () => {
  it('applies production system callbacks to connector jobs, work orders, handoff status, and idea state', () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-24T08:00:00.000Z');
    const idea = snapshot.ideas.find((item) => item.id === 'idea-roi') ?? snapshot.ideas[0];
    const projectPackage = {
      ...buildProjectInitiationPackage(idea),
      status: 'approved' as const,
    };
    const pipeline = buildProductionPipeline(projectPackage);
    const workOrders = buildProductionWorkOrders(pipeline);
    const handoff = buildProjectHandoffPayload(projectPackage, pipeline);
    const request = buildProjectManagementConnectorRequest(buildProjectManagementAdapterPayload(handoff, 'plane'));
    const job = buildProjectManagementConnectorJob(request);
    const callback: ProjectManagementStatusCallback = {
      id: 'pm-status-1',
      targetSystem: 'plane',
      projectPackageId: projectPackage.packageId,
      externalProjectId: 'plane-project-1',
      status: 'needs_review',
      summary: 'Plane 项目已完成上线任务，等待复盘。',
      occurredAt: '2026-05-24T09:00:00.000Z',
      externalItemStatuses: [
        {
          externalKey: workOrders[0].taskId,
          externalId: 'plane-item-1',
          status: 'done',
        },
        {
          externalKey: workOrders[1].taskId,
          externalId: 'plane-item-2',
          status: 'in_progress',
        },
      ],
      externalDocumentIds: [
        {
          externalKey: handoff.documents[0].externalKey,
          externalId: 'plane-page-1',
        },
      ],
    };

    const result = applyProjectManagementStatusCallback({
      actor: 'plane-webhook',
      callback,
      connectorJobs: {
        'idea-roi:plane': job,
      },
      connectorRequests: {
        'idea-roi:plane': request,
      },
      handoffStatuses: {},
      ideaRows: snapshot.ideas,
      productionWorkOrders: workOrders,
      projectPackage,
      workOrderOverrides: {},
    });

    expect(result.patch.connectorJobs['idea-roi:plane']).toMatchObject({
      status: 'succeeded',
      receipt: {
        status: 'accepted',
        externalProjectId: 'plane-project-1',
        externalItemIds: [
          {
            externalKey: workOrders[0].taskId,
            externalId: 'plane-item-1',
          },
          {
            externalKey: workOrders[1].taskId,
            externalId: 'plane-item-2',
          },
        ],
      },
    });
    expect(result.patch.workOrderOverrides[workOrders[0].id]).toMatchObject({
      status: 'completed',
    });
    expect(result.patch.workOrderOverrides[workOrders[1].id]).toMatchObject({
      status: 'running',
    });
    expect(result.patch.handoffStatuses['idea-roi:plane']).toBe('sent');
    expect(result.patch.ideaRows.find((item) => item.id === idea.id)?.status).toBe('In Production');
    expect(result.effects).toEqual([{ type: 'open_view', view: 'review' }]);
    expect(result.auditEvent).toMatchObject({
      action: 'project_management.status_callback_received',
      targetId: job.id,
    });
  });

  it('publishes a machine-readable status callback schema and Jira-compatible example', () => {
    expect(projectManagementStatusCallbackJsonSchema.required).toEqual([
      'id',
      'targetSystem',
      'projectPackageId',
      'status',
      'occurredAt',
    ]);
    expect(projectManagementStatusCallbackJsonSchema.properties.targetSystem.enum).toContain('jira');
    expect(projectManagementStatusCallbackJsonSchema.properties.status.enum).toEqual([
      'created',
      'in_progress',
      'launched',
      'measuring',
      'needs_review',
      'blocked',
      'failed',
    ]);
    expect(projectManagementStatusCallbackJsonSchema.properties.externalItemStatuses.items.properties.status.enum).toEqual([
      'todo',
      'in_progress',
      'done',
      'blocked',
    ]);
    expect(projectManagementStatusCallbackExample).toMatchObject({
      targetSystem: 'jira',
      projectPackageId: 'pip-idea-roi',
      status: 'needs_review',
    });
  });
});
