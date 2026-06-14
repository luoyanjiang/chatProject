import { describe, expect, it } from 'vitest';
import { createInitialCognitiveOsSnapshot } from './mockApi';
import { applyGovernanceApprovalDecision } from './governanceApproval';
import { buildChannelWorkflowDraftSave } from './channelWorkflowDrafts';
import {
  createActionApprovalOutboxItem,
  createChannelWorkflowPublishApprovalOutboxItem,
  createGovernanceApprovalOutboxItem,
  createKnowledgeCallbackReviewOutboxItem,
  createResearchPlaybookTaskAgentRunOutboxItem,
  transitionWorkflowOutboxItem,
} from './workflowOutbox';
import { buildResearchPlaybookExecutionPlan } from './researchPlaybooks';
import { buildIdeaResearchDossier } from './selectors';
import type { ActionItem, KnowledgeInteractionRecord, Signal } from './types';

describe('governance approval decisions', () => {
  it('executes a blocked channel invitation when a channel admin approves it', () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-22T10:00:00.000Z');
    const approvalItem = createGovernanceApprovalOutboxItem(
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
      '2026-05-22T10:01:00.000Z',
    );

    const result = applyGovernanceApprovalDecision({
      actorId: 'member-sales-owner',
      decision: 'approve',
      now: '2026-05-22T10:05:00.000Z',
      outboxItemId: approvalItem.id,
      snapshot: {
        ...snapshot,
        workflowOutboxItems: [approvalItem],
      },
    });

    const nextApprovalItem = result.snapshot.workflowOutboxItems[0];
    expect(result.snapshot.channelMembers.some((member) => member.name === '运营负责人')).toBe(true);
    expect(nextApprovalItem.status).toBe('succeeded');
    expect(nextApprovalItem.payload).toMatchObject({
      approvalDecision: 'approved',
      reviewedBy: '销售负责人',
      reviewedById: 'member-sales-owner',
    });
    expect(result.auditEvents.map((event) => event.action)).toEqual([
      'governance.approval_approved',
      'channel.member_invited',
    ]);
  });

  it('closes a blocked governance request without executing it when a channel admin rejects it', () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-22T10:00:00.000Z');
    const approvalItem = createGovernanceApprovalOutboxItem(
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
      '2026-05-22T10:01:00.000Z',
    );

    const result = applyGovernanceApprovalDecision({
      actorId: 'member-sales-owner',
      decision: 'reject',
      now: '2026-05-22T10:05:00.000Z',
      outboxItemId: approvalItem.id,
      rejectionReason: '频道已有同职责负责人',
      snapshot: {
        ...snapshot,
        workflowOutboxItems: [approvalItem],
      },
    });

    const nextApprovalItem = result.snapshot.workflowOutboxItems[0];
    expect(result.snapshot.channelMembers.some((member) => member.name === '运营负责人')).toBe(false);
    expect(nextApprovalItem.status).toBe('succeeded');
    expect(nextApprovalItem.payload).toMatchObject({
      approvalDecision: 'rejected',
      rejectionReason: '频道已有同职责负责人',
      reviewedBy: '销售负责人',
    });
    expect(result.auditEvents.map((event) => event.action)).toEqual(['governance.approval_rejected']);
  });

  it('publishes a public workflow draft after super admin approval closes the request', () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-06-14T09:00:00.000Z');
    const channel = snapshot.channels.find((item) => item.id === 'channel-sales') ?? snapshot.channels[0];
    const actor =
      snapshot.channelMembers.find((member) => member.id === 'member-sales-owner') ?? snapshot.channelMembers[0];
    const { draft } = buildChannelWorkflowDraftSave({
      actor,
      channel,
      existingDrafts: [],
      now: '2026-06-14T09:25:00.000Z',
      scope: {
        channelIds: ['channel-sales', 'channel-review'],
        kind: 'public',
      },
      status: 'published',
      steps: ['汇总多个频道消息', '向频道发送消息'],
      title: '跨频道风险同步',
      trigger: '消息发布',
    });
    const approvalItem = createChannelWorkflowPublishApprovalOutboxItem(
      draft,
      {
        actorName: actor.name,
        channelName: channel.name,
      },
      '2026-06-14T09:25:00.000Z',
    );

    const result = applyGovernanceApprovalDecision({
      actorId: 'member-sales-owner',
      decision: 'approve',
      now: '2026-06-14T09:35:00.000Z',
      outboxItemId: approvalItem.id,
      snapshot: {
        ...snapshot,
        channelWorkflowDrafts: [draft],
        workflowOutboxItems: [approvalItem],
      },
    });

    const publishedDraft = result.snapshot.channelWorkflowDrafts[0];
    expect(publishedDraft).toMatchObject({
      approval: {
        decidedBy: 'member-sales-owner',
        requiredApproverRole: 'super_admin',
        status: 'approved',
      },
      id: draft.id,
      status: 'published',
    });
    expect(result.snapshot.workflowOutboxItems[0]).toMatchObject({
      sourceType: 'ChannelWorkflowDraft',
      status: 'succeeded',
    });
    expect(result.auditEvents.map((event) => event.action)).toEqual(['governance.approval_approved']);
  });

  it('approves a knowledge callback review request and marks the interaction approved', () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-22T10:00:00.000Z');
    const interactionRecord: KnowledgeInteractionRecord = {
      id: 'knowledge-interaction-callback-conflict-budget-approval',
      direction: 'knowledge_to_cognitive_os',
      status: 'received',
      summary: '知识库发现预算委员会定义与当前 ROI 证明材料冲突。',
      channelId: 'channel-sales',
      opportunityId: 'opp-budget-roi',
      knowledgeBaseRef: 'knowledge-budget-approval',
      ontologyRefs: ['ontology:budget-approval'],
      sourceRefs: ['opportunity:opp-budget-roi'],
      createdAt: '2026-05-22T10:01:00.000Z',
      updatedAt: '2026-05-22T10:01:00.000Z',
    };
    const signal: Signal = {
      id: 'signal-knowledge-callback-callback-conflict-budget-approval',
      title: interactionRecord.summary,
      summary: interactionRecord.summary,
      signalType: 'risk',
      sourceRef: {
        type: 'knowledge_callback',
        id: 'callback-conflict-budget-approval',
      },
      channelIds: ['channel-sales'],
      evidenceRefs: interactionRecord.sourceRefs,
      ontologyRefs: interactionRecord.ontologyRefs,
      confidence: 0.86,
      heat: 0.82,
      status: 'new',
      recommendedAction: 'request_human_review',
      sensitivity: 'internal',
      permission: {
        visibility: 'channel_members',
        sourceChannelId: 'channel-sales',
        requiresSourceChannelAdminConfirmation: true,
        requiresTargetChannelAdminConfirmation: true,
      },
      tags: ['ontologyConflictDetected'],
      relatedIdeaIds: [],
      createdAt: interactionRecord.createdAt,
      updatedAt: interactionRecord.updatedAt,
    };
    const approvalItem = createKnowledgeCallbackReviewOutboxItem(
      interactionRecord,
      signal,
      '2026-05-22T10:01:00.000Z',
    );

    const result = applyGovernanceApprovalDecision({
      actorId: 'member-sales-owner',
      decision: 'approve',
      now: '2026-05-22T10:05:00.000Z',
      outboxItemId: approvalItem.id,
      snapshot: {
        ...snapshot,
        knowledgeInteractionRecords: [interactionRecord],
        signals: [signal],
        workflowOutboxItems: [approvalItem],
      },
    });

    expect(result.snapshot.knowledgeInteractionRecords[0]).toMatchObject({
      id: interactionRecord.id,
      status: 'approved',
      updatedAt: '2026-05-22T10:05:00.000Z',
    });
    expect(result.snapshot.signals[0]).toMatchObject({
      id: signal.id,
      status: 'triaged',
      updatedAt: '2026-05-22T10:05:00.000Z',
    });
    expect(result.snapshot.workflowOutboxItems[0]).toMatchObject({
      status: 'succeeded',
      payload: expect.objectContaining({
        approvalDecision: 'approved',
        reviewedBy: '销售负责人',
      }),
    });
    expect(result.auditEvents[0]).toMatchObject({
      action: 'governance.approval_approved',
      targetId: interactionRecord.id,
      targetType: 'KnowledgeInteractionRecord',
    });
  });

  it('approves a high-risk action approval request and marks the action approved', () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-22T10:00:00.000Z');
    const action: ActionItem = {
      id: 'action-diff-channel-sales-high-risk-2026-05-24',
      priority: 'P1',
      riskLevel: 'L2',
      status: 'NeedsHuman',
      title: '确认 Daily Diff：预算委员会阻塞信号显著升温',
    };
    const approvalItem = createActionApprovalOutboxItem(
      action,
      '销售负责人',
      'approve',
      '2026-05-22T10:01:00.000Z',
      { channelId: 'channel-sales' },
    );

    const result = applyGovernanceApprovalDecision({
      actorId: 'member-sales-owner',
      decision: 'approve',
      now: '2026-05-22T10:05:00.000Z',
      outboxItemId: approvalItem.id,
      snapshot: {
        ...snapshot,
        actions: [action],
        workflowOutboxItems: [approvalItem],
      },
    });

    expect(result.snapshot.actions[0]).toMatchObject({
      id: action.id,
      status: 'Approved',
    });
    expect(result.snapshot.workflowOutboxItems[0]).toMatchObject({
      status: 'succeeded',
      payload: expect.objectContaining({
        approvalDecision: 'approved',
        reviewedBy: '销售负责人',
      }),
    });
    expect(result.auditEvents.map((event) => event.action)).toEqual([
      'governance.approval_approved',
      'action.approved',
    ]);
  });

  it('releases a blocked research agent run when a high-risk action approval is approved', () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-22T10:00:00.000Z');
    const idea = snapshot.ideas.find((item) => item.id === 'idea-roi') ?? snapshot.ideas[0];
    const dossier = buildIdeaResearchDossier(idea, snapshot.cognitiveDiffs, snapshot.knowledgeCandidates);
    const task = {
      ...buildResearchPlaybookExecutionPlan({ dossier, idea }).tasks[0],
      priority: 'P1' as const,
      requiresHumanApproval: true,
      riskLevel: 'L2' as const,
    };
    const action: ActionItem = {
      id: `action-${task.id}`,
      origin: {
        channelId: idea.sourceChannelId,
        dossierId: dossier.id,
        ideaId: idea.id,
        label: `Playbook 调研 · ${idea.title}`,
        playbookId: task.playbookId,
        researchTaskId: task.id,
        skillId: task.skillId,
        sourceRefs: task.inputRefs,
        type: 'ResearchPlaybookTask',
      },
      priority: task.priority,
      riskLevel: task.riskLevel,
      status: 'NeedsHuman',
      title: `执行调研任务：${task.title}`,
    };
    const approvalItem = createActionApprovalOutboxItem(
      action,
      'AI 风险审查员',
      'approve',
      '2026-05-22T10:01:00.000Z',
      { channelId: 'channel-sales' },
    );
    const blockedAgentRun = transitionWorkflowOutboxItem(
      createResearchPlaybookTaskAgentRunOutboxItem(action, task, '2026-05-22T10:01:00.000Z'),
      'block',
      '2026-05-22T10:01:00.000Z',
      '等待人工审批后放行 Agent 调研任务',
      'manual_block',
    );

    const result = applyGovernanceApprovalDecision({
      actorId: 'member-sales-owner',
      decision: 'approve',
      now: '2026-05-22T10:05:00.000Z',
      outboxItemId: approvalItem.id,
      snapshot: {
        ...snapshot,
        actions: [action],
        workflowOutboxItems: [approvalItem, blockedAgentRun],
      },
    });
    const nextAgentRun = result.snapshot.workflowOutboxItems.find((item) => item.id === blockedAgentRun.id);

    expect(result.snapshot.actions[0]).toMatchObject({
      id: action.id,
      status: 'Approved',
    });
    expect(result.outboxItem).toMatchObject({
      id: approvalItem.id,
      status: 'succeeded',
    });
    expect(nextAgentRun).toMatchObject({
      id: blockedAgentRun.id,
      status: 'queued',
      blockedReason: undefined,
      lastErrorMessage: undefined,
    });
  });

  it('rejects a high-risk action approval request and keeps the rejection reason in audit trail', () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-22T10:00:00.000Z');
    const action: ActionItem = {
      id: 'action-diff-channel-sales-high-risk-reject-2026-05-24',
      priority: 'P1',
      riskLevel: 'L2',
      status: 'NeedsHuman',
      title: '确认 Daily Diff：预算委员会阻塞信号显著升温',
    };
    const approvalItem = createActionApprovalOutboxItem(
      action,
      '销售负责人',
      'approve',
      '2026-05-22T10:01:00.000Z',
      { channelId: 'channel-sales' },
    );

    const result = applyGovernanceApprovalDecision({
      actorId: 'member-sales-owner',
      decision: 'reject',
      now: '2026-05-22T10:05:00.000Z',
      outboxItemId: approvalItem.id,
      rejectionReason: '证据仍集中在单一客户群，暂不升级跨部门专项。',
      snapshot: {
        ...snapshot,
        actions: [action],
        workflowOutboxItems: [approvalItem],
      },
    });

    expect(result.snapshot.actions[0]).toMatchObject({
      id: action.id,
      status: 'Rejected',
    });
    expect(result.snapshot.workflowOutboxItems[0]).toMatchObject({
      status: 'succeeded',
      payload: expect.objectContaining({
        approvalDecision: 'rejected',
        rejectionReason: '证据仍集中在单一客户群，暂不升级跨部门专项。',
        reviewedBy: '销售负责人',
      }),
    });
    expect(result.auditEvents.map((event) => event.action)).toEqual([
      'governance.approval_rejected',
      'action.rejected',
    ]);
    expect(result.auditEvents[1]?.summary).toContain('证据仍集中在单一客户群');
  });

  it('requires a rejection reason before closing a blocked governance request', () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-22T10:00:00.000Z');
    const approvalItem = createGovernanceApprovalOutboxItem(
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
      '2026-05-22T10:01:00.000Z',
    );

    expect(() =>
      applyGovernanceApprovalDecision({
        actorId: 'member-sales-owner',
        decision: 'reject',
        now: '2026-05-22T10:05:00.000Z',
        outboxItemId: approvalItem.id,
        snapshot: {
          ...snapshot,
          workflowOutboxItems: [approvalItem],
        },
      }),
    ).toThrow('Rejection reason is required.');
  });

  it('executes a blocked channel member role update when approved', () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-22T10:00:00.000Z');
    const approvalItem = createGovernanceApprovalOutboxItem(
      {
        actor: '产品经理',
        actorRole: 'channel_member',
        allowed: false,
        operation: 'channel_member_manage',
        reason: '频道成员邀请、移出、角色调整和 AI 角色管理必须由本频道管理员确认。',
        requiredApproval: true,
        requiredRole: 'channel_admin',
      },
      {
        channelId: 'channel-sales',
        requestPayload: {
          memberId: 'member-cs',
          method: 'PATCH',
          role: '运营协同负责人',
        },
        requestedActionLabel: '调整客户成功频道角色',
        targetId: 'member-cs',
        targetType: 'ChannelMember',
      },
      '2026-05-22T10:01:00.000Z',
    );

    const result = applyGovernanceApprovalDecision({
      actorId: 'member-sales-owner',
      decision: 'approve',
      now: '2026-05-22T10:05:00.000Z',
      outboxItemId: approvalItem.id,
      snapshot: {
        ...snapshot,
        workflowOutboxItems: [approvalItem],
      },
    });

    expect(result.snapshot.channelMembers.find((member) => member.id === 'member-cs')?.role).toBe(
      '运营协同负责人',
    );
    expect(result.snapshot.workflowOutboxItems[0].payload).toMatchObject({
      approvalDecision: 'approved',
      reviewedBy: '销售负责人',
    });
    expect(result.auditEvents.map((event) => event.action)).toEqual([
      'governance.approval_approved',
      'channel.member_role_updated',
    ]);
  });

  it('executes a blocked AI role update when approved', () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-22T10:00:00.000Z');
    const approvalItem = createGovernanceApprovalOutboxItem(
      {
        actor: '产品经理',
        actorRole: 'channel_member',
        allowed: false,
        operation: 'channel_ai_role_manage',
        reason: '频道成员邀请、移出、角色调整和 AI 角色管理必须由本频道管理员确认。',
        requiredApproval: true,
        requiredRole: 'channel_admin',
      },
      {
        channelId: 'channel-sales',
        requestPayload: {
          aiMode: '响应',
          memberId: 'member-ai-expert',
          method: 'PATCH',
          role: '行业洞察',
        },
        requestedActionLabel: '调整 AI 专家同事 AI 角色',
        targetId: 'member-ai-expert',
        targetType: 'ChannelMember',
      },
      '2026-05-22T10:01:00.000Z',
    );

    const result = applyGovernanceApprovalDecision({
      actorId: 'member-sales-owner',
      decision: 'approve',
      now: '2026-05-22T10:05:00.000Z',
      outboxItemId: approvalItem.id,
      snapshot: {
        ...snapshot,
        workflowOutboxItems: [approvalItem],
      },
    });

    expect(result.snapshot.channelMembers.find((member) => member.id === 'member-ai-expert')).toMatchObject({
      aiMode: '响应',
      role: '行业洞察',
    });
    expect(result.auditEvents.map((event) => event.action)).toEqual([
      'governance.approval_approved',
      'channel.ai_role_updated',
    ]);
  });
});
