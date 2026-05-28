import { describe, expect, it } from 'vitest';
import {
  applyConnectorRemediationAction,
  classifyConnectorFailureForOperations,
} from './connectorRemediation';
import {
  buildProjectHandoffPayload,
  buildProjectInitiationPackage,
  buildProjectManagementAdapterPayload,
  buildProjectManagementConnectorJob,
  buildProjectManagementConnectorRequest,
  buildProductionPipeline,
} from './selectors';
import { createInitialCognitiveOsSnapshot } from './mockApi';

const buildJiraDeadLetterJob = () => {
  const snapshot = createInitialCognitiveOsSnapshot('2026-05-25T09:00:00.000Z');
  const idea = snapshot.ideas.find((item) => item.id === 'idea-roi') ?? snapshot.ideas[0];
  const projectPackage = {
    ...buildProjectInitiationPackage(idea),
    status: 'approved' as const,
  };
  const pipeline = buildProductionPipeline(projectPackage);
  const request = buildProjectManagementConnectorRequest(
    buildProjectManagementAdapterPayload(buildProjectHandoffPayload(projectPackage, pipeline), 'jira'),
  );

  return {
    ...buildProjectManagementConnectorJob(request),
    attempt: 3,
    blockedReason: {
      code: 'max_attempts_exceeded',
      message: 'Jira 字段映射缺失 assignee',
    },
    deadLetteredAt: '2026-05-25T09:20:00.000Z',
    lastErrorCode: 'JIRA_FIELD_MAPPING_INVALID',
    lastErrorMessage: 'Jira 字段映射缺失 assignee',
    retryable: false,
    status: 'dead_letter' as const,
  };
};

describe('connector remediation operations', () => {
  it('classifies connector failures into stable remediation actions', () => {
    const job = buildJiraDeadLetterJob();

    expect(classifyConnectorFailureForOperations(job)).toEqual({
      errorClassLabel: '配置错误',
      ownerRole: '集成管理员',
      remediationDetail: '检查 Jira issue type / required fields / assignee 映射，修复后执行 connector job 重放。',
      remediationKind: 'fix_configuration',
      remediationLabel: '修字段映射',
    });
  });

  it('records remediation start with an append-only audit event', () => {
    const job = buildJiraDeadLetterJob();
    const result = applyConnectorRemediationAction(job, {
      actor: 'ops-admin',
      mode: 'start',
      now: '2026-05-25T09:30:00.000Z',
      reason: 'Jira 字段映射已分配给集成管理员处理',
    });

    expect(result.record).toMatchObject({
      actor: 'ops-admin',
      auditEventIds: [`audit-connector-remediation-started-${job.id}-2026-05-25T09-30-00-000Z`],
      errorCode: 'JIRA_FIELD_MAPPING_INVALID',
      jobId: job.id,
      remediationKind: 'fix_configuration',
      remediationLabel: '修字段映射',
      status: 'started',
      targetSystem: 'jira',
    });
    expect(result.auditEvents).toEqual([
      expect.objectContaining({
        action: 'connector.remediation_started',
        actor: 'ops-admin',
        targetId: result.record.id,
        targetType: 'connector_remediation',
      }),
    ]);
    expect(result.job).toBeUndefined();
  });

  it('resolves remediation and replays a dead-letter connector job', () => {
    const job = buildJiraDeadLetterJob();
    const result = applyConnectorRemediationAction(job, {
      actor: 'ops-admin',
      mode: 'resolve_and_replay',
      now: '2026-05-25T09:35:00.000Z',
      reason: 'Jira 字段映射已修复，重放 connector job',
    });

    expect(result.record).toMatchObject({
      replayTriggered: true,
      status: 'replayed',
      replayJobStatus: 'queued',
    });
    expect(result.job).toMatchObject({
      attempt: 1,
      previousStatus: 'dead_letter',
      replayReason: 'Jira 字段映射已修复，重放 connector job',
      status: 'queued',
    });
    expect(result.auditEvents.map((event) => event.action)).toEqual([
      'connector.remediation_resolved',
      'connector.remediation_replayed',
      'connector.job_replayed',
    ]);
  });

  it('resolves remediation without replay when the operator has reconciled externally', () => {
    const job = buildJiraDeadLetterJob();
    const result = applyConnectorRemediationAction(job, {
      actor: 'ops-admin',
      mode: 'resolve',
      now: '2026-05-25T09:40:00.000Z',
      reason: '已在 Jira 侧人工核对 receipt，不需要重放',
    });

    expect(result.record).toMatchObject({
      replayTriggered: false,
      status: 'resolved',
    });
    expect(result.record.replayJobStatus).toBeUndefined();
    expect(result.job).toBeUndefined();
    expect(result.auditEvents.map((event) => event.action)).toEqual(['connector.remediation_resolved']);
  });
});
