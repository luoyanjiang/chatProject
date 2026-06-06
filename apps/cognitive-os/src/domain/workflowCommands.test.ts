import { describe, expect, it } from 'vitest';
import { createInitialCognitiveOsSnapshot } from './mockApi';
import {
  buildChannelIdeaCandidate,
  buildChannelKnowledgePacket,
  buildChannelSummarySnapshot,
  buildChannelWorkspace,
  buildIdeaResearchDossier,
  buildLearningLoopReview,
  buildPostLaunchAnalysisModel,
  buildPostLaunchReviewSession,
  buildProductionPipeline,
  buildProductionWorkOrders,
  buildProjectInitiationPackage,
  buildProductionSystemStatusRecord,
  buildReviewKnowledgeIntakePackage,
  buildWorkOrderLearningEntries,
  evaluateProjectQualityGate,
  transitionProductionWorkOrder,
} from './selectors';
import {
  applyActionDecision,
  applyApprovedActionIdeaPromotion,
  applyChannelKnowledgePacketReview,
  applyChannelIdeaCandidateReview,
  applyCognitiveDiffActionPromotion,
  applyIdeaOwnerAssignment,
  applyIdeaResearchCompletion,
  applyAgentResearchArtifactAcceptance,
  applyAgentResearchArtifactRemediationActionQueue,
  applyKnowledgePlatformCallback,
  applyLearningLoopImpact,
  applyProjectPackageApproval,
  applyProjectPackageSubmission,
  applyProductionWorkOrderTransition,
  applyReviewKnowledgeIntakeSync,
  applyResearchPlaybookTaskActionQueue,
  applyValidationExperimentActionQueue,
  applyWorkflowTemplateIntentQueue,
  applyWorkOrderLearningSync,
  workflowTemplateRegistry,
} from './workflowCommands';
import { buildResearchPlaybookExecutionPlan } from './researchPlaybooks';
import type { ActionItem, AgentRuntimeResearchArtifact, CognitiveDiff, IdeaRecord } from './types';

