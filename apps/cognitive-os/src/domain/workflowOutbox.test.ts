import { describe, expect, it } from 'vitest';
import { createInitialCognitiveOsSnapshot } from './mockApi';
import {
  buildChannelKnowledgePacket,
  buildChannelSummarySnapshot,
  buildChannelWorkspace,
  buildProductionPipeline,
  buildProductionWorkOrders,
  buildProjectInitiationPackage,
} from './selectors';
import {
  createActionApprovalOutboxItem,
  createAgentRunOutboxItem,
  createGovernanceApprovalOutboxItem,
  createKnowledgeSyncOutboxItem,
  createProjectHandoffOutboxItem,
  checkWorkflowOutboxIdempotency,
  enqueueWorkflowOutboxItems,
  isWorkflowOutboxItemRetryable,
  runWorkflowOutboxWorkerBatch,
  summarizeWorkflowOutboxItems,
  transitionWorkflowOutboxItem,
} from './workflowOutbox';
import type { ActionItem } from './types';

describe('workflow outbox', () => {
  it('creates a knowledge sync outbox item with a stable idempotency key', () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-21T00:00:00.000Z');
    const channel = snapshot.channels.find((item) => item.id === 'channel-sales') ?? snapshot.channels[0];
    const workspace = buildChannelWorkspace(
      channel,
      snapshot.channelMembers,
      snapshot.channelMessages,
      snapshot.topics,
      snapshot.cognitiveDiffs,
      snapshot.actions,
    );
    const summary = buildChannelSummarySnapshot(
      workspace,
      snapshot.ideas,
      snapshot.knowledgeCandidates,
      '2026-05-21T00:00:00.000Z',
    );
    const packet = buildChannelKnowledgePacket(
      workspace,
      summary,
      snapshot.ideas,
      snapshot.knowledgeCandidates,
      '2026-05-21T00:00:00.000Z',
    );

    const item = createKnowledgeSyncOutboxItem(packet, '2026-05-21T08:00:00.000Z');

    expect(item).toMatchObject({
      id: 'outbox-knowledge_sync-ckp-channel-sales-2026-05-21',
      kind: 'knowledge_sync',
      sourceId: packet.id,
      sourceType: 'ChannelKnowledgePacket',
      status: 'queued',
      targetSystem: 'external-knowledge-base',
      idempotencyKey: `knowledge_sync:${packet.id}`,
      attempts: 0,
    });
    expect(item.payload).toMatchObject({
      packetId: packet.id,
      sourceChannelId: 'channel-sales',
      blockCount: packet.blocks.length,
    });
  });

  it('deduplicates queued outbox items by idempotency key while preserving newer payloads', () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-21T00:00:00.000Z');
    const idea = snapshot.ideas.find((item) => item.id === 'idea-roi') ?? snapshot.ideas[0];
    const projectPackage = {
      ...buildProjectInitiationPackage(idea),
      status: 'approved' as const,
    };
    const first = createProjectHandoffOutboxItem(projectPackage, 'generic', '2026-05-21T08:00:00.000Z');
    const retry = createProjectHandoffOutboxItem(projectPackage, 'generic', '2026-05-21T08:05:00.000Z');

    const queued = enqueueWorkflowOutboxItems([first], [retry]);

    expect(queued).toHaveLength(1);
    expect(queued[0].idempotencyKey).toBe(`project_handoff:${projectPackage.packageId}:generic`);
    expect(queued[0].createdAt).toBe('2026-05-21T08:00:00.000Z');
    expect(queued[0].updatedAt).toBe('2026-05-21T08:05:00.000Z');
  });

  it('transitions outbox items through running, succeeded, and failed states', () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-21T00:00:00.000Z');
    const idea = snapshot.ideas.find((item) => item.id === 'idea-roi') ?? snapshot.ideas[0];
    const pipeline = buildProductionPipeline({
      ...buildProjectInitiationPackage(idea),
      status: 'approved',
    });
    const workOrder = buildProductionWorkOrders(pipeline).find((item) => item.status === 'awaiting_human')
      ?? buildProductionWorkOrders(pipeline)[0];
    const queued = createAgentRunOutboxItem(workOrder, '2026-05-21T08:00:00.000Z');
    const running = transitionWorkflowOutboxItem(queued, 'start', '2026-05-21T08:01:00.000Z');
    const failed = transitionWorkflowOutboxItem(running, 'fail', '2026-05-21T08:02:00.000Z', '模型执行超时');
    const retrying = transitionWorkflowOutboxItem(failed, 'retry', '2026-05-21T08:03:00.000Z');
    const succeeded = transitionWorkflowOutboxItem(retrying, 'succeed', '2026-05-21T08:04:00.000Z');

    expect(running.status).toBe('running');
    expect(failed).toMatchObject({
      status: 'failed',
      attempts: 1,
      lastErrorMessage: '模型执行超时',
    });
    expect(retrying).toMatchObject({
      status: 'queued',
      attempts: 1,
      lastErrorMessage: undefined,
    });
    expect(succeeded).toMatchObject({
      status: 'succeeded',
      completedAt: '2026-05-21T08:04:00.000Z',
    });
  });

  it('summarizes outbox health for the operator view', () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-21T00:00:00.000Z');
    const idea = snapshot.ideas.find((item) => item.id === 'idea-roi') ?? snapshot.ideas[0];
    const projectPackage = {
      ...buildProjectInitiationPackage(idea),
      status: 'approved' as const,
    };
    const queued = createProjectHandoffOutboxItem(projectPackage, 'generic', '2026-05-21T08:00:00.000Z');
    const running = transitionWorkflowOutboxItem(queued, 'start', '2026-05-21T08:01:00.000Z');
    const failed = transitionWorkflowOutboxItem(queued, 'fail', '2026-05-21T08:02:00.000Z', '连接器未配置');

    expect(summarizeWorkflowOutboxItems([queued, running, failed])).toEqual({
      total: 3,
      queued: 1,
      running: 1,
      succeeded: 0,
      failed: 1,
      blocked: 0,
      deadLetter: 0,
      retryable: 1,
    });
  });

  it('schedules retryable failures and moves exhausted failures to dead letter', () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-21T00:00:00.000Z');
    const idea = snapshot.ideas.find((item) => item.id === 'idea-roi') ?? snapshot.ideas[0];
    const projectPackage = {
      ...buildProjectInitiationPackage(idea),
      status: 'approved' as const,
    };
    const queued = createProjectHandoffOutboxItem(projectPackage, 'generic', '2026-05-21T08:00:00.000Z');

    const retryable = transitionWorkflowOutboxItem(
      queued,
      'fail',
      '2026-05-21T08:01:00.000Z',
      '连接器暂时不可用',
    );
    const exhausted = transitionWorkflowOutboxItem(
      {
        ...queued,
        attempts: 2,
        maxAttempts: 3,
      },
      'fail',
      '2026-05-21T08:02:00.000Z',
      '连续失败，进入死信队列',
    );

    expect(retryable).toMatchObject({
      status: 'failed',
      attempts: 1,
      nextAttemptAt: '2026-05-21T08:06:00.000Z',
      lastErrorMessage: '连接器暂时不可用',
    });
    expect(isWorkflowOutboxItemRetryable(retryable)).toBe(true);
    expect(exhausted).toMatchObject({
      status: 'dead_letter',
      attempts: 3,
      deadLetteredAt: '2026-05-21T08:02:00.000Z',
      completedAt: '2026-05-21T08:02:00.000Z',
      lastErrorMessage: '连续失败，进入死信队列',
    });
    expect(isWorkflowOutboxItemRetryable(exhausted)).toBe(false);
    expect(summarizeWorkflowOutboxItems([retryable, exhausted])).toMatchObject({
      failed: 1,
      deadLetter: 1,
      retryable: 1,
    });
  });

  it('replays dead-letter items through retry transition with operator context', () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-21T00:00:00.000Z');
    const idea = snapshot.ideas.find((item) => item.id === 'idea-roi') ?? snapshot.ideas[0];
    const projectPackage = {
      ...buildProjectInitiationPackage(idea),
      status: 'approved' as const,
    };
    const queued = createProjectHandoffOutboxItem(projectPackage, 'jira', '2026-05-21T08:00:00.000Z');
    const deadLetter = transitionWorkflowOutboxItem(
      {
        ...queued,
        attempts: 2,
        maxAttempts: 3,
      },
      'fail',
      '2026-05-21T08:02:00.000Z',
      'Jira 权限不足',
    );

    const replayed = transitionWorkflowOutboxItem(
      deadLetter,
      'retry',
      '2026-05-21T08:10:00.000Z',
      'Jira 权限已修复',
    );

    expect(replayed).toMatchObject({
      attempts: 0,
      previousStatus: 'dead_letter',
      replayCount: 1,
      replayReason: 'Jira 权限已修复',
      replayedAt: '2026-05-21T08:10:00.000Z',
      status: 'queued',
    });
    expect(replayed.deadLetteredAt).toBeUndefined();
    expect(replayed.blockedReason).toBeUndefined();
    expect(replayed.lastErrorMessage).toBeUndefined();
  });

  it('creates a human approval outbox item for high-risk action decisions', () => {
    const action: ActionItem = {
      id: 'action-project-handoff',
      title: '推送项目草案到项目管理系统',
      riskLevel: 'L3',
      priority: 'P0',
      status: 'NeedsHuman',
    };

    const item = createActionApprovalOutboxItem(action, 'channel-admin', 'approve', '2026-05-21T08:00:00.000Z');

    expect(item).toMatchObject({
      id: 'outbox-human_approval-action-project-handoff',
      kind: 'human_approval',
      sourceId: action.id,
      sourceType: 'ActionItem',
      targetSystem: 'human-approval',
      status: 'queued',
      idempotencyKey: 'human_approval:action-project-handoff:approve',
    });
    expect(item.payload).toMatchObject({
      actionId: action.id,
      decision: 'approve',
      approver: 'channel-admin',
      riskLevel: 'L3',
    });
  });

  it('creates a human approval outbox item for blocked governance decisions', () => {
    const item = createGovernanceApprovalOutboxItem(
      {
        actor: '产品经理',
        actorRole: 'channel_member',
        allowed: false,
        operation: 'channel_member_invite',
        reason: '频道成员邀请、移出、角色调整和 AI 角色管理必须由本频道管理员确认。',
        requiredApproval: true,
        requiredRole: 'channel_admin',
      },
      {
        channelId: 'channel-sales',
        requestPayload: {
          memberName: '运营负责人',
          role: '运营协同',
        },
        requestedActionLabel: '邀请运营负责人加入频道',
        targetId: 'channel-sales',
        targetType: 'ChannelMember',
      },
      '2026-05-21T08:10:00.000Z',
    );

    expect(item).toMatchObject({
      id: 'outbox-human_approval-governance-channel_member_invite-channel-sales-channel-sales',
      kind: 'human_approval',
      sourceId: 'channel_member_invite:channel-sales:channel-sales',
      sourceType: 'GovernanceDecision',
      targetSystem: 'human-approval',
      status: 'queued',
      summary: '审批频道治理动作：邀请运营负责人加入频道',
      idempotencyKey: 'governance_approval:channel_member_invite:channel-sales:channel-sales',
    });
    expect(item.payload).toMatchObject({
      actor: '产品经理',
      actorRole: 'channel_member',
      channelId: 'channel-sales',
      operation: 'channel_member_invite',
      requiredRole: 'channel_admin',
      requestedActionLabel: '邀请运营负责人加入频道',
      requestPayload: {
        memberName: '运营负责人',
        role: '运营协同',
      },
    });
  });

  it('runs a worker batch over queued outbox items with deterministic failures', () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-21T00:00:00.000Z');
    const idea = snapshot.ideas.find((item) => item.id === 'idea-roi') ?? snapshot.ideas[0];
    const projectPackage = {
      ...buildProjectInitiationPackage(idea),
      status: 'approved' as const,
    };
    const knowledge = createKnowledgeSyncOutboxItem(
      buildChannelKnowledgePacket(
        buildChannelWorkspace(
          snapshot.channels[0],
          snapshot.channelMembers,
          snapshot.channelMessages,
          snapshot.topics,
          snapshot.cognitiveDiffs,
          snapshot.actions,
        ),
        buildChannelSummarySnapshot(
          buildChannelWorkspace(
            snapshot.channels[0],
            snapshot.channelMembers,
            snapshot.channelMessages,
            snapshot.topics,
            snapshot.cognitiveDiffs,
            snapshot.actions,
          ),
          snapshot.ideas,
          snapshot.knowledgeCandidates,
          '2026-05-21T00:00:00.000Z',
        ),
        snapshot.ideas,
        snapshot.knowledgeCandidates,
        '2026-05-21T00:00:00.000Z',
      ),
      '2026-05-21T08:00:00.000Z',
    );
    const project = createProjectHandoffOutboxItem(projectPackage, 'generic', '2026-05-21T08:00:00.000Z');

    const batch = runWorkflowOutboxWorkerBatch([knowledge, project], {
      outcomesByIdempotencyKey: {
        [project.idempotencyKey]: 'fail',
      },
      now: '2026-05-21T08:05:00.000Z',
    });

    expect(batch.processedCount).toBe(2);
    expect(batch.run).toMatchObject({
      id: 'worker-run-2026-05-21T08-05-00-000Z',
      status: 'completed_with_errors',
      claimedCount: 2,
      processedCount: 2,
      succeededCount: 1,
      failedCount: 1,
      blockedCount: 0,
      deadLetterCount: 0,
      retryScheduledCount: 1,
      queueDepthAtStart: 2,
      queueDepthAtEnd: 1,
      startedAt: '2026-05-21T08:05:00.000Z',
      completedAt: '2026-05-21T08:05:00.000Z',
    });
    expect(batch.run.itemResults).toEqual([
      {
        outboxItemId: knowledge.id,
        idempotencyKey: knowledge.idempotencyKey,
        kind: 'knowledge_sync',
        sourceType: 'ChannelKnowledgePacket',
        status: 'succeeded',
      },
      {
        outboxItemId: project.id,
        idempotencyKey: project.idempotencyKey,
        kind: 'project_handoff',
        sourceType: 'ProjectInitiationPackage',
        status: 'failed',
        errorMessage: 'worker execution failed',
      },
    ]);
    expect(batch.items.find((item) => item.id === knowledge.id)).toMatchObject({
      status: 'succeeded',
      completedAt: '2026-05-21T08:05:00.000Z',
    });
    expect(batch.items.find((item) => item.id === project.id)).toMatchObject({
      status: 'failed',
      attempts: 1,
      lastErrorMessage: 'worker execution failed',
    });
    expect(batch.summary).toMatchObject({
      succeeded: 1,
      failed: 1,
      deadLetter: 0,
      retryable: 1,
    });
    expect(batch.run.auditTrail.map((event) => event.eventType)).toEqual([
      'batch_started',
      'item_succeeded',
      'item_failed',
      'batch_completed',
    ]);
  });

  it('guards stale duplicate idempotency keys during worker execution and records blocked reasons', () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-21T00:00:00.000Z');
    const channel = snapshot.channels.find((item) => item.id === 'channel-sales') ?? snapshot.channels[0];
    const workspace = buildChannelWorkspace(
      channel,
      snapshot.channelMembers,
      snapshot.channelMessages,
      snapshot.topics,
      snapshot.cognitiveDiffs,
      snapshot.actions,
    );
    const packet = buildChannelKnowledgePacket(
      workspace,
      buildChannelSummarySnapshot(workspace, snapshot.ideas, snapshot.knowledgeCandidates),
      snapshot.ideas,
      snapshot.knowledgeCandidates,
    );
    const original = createKnowledgeSyncOutboxItem(packet, '2026-05-21T08:00:00.000Z');
    const staleDuplicate = {
      ...original,
      id: 'outbox-stale-duplicate',
      sourceId: 'stale-duplicate',
      summary: '旧数据中残留的重复知识同步',
    };

    const idempotency = checkWorkflowOutboxIdempotency([original], staleDuplicate);
    const batch = runWorkflowOutboxWorkerBatch([original, staleDuplicate], {
      now: '2026-05-21T08:05:00.000Z',
    });

    expect(idempotency).toMatchObject({
      canEnqueue: false,
      reason: 'duplicate_in_queue',
      existingItemId: original.id,
    });
    expect(batch.run).toMatchObject({
      status: 'blocked',
      claimedCount: 2,
      processedCount: 2,
      succeededCount: 1,
      blockedCount: 1,
      deadLetterCount: 0,
      retryScheduledCount: 0,
      queueDepthAtStart: 2,
      queueDepthAtEnd: 1,
    });
    expect(batch.run.itemResults).toEqual([
      {
        outboxItemId: original.id,
        idempotencyKey: original.idempotencyKey,
        kind: 'knowledge_sync',
        sourceType: 'ChannelKnowledgePacket',
        status: 'succeeded',
      },
      {
        outboxItemId: staleDuplicate.id,
        idempotencyKey: staleDuplicate.idempotencyKey,
        kind: 'knowledge_sync',
        sourceType: 'ChannelKnowledgePacket',
        status: 'blocked',
        errorMessage: 'duplicate idempotency key already processed in this batch',
        reasonCode: 'duplicate_idempotency_key',
      },
    ]);
    expect(batch.items.find((item) => item.id === staleDuplicate.id)).toMatchObject({
      status: 'blocked',
      blockedReason: {
        code: 'duplicate_idempotency_key',
        message: 'duplicate idempotency key already processed in this batch',
      },
    });
    expect(batch.run.auditTrail.map((event) => event.eventType)).toEqual([
      'batch_started',
      'item_succeeded',
      'item_blocked',
      'batch_completed',
    ]);
  });

  it('records retry scheduled and dead-letter counts for exhausted worker failures', () => {
    const retryable = createKnowledgeSyncOutboxItem(
      {
        blocks: [],
        createdAt: '2026-05-21T08:00:00.000Z',
        id: 'knowledge-packet-retryable',
        permission: {
          adminRole: 'channel_admin',
          requiresAdminApproval: true,
          visibility: 'channel_members',
        },
        reviewStatus: 'approved_for_sync',
        sensitivity: 'internal',
        sourceChannelId: 'channel-sales',
        sourceChannelName: '中型客户转化',
        summaryUpdatedAt: '2026-05-21T08:00:00.000Z',
        targetKnowledgeBase: 'external-knowledge-base',
        traceability: {
          diffIds: [],
          ideaIds: [],
          knowledgeCandidateIds: [],
          messageIds: [],
          topicIds: [],
        },
        vectorHints: {
          entities: [],
          relationships: [],
          retrievalScenarios: [],
          topics: [],
        },
      },
      '2026-05-21T08:00:00.000Z',
    );
    const exhausted = {
      ...retryable,
      id: 'outbox-knowledge-sync-exhausted',
      idempotencyKey: `${retryable.idempotencyKey}:exhausted`,
      sourceId: 'knowledge-packet-exhausted',
      attempts: 2,
      maxAttempts: 3,
    };

    const batch = runWorkflowOutboxWorkerBatch([retryable, exhausted], {
      defaultOutcome: 'fail',
      now: '2026-05-21T08:05:00.000Z',
      triggeredBy: 'outbox-worker-pg',
    });

    expect(batch.run).toMatchObject({
      claimedCount: 2,
      deadLetterCount: 1,
      failedCount: 2,
      queueDepthAtEnd: 1,
      queueDepthAtStart: 2,
      retryScheduledCount: 1,
      status: 'completed_with_errors',
      triggeredBy: 'outbox-worker-pg',
    });
    expect(batch.items.find((item) => item.id === retryable.id)).toMatchObject({
      attempts: 1,
      nextAttemptAt: '2026-05-21T08:10:00.000Z',
      status: 'failed',
    });
    expect(batch.items.find((item) => item.id === exhausted.id)).toMatchObject({
      attempts: 3,
      deadLetteredAt: '2026-05-21T08:05:00.000Z',
      status: 'dead_letter',
    });
  });
});
