import { describe, expect, it } from 'vitest';
import {
  COGNITIVE_OS_SNAPSHOT_VERSION,
  createInitialCognitiveOsSnapshot,
  createMemorySnapshotStorage,
} from './mockApi';
import {
  createCognitiveOsBackendCommandApi,
  createCognitiveOsBackendApi,
  createCognitiveOsBackendResourceApi,
  createCognitiveOsClientApi,
  resolveCognitiveOsApiMode,
} from './backendApi';
import { buildIdeaResearchDossier } from './selectors';
import { buildResearchPlaybookExecutionPlan } from './researchPlaybooks';

const jsonResponse = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: {
      'content-type': 'application/json',
    },
  });

describe('cognitive os backend api client', () => {
  it('loads and saves snapshots through workspace backend endpoints', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-21T12:00:00.000Z');
    const requests: Array<{ url: string; method: string; body?: unknown }> = [];
    const api = createCognitiveOsBackendApi({
      baseUrl: 'http://127.0.0.1:4180',
      workspaceId: 'ws-1',
      fetchFn: async (input, init) => {
        requests.push({
          url: String(input),
          method: init?.method ?? 'GET',
          body: init?.body ? JSON.parse(String(init.body)) : undefined,
        });

        return jsonResponse(snapshot);
      },
    });

    const loaded = await api.loadSnapshot();
    const saved = await api.saveSnapshot({
      ...loaded,
      projectStatuses: {
        'idea-roi': 'approved',
      },
    });

    expect(loaded.schemaVersion).toBe(COGNITIVE_OS_SNAPSHOT_VERSION);
    expect(saved.schemaVersion).toBe(COGNITIVE_OS_SNAPSHOT_VERSION);
    expect(requests).toEqual([
      {
        url: 'http://127.0.0.1:4180/api/workspaces/ws-1/snapshot',
        method: 'GET',
      },
      {
        url: 'http://127.0.0.1:4180/api/workspaces/ws-1/snapshot',
        method: 'PUT',
        body: expect.objectContaining({
          projectStatuses: {
            'idea-roi': 'approved',
          },
        }),
      },
    ]);
  });

  it('patches snapshots and appends audit events through the backend snapshot boundary', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-21T12:00:00.000Z');
    const requests: Array<{ url: string; method: string; body?: unknown }> = [];
    let currentSnapshot = snapshot;
    const api = createCognitiveOsBackendApi({
      baseUrl: 'http://127.0.0.1:4180/',
      workspaceId: 'ws-1',
      fetchFn: async (input, init) => {
        const method = init?.method ?? 'GET';
        const body = init?.body ? JSON.parse(String(init.body)) : undefined;
        requests.push({ url: String(input), method, body });

        if (method === 'PATCH') {
          currentSnapshot = {
            ...currentSnapshot,
            ...body,
          };
        }
        if (method === 'PUT') {
          currentSnapshot = body;
        }

        return jsonResponse(currentSnapshot);
      },
    });

    await api.patchSnapshot({
      projectStatuses: {
        'idea-roi': 'pending_approval',
      },
    });
    await api.appendAuditEvent({
      id: 'audit-project-approved',
      action: 'project.approved',
      actor: 'project-admin',
      targetId: 'pip-idea-roi',
      targetType: 'ProjectInitiationPackage',
      summary: '批准立项包',
      createdAt: '2026-05-21T12:10:00.000Z',
    });

    expect(requests.map((request) => request.method)).toEqual(['PATCH', 'GET', 'PUT']);
    expect(requests[0]).toMatchObject({
      url: 'http://127.0.0.1:4180/api/workspaces/ws-1/snapshot',
      method: 'PATCH',
      body: {
        projectStatuses: {
          'idea-roi': 'pending_approval',
        },
      },
    });
    expect(requests[2].body).toMatchObject({
      auditEvents: [
        expect.objectContaining({
          id: 'audit-project-approved',
        }),
      ],
    });
  });

  it('selects backend mode only when a backend base url is configured', async () => {
    expect(resolveCognitiveOsApiMode({ backendBaseUrl: 'http://127.0.0.1:4180' })).toEqual({
      mode: 'backend',
      backendBaseUrl: 'http://127.0.0.1:4180',
      workspaceId: 'default',
    });
    expect(resolveCognitiveOsApiMode({ backendBaseUrl: '', workspaceId: 'ws-2' })).toEqual({
      mode: 'local',
      workspaceId: 'ws-2',
    });

    const localApi = createCognitiveOsClientApi({
      backendBaseUrl: '',
      storage: createMemorySnapshotStorage(),
      now: () => '2026-05-21T12:00:00.000Z',
    });

    expect((await localApi.loadSnapshot()).persistedAt).toBe('2026-05-21T12:00:00.000Z');
  });

  it('requireBackend 强制后端：有地址仍走后端，无地址则报错而非回落 local（Phase 6）', () => {
    // 有后端地址：requireBackend 不改变结果，仍走 backend。
    expect(
      resolveCognitiveOsApiMode({ backendBaseUrl: 'http://127.0.0.1:4180', requireBackend: true }),
    ).toEqual({ mode: 'backend', backendBaseUrl: 'http://127.0.0.1:4180', workspaceId: 'default' });

    // 强制后端 + 无地址：快速失败（抛错），不静默降级单机 demo。
    expect(() => resolveCognitiveOsApiMode({ backendBaseUrl: '', requireBackend: true })).toThrow(
      /强制后端/,
    );

    // 默认（requireBackend 省略/false）+ 无地址：保持回落 local，不打断无后端演示。
    expect(resolveCognitiveOsApiMode({ backendBaseUrl: '' })).toEqual({ mode: 'local', workspaceId: 'default' });
    expect(resolveCognitiveOsApiMode({ backendBaseUrl: '', requireBackend: false })).toEqual({
      mode: 'local',
      workspaceId: 'default',
    });
  });

  it('runs workflow commands through backend command endpoints and normalizes returned snapshots', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-21T12:00:00.000Z');
    const requests: Array<{ url: string; method: string; body?: unknown }> = [];
    const commandApi = createCognitiveOsBackendCommandApi({
      baseUrl: 'http://127.0.0.1:4180/',
      workspaceId: 'ws-commands',
      fetchFn: async (input, init) => {
        requests.push({
          url: String(input),
          method: init?.method ?? 'GET',
          body: init?.body ? JSON.parse(String(init.body)) : undefined,
        });

        return jsonResponse({
          snapshot: {
            ...snapshot,
            projectStatuses: {
              'idea-roi': 'approved',
            },
          },
          auditEvent: {
            id: 'audit-pip-idea-roi-project.approved',
            action: 'project.approved',
            actor: 'project-admin',
            targetId: 'pip-idea-roi',
            targetType: 'ProjectInitiationPackage',
            summary: '批准立项包',
            createdAt: '2026-05-21T12:00:00.000Z',
          },
          effects: [{ type: 'open_view', view: 'pipeline' }],
          outboxItems: [],
        });
      },
    });

    const response = await commandApi.runCommand({
      type: 'project_approve',
      ideaId: 'idea-roi',
      actor: 'project-admin',
      targetSystem: 'generic',
    });

    expect(response.snapshot.schemaVersion).toBe(COGNITIVE_OS_SNAPSHOT_VERSION);
    expect(response.snapshot.projectStatuses['idea-roi']).toBe('approved');
    expect(response.effects).toEqual([{ type: 'open_view', view: 'pipeline' }]);
    expect(requests).toEqual([
      {
        url: 'http://127.0.0.1:4180/api/workspaces/ws-commands/commands/project-approve',
        method: 'POST',
        body: {
          ideaId: 'idea-roi',
          actor: 'project-admin',
          targetSystem: 'generic',
        },
      },
    ]);
  });

  it('queues research playbook tasks through the backend command endpoint', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-21T12:00:00.000Z');
    const idea = snapshot.ideas.find((item) => item.id === 'idea-roi')!;
    const dossier = buildIdeaResearchDossier(idea, snapshot.cognitiveDiffs, snapshot.knowledgeCandidates);
    const task = buildResearchPlaybookExecutionPlan({ dossier, idea }).tasks[0];
    const requests: Array<{ url: string; method: string; body?: unknown }> = [];
    const commandApi = createCognitiveOsBackendCommandApi({
      baseUrl: 'http://127.0.0.1:4180/',
      workspaceId: 'ws-research-task',
      fetchFn: async (input, init) => {
        requests.push({
          url: String(input),
          method: init?.method ?? 'GET',
          body: init?.body ? JSON.parse(String(init.body)) : undefined,
        });

        return jsonResponse({
          snapshot,
          auditEvent: {
            id: 'audit-research-task',
            action: 'research_playbook_task.action_queued',
            actor: 'AI 研究员',
            targetId: `action-${task.id}`,
            targetType: 'ActionItem',
            summary: '加入调研队列',
            createdAt: '2026-05-21T12:00:00.000Z',
          },
          effects: [],
          outboxItems: [],
        });
      },
    });

    await commandApi.runCommand({
      type: 'research_playbook_task_action_queue',
      ideaId: idea.id,
      task,
      actor: 'AI 研究员',
    });

    expect(requests).toEqual([
      {
        url: 'http://127.0.0.1:4180/api/workspaces/ws-research-task/commands/research-playbook-task-action-queue',
        method: 'POST',
        body: {
          ideaId: idea.id,
          task,
          actor: 'AI 研究员',
        },
      },
    ]);
  });

  it('routes Agent research artifact acceptance through the backend command endpoint', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-21T12:00:00.000Z');
    const artifact = {
      id: 'research-artifact-market',
      confidence: 0.82,
      evidenceRefs: ['idea:idea-roi'],
      findings: ['市场格局研究已形成结构化结论。'],
      nextActions: ['人工复核调研结论。'],
      playbookId: 'business-feasibility-deep-dive',
      riskSignals: ['风险等级 L1'],
      skillId: 'market-landscape-research',
      summary: '已完成市场格局研究',
      taskId: 'research-task-market',
      title: '市场格局研究：行业化 ROI 证明材料',
    };
    const requests: Array<{ url: string; method: string; body?: unknown }> = [];
    const commandApi = createCognitiveOsBackendCommandApi({
      baseUrl: 'http://127.0.0.1:4180/',
      workspaceId: 'ws-agent-artifact',
      fetchFn: async (input, init) => {
        requests.push({
          url: String(input),
          method: init?.method ?? 'GET',
          body: init?.body ? JSON.parse(String(init.body)) : undefined,
        });

        return jsonResponse({
          snapshot,
          auditEvent: {
            id: 'audit-agent-artifact',
            action: 'agent_research_artifact.accepted',
            actor: '产品负责人',
            targetId: 'idea-roi',
            targetType: 'IdeaRecord',
            summary: '采纳 Agent 调研产物',
            createdAt: '2026-05-21T12:00:00.000Z',
          },
          effects: [],
          outboxItems: [],
        });
      },
    });

    await commandApi.runCommand({
      type: 'agent_research_artifact_acceptance',
      actor: '产品负责人',
      artifact,
      ideaId: 'idea-roi',
      runId: 'agent-run-research-playbook-task-market',
    });

    expect(requests).toEqual([
      {
        url: 'http://127.0.0.1:4180/api/workspaces/ws-agent-artifact/commands/agent-research-artifact-acceptance',
        method: 'POST',
        body: {
          actor: '产品负责人',
          artifact,
          ideaId: 'idea-roi',
          runId: 'agent-run-research-playbook-task-market',
        },
      },
    ]);
  });

  it('routes discussion and learning commands to their backend command endpoints', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-21T12:00:00.000Z');
    const requests: Array<{ url: string; method: string; body?: unknown }> = [];
    const commandApi = createCognitiveOsBackendCommandApi({
      baseUrl: 'http://127.0.0.1:4180',
      workspaceId: 'ws-loop',
      fetchFn: async (input, init) => {
        requests.push({
          url: String(input),
          method: init?.method ?? 'GET',
          body: init?.body ? JSON.parse(String(init.body)) : undefined,
        });

        return jsonResponse({
          snapshot,
          auditEvent: {
            id: 'audit-learning-synced',
            action: 'learning.synced',
            actor: 'knowledge-admin',
            targetId: 'learning-work-order-1',
            targetType: 'WorkOrderLearningEntry',
            summary: '同步学习条目',
            createdAt: '2026-05-21T12:00:00.000Z',
          },
          effects: [],
          outboxItems: [],
        });
      },
    });

    await commandApi.runCommand({
      type: 'approved_action_idea_promotion',
      actionId: 'action-diff-channel-sales-2026-05-24',
      actor: '销售负责人',
    });
    await commandApi.runCommand({
      type: 'idea_owner_assignment',
      ideaId: 'idea-roi',
      ownerMemberId: 'member-product',
      actor: '销售负责人',
    });
    await commandApi.runCommand({
      type: 'channel_idea_candidate_review',
      channelId: 'channel-sales',
      decision: 'accept',
      actor: '销售负责人',
    });
    await commandApi.runCommand({
      type: 'validation_experiment_action_queue',
      ideaId: 'idea-roi',
      card: {
        dossierId: 'validation-dossier-idea-roi',
        hypothesisId: 'hyp-idea-roi-asm-2',
        id: 'experiment-validation-dossier-idea-roi-1',
        method: '围绕“预算审批阶段推进率”设计小范围试点。',
        status: 'proposed',
        successMetric: '预算审批阶段推进率',
        title: '验证假设：销售能稳定记录审批结果',
      },
      actor: '销售负责人',
    });
    await commandApi.runCommand({
      type: 'idea_research_complete',
      ideaId: 'idea-roi',
      actor: '产品负责人',
    });
    await commandApi.runCommand({
      type: 'learning_sync',
      ideaId: 'idea-roi',
      learningEntryId: 'learning-work-order-1',
      actor: 'knowledge-admin',
    });
    await commandApi.runCommand({
      type: 'learning_impact',
      ideaId: 'idea-roi',
      actor: 'review-admin',
      targetSystem: 'generic',
    });
    await commandApi.runCommand({
      type: 'knowledge_platform_callback',
      actor: 'knowledge-webhook',
      callback: {
        id: 'callback-gap-roi',
        kind: 'knowledgeGapConfirmed',
        channelId: 'channel-sales',
        summary: '知识库确认 ROI 证明仍缺少行业样本。',
        ontologyRefs: ['ontology:roi-proof'],
        sourceRefs: ['idea:idea-roi'],
        occurredAt: '2026-05-23T10:12:00.000Z',
      },
    });
    await commandApi.runCommand({
      type: 'project_management_status_callback',
      actor: 'plane-webhook',
      callback: {
        id: 'pm-status-1',
        targetSystem: 'plane',
        projectPackageId: 'pip-idea-roi',
        externalProjectId: 'plane-project-roi',
        status: 'needs_review',
        occurredAt: '2026-05-24T09:00:00.000Z',
      },
    });

    expect(requests).toEqual([
      {
        url: 'http://127.0.0.1:4180/api/workspaces/ws-loop/commands/approved-action-idea-promotion',
        method: 'POST',
        body: {
          actionId: 'action-diff-channel-sales-2026-05-24',
          actor: '销售负责人',
        },
      },
      {
        url: 'http://127.0.0.1:4180/api/workspaces/ws-loop/commands/idea-owner-assignment',
        method: 'POST',
        body: {
          ideaId: 'idea-roi',
          ownerMemberId: 'member-product',
          actor: '销售负责人',
        },
      },
      {
        url: 'http://127.0.0.1:4180/api/workspaces/ws-loop/commands/channel-idea-candidate-review',
        method: 'POST',
        body: {
          channelId: 'channel-sales',
          decision: 'accept',
          actor: '销售负责人',
        },
      },
      {
        url: 'http://127.0.0.1:4180/api/workspaces/ws-loop/commands/validation-experiment-action-queue',
        method: 'POST',
        body: {
          ideaId: 'idea-roi',
          card: {
            dossierId: 'validation-dossier-idea-roi',
            hypothesisId: 'hyp-idea-roi-asm-2',
            id: 'experiment-validation-dossier-idea-roi-1',
            method: '围绕“预算审批阶段推进率”设计小范围试点。',
            status: 'proposed',
            successMetric: '预算审批阶段推进率',
            title: '验证假设：销售能稳定记录审批结果',
          },
          actor: '销售负责人',
        },
      },
      {
        url: 'http://127.0.0.1:4180/api/workspaces/ws-loop/commands/idea-research-complete',
        method: 'POST',
        body: {
          ideaId: 'idea-roi',
          actor: '产品负责人',
        },
      },
      {
        url: 'http://127.0.0.1:4180/api/workspaces/ws-loop/commands/learning-sync',
        method: 'POST',
        body: {
          ideaId: 'idea-roi',
          learningEntryId: 'learning-work-order-1',
          actor: 'knowledge-admin',
        },
      },
      {
        url: 'http://127.0.0.1:4180/api/workspaces/ws-loop/commands/learning-impact',
        method: 'POST',
        body: {
          ideaId: 'idea-roi',
          actor: 'review-admin',
          targetSystem: 'generic',
        },
      },
      {
        url: 'http://127.0.0.1:4180/api/workspaces/ws-loop/commands/knowledge-platform-callback',
        method: 'POST',
        body: {
          actor: 'knowledge-webhook',
          callback: {
            id: 'callback-gap-roi',
            kind: 'knowledgeGapConfirmed',
            channelId: 'channel-sales',
            summary: '知识库确认 ROI 证明仍缺少行业样本。',
            ontologyRefs: ['ontology:roi-proof'],
            sourceRefs: ['idea:idea-roi'],
            occurredAt: '2026-05-23T10:12:00.000Z',
          },
        },
      },
      {
        url: 'http://127.0.0.1:4180/api/workspaces/ws-loop/commands/project-management-status-callback',
        method: 'POST',
        body: {
          actor: 'plane-webhook',
          callback: {
            id: 'pm-status-1',
            targetSystem: 'plane',
            projectPackageId: 'pip-idea-roi',
            externalProjectId: 'plane-project-roi',
            status: 'needs_review',
            occurredAt: '2026-05-24T09:00:00.000Z',
          },
        },
      },
    ]);
  });

  it('runs connector jobs through the backend job endpoint and normalizes the returned snapshot', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-21T12:00:00.000Z');
    const requests: Array<{ url: string; method: string; body?: unknown }> = [];
    const commandApi = createCognitiveOsBackendCommandApi({
      baseUrl: 'http://127.0.0.1:4180',
      workspaceId: 'ws-connectors',
      fetchFn: async (input, init) => {
        requests.push({
          url: String(input),
          method: init?.method ?? 'GET',
          body: init?.body ? JSON.parse(String(init.body)) : undefined,
        });

        return jsonResponse({
          snapshot: {
            ...snapshot,
            handoffStatuses: {
              'idea-roi:generic': 'sent',
            },
          },
          job: {
            id: 'connector-job-1',
            status: 'succeeded',
          },
          receipt: {
            status: 'accepted',
            externalProjectId: 'remote-project-1',
          },
          auditEvent: {
            id: 'audit-connector-job-1',
            action: 'connector.job_succeeded',
            actor: 'backend-connector-worker',
            targetId: 'connector-job-1',
            targetType: 'ProjectManagementConnectorJob',
            summary: '连接器执行成功',
            createdAt: '2026-05-21T12:00:00.000Z',
          },
        });
      },
    });

    const response = await commandApi.runConnectorJob('connector-job-1', {
      actor: 'connector-worker',
    });

    expect(response.snapshot.handoffStatuses['idea-roi:generic']).toBe('sent');
    expect(response.job).toMatchObject({ status: 'succeeded' });
    expect(requests).toEqual([
      {
        url: 'http://127.0.0.1:4180/api/connector-jobs/connector-job-1/run',
        method: 'POST',
        body: {
          workspaceId: 'ws-connectors',
          actor: 'connector-worker',
        },
      },
    ]);
  });

  it('records connector remediation through the backend workspace endpoint', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-21T12:00:00.000Z');
    const requests: Array<{ url: string; method: string; body?: unknown }> = [];
    const commandApi = createCognitiveOsBackendCommandApi({
      baseUrl: 'http://127.0.0.1:4180',
      workspaceId: 'ws-remediation',
      fetchFn: async (input, init) => {
        requests.push({
          url: String(input),
          method: init?.method ?? 'GET',
          body: init?.body ? JSON.parse(String(init.body)) : undefined,
        });

        return jsonResponse({
          snapshot: {
            ...snapshot,
            connectorRemediationRecords: [
              {
                id: 'connector-remediation-1',
                jobId: 'connector-job-1',
                adapterPayloadId: 'handoff-payload-jira',
                targetSystem: 'jira',
                errorClassLabel: '配置错误',
                remediationKind: 'fix_configuration',
                remediationLabel: '修字段映射',
                remediationDetail: '检查字段映射',
                status: 'replayed',
                actor: 'ops-admin',
                reason: '字段映射已修复',
                createdAt: '2026-05-21T12:00:00.000Z',
                updatedAt: '2026-05-21T12:00:00.000Z',
                auditEventIds: ['audit-connector-remediation-replayed'],
              },
            ],
          },
          auditEvents: [
            {
              id: 'audit-connector-remediation-replayed',
              action: 'connector.remediation_replayed',
              actor: 'ops-admin',
              targetId: 'connector-remediation-1',
              targetType: 'connector_remediation',
              summary: '处置后重放 connector job',
              createdAt: '2026-05-21T12:00:00.000Z',
            },
          ],
          job: {
            id: 'connector-job-1',
            status: 'queued',
          },
          record: {
            id: 'connector-remediation-1',
            jobId: 'connector-job-1',
            adapterPayloadId: 'handoff-payload-jira',
            targetSystem: 'jira',
            errorClassLabel: '配置错误',
            remediationKind: 'fix_configuration',
            remediationLabel: '修字段映射',
            remediationDetail: '检查字段映射',
            status: 'replayed',
            actor: 'ops-admin',
            reason: '字段映射已修复',
            createdAt: '2026-05-21T12:00:00.000Z',
            updatedAt: '2026-05-21T12:00:00.000Z',
            auditEventIds: ['audit-connector-remediation-replayed'],
          },
        });
      },
    });

    const response = await commandApi.applyConnectorRemediation('connector-job-1', {
      actor: 'ops-admin',
      mode: 'resolve_and_replay',
      reason: '字段映射已修复',
    });

    expect(response.record).toMatchObject({
      jobId: 'connector-job-1',
      status: 'replayed',
    });
    expect(response.snapshot.connectorRemediationRecords).toHaveLength(1);
    expect(response.job).toMatchObject({ status: 'queued' });
    expect(requests).toEqual([
      {
        url: 'http://127.0.0.1:4180/api/workspaces/ws-remediation/connector-jobs/connector-job-1/remediation',
        method: 'POST',
        body: {
          actor: 'ops-admin',
          mode: 'resolve_and_replay',
          reason: '字段映射已修复',
        },
      },
    ]);
  });

  it('replays workflow outbox items through the backend operations endpoint', async () => {
    const requests: Array<{ url: string; method: string; body?: unknown }> = [];
    const commandApi = createCognitiveOsBackendCommandApi({
      baseUrl: 'http://127.0.0.1:4180',
      workspaceId: 'ws-outbox-replay',
      fetchFn: async (input, init) => {
        requests.push({
          url: String(input),
          method: init?.method ?? 'GET',
          body: init?.body ? JSON.parse(String(init.body)) : undefined,
        });

        return jsonResponse({
          auditEvent: {
            id: 'audit-workflow-outbox-replay-outbox-agenthub-dead',
            action: 'workflow_outbox.item_replayed',
            actor: 'operations-admin',
            targetId: 'outbox-agenthub-dead',
            targetType: 'WorkflowOutboxItem',
            summary: 'Replayed workflow outbox item outbox-agenthub-dead.',
            createdAt: '2026-06-22T12:00:00.000Z',
          },
          item: {
            id: 'outbox-agenthub-dead',
            kind: 'agent_run',
            sourceId: 'agent-run-agenthub-dead',
            sourceType: 'AgentRuntimeRun',
            targetSystem: 'agenthub',
            status: 'queued',
            summary: 'AgentHub execution',
            payload: {},
            idempotencyKey: 'agenthub:dead',
            attempts: 0,
            maxAttempts: 3,
            createdAt: '2026-06-22T09:00:00.000Z',
            updatedAt: '2026-06-22T12:00:00.000Z',
            replayCount: 1,
          },
        });
      },
    });

    const response = await commandApi.retryWorkflowOutboxItem('outbox-agenthub-dead', {
      reason: 'AgentHub credentials repaired',
      triggeredBy: 'operations-admin',
    });

    expect(response.item).toMatchObject({
      id: 'outbox-agenthub-dead',
      status: 'queued',
      replayCount: 1,
    });
    expect(requests).toEqual([
      {
        url: 'http://127.0.0.1:4180/api/workflow-outbox/outbox-agenthub-dead/retry',
        method: 'POST',
        body: {
          workspaceId: 'ws-outbox-replay',
          reason: 'AgentHub credentials repaired',
          triggeredBy: 'operations-admin',
        },
      },
    ]);
  });

  it('invites channel members and resolves invitations through backend command endpoints', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-21T12:00:00.000Z');
    const invitedSnapshot = {
      ...snapshot,
      channelMembers: [
        {
          id: 'member-channel-sales-human-4',
          channelId: 'channel-sales',
          name: '运营负责人',
          kind: 'human' as const,
          role: '运营协同',
          presence: 'offline' as const,
          invitationStatus: 'pending' as const,
        },
        ...snapshot.channelMembers,
      ],
    };
    const acceptedSnapshot = {
      ...invitedSnapshot,
      channelMembers: invitedSnapshot.channelMembers.map((member) =>
        member.id === 'member-channel-sales-human-4'
          ? {
              ...member,
              invitationStatus: 'accepted' as const,
              presence: 'online' as const,
            }
          : member,
      ),
    };
    const requests: Array<{ url: string; method: string; body?: unknown }> = [];
    const commandApi = createCognitiveOsBackendCommandApi({
      baseUrl: 'http://127.0.0.1:4180',
      workspaceId: 'ws-invite',
      fetchFn: async (input, init) => {
        const body = init?.body ? JSON.parse(String(init.body)) : undefined;
        requests.push({
          url: String(input),
          method: init?.method ?? 'GET',
          body,
        });

        if (String(input).endsWith('/decision')) {
          return jsonResponse({
            snapshot: acceptedSnapshot,
            member: acceptedSnapshot.channelMembers[0],
            message: { id: 'message-invitation-accepted' },
            auditEvent: { id: 'audit-invitation-accepted', action: 'channel.member_invitation_accepted' },
          });
        }

        return jsonResponse({
          snapshot: invitedSnapshot,
          member: invitedSnapshot.channelMembers[0],
          message: { id: 'message-member-invited' },
          auditEvent: { id: 'audit-member-invited', action: 'channel.member_invited' },
        });
      },
    });

    const invited = await commandApi.inviteChannelMember('channel-sales', {
      actorId: 'member-sales-owner',
      memberName: '运营负责人',
      role: '运营协同',
    });
    const accepted = await commandApi.decideChannelInvitation('channel-sales', 'member-channel-sales-human-4', {
      actorId: 'member-channel-sales-human-4',
      decision: 'accept',
    });
    await commandApi.updateChannelMemberRole('channel-sales', 'member-channel-sales-human-4', {
      actorId: 'member-sales-owner',
      role: '运营协同负责人',
    });
    await commandApi.updateChannelMemberRole('channel-sales', 'member-ai-expert', {
      actorId: 'member-sales-owner',
      aiMode: '响应',
      role: '行业洞察',
    });
    await commandApi.addChannelAiRole('channel-sales', {
      actorId: 'member-sales-owner',
      aiMode: '主持',
      aiName: '增长策略 Agent',
      role: '增长实验主持',
    });
    await commandApi.removeChannelMember('channel-sales', 'member-channel-sales-human-4', {
      actorId: 'member-sales-owner',
    });

    expect(invited.member).toMatchObject({
      id: 'member-channel-sales-human-4',
      invitationStatus: 'pending',
    });
    expect(invited.snapshot.channelMembers[0]).toMatchObject({
      id: 'member-channel-sales-human-4',
      invitationStatus: 'pending',
    });
    expect(accepted.member).toMatchObject({
      invitationStatus: 'accepted',
    });
    expect(requests).toEqual([
      {
        url: 'http://127.0.0.1:4180/api/workspaces/ws-invite/channels/channel-sales/invitations',
        method: 'POST',
        body: {
          actorId: 'member-sales-owner',
          memberName: '运营负责人',
          role: '运营协同',
        },
      },
      {
        url: 'http://127.0.0.1:4180/api/workspaces/ws-invite/channels/channel-sales/invitations/member-channel-sales-human-4/decision',
        method: 'POST',
        body: {
          actorId: 'member-channel-sales-human-4',
          decision: 'accept',
        },
      },
      {
        url: 'http://127.0.0.1:4180/api/workspaces/ws-invite/channels/channel-sales/members/member-channel-sales-human-4',
        method: 'PATCH',
        body: {
          actorId: 'member-sales-owner',
          role: '运营协同负责人',
        },
      },
      {
        url: 'http://127.0.0.1:4180/api/workspaces/ws-invite/channels/channel-sales/members/member-ai-expert',
        method: 'PATCH',
        body: {
          actorId: 'member-sales-owner',
          aiMode: '响应',
          role: '行业洞察',
        },
      },
      {
        url: 'http://127.0.0.1:4180/api/workspaces/ws-invite/channels/channel-sales/ai-roles',
        method: 'POST',
        body: {
          actorId: 'member-sales-owner',
          aiMode: '主持',
          aiName: '增长策略 Agent',
          role: '增长实验主持',
        },
      },
      {
        url: 'http://127.0.0.1:4180/api/workspaces/ws-invite/channels/channel-sales/members/member-channel-sales-human-4',
        method: 'DELETE',
        body: {
          actorId: 'member-sales-owner',
        },
      },
    ]);
  });

  it('creates channel threads, discussions, pinned items, list items, canvas blocks, and workflow commands through backend command endpoints', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-25T14:00:00.000Z');
    const requests: Array<{ url: string; method: string; body?: unknown }> = [];
    const commandApi = createCognitiveOsBackendCommandApi({
      baseUrl: 'http://127.0.0.1:4180',
      workspaceId: 'ws-channel-suite',
      fetchFn: async (input, init) => {
        const body = init?.body ? JSON.parse(String(init.body)) : undefined;
        requests.push({
          url: String(input),
          method: init?.method ?? 'GET',
          body,
        });

        if (String(input).endsWith('/threads')) {
          return jsonResponse({
            snapshot,
            thread: {
              id: 'thread-message-sales-1',
              channelId: 'channel-sales',
              rootMessageId: 'message-sales-1',
              title: '最近三个中型客户不是卡在价格',
            },
            auditEvent: { id: 'audit-thread-created', action: 'channel.thread_created' },
          });
        }

        if (String(input).endsWith('/threads/thread-message-sales-1/follow')) {
          return jsonResponse({
            snapshot,
            thread: {
              id: 'thread-message-sales-1',
              channelId: 'channel-sales',
              followerIds: ['member-sales-owner'],
              rootMessageId: 'message-sales-1',
            },
            auditEvent: { id: 'audit-thread-followed', action: 'channel.thread_followed' },
          });
        }

        if (String(input).endsWith('/threads/thread-message-sales-1/read')) {
          return jsonResponse({
            snapshot,
            thread: {
              id: 'thread-message-sales-1',
              channelId: 'channel-sales',
              rootMessageId: 'message-sales-1',
              unreadByUserIds: [],
            },
            auditEvent: { id: 'audit-thread-read', action: 'channel.thread_read' },
          });
        }

        if (String(input).endsWith('/discussions')) {
          return jsonResponse({
            snapshot,
            discussion: {
              id: 'discussion-channel-sales-thread-thread-message-sales-1',
              parentChannelId: 'channel-sales',
              sourceRefs: ['thread:thread-message-sales-1'],
              title: '预算委员会 ROI 证明',
              topic: '梳理证据缺口',
            },
            auditEvent: { id: 'audit-discussion-created', action: 'channel.discussion_created' },
          });
        }

        if (String(input).endsWith('/lists/list-channel-sales-experiment_tracker/items/from-message')) {
          return jsonResponse({
            snapshot,
            item: {
              id: 'list-item-list-channel-sales-experiment_tracker-message-message-sales-1',
              channelId: 'channel-sales',
              listId: 'list-channel-sales-experiment_tracker',
              sourceRefs: ['message:message-sales-1'],
              title: '最近三个中型客户不是卡在价格',
            },
            auditEvent: { id: 'audit-channel-list-item-created', action: 'channel_list.item_created' },
          });
        }

        if (String(input).endsWith('/canvases/canvas-channel-sales-idea_validation/blocks/from-discussion')) {
          return jsonResponse({
            snapshot,
            block: {
              id: 'canvas-block-canvas-channel-sales-idea_validation-discussion-discussion-channel-sales-thread-thread-message-sales-1',
              channelId: 'channel-sales',
              canvasId: 'canvas-channel-sales-idea_validation',
              sourceRefs: ['discussion:discussion-channel-sales-thread-thread-message-sales-1'],
              title: '决策：预算委员会 ROI 证明',
            },
            auditEvent: { id: 'audit-channel-canvas-block-created', action: 'channel_canvas.block_created' },
          });
        }

        if (String(input).endsWith('/channels/channel-sales/commands')) {
          return jsonResponse({
            snapshot,
            auditEvents: [{ id: 'audit-channel-workflow-command', action: 'research_playbook_task.action_queued' }],
            effects: [],
            message: {
              id: 'message-channel-sales-member-sales-owner-command',
              channelId: 'channel-sales',
              content: '预算委员会反证',
            },
            outboxItems: [],
          });
        }

        if (String(input).endsWith('/channels/channel-sales/huddle-notes')) {
          return jsonResponse({
            snapshot,
            note: {
              id: 'huddle-note-channel-sales-2026-05-25T14-00-00-000Z-backend',
              actionRecommendations: ['补充 ROI 决策人反对证据，并标注负责人和截止时间。'],
              channelId: 'channel-sales',
              generatedOpportunityIds: [],
              opportunityLeads: [],
              sourceRefs: ['channel:channel-sales', 'message:message-sales-1'],
              status: 'ready',
              summary: 'AI 总结：本次 Huddle 聚焦 ROI 材料口径、预算委员会审批阻塞点和后续证据补齐。',
              title: '客户 ROI 对齐会',
            },
            auditEvent: { id: 'audit-huddle-created', action: 'huddle.notes_created' },
          });
        }

        if (
          String(input).endsWith(
            '/channels/channel-sales/huddle-notes/huddle-note-channel-sales-2026-05-25T14-00-00-000Z-backend/list-items',
          )
        ) {
          return jsonResponse({
            snapshot,
            auditEvent: { id: 'audit-huddle-list-items', action: 'huddle.list_item_generated' },
            items: [
              {
                id: 'list-item-list-channel-sales-experiment_tracker-huddle-note-channel-sales-2026-05-25T14-00-00-000Z-backend-1',
                channelId: 'channel-sales',
                listId: 'list-channel-sales-experiment_tracker',
                sourceRefs: ['channel:channel-sales', 'huddle-note:huddle-note-channel-sales-2026-05-25T14-00-00-000Z-backend'],
                title: '补充 ROI 决策人反对证据，并标注负责人和截止时间。',
              },
            ],
            note: {
              id: 'huddle-note-channel-sales-2026-05-25T14-00-00-000Z-backend',
              actionRecommendations: ['补充 ROI 决策人反对证据，并标注负责人和截止时间。'],
              channelId: 'channel-sales',
              generatedListItemIds: [
                'list-item-list-channel-sales-experiment_tracker-huddle-note-channel-sales-2026-05-25T14-00-00-000Z-backend-1',
              ],
              opportunityLeads: [],
              summary: 'AI 总结：本次 Huddle 聚焦 ROI 材料口径、预算委员会审批阻塞点和后续证据补齐。',
            },
          });
        }

        if (
          String(input).endsWith(
            '/channels/channel-sales/huddle-notes/huddle-note-channel-sales-2026-05-25T14-00-00-000Z-backend/opportunity-drafts',
          )
        ) {
          return jsonResponse({
            snapshot,
            auditEvent: { id: 'audit-huddle-opportunities', action: 'huddle.opportunity_draft_created' },
            note: {
              id: 'huddle-note-channel-sales-2026-05-25T14-00-00-000Z-backend',
              actionRecommendations: ['补充 ROI 决策人反对证据，并标注负责人和截止时间。'],
              channelId: 'channel-sales',
              generatedOpportunityIds: ['opp-huddle-note-channel-sales-2026-05-25T14-00-00-000Z-backend-1'],
              opportunityLeads: ['预算委员会行业案例机会'],
              summary: 'AI 总结：本次 Huddle 聚焦 ROI 材料口径、预算委员会审批阻塞点和后续证据补齐。',
            },
            opportunities: [
              {
                id: 'opp-huddle-note-channel-sales-2026-05-25T14-00-00-000Z-backend-1',
                channelIds: ['channel-sales'],
                evidenceRefs: ['huddle-note:huddle-note-channel-sales-2026-05-25T14-00-00-000Z-backend'],
                title: '预算委员会行业案例机会',
              },
            ],
          });
        }

        if (String(input).endsWith('/channels/channel-sales/messages/message-sales-1/reactions')) {
          return jsonResponse({
            snapshot,
            auditEvent: { id: 'audit-message-reaction', action: 'channel.message_reaction_added' },
            message: {
              id: 'message-sales-1',
              channelId: 'channel-sales',
              reactionSummary: [
                {
                  key: '🎉',
                  label: '庆祝',
                  userIds: ['member-sales-owner'],
                },
              ],
            },
          });
        }

        if (String(input).endsWith('/channels/channel-sales/messages/message-sales-1/user-flags')) {
          return jsonResponse({
            snapshot,
            auditEvent: { id: 'audit-message-saved', action: 'channel.message_saved' },
            message: {
              id: 'message-sales-1',
              channelId: 'channel-sales',
              savedByUserIds: ['member-sales-owner'],
            },
          });
        }

        if (
          String(input).endsWith('/channels/channel-sales/messages/message-sales-1') &&
          init?.method === 'PATCH'
        ) {
          return jsonResponse({
            snapshot,
            auditEvent: { id: 'audit-message-edited', action: 'channel.message_edited' },
            message: {
              id: 'message-sales-1',
              channelId: 'channel-sales',
              content: '更新后的预算委员会证据消息',
              editedById: 'member-sales-owner',
            },
          });
        }

        if (
          String(input).endsWith('/channels/channel-sales/messages/message-sales-1') &&
          init?.method === 'DELETE'
        ) {
          return jsonResponse({
            snapshot,
            auditEvent: { id: 'audit-message-deleted', action: 'channel.message_deleted' },
            deletedMessageId: 'message-sales-1',
          });
        }

        return jsonResponse({
          snapshot,
          pinnedItem: {
            id: 'pin-channel-sales-message-message-sales-1',
            channelId: 'channel-sales',
            sourceRef: 'message:message-sales-1',
            label: '预算委员会阻塞证据',
            kind: 'message',
          },
          auditEvent: { id: 'audit-item-pinned', action: 'channel.item_pinned' },
        });
      },
    });

    const thread = await commandApi.createChannelThread('channel-sales', {
      actorId: 'member-sales-owner',
      rootMessageId: 'message-sales-1',
    });
    const followedThread = await commandApi.toggleChannelThreadFollow('channel-sales', 'thread-message-sales-1', {
      actorId: 'member-sales-owner',
    });
    const readThread = await commandApi.markChannelThreadRead('channel-sales', 'thread-message-sales-1', {
      actorId: 'member-sales-owner',
    });
    const discussion = await commandApi.createChannelDiscussion('channel-sales', {
      actorId: 'member-sales-owner',
      participantIds: ['member-ai-expert'],
      sourceRefs: ['thread:thread-message-sales-1'],
      title: '预算委员会 ROI 证明',
      topic: '梳理证据缺口',
      sensitivity: 'internal',
    });
    const pin = await commandApi.pinChannelItem('channel-sales', {
      actorId: 'member-sales-owner',
      sourceRef: 'message:message-sales-1',
      label: '预算委员会阻塞证据',
      kind: 'message',
    });
    const huddleNote = await commandApi.createChannelHuddleNote('channel-sales', {
      actorId: 'member-sales-owner',
    });
    const huddleListItems = await commandApi.createChannelListItemsFromHuddleNote('channel-sales', huddleNote.note.id, {
      actorId: 'member-sales-owner',
    });
    const huddleOpportunities = await commandApi.createChannelOpportunityDraftsFromHuddleNote(
      'channel-sales',
      huddleNote.note.id,
      {
        actorId: 'member-sales-owner',
      },
    );
    const reaction = await commandApi.toggleChannelMessageReaction('channel-sales', 'message-sales-1', {
      actorId: 'member-sales-owner',
      label: '庆祝',
      reactionKey: '🎉',
    });
    const userFlag = await commandApi.toggleChannelMessageUserFlag('channel-sales', 'message-sales-1', {
      actorId: 'member-sales-owner',
      flag: 'saved',
    });
    const edit = await commandApi.editChannelMessage('channel-sales', 'message-sales-1', {
      actorId: 'member-sales-owner',
      content: '更新后的预算委员会证据消息',
    });
    const deletion = await commandApi.deleteChannelMessage('channel-sales', 'message-sales-1', {
      actorId: 'member-sales-owner',
    });
    const listItem = await commandApi.createChannelListItemFromMessage('channel-sales', 'list-channel-sales-experiment_tracker', {
      actorId: 'member-sales-owner',
      messageId: 'message-sales-1',
    });
    const canvasBlock = await commandApi.createChannelCanvasBlockFromDiscussion(
      'channel-sales',
      'canvas-channel-sales-idea_validation',
      {
        actorId: 'member-sales-owner',
        discussionId: 'discussion-channel-sales-thread-thread-message-sales-1',
      },
    );
    const workflowCommand = await commandApi.executeChannelWorkflowCommand('channel-sales', {
      actorId: 'member-sales-owner',
      commandId: 'research',
      ideaId: 'idea-roi',
      payload: '预算委员会反证',
      replyToMessageId: 'message-sales-1',
    });

    expect(thread.thread).toMatchObject({
      id: 'thread-message-sales-1',
      rootMessageId: 'message-sales-1',
    });
    expect(followedThread.thread).toMatchObject({
      followerIds: ['member-sales-owner'],
      id: 'thread-message-sales-1',
    });
    expect(readThread.thread).toMatchObject({
      id: 'thread-message-sales-1',
      unreadByUserIds: [],
    });
    expect(discussion.discussion).toMatchObject({
      id: 'discussion-channel-sales-thread-thread-message-sales-1',
      title: '预算委员会 ROI 证明',
    });
    expect(pin.pinnedItem).toMatchObject({
      id: 'pin-channel-sales-message-message-sales-1',
      sourceRef: 'message:message-sales-1',
    });
    expect(huddleNote.note).toMatchObject({
      channelId: 'channel-sales',
      sourceRefs: ['channel:channel-sales', 'message:message-sales-1'],
    });
    expect(huddleListItems.items[0]).toMatchObject({
      channelId: 'channel-sales',
      sourceRefs: [
        'channel:channel-sales',
        'huddle-note:huddle-note-channel-sales-2026-05-25T14-00-00-000Z-backend',
      ],
    });
    expect(huddleListItems.note.generatedListItemIds).toEqual([
      huddleListItems.items[0].id,
    ]);
    expect(huddleOpportunities.opportunities[0]).toMatchObject({
      channelIds: ['channel-sales'],
      evidenceRefs: ['huddle-note:huddle-note-channel-sales-2026-05-25T14-00-00-000Z-backend'],
      title: '预算委员会行业案例机会',
    });
    expect(huddleOpportunities.note.generatedOpportunityIds).toEqual([
      huddleOpportunities.opportunities[0].id,
    ]);
    expect(reaction.message).toMatchObject({
      id: 'message-sales-1',
      reactionSummary: [
        {
          key: '🎉',
          label: '庆祝',
          userIds: ['member-sales-owner'],
        },
      ],
    });
    expect(userFlag.message).toMatchObject({
      id: 'message-sales-1',
      savedByUserIds: ['member-sales-owner'],
    });
    expect(edit.message).toMatchObject({
      content: '更新后的预算委员会证据消息',
      editedById: 'member-sales-owner',
      id: 'message-sales-1',
    });
    expect(deletion.deletedMessageId).toBe('message-sales-1');
    expect(listItem.item).toMatchObject({
      id: 'list-item-list-channel-sales-experiment_tracker-message-message-sales-1',
      listId: 'list-channel-sales-experiment_tracker',
      sourceRefs: ['message:message-sales-1'],
    });
    expect(canvasBlock.block).toMatchObject({
      id: 'canvas-block-canvas-channel-sales-idea_validation-discussion-discussion-channel-sales-thread-thread-message-sales-1',
      canvasId: 'canvas-channel-sales-idea_validation',
      sourceRefs: ['discussion:discussion-channel-sales-thread-thread-message-sales-1'],
    });
    expect(workflowCommand.message).toMatchObject({
      channelId: 'channel-sales',
      content: '预算委员会反证',
    });
    expect(requests).toEqual([
      {
        url: 'http://127.0.0.1:4180/api/workspaces/ws-channel-suite/channels/channel-sales/threads',
        method: 'POST',
        body: {
          actorId: 'member-sales-owner',
          rootMessageId: 'message-sales-1',
        },
      },
      {
        url: 'http://127.0.0.1:4180/api/workspaces/ws-channel-suite/channels/channel-sales/threads/thread-message-sales-1/follow',
        method: 'POST',
        body: {
          actorId: 'member-sales-owner',
        },
      },
      {
        url: 'http://127.0.0.1:4180/api/workspaces/ws-channel-suite/channels/channel-sales/threads/thread-message-sales-1/read',
        method: 'POST',
        body: {
          actorId: 'member-sales-owner',
        },
      },
      {
        url: 'http://127.0.0.1:4180/api/workspaces/ws-channel-suite/channels/channel-sales/discussions',
        method: 'POST',
        body: {
          actorId: 'member-sales-owner',
          participantIds: ['member-ai-expert'],
          sourceRefs: ['thread:thread-message-sales-1'],
          title: '预算委员会 ROI 证明',
          topic: '梳理证据缺口',
          sensitivity: 'internal',
        },
      },
      {
        url: 'http://127.0.0.1:4180/api/workspaces/ws-channel-suite/channels/channel-sales/pins',
        method: 'POST',
        body: {
          actorId: 'member-sales-owner',
          sourceRef: 'message:message-sales-1',
          label: '预算委员会阻塞证据',
          kind: 'message',
        },
      },
      {
        url: 'http://127.0.0.1:4180/api/workspaces/ws-channel-suite/channels/channel-sales/huddle-notes',
        method: 'POST',
        body: {
          actorId: 'member-sales-owner',
        },
      },
      {
        url: 'http://127.0.0.1:4180/api/workspaces/ws-channel-suite/channels/channel-sales/huddle-notes/huddle-note-channel-sales-2026-05-25T14-00-00-000Z-backend/list-items',
        method: 'POST',
        body: {
          actorId: 'member-sales-owner',
        },
      },
      {
        url: 'http://127.0.0.1:4180/api/workspaces/ws-channel-suite/channels/channel-sales/huddle-notes/huddle-note-channel-sales-2026-05-25T14-00-00-000Z-backend/opportunity-drafts',
        method: 'POST',
        body: {
          actorId: 'member-sales-owner',
        },
      },
      {
        url: 'http://127.0.0.1:4180/api/workspaces/ws-channel-suite/channels/channel-sales/messages/message-sales-1/reactions',
        method: 'POST',
        body: {
          actorId: 'member-sales-owner',
          label: '庆祝',
          reactionKey: '🎉',
        },
      },
      {
        url: 'http://127.0.0.1:4180/api/workspaces/ws-channel-suite/channels/channel-sales/messages/message-sales-1/user-flags',
        method: 'POST',
        body: {
          actorId: 'member-sales-owner',
          flag: 'saved',
        },
      },
      {
        url: 'http://127.0.0.1:4180/api/workspaces/ws-channel-suite/channels/channel-sales/messages/message-sales-1',
        method: 'PATCH',
        body: {
          actorId: 'member-sales-owner',
          content: '更新后的预算委员会证据消息',
        },
      },
      {
        url: 'http://127.0.0.1:4180/api/workspaces/ws-channel-suite/channels/channel-sales/messages/message-sales-1',
        method: 'DELETE',
        body: {
          actorId: 'member-sales-owner',
        },
      },
      {
        url: 'http://127.0.0.1:4180/api/workspaces/ws-channel-suite/channels/channel-sales/lists/list-channel-sales-experiment_tracker/items/from-message',
        method: 'POST',
        body: {
          actorId: 'member-sales-owner',
          messageId: 'message-sales-1',
        },
      },
      {
        url: 'http://127.0.0.1:4180/api/workspaces/ws-channel-suite/channels/channel-sales/canvases/canvas-channel-sales-idea_validation/blocks/from-discussion',
        method: 'POST',
        body: {
          actorId: 'member-sales-owner',
          discussionId: 'discussion-channel-sales-thread-thread-message-sales-1',
        },
      },
      {
        url: 'http://127.0.0.1:4180/api/workspaces/ws-channel-suite/channels/channel-sales/commands',
        method: 'POST',
        body: {
          actorId: 'member-sales-owner',
          commandId: 'research',
          ideaId: 'idea-roi',
          payload: '预算委员会反证',
          replyToMessageId: 'message-sales-1',
        },
      },
    ]);
  });

  it('updates channel notification preferences through the backend command endpoint', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-06-14T11:00:00.000Z');
    const requests: Array<{ body?: unknown; method: string; url: string }> = [];
    const commandApi = createCognitiveOsBackendCommandApi({
      baseUrl: 'http://127.0.0.1:4180',
      workspaceId: 'ws-channel-notification-client',
      fetchFn: async (input, init) => {
        requests.push({
          body: init?.body ? JSON.parse(String(init.body)) : undefined,
          method: init?.method ?? 'GET',
          url: String(input),
        });

        return jsonResponse({
          auditEvent: {
            action: 'channel.notification_preference_updated',
            id: 'audit-channel-notification-client',
          },
          preference: {
            ...snapshot.userChannelPreferences['channel-sales'],
            channelId: 'channel-sales',
            notificationKeywords: ['ROI', '预算委员会'],
            notificationLevel: 'digest',
          },
          snapshot: {
            ...snapshot,
            userChannelPreferences: {
              ...snapshot.userChannelPreferences,
              'channel-sales': {
                ...snapshot.userChannelPreferences['channel-sales'],
                channelId: 'channel-sales',
                notificationKeywords: ['ROI', '预算委员会'],
                notificationLevel: 'digest',
              },
            },
          },
        });
      },
    });

    const response = await commandApi.updateChannelNotificationPreference('channel-sales', {
      actorId: 'member-sales-owner',
      notificationKeywords: ['ROI', '预算委员会'],
      notificationLevel: 'digest',
    });

    expect(response.preference.notificationKeywords).toEqual(['ROI', '预算委员会']);
    expect(response.preference.notificationLevel).toBe('digest');
    expect(response.snapshot.userChannelPreferences['channel-sales'].notificationKeywords).toEqual(['ROI', '预算委员会']);
    expect(response.snapshot.userChannelPreferences['channel-sales'].notificationLevel).toBe('digest');
    expect(requests).toEqual([
      {
        body: {
          actorId: 'member-sales-owner',
          notificationKeywords: ['ROI', '预算委员会'],
          notificationLevel: 'digest',
        },
        method: 'POST',
        url: 'http://127.0.0.1:4180/api/workspaces/ws-channel-notification-client/channels/channel-sales/notification-preference',
      },
    ]);
  });

  it('propagates backend errors from channel collaboration suite commands', async () => {
    const commandApi = createCognitiveOsBackendCommandApi({
      baseUrl: 'http://127.0.0.1:4180',
      workspaceId: 'ws-channel-suite-error',
      fetchFn: async () => jsonResponse({ error: 'Channel channel-missing was not found.' }, 404),
    });

    await expect(
      commandApi.createChannelThread('channel-missing', {
        actorId: 'member-sales-owner',
        rootMessageId: 'message-sales-1',
      }),
    ).rejects.toThrow('Channel channel-missing was not found.');
  });

  it('posts context and agent proposal contracts through the backend command client', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-06-12T10:00:00.000Z');
    const requests: Array<{ url: string; method: string; body?: unknown }> = [];
    const commandApi = createCognitiveOsBackendCommandApi({
      baseUrl: 'http://127.0.0.1:4180/',
      workspaceId: 'ws-context-agent-client',
      fetchFn: async (input, init) => {
        const url = String(input);
        const body = init?.body ? JSON.parse(String(init.body)) : undefined;
        requests.push({
          url,
          method: init?.method ?? 'GET',
          body,
        });

        if (url.endsWith('/personal-agent-drafts/personal-draft-budget/submissions')) {
          return jsonResponse({
            auditEvent: {
              action: 'personal_agent.submitted',
              actor: 'member-sales-owner',
              createdAt: '2026-06-12T10:05:00.000Z',
              id: 'audit-personal-agent-submitted',
              summary: '个人智能体草稿已提交到 Agent 管理系统。',
              targetId: 'personal-agent-submission-personal-draft-budget',
              targetType: 'PersonalAgentWorkflowDraftSubmission',
            },
            receipt: {
              draftId: 'personal-draft-budget',
              externalSystem: 'agent-management',
              id: 'personal-agent-submission-personal-draft-budget',
              receiptId: 'personal-agent-submission-personal-draft-budget',
              status: 'submitted_to_agent_management',
            },
            snapshot,
          });
        }

        if (url.endsWith('/personal-agent-drafts')) {
          return jsonResponse({
            auditEvent: {
              action: 'personal_agent.draft_created',
              actor: 'member-sales-owner',
              createdAt: '2026-06-12T10:04:00.000Z',
              id: 'audit-personal-agent-draft',
              summary: '个人智能体草稿已保存。',
              targetId: 'personal-draft-budget',
              targetType: 'PersonalAgentWorkflowDraft',
            },
            draft: {
              actorId: 'member-sales-owner',
              channelId: 'channel-sales',
              contextScope: {
                channelId: 'channel-sales',
                permissionScope: ['channel:channel-sales'],
                sourceRefs: ['channel:channel-sales'],
              },
              createdAt: '2026-06-12T10:04:00.000Z',
              externalSubmissionStatus: 'draft',
              id: 'personal-draft-budget',
              nodes: [],
              sourceRefs: ['channel:channel-sales'],
              status: 'draft',
              title: '预算 ROI 草稿',
              trigger: '预算审批阻塞',
              updatedAt: '2026-06-12T10:04:00.000Z',
            },
            snapshot,
            validationErrors: [],
          });
        }

        const targetId = url.split('/').pop() ?? 'local-record';
        return jsonResponse({
          auditEvent: {
            action: url.includes('/recommendations')
              ? 'agent.recommended'
              : url.includes('/feedback')
                ? 'agent.output.evaluated'
                : url.includes('/snapshots')
                  ? 'context_snapshot.created'
                  : 'context_signal.received',
            actor: 'member-sales-owner',
            createdAt: '2026-06-12T10:00:00.000Z',
            id: `audit-${targetId}`,
            summary: 'SignalHub 本地契约记录。',
            targetId,
            targetType: 'SignalHubLocalProjection',
          },
          record: {
            id: targetId,
            sourceRefs: ['channel:channel-sales'],
          },
          receipt: {
            id: `receipt-${targetId}`,
            localRecordId: targetId,
            status: 'stored',
          },
          snapshot,
        });
      },
    });

    await commandApi.submitContextSignal({
      actorId: 'member-sales-owner',
      channelId: 'channel-sales',
      idempotencyKey: 'context-signal-budget',
      severity: 'critical',
      sourceRefs: ['channel:channel-sales', 'message:message-sales-1'],
      summary: '预算审批阻塞信号',
      title: '预算 ROI 信号',
    });
    await commandApi.createContextSnapshot({
      actorId: 'member-sales-owner',
      channelId: 'channel-sales',
      contextRefs: ['context-topic:budget'],
      idempotencyKey: 'context-snapshot-budget',
      sourceRefs: ['channel:channel-sales'],
      summary: '预算审批上下文快照',
      title: '预算上下文',
    });
    await commandApi.submitAgentFeedback('agent-market-analyst', {
      actorId: 'member-sales-owner',
      critique: '上下文证据不足',
      idempotencyKey: 'agent-feedback-budget',
      outputId: 'agent-output-budget',
      rating: 'incomplete',
      sourceRefs: ['agent-output:agent-output-budget'],
    });
    await commandApi.submitAgentRecommendation('agent-market-analyst', {
      actorId: 'member-sales-owner',
      confidence: 0.82,
      idempotencyKey: 'agent-recommendation-budget',
      reason: '预算审批场景高频复用',
      sourceRefs: ['channel:channel-sales'],
      targetScope: {
        channelIds: ['channel-sales'],
        topicContext: ['预算审批'],
      },
    });
    await commandApi.savePersonalAgentDraft({
      actorId: 'member-sales-owner',
      channelId: 'channel-sales',
      contextScope: {
        channelId: 'channel-sales',
        permissionScope: ['channel:channel-sales'],
        sourceRefs: ['channel:channel-sales'],
      },
      idempotencyKey: 'personal-agent-draft-budget',
      nodes: [],
      title: '预算 ROI 草稿',
      trigger: '预算审批阻塞',
    });
    const submission = await commandApi.submitPersonalAgentDraft('personal-draft-budget', {
      actorId: 'member-sales-owner',
      idempotencyKey: 'personal-agent-submit-budget',
      note: '提交前已人工确认。',
    });

    expect(submission.receipt.status).toBe('submitted_to_agent_management');
    expect(submission.receipt.externalSystem).toBe('agent-management');
    expect(requests.map((request) => ({ url: request.url, method: request.method }))).toEqual([
      {
        url: 'http://127.0.0.1:4180/api/workspaces/ws-context-agent-client/context/signals',
        method: 'POST',
      },
      {
        url: 'http://127.0.0.1:4180/api/workspaces/ws-context-agent-client/context/snapshots',
        method: 'POST',
      },
      {
        url: 'http://127.0.0.1:4180/api/workspaces/ws-context-agent-client/agents/agent-market-analyst/feedback',
        method: 'POST',
      },
      {
        url: 'http://127.0.0.1:4180/api/workspaces/ws-context-agent-client/agents/agent-market-analyst/recommendations',
        method: 'POST',
      },
      {
        url: 'http://127.0.0.1:4180/api/workspaces/ws-context-agent-client/personal-agent-drafts',
        method: 'POST',
      },
      {
        url: 'http://127.0.0.1:4180/api/workspaces/ws-context-agent-client/personal-agent-drafts/personal-draft-budget/submissions',
        method: 'POST',
      },
    ]);
    expect(requests[5].body).toMatchObject({
      actorId: 'member-sales-owner',
      idempotencyKey: 'personal-agent-submit-budget',
      note: '提交前已人工确认。',
    });
  });

  it('runs shared Workflow Builder links through the backend command client', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-06-13T14:00:00.000Z');
    const workflowRun = {
      actorId: 'member-sales-owner',
      channelId: 'channel-sales',
      draftId: 'workflow-draft-channel-sales-daily-link',
      id: 'workflow-run-link-daily-1',
      retryAvailable: false,
      retryCount: 0,
      sourceRefs: [
        'channel:channel-sales',
        'channel-workflow-link:workflow-draft-channel-sales-daily-link',
        'channel-workflow-link-click:workflow-link-click-001',
      ],
      startedAt: '2026-06-13T14:05:00.000Z',
      status: 'complete',
      stepResults: [{ completedAt: '2026-06-13T14:05:00.000Z', status: 'complete', step: '向频道发送消息' }],
      title: '每日洞察发布',
      trigger: '从链接启动',
    };
    const requests: Array<{ url: string; method: string; body?: unknown }> = [];
    const commandApi = createCognitiveOsBackendCommandApi({
      baseUrl: 'http://127.0.0.1:4180/',
      workspaceId: 'ws-workflow-link-client',
      fetchFn: async (input, init) => {
        requests.push({
          url: String(input),
          method: init?.method ?? 'GET',
          body: init?.body ? JSON.parse(String(init.body)) : undefined,
        });

        return jsonResponse({
          auditEvent: {
            action: 'channel_workflow.event_batch_recorded',
            actor: '销售负责人',
            createdAt: '2026-06-13T14:05:00.000Z',
            id: 'audit-channel-workflow-link-click',
            summary: 'Workflow link run recorded.',
            targetId: 'channel-workflow-event:ws-workflow-link-client:link',
            targetType: 'ChannelWorkflowEvent',
          },
          createdMessages: [],
          externalReceipts: [],
          run: workflowRun,
          snapshot: {
            ...snapshot,
            channelWorkflowRuns: [workflowRun],
          },
        });
      },
    });

    const response = await commandApi.runChannelWorkflowLink('channel-sales', 'workflow-draft-channel-sales-daily-link', {
      actorId: 'member-sales-owner',
      clickId: 'workflow-link-click-001',
      inputVariables: {
        'link.surface': 'channel_message',
      },
      sourceRefs: ['channel-message:message-workflow-share'],
    });

    expect(response.run.id).toBe('workflow-run-link-daily-1');
    expect(response.snapshot.channelWorkflowRuns[0]?.id).toBe('workflow-run-link-daily-1');
    expect(requests).toEqual([
      {
        url: 'http://127.0.0.1:4180/api/workspaces/ws-workflow-link-client/channels/channel-sales/workflow-links/workflow-draft-channel-sales-daily-link/runs',
        method: 'POST',
        body: {
          actorId: 'member-sales-owner',
          clickId: 'workflow-link-click-001',
          inputVariables: {
            'link.surface': 'channel_message',
          },
          sourceRefs: ['channel-message:message-workflow-share'],
        },
      },
    ]);
  });

  it('exposes workflow Agent evaluation replay state through the backend command client', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-06-11T10:00:00.000Z');
    const workflowRun = {
      actorId: 'member-sales-owner',
      channelId: 'channel-sales',
      draftId: 'workflow-draft-agent-evaluation',
      id: 'workflow-run-agent-evaluation-1',
      retryAvailable: false,
      retryCount: 0,
      sourceRefs: ['channel:channel-sales'],
      startedAt: '2026-06-11T10:06:00.000Z',
      status: 'in_progress',
      stepResults: [{ completedAt: '2026-06-11T10:10:00.000Z', status: 'complete', step: '收集 Agent 评价' }],
      title: 'Agent 评价',
      trigger: '从链接启动',
    };
    const requests: Array<{ url: string; method: string; body?: unknown }> = [];
    const commandApi = createCognitiveOsBackendCommandApi({
      baseUrl: 'http://127.0.0.1:4180',
      workspaceId: 'ws-workflow-agent-evaluation-client',
      fetchFn: async (input, init) => {
        requests.push({
          url: String(input),
          method: init?.method ?? 'GET',
          body: init?.body ? JSON.parse(String(init.body)) : undefined,
        });

        return jsonResponse({
          auditEvent: {
            action: 'channel_workflow.agent_evaluation_collected',
            actor: '销售负责人',
            createdAt: '2026-06-11T10:10:00.000Z',
            id: 'audit-channel-workflow-agent-evaluation',
            summary: '评价 Agent 输出。',
            targetId: 'workflow-run-agent-evaluation-1',
            targetType: 'ChannelWorkflowRun',
          },
          externalReceipts: [
            {
              attempts: 0,
              createdAt: '2026-06-11T10:10:00.000Z',
              id: 'workflow-agent-management-proposal-1',
              idempotencyKey: 'channel-workflow-agent-management-proposal:workflow-run-agent-evaluation-1',
              kind: 'external_action',
              maxAttempts: 3,
              payload: {
                agentRunId: 'agent-run-workflow-1',
                proposalTarget: 'agent_management',
                workflowRunId: 'workflow-run-agent-evaluation-1',
              },
              sourceId: 'workflow-run-agent-evaluation-1',
              sourceType: 'ChannelWorkflowRun',
              status: 'queued',
              summary: 'Workflow Agent 评价与改进建议等待 agent-management 回执。',
              targetSystem: 'agent-management',
              updatedAt: '2026-06-11T10:10:00.000Z',
            },
          ],
          idempotentReplay: true,
          snapshot: {
            ...snapshot,
            channelWorkflowRuns: [workflowRun],
          },
          workflowRun,
        });
      },
    });

    const response = await commandApi.collectChannelWorkflowAgentEvaluation(
      'channel-sales',
      'workflow-run-agent-evaluation-1',
      {
        actorId: 'member-sales-owner',
        agentRunId: 'agent-run-workflow-1',
        rating: 'useful',
        recommendation: 'recommend_to_channel',
      },
    );

    expect(response.idempotentReplay).toBe(true);
    expect(response.externalReceipts?.[0].targetSystem).toBe('agent-management');
    expect(response.workflowRun.id).toBe(workflowRun.id);
    expect(response.workflowRun.status).toBe('in_progress');
    expect(response.snapshot.schemaVersion).toBe(COGNITIVE_OS_SNAPSHOT_VERSION);
    expect(requests).toEqual([
      {
        url: 'http://127.0.0.1:4180/api/workspaces/ws-workflow-agent-evaluation-client/channels/channel-sales/workflow-runs/workflow-run-agent-evaluation-1/agent-evaluations',
        method: 'POST',
        body: {
          actorId: 'member-sales-owner',
          agentRunId: 'agent-run-workflow-1',
          rating: 'useful',
          recommendation: 'recommend_to_channel',
        },
      },
    ]);
  });

  it('records generic workflow external receipts through the backend command client', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-06-11T10:00:00.000Z');
    const workflowRun = {
      actorId: 'member-sales-owner',
      channelId: 'channel-sales',
      completedAt: '2026-06-11T10:12:00.000Z',
      draftId: 'workflow-draft-external-receipt',
      id: 'workflow-run-external-receipt-1',
      retryAvailable: false,
      retryCount: 0,
      sourceRefs: ['channel:channel-sales'],
      startedAt: '2026-06-11T10:06:00.000Z',
      status: 'complete',
      stepResults: [{ completedAt: '2026-06-11T10:12:00.000Z', status: 'complete', step: '提交 OntoCore 动作意图' }],
      title: '外部动作回执',
      trigger: '从链接启动',
    };
    const requests: Array<{ url: string; method: string; body?: unknown }> = [];
    const commandApi = createCognitiveOsBackendCommandApi({
      baseUrl: 'http://127.0.0.1:4180',
      workspaceId: 'ws-workflow-external-receipt-client',
      fetchFn: async (input, init) => {
        requests.push({
          url: String(input),
          method: init?.method ?? 'GET',
          body: init?.body ? JSON.parse(String(init.body)) : undefined,
        });

        return jsonResponse({
          auditEvent: {
            action: 'channel_workflow.external_receipt_received',
            actor: 'ontocore-service',
            createdAt: '2026-06-11T10:12:00.000Z',
            id: 'audit-channel-workflow-external-receipt',
            summary: 'OntoCore 回执已记录。',
            targetId: workflowRun.id,
            targetType: 'ChannelWorkflowRun',
          },
          outboxItem: {
            attempts: 1,
            completedAt: '2026-06-11T10:12:00.000Z',
            createdAt: '2026-06-11T10:09:00.000Z',
            id: 'workflow-external-receipt-1',
            idempotencyKey: 'route:ontocore:market-analysis',
            kind: 'external_action',
            maxAttempts: 3,
            payload: {
              externalReceipt: {
                externalRecordId: 'ontocore-action-intent-789',
                receivedAt: '2026-06-11T10:12:00.000Z',
                status: 'accepted',
              },
            },
            sourceId: workflowRun.id,
            sourceType: 'ChannelWorkflowRun',
            status: 'succeeded',
            summary: 'Workflow Agent 外部动作意图等待 ontocore 回执。',
            targetSystem: 'ontocore',
            updatedAt: '2026-06-11T10:12:00.000Z',
          },
          snapshot: {
            ...snapshot,
            channelWorkflowRuns: [workflowRun],
          },
          workflowRun,
        });
      },
    });

    const response = await commandApi.recordChannelWorkflowExternalReceipt(
      'channel-sales',
      workflowRun.id,
      'workflow-external-receipt-1',
      {
        actorId: 'ontocore-service',
        externalRecordId: 'ontocore-action-intent-789',
        resultSummary: 'OntoCore 已接收动作意图。',
        status: 'accepted',
      },
    );

    expect(response.outboxItem.targetSystem).toBe('ontocore');
    expect(response.workflowRun.status).toBe('complete');
    expect(response.snapshot.schemaVersion).toBe(COGNITIVE_OS_SNAPSHOT_VERSION);
    expect(requests).toEqual([
      {
        url: 'http://127.0.0.1:4180/api/workspaces/ws-workflow-external-receipt-client/channels/channel-sales/workflow-runs/workflow-run-external-receipt-1/external-receipts/workflow-external-receipt-1',
        method: 'POST',
        body: {
          actorId: 'ontocore-service',
          externalRecordId: 'ontocore-action-intent-789',
          resultSummary: 'OntoCore 已接收动作意图。',
          status: 'accepted',
        },
      },
    ]);
  });

  it('exposes workflow agent-management receipt replay state through the backend command client', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-06-11T10:00:00.000Z');
    const workflowRun = {
      actorId: 'member-sales-owner',
      channelId: 'channel-sales',
      completedAt: '2026-06-11T10:12:00.000Z',
      draftId: 'workflow-draft-agent-management-receipt',
      id: 'workflow-run-agent-management-receipt-1',
      retryAvailable: false,
      retryCount: 0,
      sourceRefs: ['channel:channel-sales'],
      startedAt: '2026-06-11T10:06:00.000Z',
      status: 'complete',
      stepResults: [{ completedAt: '2026-06-11T10:10:00.000Z', status: 'complete', step: '收集 Agent 评价' }],
      title: 'Agent 评价回执',
      trigger: '从链接启动',
    };
    const requests: Array<{ url: string; method: string; body?: unknown }> = [];
    const commandApi = createCognitiveOsBackendCommandApi({
      baseUrl: 'http://127.0.0.1:4180',
      workspaceId: 'ws-workflow-agent-receipt-client',
      fetchFn: async (input, init) => {
        requests.push({
          url: String(input),
          method: init?.method ?? 'GET',
          body: init?.body ? JSON.parse(String(init.body)) : undefined,
        });

        return jsonResponse({
          auditEvent: {
            action: 'channel_workflow.agent_management_receipt_received',
            actor: 'agent-management-service',
            createdAt: '2026-06-11T10:12:00.000Z',
            id: 'audit-channel-workflow-agent-management-receipt',
            summary: 'agent-management 回执已重放。',
            targetId: workflowRun.id,
            targetType: 'ChannelWorkflowRun',
          },
          idempotentReplay: true,
          outboxItem: {
            attempts: 1,
            completedAt: '2026-06-11T10:12:00.000Z',
            createdAt: '2026-06-11T10:10:00.000Z',
            id: 'workflow-agent-management-proposal-1',
            idempotencyKey: 'channel-workflow-agent-management-proposal:workflow-run-agent-management-receipt-1',
            kind: 'external_action',
            maxAttempts: 3,
            payload: {
              agentManagementReceipt: {
                receivedAt: '2026-06-11T10:12:00.000Z',
                status: 'accepted',
              },
            },
            sourceId: workflowRun.id,
            sourceType: 'ChannelWorkflowRun',
            status: 'succeeded',
            summary: 'Workflow Agent 评价与改进建议等待 agent-management 回执。',
            targetSystem: 'agent-management',
            updatedAt: '2026-06-11T10:12:00.000Z',
          },
          snapshot: {
            ...snapshot,
            channelWorkflowRuns: [workflowRun],
          },
          workflowRun,
        });
      },
    });

    const response = await commandApi.recordChannelWorkflowAgentManagementReceipt(
      'channel-sales',
      workflowRun.id,
      'workflow-agent-management-proposal-1',
      {
        actorId: 'agent-management-service',
        externalProposalId: 'agent-proposal-789',
        resultSummary: 'Agent 管理系统已接收频道推荐。',
        status: 'accepted',
      },
    );

    expect(response.idempotentReplay).toBe(true);
    expect(response.workflowRun.id).toBe(workflowRun.id);
    expect(response.workflowRun.status).toBe('complete');
    expect(response.snapshot.schemaVersion).toBe(COGNITIVE_OS_SNAPSHOT_VERSION);
    expect(requests).toEqual([
      {
        url: 'http://127.0.0.1:4180/api/workspaces/ws-workflow-agent-receipt-client/channels/channel-sales/workflow-runs/workflow-run-agent-management-receipt-1/agent-management-receipts/workflow-agent-management-proposal-1',
        method: 'POST',
        body: {
          actorId: 'agent-management-service',
          externalProposalId: 'agent-proposal-789',
          resultSummary: 'Agent 管理系统已接收频道推荐。',
          status: 'accepted',
        },
      },
    ]);
  });

  it('decides governance approval requests through the backend command boundary', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-21T12:00:00.000Z');
    const requests: Array<{ url: string; method: string; body?: unknown }> = [];
    const commandApi = createCognitiveOsBackendCommandApi({
      baseUrl: 'http://127.0.0.1:4180',
      workspaceId: 'ws-approval',
      fetchFn: async (input, init) => {
        requests.push({
          url: String(input),
          method: init?.method ?? 'GET',
          body: init?.body ? JSON.parse(String(init.body)) : undefined,
        });

        return jsonResponse({
          snapshot,
          outboxItem: {
            id: 'outbox-human_approval-governance-channel_member_invite-channel-sales-channel-sales',
            kind: 'human_approval',
            status: 'succeeded',
            payload: {
              approvalDecision: 'approved',
              reviewedBy: '销售负责人',
            },
          },
          auditEvents: [{ id: 'audit-governance-approved', action: 'governance.approval_approved' }],
        });
      },
    });

    const response = await commandApi.decideGovernanceApproval(
      'outbox-human_approval-governance-channel_member_invite-channel-sales-channel-sales',
      {
        actorId: 'member-sales-owner',
        decision: 'approve',
      },
    );

    expect(response.outboxItem).toMatchObject({
      status: 'succeeded',
      payload: {
        approvalDecision: 'approved',
      },
    });
    expect(response.snapshot.channels.length).toBe(snapshot.channels.length);
    expect(requests).toEqual([
      {
        url: 'http://127.0.0.1:4180/api/workspaces/ws-approval/governance-approvals/outbox-human_approval-governance-channel_member_invite-channel-sales-channel-sales/decision',
        method: 'POST',
        body: {
          actorId: 'member-sales-owner',
          decision: 'approve',
        },
      },
    ]);
  });

  it('passes AgentHub human-input decisions through the backend command API', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-21T12:00:00.000Z');
    const requests: Array<{ url: string; method: string; body?: unknown }> = [];
    const commandApi = createCognitiveOsBackendCommandApi({
      baseUrl: 'http://127.0.0.1:4180',
      workspaceId: 'ws-agenthub-hitl',
      fetchFn: async (input, init) => {
        requests.push({
          url: String(input),
          method: init?.method ?? 'GET',
          body: init?.body ? JSON.parse(String(init.body)) : undefined,
        });

        return jsonResponse({
          snapshot,
          receipt: {
            id: 'resource-batch-agenthub-hitl-exec-agenthub-hitl',
            status: 'succeeded',
          },
        });
      },
    });

    const response = await commandApi.submitAgentHubHumanInput('exec-agenthub-hitl', {
      actorId: 'member-sales-owner',
      comment: '已确认，可以继续。',
      decision: 'approve',
    });

    expect(response.receipt).toMatchObject({
      id: 'resource-batch-agenthub-hitl-exec-agenthub-hitl',
      status: 'succeeded',
    });
    expect(response.snapshot.channels.length).toBe(snapshot.channels.length);
    expect(requests).toEqual([
      {
        url: 'http://127.0.0.1:4180/api/workspaces/ws-agenthub-hitl/agenthub/executions/exec-agenthub-hitl/human-input',
        method: 'POST',
        body: {
          actorId: 'member-sales-owner',
          comment: '已确认，可以继续。',
          decision: 'approve',
        },
      },
    ]);
  });

  it('triggers AgentHub executions from selected messages through the backend command API', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-21T12:00:00.000Z');
    const selectedMessage = snapshot.channelMessages.find((message) => message.id === 'message-sales-1')!;
    const requests: Array<{ url: string; method: string; body?: unknown }> = [];
    const commandApi = createCognitiveOsBackendCommandApi({
      baseUrl: 'http://127.0.0.1:4180',
      workspaceId: 'ws-agenthub-shortcut',
      fetchFn: async (input, init) => {
        requests.push({
          url: String(input),
          method: init?.method ?? 'GET',
          body: init?.body ? JSON.parse(String(init.body)) : undefined,
        });

        return jsonResponse({
          agentHubTrigger: {
            executionId: 'exec-agenthub-message-shortcut',
            mode: 'agenthub',
          },
          message: selectedMessage,
          snapshot,
        });
      },
    });

    const response = await commandApi.triggerAgentHubMessageShortcut('channel-sales', 'message-sales-1', {
      actorId: 'member-sales-owner',
      prompt: '请基于这条消息给出预算委员会证据补强建议。',
    });

    expect(response.agentHubTrigger).toMatchObject({
      executionId: 'exec-agenthub-message-shortcut',
      mode: 'agenthub',
    });
    expect(response.message.id).toBe('message-sales-1');
    expect(response.snapshot.channels.length).toBe(snapshot.channels.length);
    expect(requests).toEqual([
      {
        url: 'http://127.0.0.1:4180/api/workspaces/ws-agenthub-shortcut/channels/channel-sales/messages/message-sales-1/agenthub-executions',
        method: 'POST',
        body: {
          actorId: 'member-sales-owner',
          prompt: '请基于这条消息给出预算委员会证据补强建议。',
        },
      },
    ]);
  });

  it('runs backend worker cycles through the backend worker endpoint', async () => {
    const requests: Array<{ url: string; method: string; body?: unknown }> = [];
    const commandApi = createCognitiveOsBackendCommandApi({
      baseUrl: 'http://127.0.0.1:4180',
      workspaceId: 'ws-workers',
      fetchFn: async (input, init) => {
        requests.push({
          url: String(input),
          method: init?.method ?? 'GET',
          body: init?.body ? JSON.parse(String(init.body)) : undefined,
        });

        return jsonResponse({
          id: 'backend-worker-cycle-2026-05-21T12-00-00-000Z',
          triggeredBy: 'worker-console',
          startedAt: '2026-05-21T12:00:00.000Z',
          completedAt: '2026-05-21T12:00:00.000Z',
          workspaceCount: 1,
          outboxProcessedCount: 2,
          connectorProcessedCount: 1,
          connectorSucceededCount: 1,
          connectorFailedCount: 0,
          workspaceResults: [
            {
              workspaceId: 'ws-workers',
              outboxProcessedCount: 2,
              connectorProcessedCount: 1,
              connectorSucceededCount: 1,
              connectorFailedCount: 0,
            },
          ],
        });
      },
    });

    const response = await commandApi.runBackendWorkerCycle({
      triggeredBy: 'worker-console',
      workspaceIds: ['ws-workers'],
    });

    expect(response).toMatchObject({
      id: 'backend-worker-cycle-2026-05-21T12-00-00-000Z',
      outboxProcessedCount: 2,
      connectorProcessedCount: 1,
    });
    expect(requests).toEqual([
      {
        url: 'http://127.0.0.1:4180/api/backend-worker/run-cycle',
        method: 'POST',
        body: {
          triggeredBy: 'worker-console',
          workspaceIds: ['ws-workers'],
        },
      },
    ]);
  });

  it('loads channel-scoped resources through resource-specific backend endpoints', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-21T12:00:00.000Z');
    const requests: Array<{ url: string; method: string; body?: unknown }> = [];
    const resourceApi = createCognitiveOsBackendResourceApi({
      baseUrl: 'http://127.0.0.1:4180',
      workspaceId: 'ws-resources',
      fetchFn: async (input, init) => {
        const requestBody = typeof init?.body === 'string' ? JSON.parse(init.body) : undefined;
        requests.push({
          url: String(input),
          method: init?.method ?? 'GET',
          ...(requestBody ? { body: requestBody } : {}),
        });

        if (String(input).endsWith('/channels')) {
          return jsonResponse(snapshot.channels);
        }
        if (String(input).endsWith('/channels/channel-sales/ideas')) {
          return jsonResponse(snapshot.ideas.filter((idea) => idea.sourceChannelId === 'channel-sales'));
        }
        if (String(input).endsWith('/channels/channel-sales/project-packages')) {
          return jsonResponse([{ packageId: 'pip-idea-roi', ideaId: 'idea-roi' }]);
        }
        if (String(input).endsWith('/channels/channel-sales/messages') && init?.method === 'POST') {
          return jsonResponse({
            auditEvent: {
              action: 'channel.message_sent',
              id: 'audit-message-resource-api',
            },
            message: {
              authorId: 'member-sales-owner',
              content: '把这条讨论写入频道资源边界。',
              id: 'message-resource-api-posted',
              kind: 'shared_post',
              sharedPost: {
                title: '预算审批场景案例',
                url: 'https://example.com/budget-case',
              },
            },
            snapshot,
          });
        }
        if (String(input).endsWith('/channels/channel-sales/daily-diffs') && init?.method === 'GET') {
          return jsonResponse(snapshot.cognitiveDiffs.filter((diff) => diff.channelId === 'channel-sales'));
        }
        if (String(input).endsWith('/channels/channel-sales/daily-diffs') && init?.method === 'POST') {
          return jsonResponse({
            auditEvent: {
              action: 'cognitive_diff.created',
              id: 'audit-daily-diff-resource-api',
            },
            diff: {
              channelId: 'channel-sales',
              id: 'diff-channel-sales-2026-05-21',
              title: '频道判断更新',
            },
            snapshot,
          });
        }
        if (
          String(input).endsWith(
            '/channels/channel-sales/read-receipts/events?since=2026-06-14T09%3A45%3A00.000Z&limit=20',
          )
        ) {
          return jsonResponse({
            events: [
              {
                id: 'read-receipt:audit-sales-read',
                actorId: 'member-sales-owner',
                actorName: '销售负责人',
                auditEventId: 'audit-sales-read',
                channelId: 'channel-sales',
                readAt: '2026-06-14T10:00:00.000Z',
                sourceRefs: ['channel:channel-sales', 'channel-thread:thread-sales', 'channel-member:member-sales-owner'],
                threadId: 'thread-sales',
              },
            ],
          });
        }
        if (String(input).endsWith('/worker-operations')) {
          return jsonResponse({
            backendWorkerCycles: [],
            connectorJobs: [],
            workflowOutboxItems: [],
            workflowOutboxWorkerRuns: [],
            agentRuntimeRuns: [
              {
                id: 'agent-run-resource-api',
                taskKind: 'daily_summary',
                actor: 'AI 讨论主持',
                status: 'succeeded',
                startedAt: '2026-05-21T12:00:00.000Z',
                completedAt: '2026-05-21T12:00:00.000Z',
                channelId: 'channel-sales',
                inputRefs: ['channel:channel-sales'],
                outputRefs: ['message-agent-summary'],
                riskLevel: 'L1',
                approvalStatus: 'not_required',
              },
            ],
            backendResourceMutationReceipts: [],
          });
        }
        if (String(input).endsWith('/operations/innovation')) {
          return jsonResponse({
            failureSignals: [
              {
                affectedObjectLabel: 'ROI 证明机会',
                id: 'knowledge-interaction-failed',
                label: 'knowledge platform · failed',
                ownerRole: '知识库联络人',
                reason: '知识平台本体冲突回调处理失败',
                retryable: true,
                severity: 'critical',
                source: 'knowledge_platform',
              },
            ],
            summary: {
              agentTraces: {
                approvalRequired: 0,
                highRisk: 0,
                total: 1,
              },
              knowledgeInteractions: {
                failed: 1,
                pending: 0,
                synced: 0,
                total: 1,
              },
              opportunities: {
                archivedOrDismissed: 0,
                inProject: 0,
                readyForProject: 0,
                reviewing: 1,
                total: 1,
              },
              signals: {
                highHeat: 1,
                pendingHumanReview: 1,
                restricted: 1,
                total: 3,
              },
            },
          });
        }

        return jsonResponse([]);
      },
    });

    const channels = await resourceApi.listChannels();
    const ideas = await resourceApi.listIdeas('channel-sales');
    const projectPackages = await resourceApi.listProjectPackages('channel-sales');
    const postedMessage = await resourceApi.createChannelMessage('channel-sales', {
      actorId: 'member-sales-owner',
      content: '把这条讨论写入频道资源边界。',
      replyToMessageId: 'message-sales-1',
      sharedPost: {
        title: '预算审批场景案例',
        url: 'https://example.com/budget-case',
      },
    });
    const cognitiveDiffs = await resourceApi.listCognitiveDiffs('channel-sales');
    const createdDiff = await resourceApi.createDailyCognitiveDiff('channel-sales', {
      actorId: 'member-sales-owner',
    });
    const readReceiptEvents = await resourceApi.listChannelThreadReadReceiptEvents('channel-sales', {
      limit: 20,
      since: '2026-06-14T09:45:00.000Z',
    });
    const workerOperations = await resourceApi.listWorkerOperations();
    const innovationOperations = await resourceApi.listInnovationOperations();

    expect(channels.map((channel) => channel.id)).toContain('channel-sales');
    expect(ideas.every((idea) => idea.sourceChannelId === 'channel-sales')).toBe(true);
    expect(projectPackages).toEqual([expect.objectContaining({ packageId: 'pip-idea-roi' })]);
    expect(postedMessage.message).toMatchObject({
      authorId: 'member-sales-owner',
      content: '把这条讨论写入频道资源边界。',
      kind: 'shared_post',
      sharedPost: {
        title: '预算审批场景案例',
      },
    });
    expect(cognitiveDiffs.every((diff) => diff.channelId === 'channel-sales')).toBe(true);
    expect(createdDiff.diff).toMatchObject({
      channelId: 'channel-sales',
      id: 'diff-channel-sales-2026-05-21',
    });
    expect(readReceiptEvents).toEqual([
      expect.objectContaining({
        actorId: 'member-sales-owner',
        auditEventId: 'audit-sales-read',
        channelId: 'channel-sales',
        threadId: 'thread-sales',
      }),
    ]);
    expect(workerOperations).toEqual({
      backendWorkerCycles: [],
      connectorJobs: [],
      workflowOutboxItems: [],
      workflowOutboxWorkerRuns: [],
      agentRuntimeRuns: [
        expect.objectContaining({
          id: 'agent-run-resource-api',
          status: 'succeeded',
        }),
      ],
      backendResourceMutationReceipts: [],
    });
    expect(innovationOperations).toMatchObject({
      failureSignals: [
        expect.objectContaining({
          id: 'knowledge-interaction-failed',
          ownerRole: '知识库联络人',
        }),
      ],
      summary: {
        signals: expect.objectContaining({
          total: 3,
        }),
      },
    });
    expect(requests).toEqual([
      {
        url: 'http://127.0.0.1:4180/api/workspaces/ws-resources/channels',
        method: 'GET',
      },
      {
        url: 'http://127.0.0.1:4180/api/workspaces/ws-resources/channels/channel-sales/ideas',
        method: 'GET',
      },
      {
        url: 'http://127.0.0.1:4180/api/workspaces/ws-resources/channels/channel-sales/project-packages',
        method: 'GET',
      },
      {
        url: 'http://127.0.0.1:4180/api/workspaces/ws-resources/channels/channel-sales/messages',
        method: 'POST',
        body: {
          actorId: 'member-sales-owner',
          content: '把这条讨论写入频道资源边界。',
          replyToMessageId: 'message-sales-1',
          sharedPost: {
            title: '预算审批场景案例',
            url: 'https://example.com/budget-case',
          },
        },
      },
      {
        url: 'http://127.0.0.1:4180/api/workspaces/ws-resources/channels/channel-sales/daily-diffs',
        method: 'GET',
      },
      {
        url: 'http://127.0.0.1:4180/api/workspaces/ws-resources/channels/channel-sales/daily-diffs',
        method: 'POST',
        body: {
          actorId: 'member-sales-owner',
        },
      },
      {
        url: 'http://127.0.0.1:4180/api/workspaces/ws-resources/channels/channel-sales/read-receipts/events?since=2026-06-14T09%3A45%3A00.000Z&limit=20',
        method: 'GET',
      },
      {
        url: 'http://127.0.0.1:4180/api/workspaces/ws-resources/worker-operations',
        method: 'GET',
      },
      {
        url: 'http://127.0.0.1:4180/api/workspaces/ws-resources/operations/innovation',
        method: 'GET',
      },
    ]);
  });

  it('reads and writes normalized backend resources through the generic resource API', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-21T12:00:00.000Z');
    const requests: Array<{ url: string; method: string; body?: unknown }> = [];
    const resourceApi = createCognitiveOsBackendResourceApi({
      baseUrl: 'http://127.0.0.1:4180/',
      workspaceId: 'ws-generic-resources',
      fetchFn: async (input, init) => {
        const body = init?.body ? JSON.parse(String(init.body)) : undefined;
        requests.push({
          url: String(input),
          method: init?.method ?? 'GET',
          body,
        });

        const url = String(input);

        if (url.endsWith('/resources/channels/channel-sales')) {
          return jsonResponse({
            resource: {
              ...snapshot.channels.find((channel) => channel.id === 'channel-sales'),
              summary: body.summary,
            },
          });
        }
        if (url.endsWith('/resources/connector_jobs')) {
          return jsonResponse({
            resource: body,
          });
        }
        if (url.endsWith('/resource-mutations/run-batch')) {
          return jsonResponse({
            receipt: {
              id: body.id,
              idempotencyKey: body.idempotencyKey,
              operation: body.operation,
              status: 'succeeded',
              startedAt: body.startedAt,
              completedAt: body.startedAt,
              succeededCount: body.steps.length,
              failedCount: 0,
              skippedCount: 0,
              steps: body.steps.map((step: { id: string }) => ({
                completedAt: body.startedAt,
                id: step.id,
                status: 'succeeded',
              })),
            },
            idempotentReplay: true,
          });
        }
        if (url.endsWith('/agent-model-routes/discussion/dry-run')) {
          return jsonResponse({
            checkedAt: '2026-05-21T12:12:00.000Z',
            credentialRef: 'secret://llm/openai-api-key',
            missingFields: ['resolvedSecret'],
            model: 'gpt-5.4-mini',
            providerId: 'openai',
            status: 'not_configured',
            workload: 'discussion',
          });
        }
        if (url.endsWith('/resources/channel_members')) {
          return jsonResponse(snapshot.channelMembers);
        }
        if (url.endsWith('/resources/channel_members/member-product') && init?.method === 'DELETE') {
          return jsonResponse({
            resource: snapshot.channelMembers.find((member) => member.id === 'member-product'),
          });
        }
        if (url.endsWith('/resources/channel_members/member-product')) {
          return jsonResponse(snapshot.channelMembers.find((member) => member.id === 'member-product'));
        }
        if (url.endsWith('/channels/channel-sales/members')) {
          return jsonResponse(snapshot.channelMembers.filter((member) => member.channelId === 'channel-sales'));
        }
        if (url.endsWith('/channels/channel-sales')) {
          return jsonResponse(snapshot.channels.find((channel) => channel.id === 'channel-sales'));
        }

        return jsonResponse([]);
      },
    });

    const channel = await resourceApi.getChannel('channel-sales');
    const members = await resourceApi.listChannelMembers('channel-sales');
    const allMembers = await resourceApi.listResources('channel_members');
    const member = await resourceApi.getResource('channel_members', 'member-product');
    const deletedMember = await resourceApi.deleteResource('channel_members', 'member-product');
    const patchedChannel = await resourceApi.patchResource('channels', 'channel-sales', {
      summary: '资源 API 更新后的频道摘要。',
    });
    const connectorJob = await resourceApi.upsertResource('connector_jobs', {
      id: 'job-api-client',
      requestId: 'request-api-client',
      adapterPayloadId: 'payload-api-client',
      targetSystem: 'generic',
      status: 'queued',
      attempt: 0,
      maxAttempts: 3,
      idempotencyKey: 'api-client-job',
      queuedAt: '2026-05-21T12:10:00.000Z',
      updatedAt: '2026-05-21T12:10:00.000Z',
      retryable: false,
    });
    const receipt = await resourceApi.runResourceMutationBatch({
      id: 'resource-batch-api-client',
      idempotencyKey: 'resource-batch:api-client',
      operation: 'API client batch',
      startedAt: '2026-05-21T12:11:00.000Z',
      steps: [
        {
          id: 'patch-channel',
          operation: 'patch',
          tableName: 'channels',
          resourceId: 'channel-sales',
          patch: {
            summary: '批次 API 更新频道摘要。',
          },
        },
      ],
    });
    const agentModelDryRun = await resourceApi.dryRunAgentModelRoute({
      actor: 'platform-admin',
      workload: 'discussion',
    });

    expect(channel).toMatchObject({ id: 'channel-sales' });
    expect(members.every((item) => item.channelId === 'channel-sales')).toBe(true);
    expect(allMembers.map((item) => item.id)).toContain('member-product');
    expect(member).toMatchObject({ id: 'member-product' });
    expect(deletedMember).toMatchObject({ id: 'member-product' });
    expect(patchedChannel).toMatchObject({
      id: 'channel-sales',
      summary: '资源 API 更新后的频道摘要。',
    });
    expect(connectorJob).toMatchObject({
      id: 'job-api-client',
      status: 'queued',
    });
    expect(receipt).toMatchObject({
      id: 'resource-batch-api-client',
      status: 'succeeded',
      succeededCount: 1,
      idempotentReplay: true,
    });
    expect(agentModelDryRun).toMatchObject({
      providerId: 'openai',
      status: 'not_configured',
      workload: 'discussion',
    });
    expect(requests).toEqual([
      {
        url: 'http://127.0.0.1:4180/api/workspaces/ws-generic-resources/channels/channel-sales',
        method: 'GET',
      },
      {
        url: 'http://127.0.0.1:4180/api/workspaces/ws-generic-resources/channels/channel-sales/members',
        method: 'GET',
      },
      {
        url: 'http://127.0.0.1:4180/api/workspaces/ws-generic-resources/resources/channel_members',
        method: 'GET',
      },
      {
        url: 'http://127.0.0.1:4180/api/workspaces/ws-generic-resources/resources/channel_members/member-product',
        method: 'GET',
      },
      {
        url: 'http://127.0.0.1:4180/api/workspaces/ws-generic-resources/resources/channel_members/member-product',
        method: 'DELETE',
      },
      {
        url: 'http://127.0.0.1:4180/api/workspaces/ws-generic-resources/resources/channels/channel-sales',
        method: 'PATCH',
        body: {
          summary: '资源 API 更新后的频道摘要。',
        },
      },
      {
        url: 'http://127.0.0.1:4180/api/workspaces/ws-generic-resources/resources/connector_jobs',
        method: 'POST',
        body: {
          id: 'job-api-client',
          requestId: 'request-api-client',
          adapterPayloadId: 'payload-api-client',
          targetSystem: 'generic',
          status: 'queued',
          attempt: 0,
          maxAttempts: 3,
          idempotencyKey: 'api-client-job',
          queuedAt: '2026-05-21T12:10:00.000Z',
          updatedAt: '2026-05-21T12:10:00.000Z',
          retryable: false,
        },
      },
      {
        url: 'http://127.0.0.1:4180/api/workspaces/ws-generic-resources/resource-mutations/run-batch',
        method: 'POST',
        body: {
          id: 'resource-batch-api-client',
          idempotencyKey: 'resource-batch:api-client',
          operation: 'API client batch',
          startedAt: '2026-05-21T12:11:00.000Z',
          steps: [
            {
              id: 'patch-channel',
              operation: 'patch',
              tableName: 'channels',
              resourceId: 'channel-sales',
              patch: {
                summary: '批次 API 更新频道摘要。',
              },
            },
          ],
        },
      },
      {
        url: 'http://127.0.0.1:4180/api/workspaces/ws-generic-resources/agent-model-routes/discussion/dry-run',
        method: 'POST',
        body: {
          actor: 'platform-admin',
          workload: 'discussion',
        },
      },
    ]);
  });

  it('loads all ideas and validates Plane/Jira connector configuration through backend admin endpoints', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-21T12:00:00.000Z');
    const requests: Array<{ url: string; method: string; body?: unknown }> = [];
    const resourceApi = createCognitiveOsBackendResourceApi({
      baseUrl: 'http://127.0.0.1:4180',
      workspaceId: 'ws-admin',
      fetchFn: async (input, init) => {
        requests.push({
          url: String(input),
          method: init?.method ?? 'GET',
          body: init?.body ? JSON.parse(String(init.body)) : undefined,
        });

        if (String(input).endsWith('/resources/ideas')) {
          return jsonResponse(snapshot.ideas);
        }
        if (String(input).endsWith('/connectors/plane/validate')) {
          return jsonResponse({
            targetSystem: 'plane',
            status: 'ready',
            checkedAt: '2026-05-21T12:10:00.000Z',
            validationUrl: 'https://api.plane.so/api/v1/workspaces/acme/projects/',
            missingFields: [],
          });
        }
        if (String(input).endsWith('/connectors/jira/validate')) {
          return jsonResponse({
            targetSystem: 'jira',
            deploymentKind: 'cloud',
            status: 'ready',
            checkedAt: '2026-05-21T12:20:00.000Z',
            validationUrl:
              'https://acme.atlassian.net/rest/api/3/issue/createmeta?projectKeys=COPS&expand=projects.issuetypes.fields',
            missingFields: [],
            repairActions: [],
          });
        }

        return jsonResponse([]);
      },
    });

    const ideas = await resourceApi.listAllIdeas();
    const validation = await resourceApi.validatePlaneConnector({
      apiKey: 'plane-token',
      baseUrl: 'https://api.plane.so',
      workspaceSlug: 'acme',
    });
    const jiraValidation = await resourceApi.validateJiraConnector({
      apiTokenRef: 'secret://jira/api-token',
      authMode: 'api_token',
      baseUrlRef: 'secret://jira/base-url',
      deploymentKind: 'cloud',
      emailRef: 'secret://jira/email',
      projectKeyRef: 'secret://jira/project-key',
    });

    expect(ideas.map((idea) => idea.id)).toContain('idea-roi');
    expect(validation).toMatchObject({
      targetSystem: 'plane',
      status: 'ready',
      checkedAt: '2026-05-21T12:10:00.000Z',
    });
    expect(jiraValidation).toMatchObject({
      targetSystem: 'jira',
      deploymentKind: 'cloud',
      status: 'ready',
      checkedAt: '2026-05-21T12:20:00.000Z',
    });
    expect(requests).toEqual([
      {
        url: 'http://127.0.0.1:4180/api/workspaces/ws-admin/resources/ideas',
        method: 'GET',
      },
      {
        url: 'http://127.0.0.1:4180/api/connectors/plane/validate',
        method: 'POST',
        body: {
          apiKey: 'plane-token',
          baseUrl: 'https://api.plane.so',
          workspaceSlug: 'acme',
        },
      },
      {
        url: 'http://127.0.0.1:4180/api/connectors/jira/validate',
        method: 'POST',
        body: {
          apiTokenRef: 'secret://jira/api-token',
          authMode: 'api_token',
          baseUrlRef: 'secret://jira/base-url',
          deploymentKind: 'cloud',
          emailRef: 'secret://jira/email',
          projectKeyRef: 'secret://jira/project-key',
        },
      },
    ]);
  });

  it('loads runtime health, readiness, API contract, external scanner resources, and post-launch review bundles', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-21T12:00:00.000Z');
    const requests: Array<{ url: string; method: string }> = [];
    const resourceApi = createCognitiveOsBackendResourceApi({
      baseUrl: 'http://127.0.0.1:4180/',
      workspaceId: 'ws-runtime',
      fetchFn: async (input, init) => {
        requests.push({
          url: String(input),
          method: init?.method ?? 'GET',
        });

        const url = String(input);

        if (url.endsWith('/api/health')) {
          return jsonResponse({ ok: true, service: 'cognitive-os-backend' });
        }
        if (url.endsWith('/api/readiness')) {
          return jsonResponse({
            ok: true,
            service: 'cognitive-os-backend',
            checks: [
              { name: 'workspace_store', status: 'ready' },
              { name: 'jira_project_management_connector', status: 'configured' },
            ],
          });
        }
        if (url.endsWith('/api/contracts/cognitive-os')) {
          return jsonResponse({
            schemaVersion: 'cognitive-os.api-contract.v1',
            generatedAt: '2026-05-21T12:10:00.000Z',
            capabilityContracts: [],
            endpointGroups: [{ group: 'external-scanner', endpoints: [] }],
          });
        }
        if (url.endsWith('/resources/external_information_sources')) {
          return jsonResponse(snapshot.externalInformationSources);
        }
        if (url.endsWith('/resources/external_scanner_jobs')) {
          return jsonResponse(snapshot.externalScannerJobs);
        }
        if (url.endsWith('/resources/external_information_scan_runs')) {
          return jsonResponse(snapshot.externalInformationScanRuns);
        }
        if (url.endsWith('/resources/agent_runtime_runs')) {
          return jsonResponse([
            {
              id: 'agent-run-api-contract',
              taskKind: 'daily_summary',
              actor: 'AI 讨论主持',
              status: 'succeeded',
              startedAt: '2026-05-21T12:00:00.000Z',
              completedAt: '2026-05-21T12:00:00.000Z',
              channelId: 'channel-sales',
              inputRefs: ['channel:channel-sales'],
              outputRefs: ['message-agent-summary'],
              riskLevel: 'L1',
              approvalStatus: 'not_required',
            },
          ]);
        }
        if (url.endsWith('/post-launch-reviews/idea-roi?targetSystem=plane')) {
          return jsonResponse({
            projectPackage: { packageId: 'pip-idea-roi', ideaId: 'idea-roi' },
            analysis: { modelId: 'analysis-pip-idea-roi' },
            reviewSession: { id: 'review-pip-idea-roi' },
            knowledgeIntakePackage: { packageId: 'knowledge-review-pip-idea-roi' },
            learningEntries: [],
          });
        }

        return jsonResponse([]);
      },
    });

    const health = await resourceApi.getHealth();
    const readiness = await resourceApi.getReadiness();
    const contract = await resourceApi.getApiContract();
    const sources = await resourceApi.listExternalInformationSources();
    const jobs = await resourceApi.listExternalScannerJobs();
    const runs = await resourceApi.listExternalInformationScanRuns();
    const agentRuns = await resourceApi.listAgentRuntimeRuns();
    const reviewBundle = await resourceApi.loadPostLaunchReview('idea-roi', 'plane');

    expect(health).toEqual({ ok: true, service: 'cognitive-os-backend' });
    expect(readiness.checks).toEqual(
      expect.arrayContaining([expect.objectContaining({ name: 'jira_project_management_connector', status: 'configured' })]),
    );
    expect(contract.endpointGroups.map((group) => group.group)).toContain('external-scanner');
    expect(sources).toHaveLength(snapshot.externalInformationSources.length);
    expect(jobs).toHaveLength(snapshot.externalScannerJobs.length);
    expect(runs).toHaveLength(snapshot.externalInformationScanRuns.length);
    expect(agentRuns[0]).toMatchObject({
      id: 'agent-run-api-contract',
      taskKind: 'daily_summary',
    });
    expect(reviewBundle.projectPackage).toMatchObject({ packageId: 'pip-idea-roi' });
    expect(requests).toEqual([
      { url: 'http://127.0.0.1:4180/api/health', method: 'GET' },
      { url: 'http://127.0.0.1:4180/api/readiness', method: 'GET' },
      { url: 'http://127.0.0.1:4180/api/contracts/cognitive-os', method: 'GET' },
      {
        url: 'http://127.0.0.1:4180/api/workspaces/ws-runtime/resources/external_information_sources',
        method: 'GET',
      },
      {
        url: 'http://127.0.0.1:4180/api/workspaces/ws-runtime/resources/external_scanner_jobs',
        method: 'GET',
      },
      {
        url: 'http://127.0.0.1:4180/api/workspaces/ws-runtime/resources/external_information_scan_runs',
        method: 'GET',
      },
      {
        url: 'http://127.0.0.1:4180/api/workspaces/ws-runtime/resources/agent_runtime_runs',
        method: 'GET',
      },
      {
        url: 'http://127.0.0.1:4180/api/workspaces/ws-runtime/post-launch-reviews/idea-roi?targetSystem=plane',
        method: 'GET',
      },
    ]);
  });

  it('queries the knowledge integration gateway through the resource api facade', async () => {
    const requests: Array<{ url: string; method: string; body?: unknown }> = [];
    const resourceApi = createCognitiveOsBackendResourceApi({
      baseUrl: 'http://127.0.0.1:4180/',
      workspaceId: 'ws-knowledge-query',
      fetchFn: async (input, init) => {
        requests.push({
          body: init?.body ? JSON.parse(String(init.body)) : undefined,
          method: init?.method ?? 'GET',
          url: String(input),
        });

        return jsonResponse({
          auditEvent: {
            id: 'audit-knowledge-query-channel-sales',
            action: 'knowledge.query_requested',
            actor: 'user-sales-member',
            targetId: 'knowledge-query:channel-sales',
            targetType: 'KnowledgeInteractionRecord',
            summary: '查询知识平台',
            createdAt: '2026-05-23T11:08:00.000Z',
          },
          interactionRecord: {
            id: 'knowledge-query-channel-sales-2026-05-23T11-08-00-000Z',
            direction: 'cognitive_os_to_knowledge',
            status: 'synced',
            summary: 'Knowledge integration query',
            channelId: 'channel-sales',
            knowledgeBaseRef: 'external-knowledge-integration',
            ontologyRefs: [],
            sourceRefs: ['channel:channel-sales'],
            createdAt: '2026-05-23T11:08:00.000Z',
            updatedAt: '2026-05-23T11:08:00.000Z',
          },
          query: {
            actorId: 'user-sales-member',
            channelId: 'channel-sales',
            maxItems: 8,
            mode: 'both',
            query: 'CRM Revamp 上次复盘有哪些数据迁移风险？',
          },
          result: {
            answer: {
              citations: ['knowledge:item:crm-risk'],
              text: '历史风险集中在字段口径漂移。',
            },
          },
        });
      },
    });

    const response = await resourceApi.queryKnowledgeIntegration({
      actorId: 'user-sales-member',
      channelId: 'channel-sales',
      maxItems: 8,
      mode: 'both',
      query: 'CRM Revamp 上次复盘有哪些数据迁移风险？',
    });

    expect(response.result.answer?.citations).toEqual(['knowledge:item:crm-risk']);
    expect(response.auditEvent.action).toBe('knowledge.query_requested');
    expect(response.interactionRecord).toMatchObject({
      id: 'knowledge-query-channel-sales-2026-05-23T11-08-00-000Z',
      status: 'synced',
    });
    expect(requests).toEqual([
      {
        body: {
          actorId: 'user-sales-member',
          channelId: 'channel-sales',
          maxItems: 8,
          mode: 'both',
          query: 'CRM Revamp 上次复盘有哪些数据迁移风险？',
        },
        method: 'POST',
        url: 'http://127.0.0.1:4180/api/workspaces/ws-knowledge-query/knowledge-integration/query',
      },
    ]);
  });

  it('resolves ontocore refs through the resource api facade', async () => {
    const requests: Array<{ url: string; method: string; body?: unknown }> = [];
    const resourceApi = createCognitiveOsBackendResourceApi({
      baseUrl: 'http://127.0.0.1:4180/',
      workspaceId: 'ws-ontocore',
      fetchFn: async (input, init) => {
        requests.push({
          body: init?.body ? JSON.parse(String(init.body)) : undefined,
          method: init?.method ?? 'GET',
          url: String(input),
        });

        return jsonResponse({
          items: [
            {
              rid: 'ri.ontology.main.object.account-42',
              objectTypeRid: 'ri.ontology.main.object-type.account',
              ontologyRid: 'ri.ontology.main.ontology.core',
              primaryKey: 'account-42',
              displayName: 'Acme 大客户',
              summary: '战略客户，年度合同 200 万。',
              keyProps: [{ label: '区域', value: '华东' }],
              url: 'https://ontocore.example.com/objects/account-42',
              asOf: '2026-07-05T00:00:00.000Z',
              markings: ['pii'],
            },
          ],
          notFound: [],
          configured: true,
        });
      },
    });

    const result = await resourceApi.resolveOntoCoreRefs(['ri.ontology.main.object.account-42']);

    expect(result.configured).toBe(true);
    expect(result.items[0]).toMatchObject({
      rid: 'ri.ontology.main.object.account-42',
      displayName: 'Acme 大客户',
    });
    expect(requests).toEqual([
      {
        body: { rids: ['ri.ontology.main.object.account-42'] },
        method: 'POST',
        url: 'http://127.0.0.1:4180/api/workspaces/ws-ontocore/ontocore/resolve',
      },
    ]);
  });

  it('surfaces ontocore degraded (unconfigured) results through the resource api facade', async () => {
    const resourceApi = createCognitiveOsBackendResourceApi({
      baseUrl: 'http://127.0.0.1:4180/',
      workspaceId: 'ws-ontocore',
      fetchFn: async () =>
        jsonResponse({
          items: [],
          notFound: ['ri.ontology.main.object.account-42'],
          configured: false,
        }),
    });

    const result = await resourceApi.resolveOntoCoreRefs(['ri.ontology.main.object.account-42']);

    expect(result.configured).toBe(false);
    expect(result.items).toEqual([]);
    expect(result.notFound).toEqual(['ri.ontology.main.object.account-42']);
  });

  it('queries SignalHub search answers through the resource api facade', async () => {
    const requests: Array<{ url: string; method: string; body?: unknown }> = [];
    const resourceApi = createCognitiveOsBackendResourceApi({
      baseUrl: 'http://127.0.0.1:4180/',
      workspaceId: 'ws-search-answer',
      fetchFn: async (input, init) => {
        requests.push({
          body: init?.body ? JSON.parse(String(init.body)) : undefined,
          method: init?.method ?? 'GET',
          url: String(input),
        });

        return jsonResponse({
          answer: {
            citations: [],
            grounding: {
              confidence: 'low',
              confidenceLabel: '低置信度',
              evidenceCount: 0,
              permissionBoundary: '仅基于可见记录',
              rankingReasons: [],
              selectionPolicy: 'visible-search-results',
              unresolvedGaps: [],
            },
            sourceCoverage: {
              byKind: [],
              channelNames: [],
              permissionScope: [],
              sourceRefs: [],
              total: 0,
            },
            summary: '没有找到与 renewal risk 相关的可见记录。',
            trace: {
              candidateCount: 0,
              citationQuality: {
                citationsWithMatchReasons: 0,
                citationsWithPermissionScope: 0,
                omittedCandidateCount: 0,
                selectedCount: 0,
              },
              filteredCandidateCount: 0,
              filteredPermissionScope: [],
              omittedCandidateSourceRefs: [],
              permissionTraceAvailable: true,
              query: 'renewal risk',
              selectedCitationSourceRefs: [],
              selectionPolicy: 'visible-search-results',
              visibleCandidateCount: 0,
              visiblePermissionScope: ['channel:channel-sales'],
            },
          },
          auditEventDraft: {
            id: 'audit-search-answer-renewal-risk-20260525203500000',
            action: 'search.answer_generated',
            actor: 'user-sales-member',
            createdAt: '2026-05-25T20:35:00.000Z',
            summary: 'user-sales-member 生成搜索回答：renewal risk',
            targetId: 'search-answer:renewal-risk',
            targetType: 'SignalHubSearchAnswer',
          },
          effectiveVisibleChannelIds: ['channel-sales'],
          query: 'renewal risk',
          requestedVisibleChannelIds: ['channel-sales'],
          results: [],
          selectedChannelId: 'channel-sales',
        });
      },
    });

    const response = await resourceApi.querySignalHubSearchAnswer({
      actorId: 'user-sales-member',
      maxResults: 8,
      query: 'renewal risk',
      selectedChannelId: 'channel-sales',
      visibleChannelIds: ['channel-sales'],
    });

    expect(response.answer.trace.visiblePermissionScope).toEqual(['channel:channel-sales']);
    expect(response.auditEventDraft.action).toBe('search.answer_generated');
    expect(response.effectiveVisibleChannelIds).toEqual(['channel-sales']);
    expect(requests).toEqual([
      {
        body: {
          actorId: 'user-sales-member',
          maxResults: 8,
          query: 'renewal risk',
          selectedChannelId: 'channel-sales',
          visibleChannelIds: ['channel-sales'],
        },
        method: 'POST',
        url: 'http://127.0.0.1:4180/api/workspaces/ws-search-answer/search/answer',
      },
    ]);
  });

  it('mints channel admin approval tokens through the backend identity endpoint', async () => {
    const requests: Array<{ url: string; method: string; body?: unknown }> = [];
    const resourceApi = createCognitiveOsBackendResourceApi({
      baseUrl: 'http://127.0.0.1:4180/',
      workspaceId: 'ws-approval',
      fetchFn: async (input, init) => {
        requests.push({
          url: String(input),
          method: init?.method ?? 'GET',
          body: init?.body ? JSON.parse(String(init.body)) : undefined,
        });

        return jsonResponse({
          token: 'approval:ws-approval:channel-sales:member-sales-owner:project_approve:issued:expires',
          workspaceId: 'ws-approval',
          channelId: 'channel-sales',
          actorId: 'member-sales-owner',
          operation: 'project_approve',
          issuedAt: '2026-05-22T08:00:00.000Z',
          expiresAt: '2026-05-22T08:30:00.000Z',
        });
      },
    });

    const token = await resourceApi.mintAdminApprovalToken({
      channelId: 'channel-sales',
      operation: 'project_approve',
      ttlMinutes: 30,
      userId: 'member-sales-owner',
    });

    expect(token).toMatchObject({
      token: expect.stringContaining('approval:ws-approval'),
      actorId: 'member-sales-owner',
      operation: 'project_approve',
    });
    expect(requests).toEqual([
      {
        url: 'http://127.0.0.1:4180/api/workspaces/ws-approval/approvals/admin-token',
        method: 'POST',
        body: {
          channelId: 'channel-sales',
          operation: 'project_approve',
          ttlMinutes: 30,
          userId: 'member-sales-owner',
        },
      },
    ]);
  });
});