describe('workflow commands', () => {
  const buildChannelCandidate = () => {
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

    return {
      candidate: buildChannelIdeaCandidate(workspace, summary, packet, '2026-05-21T00:00:00.000Z'),
      snapshot,
    };
  };

  it('approves a high-risk action and queues a human approval outbox record', () => {
    const action: ActionItem = {
      id: 'action-project-handoff',
      title: '推送项目草案到项目管理系统',
      riskLevel: 'L3',
      priority: 'P0',
      status: 'NeedsHuman',
    };

    const result = applyActionDecision({
      actions: [action],
      actor: 'channel-admin',
      action,
      channelId: 'channel-sales',
      decision: 'approve',
    });

    expect(result.patch.actions[0]).toMatchObject({
      id: action.id,
      status: 'Approved',
    });
    expect(result.auditEvent.action).toBe('action.approved');
    expect(result.effects).toEqual([{ type: 'open_view', view: 'actions' }]);
    expect(result.outboxItems).toHaveLength(1);
    expect(result.outboxItems[0]).toMatchObject({
      kind: 'human_approval',
      sourceId: action.id,
      sourceType: 'ActionItem',
      targetSystem: 'human-approval',
      status: 'queued',
      payload: expect.objectContaining({
        channelId: 'channel-sales',
      }),
    });
  });

  it('approves a low-risk action without adding a human approval outbox record', () => {
    const action: ActionItem = {
      id: 'action-research',
      title: '生成 ROI 证明材料调研任务',
      riskLevel: 'L1',
      priority: 'P1',
      status: 'Running',
    };

    const result = applyActionDecision({
      actions: [action],
      actor: 'channel-admin',
      action,
      decision: 'approve',
    });

    expect(result.patch.actions[0].status).toBe('Approved');
    expect(result.auditEvent.action).toBe('action.approved');
    expect(result.outboxItems).toEqual([]);
  });

  it('promotes a Daily Diff suggestion into the action queue idempotently', () => {
    const diff: CognitiveDiff = {
      id: 'diff-channel-sales-2026-05-24',
      channelId: 'channel-sales',
      confidence: 0.84,
      evidenceCount: 7,
      suggestedAction: '频道管理员确认预算审批链路是否进入 Idea 论证。',
      title: '预算审批链路从价格讨论中浮现',
      type: 'Rising',
    };

    const promoted = applyCognitiveDiffActionPromotion({
      actions: [],
      actor: '销售负责人',
      diff,
    });
    const promotedAgain = applyCognitiveDiffActionPromotion({
      actions: promoted.patch.actions,
      actor: '销售负责人',
      diff,
    });

    expect(promoted.patch.actions[0]).toMatchObject({
      id: `action-${diff.id}`,
      title: `确认 Daily Diff：${diff.title}`,
      priority: 'P1',
      riskLevel: 'L1',
      status: 'Suggested',
    });
    expect(promotedAgain.patch.actions.filter((action) => action.id === `action-${diff.id}`)).toHaveLength(1);
    expect(promoted.auditEvent).toMatchObject({
      action: 'cognitive_diff.action_promoted',
      actor: '销售负责人',
      targetId: `action-${diff.id}`,
      targetType: 'ActionItem',
    });
    expect(promoted.effects).toEqual([{ type: 'open_view', view: 'actions' }]);
  });

  it('promotes a high-risk Daily Diff suggestion into human approval', () => {
    const diff: CognitiveDiff = {
      id: 'diff-channel-sales-high-risk-2026-05-24',
      channelId: 'channel-sales',
      confidence: 0.93,
      evidenceCount: 12,
      suggestedAction: '频道管理员确认是否触发跨部门预算委员会专项推进。',
      title: '预算委员会阻塞信号显著升温',
      type: 'Rising',
    };

    const promoted = applyCognitiveDiffActionPromotion({
      actions: [],
      actor: '销售负责人',
      diff,
    });
    const promotedAgain = applyCognitiveDiffActionPromotion({
      actions: promoted.patch.actions,
      actor: '销售负责人',
      diff,
    });

    expect(promoted.patch.actions[0]).toMatchObject({
      id: `action-${diff.id}`,
      riskLevel: 'L2',
      status: 'NeedsHuman',
    });
    expect(promoted.outboxItems).toEqual([
      expect.objectContaining({
        kind: 'human_approval',
        sourceId: `action-${diff.id}`,
        sourceType: 'ActionItem',
        targetSystem: 'human-approval',
        status: 'queued',
      }),
    ]);
    expect(promotedAgain.outboxItems).toEqual([]);
  });

  it('queues channel workflow template intents with audit and idempotency', () => {
    expect(workflowTemplateRegistry.map((template) => template.id)).toEqual([
      'daily_insight',
      'opportunity_intake',
      'delivery_callback_review',
    ]);

    const snapshot = createInitialCognitiveOsSnapshot('2026-05-24T08:00:00.000Z');
    const queued = applyWorkflowTemplateIntentQueue({
      actions: snapshot.actions,
      actor: '销售负责人',
      channelId: 'channel-sales',
      now: '2026-05-24T08:30:00.000Z',
      templateId: 'delivery_callback_review',
    });
    const queuedAgain = applyWorkflowTemplateIntentQueue({
      actions: queued.patch.actions,
      actor: '销售负责人',
      channelId: 'channel-sales',
      now: '2026-05-24T08:31:00.000Z',
      templateId: 'delivery_callback_review',
    });

    expect(queued.patch.actions[0]).toMatchObject({
      id: 'action-workflow-template-channel-sales-delivery_callback_review',
      origin: expect.objectContaining({
        channelId: 'channel-sales',
        sourceRefs: expect.arrayContaining(['channel:channel-sales', 'workflow-template:delivery_callback_review']),
        type: 'WorkflowTemplate',
      }),
      riskLevel: 'L2',
      status: 'NeedsHuman',
      title: '工作流模板：交付回调复盘',
    });
    expect(queued.auditEvent).toMatchObject({
      action: 'workflow_template.intent_queued',
      actor: '销售负责人',
      targetId: 'action-workflow-template-channel-sales-delivery_callback_review',
      targetType: 'ActionItem',
    });
    expect(queued.effects).toEqual([{ type: 'open_view', view: 'actions' }]);
    expect(queued.outboxItems[0]).toMatchObject({
      idempotencyKey: 'human_approval:action-workflow-template-channel-sales-delivery_callback_review:approve',
      kind: 'human_approval',
      sourceId: 'action-workflow-template-channel-sales-delivery_callback_review',
      status: 'queued',
    });
    expect(queuedAgain.idempotentReplay).toBe(true);
    expect(queuedAgain.outboxItems).toEqual([]);
  });

  it('queues a validation experiment action through a workflow command idempotently', () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-24T08:00:00.000Z');
    const idea = snapshot.ideas.find((item) => item.id === 'idea-roi') ?? snapshot.ideas[0];
    const card = {
      dossierId: 'validation-dossier-idea-roi',
      hypothesisId: 'hyp-idea-roi-asm-2',
      id: 'experiment-validation-dossier-idea-roi-1',
      method: '围绕“预算审批阶段推进率”设计小范围试点。',
      status: 'proposed' as const,
      successMetric: '预算审批阶段推进率',
      title: '验证假设：销售能稳定记录审批结果',
    };

    const queued = applyValidationExperimentActionQueue({
      actions: snapshot.actions,
      actor: '销售负责人',
      card,
      idea,
      now: '2026-05-24T08:30:00.000Z',
    });
    const queuedAgain = applyValidationExperimentActionQueue({
      actions: queued.patch.actions,
      actor: '销售负责人',
      card,
      idea,
      now: '2026-05-24T08:31:00.000Z',
    });

    expect(queued.patch.actions[0]).toMatchObject({
      id: 'action-experiment-validation-dossier-idea-roi-1',
      origin: expect.objectContaining({
        ideaId: idea.id,
        sourceRefs: expect.arrayContaining(['idea:idea-roi', 'validation-dossier:validation-dossier-idea-roi']),
        type: 'ValidationExperiment',
      }),
      status: 'Suggested',
    });
    expect(queued.auditEvent).toMatchObject({
      action: 'validation_experiment.action_queued',
      actor: '销售负责人',
      targetId: 'action-experiment-validation-dossier-idea-roi-1',
      targetType: 'ActionItem',
    });
    expect(queued.idempotentReplay).toBe(false);
    expect(queuedAgain.idempotentReplay).toBe(true);
    expect(queuedAgain.patch.actions).toHaveLength(queued.patch.actions.length);
  });

  it('queues a research playbook task as a traceable action item idempotently', () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-24T08:00:00.000Z');
    const idea = snapshot.ideas.find((item) => item.id === 'idea-roi') ?? snapshot.ideas[0];
    const dossier = buildIdeaResearchDossier(
      idea,
      snapshot.cognitiveDiffs,
      snapshot.knowledgeCandidates,
      '2026-05-24T08:00:00.000Z',
    );
    const plan = buildResearchPlaybookExecutionPlan({ dossier, idea });
    const task = plan.tasks.find((item) => item.skillId === 'market-landscape-research') ?? plan.tasks[0];

    const queued = applyResearchPlaybookTaskActionQueue({
      actions: snapshot.actions,
      actor: 'AI 研究员',
      idea,
      now: '2026-05-24T08:35:00.000Z',
      task,
    });
    const queuedAgain = applyResearchPlaybookTaskActionQueue({
      actions: queued.patch.actions,
      actor: 'AI 研究员',
      idea,
      now: '2026-05-24T08:36:00.000Z',
      task,
    });

    expect(queued.patch.actions[0]).toMatchObject({
      id: `action-${task.id}`,
      origin: expect.objectContaining({
        ideaId: idea.id,
        playbookId: 'business-feasibility-deep-dive',
        researchTaskId: task.id,
        skillId: 'market-landscape-research',
        sourceRefs: expect.arrayContaining([
          `idea:${idea.id}`,
          `idea-research-dossier:${dossier.id}`,
          'research-playbook:business-feasibility-deep-dive',
          'external-scan-digest:channel-sales',
        ]),
        type: 'ResearchPlaybookTask',
      }),
      status: 'Suggested',
      title: '执行调研任务：市场格局研究：行业化 ROI 证明材料',
    });
    expect(queued.auditEvent).toMatchObject({
      action: 'research_playbook_task.action_queued',
      actor: 'AI 研究员',
      targetId: `action-${task.id}`,
      targetType: 'ActionItem',
    });
    expect(queued.outboxItems).toHaveLength(1);
    expect(queued.outboxItems[0]).toMatchObject({
      kind: 'agent_run',
      sourceId: `action-${task.id}`,
      sourceType: 'ActionItem',
      targetSystem: 'agent-runtime',
      status: 'queued',
      payload: expect.objectContaining({
        agentRole: 'AI 研究员',
        ideaId: idea.id,
        playbookId: 'business-feasibility-deep-dive',
        researchTaskId: task.id,
        skillId: 'market-landscape-research',
        sourceRefs: expect.arrayContaining([
          `idea:${idea.id}`,
          `idea-research-dossier:${dossier.id}`,
          'research-playbook:business-feasibility-deep-dive',
        ]),
      }),
    });
    expect(queued.idempotentReplay).toBe(false);
    expect(queuedAgain.idempotentReplay).toBe(true);
    expect(queuedAgain.patch.actions).toHaveLength(queued.patch.actions.length);
    expect(queuedAgain.outboxItems).toEqual([]);
  });

  it('blocks high-risk research playbook agent runs until the action approval is decided', () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-24T08:00:00.000Z');
    const idea = snapshot.ideas.find((item) => item.id === 'idea-roi') ?? snapshot.ideas[0];
    const dossier = buildIdeaResearchDossier(
      idea,
      snapshot.cognitiveDiffs,
      snapshot.knowledgeCandidates,
      '2026-05-24T08:00:00.000Z',
    );
    const task = {
      ...buildResearchPlaybookExecutionPlan({ dossier, idea }).tasks[0],
      priority: 'P1' as const,
      requiresHumanApproval: true,
      riskLevel: 'L2' as const,
    };

    const queued = applyResearchPlaybookTaskActionQueue({
      actions: snapshot.actions,
      actor: 'AI 风险审查员',
      idea,
      now: '2026-05-24T08:35:00.000Z',
      task,
    });
    const approvalOutbox = queued.outboxItems.find((item) => item.kind === 'human_approval');
    const agentRunOutbox = queued.outboxItems.find((item) => item.kind === 'agent_run');

    expect(queued.patch.actions[0]).toMatchObject({
      id: `action-${task.id}`,
      riskLevel: 'L2',
      status: 'NeedsHuman',
    });
    expect(approvalOutbox).toMatchObject({
      kind: 'human_approval',
      sourceId: `action-${task.id}`,
      status: 'queued',
      payload: expect.objectContaining({
        actionId: `action-${task.id}`,
        channelId: idea.sourceChannelId,
        riskLevel: 'L2',
      }),
    });
    expect(agentRunOutbox).toMatchObject({
      kind: 'agent_run',
      sourceId: `action-${task.id}`,
      status: 'blocked',
      blockedReason: expect.objectContaining({
        code: 'manual_block',
      }),
      payload: expect.objectContaining({
        requiresHumanApproval: true,
        riskLevel: 'L2',
      }),
    });
  });

  it('turns an approved Daily Diff action into an idea candidate idempotently', () => {
    const diff: CognitiveDiff = {
      id: 'diff-channel-sales-budget-committee-2026-05-24',
      channelId: 'channel-sales',
      confidence: 0.92,
      evidenceCount: 11,
      suggestedAction: '围绕预算委员会阻塞发起专项 Idea 论证。',
      title: '预算委员会阻塞信号显著升温',
      type: 'Rising',
    };
    const action: ActionItem = {
      id: `action-${diff.id}`,
      priority: 'P1',
      riskLevel: 'L2',
      status: 'Approved',
      title: `确认 Daily Diff：${diff.title}`,
    };

    const promoted = applyApprovedActionIdeaPromotion({
      action,
      actions: [action],
      actor: '销售负责人',
      diff,
      ideaRows: [],
      knowledgeCandidates: [],
    });
    const promotedAgain = applyApprovedActionIdeaPromotion({
      action: promoted.patch.actions[0],
      actions: promoted.patch.actions,
      actor: '销售负责人',
      diff,
      ideaRows: promoted.patch.ideaRows,
      knowledgeCandidates: promoted.patch.knowledgeCandidates,
    });

    expect(promoted.patch.actions[0]).toMatchObject({
      id: action.id,
      status: 'Completed',
    });
    expect(promoted.patch.ideaRows).toHaveLength(1);
    expect(promoted.patch.ideaRows[0]).toMatchObject({
      id: `idea-${diff.id}`,
      sourceChannelId: 'channel-sales',
      status: 'Raw Idea',
      title: diff.title,
    });
    expect(promoted.patch.knowledgeCandidates).toEqual([
      expect.objectContaining({
        id: `kc-idea-${diff.id}`,
        reviewStatus: 'pending_human_review',
        targetZone: '候选区',
        type: 'IdeaRecord',
      }),
    ]);
    expect(promoted.auditEvent).toMatchObject({
      action: 'cognitive_diff.idea_created',
      targetId: `idea-${diff.id}`,
      targetType: 'IdeaRecord',
    });
    expect(promoted.effects).toEqual([
      { type: 'focus_idea', ideaId: `idea-${diff.id}` },
      { type: 'open_view', view: 'ideas' },
    ]);
    expect(promotedAgain.patch.ideaRows.filter((idea) => idea.id === `idea-${diff.id}`)).toHaveLength(1);
    expect(promotedAgain.patch.knowledgeCandidates.filter((item) => item.id === `kc-idea-${diff.id}`)).toHaveLength(1);
    expect(promotedAgain.idempotentReplay).toBe(true);
  });

  it('accepts a channel idea candidate and returns an idempotent state patch plus navigation effects', () => {
    const { candidate, snapshot } = buildChannelCandidate();

    const accepted = applyChannelIdeaCandidateReview({
      actor: '销售负责人',
      candidate,
      channelIdeaCandidateStatuses: {},
      decision: 'accept',
      ideaRows: snapshot.ideas,
      knowledgeCandidates: snapshot.knowledgeCandidates,
    });

    expect(accepted.patch.channelIdeaCandidateStatuses[candidate.id]).toBe('accepted_for_research');
    expect(accepted.patch.ideaRows.find((idea) => idea.id === candidate.idea.id)).toMatchObject({
      id: candidate.idea.id,
      status: 'Researching',
    });
    expect(accepted.patch.knowledgeCandidates.find((item) => item.id === `kc-${candidate.idea.id}`)).toMatchObject({
      type: 'IdeaRecord',
      reviewStatus: 'pending_human_review',
      targetZone: '候选区',
    });
    expect(accepted.auditEvent.action).toBe('idea_candidate.accepted');
    expect(accepted.effects).toEqual([
      { type: 'focus_idea', ideaId: candidate.idea.id },
      { type: 'open_view', view: 'ideas' },
    ]);

    const acceptedAgain = applyChannelIdeaCandidateReview({
      actor: '销售负责人',
      candidate,
      channelIdeaCandidateStatuses: accepted.patch.channelIdeaCandidateStatuses,
      decision: 'accept',
      ideaRows: accepted.patch.ideaRows,
      knowledgeCandidates: accepted.patch.knowledgeCandidates,
    });

    expect(acceptedAgain.patch.ideaRows.filter((idea) => idea.id === candidate.idea.id)).toHaveLength(1);
    expect(acceptedAgain.patch.knowledgeCandidates.filter((item) => item.id === `kc-${candidate.idea.id}`)).toHaveLength(1);
  });

  it('assigns a human channel member as Idea owner idempotently', () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-21T00:00:00.000Z');
    const idea: IdeaRecord = {
      ...snapshot.ideas.find((item) => item.id === 'idea-roi')!,
      ownerName: undefined,
      status: 'Raw Idea',
    };
    const owner = snapshot.channelMembers.find(
      (member) => member.channelId === idea.sourceChannelId && member.kind === 'human' && member.name === '产品经理',
    )!;

    const assigned = applyIdeaOwnerAssignment({
      actor: '销售负责人',
      channelMembers: snapshot.channelMembers,
      idea,
      ideaRows: [idea],
      ownerMemberId: owner.id,
    });
    const assignedAgain = applyIdeaOwnerAssignment({
      actor: '销售负责人',
      channelMembers: snapshot.channelMembers,
      idea: assigned.patch.ideaRows[0],
      ideaRows: assigned.patch.ideaRows,
      ownerMemberId: owner.id,
    });

    expect(assigned.patch.ideaRows[0]).toMatchObject({
      id: idea.id,
      ownerName: '产品经理',
      status: 'Researching',
    });
    expect(assigned.auditEvent).toMatchObject({
      action: 'idea.owner_assigned',
      actor: '销售负责人',
      targetId: idea.id,
      targetType: 'IdeaRecord',
    });
    expect(assigned.effects).toEqual([
      { type: 'focus_idea', ideaId: idea.id },
      { type: 'open_view', view: 'ideas' },
    ]);
    expect(assignedAgain.idempotentReplay).toBe(true);
    expect(assignedAgain.patch.ideaRows.filter((item) => item.id === idea.id)).toHaveLength(1);
  });

  it('rejects Idea owner assignment to AI or cross-channel members', () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-21T00:00:00.000Z');
    const idea = snapshot.ideas.find((item) => item.id === 'idea-roi')!;
    const aiMember = snapshot.channelMembers.find(
      (member) => member.channelId === idea.sourceChannelId && member.kind === 'ai',
    )!;
    const crossChannelMember = snapshot.channelMembers.find(
      (member) => member.channelId !== idea.sourceChannelId && member.kind === 'human',
    )!;

    expect(() =>
      applyIdeaOwnerAssignment({
        actor: '销售负责人',
        channelMembers: snapshot.channelMembers,
        idea,
        ideaRows: snapshot.ideas,
        ownerMemberId: aiMember.id,
      }),
    ).toThrow('Idea owner must be a human member of the source channel.');
    expect(() =>
      applyIdeaOwnerAssignment({
        actor: '销售负责人',
        channelMembers: snapshot.channelMembers,
        idea,
        ideaRows: snapshot.ideas,
        ownerMemberId: crossChannelMember.id,
      }),
    ).toThrow('Idea owner must be a human member of the source channel.');
  });

  it('approves a channel knowledge packet for knowledge sync and routes to knowledge output', () => {
    const { candidate, snapshot } = buildChannelCandidate();
    const channel = snapshot.channels.find((item) => item.id === candidate.sourceChannelId) ?? snapshot.channels[0];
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

    const approved = applyChannelKnowledgePacketReview({
      actor: '销售负责人',
      channelKnowledgePacketStatuses: {},
      decision: 'approve',
      packet,
    });

    expect(approved.patch.channelKnowledgePacketStatuses[packet.id]).toBe('approved_for_sync');
    expect(approved.auditEvent.action).toBe('channel_knowledge.approved');
    expect(approved.effects).toEqual([{ type: 'open_view', view: 'knowledge' }]);
    expect(approved.outboxItems).toHaveLength(1);
    expect(approved.outboxItems[0]).toMatchObject({
      kind: 'knowledge_sync',
      sourceId: packet.id,
      targetSystem: 'external-knowledge-base',
      status: 'queued',
    });
  });

  it('applies knowledge platform callbacks idempotently and queues conflict approval', () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-23T10:00:00.000Z');
    const opportunity = snapshot.opportunities.find((item) => item.id === 'opp-budget-roi') ?? snapshot.opportunities[0];
    const callback = {
      id: 'callback-conflict-budget-approval',
      kind: 'ontologyConflictDetected' as const,
      channelId: 'channel-sales',
      opportunityId: opportunity.id,
      knowledgeBaseRef: 'knowledge-budget-approval',
      summary: '知识库发现预算委员会定义与当前 ROI 证明材料冲突。',
      ontologyRefs: ['ontology:budget-approval'],
      sourceRefs: [`opportunity:${opportunity.id}`],
      occurredAt: '2026-05-23T10:12:00.000Z',
    };

    const applied = applyKnowledgePlatformCallback({
      actor: 'knowledge-webhook',
      callback,
      knowledgeInteractionRecords: snapshot.knowledgeInteractionRecords,
      opportunityRows: snapshot.opportunities,
      signalRows: snapshot.signals,
      snapshot,
    });
    const appliedAgain = applyKnowledgePlatformCallback({
      actor: 'knowledge-webhook',
      callback,
      knowledgeInteractionRecords: applied.patch.knowledgeInteractionRecords,
      opportunityRows: applied.patch.opportunityRows,
      signalRows: applied.patch.signalRows,
      snapshot,
    });
    const interactionId = `knowledge-interaction-${callback.id}`;
    const signalId = `signal-knowledge-callback-${callback.id}`;

    expect(applied.patch.knowledgeInteractionRecords.filter((record) => record.id === interactionId)).toHaveLength(1);
    expect(applied.patch.signalRows.find((signal) => signal.id === signalId)).toMatchObject({
      recommendedAction: 'request_human_review',
      signalType: 'risk',
      sourceRef: {
        type: 'knowledge_callback',
        id: callback.id,
      },
    });
    expect(
      applied.patch.opportunityRows.find((item) => item.id === opportunity.id)?.knowledgeInteractionIds,
    ).toContain(interactionId);
    expect(appliedAgain.patch.knowledgeInteractionRecords.filter((record) => record.id === interactionId)).toHaveLength(1);
    expect(appliedAgain.patch.signalRows.filter((signal) => signal.id === signalId)).toHaveLength(1);
    expect(appliedAgain.idempotentReplay).toBe(true);
    expect(appliedAgain.outboxItems).toEqual([]);
    expect(applied.auditEvent).toMatchObject({
      action: 'knowledge.callback_received',
      targetId: interactionId,
      targetType: 'KnowledgeInteractionRecord',
    });
    expect(applied.outboxItems).toEqual([
      expect.objectContaining({
        kind: 'human_approval',
        sourceId: interactionId,
        sourceType: 'KnowledgeInteractionRecord',
        targetSystem: 'human-approval',
      }),
    ]);
  });

  it('rejects a channel idea candidate without creating downstream idea or knowledge records', () => {
    const { candidate, snapshot } = buildChannelCandidate();

    const rejected = applyChannelIdeaCandidateReview({
      actor: '销售负责人',
      candidate,
      channelIdeaCandidateStatuses: {},
      decision: 'reject',
      ideaRows: snapshot.ideas,
      knowledgeCandidates: snapshot.knowledgeCandidates,
    });

    expect(rejected.patch.channelIdeaCandidateStatuses[candidate.id]).toBe('rejected');
    expect(rejected.patch.ideaRows.find((idea) => idea.id === candidate.idea.id)).toBeUndefined();
    expect(rejected.patch.knowledgeCandidates.find((item) => item.id === `kc-${candidate.idea.id}`)).toBeUndefined();
    expect(rejected.auditEvent.action).toBe('idea_candidate.rejected');
    expect(rejected.effects).toEqual([]);
  });

  it('completes idea research and keeps the changed idea in the returned patch', () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-21T00:00:00.000Z');
    const idea = snapshot.ideas.find((item) => item.id === 'idea-roi') ?? snapshot.ideas[0];
    const dossier = buildIdeaResearchDossier(
      idea,
      snapshot.cognitiveDiffs,
      snapshot.knowledgeCandidates,
      '2026-05-21T00:00:00.000Z',
    );

    const result = applyIdeaResearchCompletion({
      actor: '产品负责人',
      dossier,
      idea,
      ideaResearchDossierStatuses: {},
      ideaRows: snapshot.ideas,
    });

    expect(result.patch.ideaResearchDossierStatuses[dossier.id]).toBe('completed');
    expect(result.patch.ideaRows.find((item) => item.id === idea.id)?.status).toBe('Needs Experiment');
    expect(result.auditEvent.action).toBe('idea_research.completed');
    expect(result.effects).toEqual([{ type: 'open_view', view: 'package' }]);
  });

  it('accepts an Agent research artifact into Idea evidence and risks', () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-21T00:00:00.000Z');
    const idea = snapshot.ideas.find((item) => item.id === 'idea-roi') ?? snapshot.ideas[0];
    const artifact: AgentRuntimeResearchArtifact = {
      id: 'research-artifact-market',
      confidence: 0.82,
      evidenceRefs: [`idea:${idea.id}`, 'external-scan-digest:channel-sales'],
      findings: ['市场格局研究：行业化 ROI 证明材料已形成可复核的结构化结论。'],
      nextActions: ['人工复核调研结论与证据引用。'],
      playbookId: 'business-feasibility-deep-dive',
      riskSignals: ['风险等级 L1', '来源路由 4 条。'],
      skillId: 'market-landscape-research',
      summary: '已完成市场格局研究，形成可复核的商业机会判断。',
      taskId: 'research-task-market',
      title: '市场格局研究：行业化 ROI 证明材料',
    };

    const result = applyAgentResearchArtifactAcceptance({
      actor: '产品负责人',
      artifact,
      idea,
      ideaRows: snapshot.ideas,
      runId: 'agent-run-research-playbook-task-market',
    });
    const updatedIdea = result.patch.ideaRows.find((item) => item.id === idea.id);

    expect(updatedIdea?.evidence).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: 'ev-agent-artifact-research-artifact-market',
          label: expect.stringContaining('市场格局研究'),
          strength: 0.82,
        }),
      ]),
    );
    expect(updatedIdea?.risks).toEqual(expect.arrayContaining(['风险等级 L1']));
    expect(result.auditEvent).toMatchObject({
      action: 'agent_research_artifact.accepted',
      targetId: idea.id,
      targetType: 'IdeaRecord',
    });
    expect(result.effects).toEqual([
      { type: 'focus_idea', ideaId: idea.id },
      { type: 'open_view', view: 'ideas' },
    ]);
  });

  it('blocks Agent research artifact acceptance when the quality gate needs more evidence', () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-21T00:00:00.000Z');
    const idea = snapshot.ideas.find((item) => item.id === 'idea-roi') ?? snapshot.ideas[0];
    const artifact: AgentRuntimeResearchArtifact = {
      id: 'research-artifact-thin',
      confidence: 0.55,
      evidenceRefs: [],
      findings: ['客户可能需要新的 ROI 证明材料。'],
      nextActions: [],
      riskSignals: [],
      summary: '结论仍然偏薄，需要补充证据。',
      title: '薄弱调研结论',
    };

    const result = applyAgentResearchArtifactAcceptance({
      actor: '产品负责人',
      artifact,
      idea,
      ideaRows: snapshot.ideas,
      runId: 'agent-run-thin',
    });
    const updatedIdea = result.patch.ideaRows.find((item) => item.id === idea.id);

    expect(updatedIdea?.evidence).not.toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: 'ev-agent-artifact-research-artifact-thin',
        }),
      ]),
    );
    expect(result.auditEvent).toMatchObject({
      action: 'agent_research_artifact.acceptance_blocked',
      targetId: idea.id,
      targetType: 'IdeaRecord',
    });
    expect(result.auditEvent.summary).toContain('需要补证');
    expect(result.auditEvent.summary).toContain('缺少可追溯证据来源');
    expect(result.effects).toEqual([
      { type: 'focus_idea', ideaId: idea.id },
      { type: 'open_view', view: 'ideas' },
    ]);
  });

  it('queues a remediation action for blocked Agent research artifact quality gates', () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-21T00:00:00.000Z');
    const idea = snapshot.ideas.find((item) => item.id === 'idea-roi') ?? snapshot.ideas[0];
    const artifact: AgentRuntimeResearchArtifact = {
      id: 'research-artifact-thin',
      confidence: 0.55,
      evidenceRefs: [],
      findings: ['客户可能需要新的 ROI 证明材料。'],
      nextActions: [],
      riskSignals: [],
      summary: '结论仍然偏薄，需要补充证据。',
      title: '薄弱调研结论',
    };

    const result = applyAgentResearchArtifactRemediationActionQueue({
      actions: snapshot.actions,
      actor: '产品负责人',
      artifact,
      idea,
      now: '2026-05-25T10:20:00.000Z',
      runId: 'agent-run-thin',
    });
    const action = result.patch.actions.find((item) => item.id === 'action-agent-artifact-quality-idea-roi-research-artifact-thin');

    expect(action).toMatchObject({
      id: 'action-agent-artifact-quality-idea-roi-research-artifact-thin',
      priority: 'P1',
      riskLevel: 'L1',
      status: 'Suggested',
      title: expect.stringContaining('补齐调研质量'),
      origin: expect.objectContaining({
        artifactId: artifact.id,
        ideaId: idea.id,
        qualityGate: 'needs_more_evidence',
        runId: 'agent-run-thin',
        type: 'AgentArtifactQualityGate',
      }),
    });
    expect(action?.origin?.sourceRefs).toEqual(
      expect.arrayContaining([
        `idea:${idea.id}`,
        'agent-runtime-run:agent-run-thin',
        `agent-research-artifact:${artifact.id}`,
      ]),
    );
    expect(result.auditEvent).toMatchObject({
      action: 'agent_research_artifact.remediation_queued',
      targetId: action?.id,
      targetType: 'ActionItem',
    });
    expect(result.effects).toEqual([{ type: 'open_view', view: 'actions' }]);
  });

  it('submits and approves a project package through explicit project workflow commands', () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-21T00:00:00.000Z');
    const idea = snapshot.ideas.find((item) => item.id === 'idea-roi') ?? snapshot.ideas[0];
    const draftPackage = buildProjectInitiationPackage(idea);
    const qualityGate = evaluateProjectQualityGate(idea);

    const submitted = applyProjectPackageSubmission({
      actor: 'project-owner',
      idea,
      ideaRows: snapshot.ideas,
      projectPackage: draftPackage,
      projectStatuses: {},
      qualityGate,
    });
    const pendingPackage = {
      ...draftPackage,
      status: submitted.patch.projectStatuses[idea.id],
    };
    const approved = applyProjectPackageApproval({
      actor: 'project-admin',
      idea,
      ideaRows: submitted.patch.ideaRows,
      projectPackage: pendingPackage,
      projectStatuses: submitted.patch.projectStatuses,
      targetSystem: 'generic',
    });

    expect(submitted.patch.projectStatuses[idea.id]).toBe('pending_approval');
    expect(submitted.patch.ideaRows.find((item) => item.id === idea.id)?.status).toBe('Project Draft Created');
    expect(submitted.auditEvent.action).toBe('project.submitted_for_approval');
    expect(submitted.effects).toEqual([{ type: 'open_view', view: 'package' }]);
    expect(approved.patch.projectStatuses[idea.id]).toBe('approved');
    expect(approved.patch.ideaRows.find((item) => item.id === idea.id)?.status).toBe('Approved Project');
    expect(approved.auditEvent.action).toBe('project.approved');
    expect(approved.effects).toEqual([{ type: 'open_view', view: 'pipeline' }]);
    expect(approved.outboxItems).toHaveLength(1);
    expect(approved.outboxItems[0]).toMatchObject({
      kind: 'project_handoff',
      sourceId: draftPackage.packageId,
      targetSystem: 'project-management-system',
      status: 'queued',
    });
  });

  it('does not route to production pipeline when project approval is blocked', () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-21T00:00:00.000Z');
    const idea = snapshot.ideas.find((item) => item.id === 'idea-roi') ?? snapshot.ideas[0];
    const draftPackage = buildProjectInitiationPackage(idea);

    const blocked = applyProjectPackageApproval({
      actor: 'project-admin',
      idea,
      ideaRows: snapshot.ideas,
      projectPackage: draftPackage,
      projectStatuses: {},
      targetSystem: 'generic',
    });

    expect(blocked.patch.projectStatuses[idea.id]).toBe('draft');
    expect(blocked.patch.ideaRows.find((item) => item.id === idea.id)?.status).toBe(idea.status);
    expect(blocked.auditEvent.action).toBe('project.approval_blocked');
    expect(blocked.effects).toEqual([]);
    expect(blocked.outboxItems).toEqual([]);
  });

  it('queues an agent runtime outbox item when a ready production work order starts', () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-21T00:00:00.000Z');
    const idea = snapshot.ideas.find((item) => item.id === 'idea-roi') ?? snapshot.ideas[0];
    const approvedPackage = {
      ...buildProjectInitiationPackage(idea),
      status: 'approved' as const,
    };
    const pipeline = buildProductionPipeline(approvedPackage);
    const readyWorkOrder = buildProductionWorkOrders(pipeline).find((item) => item.status === 'ready');

    expect(readyWorkOrder).toBeDefined();

    const result = applyProductionWorkOrderTransition({
      actor: 'ai-worker',
      transition: 'start',
      workOrder: readyWorkOrder!,
      workOrderOverrides: {},
    });

    expect(result.patch.workOrderOverrides[readyWorkOrder!.id]).toMatchObject({
      id: readyWorkOrder!.id,
      status: 'running',
    });
    expect(result.auditEvent.action).toBe('work_order.started');
    expect(result.effects).toEqual([]);
    expect(result.outboxItems).toHaveLength(1);
    expect(result.outboxItems[0]).toMatchObject({
      kind: 'agent_run',
      sourceId: readyWorkOrder!.id,
      sourceType: 'ProductionWorkOrder',
      targetSystem: 'agent-runtime',
      status: 'queued',
    });
  });

  it('queues agent execution after a human-gated work order has been approved and started', () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-21T00:00:00.000Z');
    const idea = snapshot.ideas.find((item) => item.id === 'idea-roi') ?? snapshot.ideas[0];
    const approvedPackage = {
      ...buildProjectInitiationPackage(idea),
      status: 'approved' as const,
    };
    const pipeline = buildProductionPipeline(approvedPackage);
    const gatedWorkOrder = buildProductionWorkOrders(pipeline).find((item) => item.status === 'awaiting_human');

    expect(gatedWorkOrder).toBeDefined();

    const approved = applyProductionWorkOrderTransition({
      actor: 'project-admin',
      transition: 'approve',
      workOrder: gatedWorkOrder!,
      workOrderOverrides: {},
    });
    const started = applyProductionWorkOrderTransition({
      actor: 'ai-worker',
      transition: 'start',
      workOrder: approved.patch.workOrderOverrides[gatedWorkOrder!.id],
      workOrderOverrides: approved.patch.workOrderOverrides,
    });

    expect(approved.outboxItems).toEqual([]);
    expect(started.patch.workOrderOverrides[gatedWorkOrder!.id].status).toBe('running');
    expect(started.outboxItems[0]).toMatchObject({
      kind: 'agent_run',
      sourceId: gatedWorkOrder!.id,
      targetSystem: 'agent-runtime',
    });
  });

  it('syncs a completed work order learning entry through the knowledge outbox', () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-21T00:00:00.000Z');
    const idea = snapshot.ideas.find((item) => item.id === 'idea-roi') ?? snapshot.ideas[0];
    const approvedPackage = {
      ...buildProjectInitiationPackage(idea),
      status: 'approved' as const,
    };
    const pipeline = buildProductionPipeline(approvedPackage);
    const readyWorkOrder = buildProductionWorkOrders(pipeline).find((item) => item.status === 'ready');

    expect(readyWorkOrder).toBeDefined();

    const running = transitionProductionWorkOrder(readyWorkOrder!, 'start', 'ai-worker').item;
    const completed = transitionProductionWorkOrder(running, 'complete', 'ai-worker').item;
    const learningEntry = buildWorkOrderLearningEntries([completed])[0];

    const result = applyWorkOrderLearningSync({
      actor: 'knowledge-admin',
      learningEntry,
      learningEntryOverrides: {},
    });

    expect(result.patch.learningEntryOverrides[learningEntry.id]).toMatchObject({
      id: learningEntry.id,
      syncStatus: 'synced',
    });
    expect(result.auditEvent.action).toBe('learning.synced');
    expect(result.effects).toEqual([{ type: 'open_view', view: 'knowledge' }]);
    expect(result.outboxItems).toHaveLength(1);
    expect(result.outboxItems[0]).toMatchObject({
      kind: 'knowledge_sync',
      sourceId: learningEntry.id,
      sourceType: 'WorkOrderLearningEntry',
      targetSystem: 'external-knowledge-base',
      status: 'queued',
    });
    expect(result.outboxItems[0].payload).toMatchObject({
      targetKnowledgeZone: learningEntry.targetKnowledgeZone,
      workOrderId: completed.id,
    });
  });

  it('applies learning loop impact to idea, opportunity, and review-derived signals idempotently', () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-21T00:00:00.000Z');
    const idea = snapshot.ideas.find((item) => item.id === 'idea-roi') ?? snapshot.ideas[0];
    const opportunity =
      snapshot.opportunities.find((item) => item.relatedIdeaIds.includes(idea.id)) ?? snapshot.opportunities[0];
    const projectPackage = {
      ...buildProjectInitiationPackage(idea, { opportunity }),
      status: 'approved' as const,
    };
    const pipeline = buildProductionPipeline(projectPackage);
    const completedWorkOrders = buildProductionWorkOrders(pipeline)
      .filter((workOrder) => workOrder.linkedAssumptionIds.length > 0 || workOrder.successMetric)
      .map((workOrder) => {
        const running = transitionProductionWorkOrder(workOrder, 'start', 'ai-worker').item;
        return transitionProductionWorkOrder(running, 'complete', 'ai-worker').item;
      });
    const syncedEntries = buildWorkOrderLearningEntries(completedWorkOrders).map((entry) => ({
      ...entry,
      syncStatus: 'synced' as const,
      syncedAt: new Date(0).toISOString(),
    }));
    const review = buildLearningLoopReview(projectPackage, pipeline, syncedEntries);

    const applied = applyLearningLoopImpact({
      actor: 'review-admin',
      idea,
      ideaRows: snapshot.ideas,
      opportunity,
      opportunityRows: snapshot.opportunities,
      review,
      signalRows: snapshot.signals,
    });
    const appliedAgain = applyLearningLoopImpact({
      actor: 'review-admin',
      idea: applied.patch.ideaRows.find((item) => item.id === idea.id)!,
      ideaRows: applied.patch.ideaRows,
      opportunity: applied.patch.opportunityRows.find((item) => item.id === opportunity.id)!,
      opportunityRows: applied.patch.opportunityRows,
      review,
      signalRows: applied.patch.signalRows,
    });
    const firstImpactSignalCount = applied.patch.signalRows.filter((signal) => signal.sourceRef.id === review.id).length;

    expect(applied.patch.ideaRows.find((item) => item.id === idea.id)?.status).toBe('Completed');
    expect(applied.patch.opportunityRows.find((item) => item.id === opportunity.id)?.status).toBe('reviewing');
    expect(firstImpactSignalCount).toBeGreaterThan(0);
    expect(appliedAgain.patch.signalRows.filter((signal) => signal.sourceRef.id === review.id)).toHaveLength(
      firstImpactSignalCount,
    );
    expect(applied.auditEvent).toMatchObject({
      action: 'learning.impact_applied',
      actor: 'review-admin',
      targetId: review.id,
      targetType: 'LearningLoopReview',
    });
    expect(applied.effects).toEqual([{ type: 'open_view', view: 'review' }]);
    expect(applied.outboxItems).toEqual([]);
  });

  it('queues review knowledge intake package sync as an outgoing knowledge interaction', () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-24T08:00:00.000Z');
    const idea = snapshot.ideas.find((item) => item.id === 'idea-roi') ?? snapshot.ideas[0];
    const projectPackage = {
      ...buildProjectInitiationPackage(idea),
      status: 'approved' as const,
    };
    const pipeline = buildProductionPipeline(projectPackage);
    const workOrders = buildProductionWorkOrders(pipeline);
    const learningEntries = buildWorkOrderLearningEntries(workOrders).map((entry) => ({
      ...entry,
      syncStatus: 'synced' as const,
    }));
    const review = buildLearningLoopReview(projectPackage, pipeline, learningEntries);
    const statusRecord = buildProductionSystemStatusRecord(projectPackage, pipeline, undefined, workOrders);
    const analysis = buildPostLaunchAnalysisModel(projectPackage, pipeline, statusRecord);
    const reviewSession = buildPostLaunchReviewSession(projectPackage, analysis, review);
    const intakePackage = buildReviewKnowledgeIntakePackage(reviewSession, analysis, learningEntries);

    const result = applyReviewKnowledgeIntakeSync({
      actor: 'review-admin',
      channelId: idea.sourceChannelId,
      knowledgeIntakePackage: intakePackage,
      knowledgeInteractionRecords: [],
      now: '2026-05-24T10:00:00.000Z',
      opportunityId: 'opp-budget-roi',
    });

    expect(result.patch.knowledgeInteractionRecords[0]).toMatchObject({
      direction: 'cognitive_os_to_knowledge',
      knowledgeBaseRef: 'Knowledge OS',
      opportunityId: 'opp-budget-roi',
      sourceRefs: expect.arrayContaining([
        `review-knowledge-intake:${intakePackage.id}`,
        `review-session:${reviewSession.id}`,
        `review-artifact:${intakePackage.artifacts[0].id}`,
      ]),
      status: 'proposed',
      summary: expect.stringContaining('复盘知识包'),
    });
    expect(result.auditEvent).toMatchObject({
      action: 'review_knowledge_intake.sync_requested',
      targetType: 'KnowledgeInteractionRecord',
    });
    expect(result.effects).toEqual([{ type: 'open_view', view: 'knowledge' }]);
    expect(result.outboxItems[0]).toMatchObject({
      kind: 'knowledge_sync',
      sourceType: 'KnowledgeInteractionRecord',
      targetSystem: 'external-knowledge-base',
      payload: expect.objectContaining({
        artifactCount: intakePackage.artifacts.length,
        knowledgeIntakePackageId: intakePackage.id,
        targetKnowledgeBase: 'Knowledge OS',
      }),
    });
  });
});
