import { describe, expect, it } from 'vitest';
import {
  approveProjectPackage,
  buildChannelWorkspace,
  buildProjectManagementAdapterPayload,
  buildProjectManagementConnectorRequest,
  buildProjectManagementConnectorJob,
  buildPostLaunchAnalysisModel,
  buildPostLaunchReviewSession,
  buildProductionSystemStatusRecord,
  buildProductionActivationPlan,
  buildProductionPipeline,
  buildProjectHandoffPayload,
  buildProjectInitiationPackage,
  buildLearningLoopReview,
  buildLearningLoopImpact,
  buildKnowledgeCandidates,
  buildAiEventPanelContext,
  buildChannelKnowledgePacket,
  buildChannelIdeaCandidate,
  buildChannelSummarySnapshot,
  buildChannelGovernancePolicy,
  buildIdeaResearchDossier,
  buildWorkOrderLearningEntries,
  calculateReadinessScore,
  composeChannelMessage,
  evaluateProjectQualityGate,
  evaluateAiActionPermission,
  buildProjectManagementConnectorReadiness,
  getActionItemsByRisk,
  getProjectManagementConnectorJobsByStatus,
  listProjectManagementConnectorDefinitions,
  buildProductionWorkOrders,
  buildReviewKnowledgeIntakePackage,
  reviewKnowledgeCandidate,
  reviewChannelKnowledgePacket,
  reviewChannelIdeaCandidate,
  completeIdeaResearchDossier,
  resolveProjectKnowledgeConflictRefs,
  retryProjectManagementConnectorJob,
  resolveAiEventPanelState,
  runProjectManagementConnectorJob,
  submitProjectManagementConnectorRequest,
  submitProjectHandoff,
  submitProjectPackageForApproval,
  summarizeProjectManagementConnectorJobs,
  summarizeProductionWorkOrders,
  promoteLearningReviewAction,
  syncWorkOrderLearningEntry,
  transitionActionItem,
  transitionProductionWorkOrder,
} from './selectors';
import { materializeChannelWorkArtifactsForTemplate } from './channelWorkArtifacts';
import type {
  ActionItem,
  AuditEvent,
  Channel,
  ChannelDiscussion,
  ChannelMember,
  ChannelMessage,
  ChannelPinnedItem,
  ChannelThread,
  CognitiveDiff,
  EvidenceGraph,
  HypothesisRecord,
  IdeaRecord,
  KnowledgeInteractionRecord,
  Opportunity,
  PostLaunchAnalysisModel,
  Signal,
  Topic,
} from './types';

describe('calculateReadinessScore', () => {
  it('combines evidence, assumptions, metrics, risks, and knowledge coverage into a project readiness score', () => {
    const idea: IdeaRecord = {
      id: 'idea-roi',
      title: '行业化 ROI 证明材料',
      status: 'Researched',
      summary: '帮助中型客户 champion 完成内部预算审批。',
      sourceChannelId: 'channel-sales',
      relatedTopicIds: ['topic-roi-proof'],
      evidence: [
        { id: 'ev-1', label: '3 个客户反馈审批材料不足', strength: 0.8 },
        { id: 'ev-2', label: '历史案例显示 ROI 材料缩短销售周期', strength: 0.7 },
      ],
      assumptions: [
        { id: 'asm-1', label: 'champion 会使用材料推进预算审批', status: 'supported' },
        { id: 'asm-2', label: '销售能稳定记录审批结果', status: 'unverified' },
      ],
      successMetrics: ['预算审批阶段推进率', '销售周期'],
      risks: ['客户不信任 ROI 假设'],
      knowledgeLinks: ['knowledge-budget-approval'],
      productType: '运营实验型',
    };

    const score = calculateReadinessScore(idea);

    expect(score.overall).toBe(78);
    expect(score.recommendation).toBe('Run Experiment First');
    expect(score.dimensions.evidenceStrength).toBe(75);
    expect(score.dimensions.knowledgeCoverage).toBe(80);
  });
});

describe('idea research dossier', () => {
  const idea: IdeaRecord = {
    id: 'idea-roi',
    title: '行业化 ROI 证明材料',
    status: 'Researching',
    summary: '帮助中型客户 champion 完成内部预算审批。',
    sourceChannelId: 'channel-sales',
    relatedTopicIds: ['topic-roi-proof', 'topic-budget-approval'],
    evidence: [
      { id: 'ev-1', label: '3 个客户反馈审批材料不足', strength: 0.8 },
      { id: 'ev-2', label: '历史案例显示 ROI 材料缩短销售周期', strength: 0.7 },
    ],
    assumptions: [
      { id: 'asm-1', label: 'champion 会使用材料推进预算审批', status: 'supported' },
      { id: 'asm-2', label: '销售能稳定记录审批结果', status: 'unverified' },
    ],
    successMetrics: ['预算审批阶段推进率', '销售周期'],
    risks: ['客户不信任 ROI 假设'],
    knowledgeLinks: ['knowledge-budget-approval'],
    productType: '运营实验型',
  };
  const diffs: CognitiveDiff[] = [
    {
      id: 'diff-1',
      title: '讨论重心从价格折扣转向 ROI 证明不足',
      type: 'Shifted',
      channelId: 'channel-sales',
      evidenceCount: 6,
      confidence: 0.82,
      suggestedAction: '启动研究任务：整理中型客户预算审批材料需求。',
    },
  ];

  it('builds an AI-assisted research dossier from idea evidence, assumptions, and channel signals', () => {
    const dossier = buildIdeaResearchDossier(
      idea,
      diffs,
      [
        {
          id: 'kc-idea-roi',
          type: 'IdeaRecord',
          title: '行业化 ROI 证明材料',
          summary: '帮助中型客户 champion 完成内部预算审批。',
          sourceChannelId: 'channel-sales',
          evidenceIds: ['ev-1', 'ev-2'],
          confidence: 0.78,
          sensitivity: 'internal',
          reviewStatus: 'pending_human_review',
          targetZone: '候选区',
        },
      ],
      '2026-05-21T10:00:00.000Z',
    );

    expect(dossier).toMatchObject({
      id: 'ird-idea-roi-2026-05-21',
      ideaId: 'idea-roi',
      title: '行业化 ROI 证明材料调研论证',
      status: 'ready_for_human_review',
      targetProjectPackageId: 'pip-idea-roi',
      feasibility: {
        score: 78,
        recommendation: 'run_experiment_first',
      },
      projectPackageIntent: {
        canCreateDraft: true,
        packageId: 'pip-idea-roi',
      },
    });
    expect(dossier.internalSignals.map((signal) => signal.label)).toContain('行业化 ROI 证明材料');
    expect(dossier.externalSignals[0].label).toContain('讨论重心');
    expect(dossier.researchQuestions[0]).toContain('销售能稳定记录审批结果');
    expect(dossier.suggestedExperiments[0]).toContain('预算审批阶段推进率');
  });

  it('completes research and advances the idea while pointing the AI event panel to the project package', () => {
    const dossier = buildIdeaResearchDossier(idea, diffs, [], '2026-05-21T10:00:00.000Z');

    const result = completeIdeaResearchDossier(dossier, idea, '产品负责人');

    expect(result.item.status).toBe('completed');
    expect(result.idea.status).toBe('Needs Experiment');
    expect(result.auditEvent).toMatchObject({
      action: 'idea_research.completed',
      actor: '产品负责人',
      targetId: 'ird-idea-roi-2026-05-21',
      targetType: 'IdeaResearchDossier',
    });
    expect(buildAiEventPanelContext(result.auditEvent)).toMatchObject({
      primaryActionLabel: '查看立项包',
      primaryView: 'package',
    });
  });
});

describe('getActionItemsByRisk', () => {
  it('returns action items at or above the selected risk level ordered by priority', () => {
    const actions: ActionItem[] = [
      { id: 'a1', title: '生成候选知识', riskLevel: 'L0', priority: 'P3', status: 'Suggested' },
      { id: 'a2', title: '提醒频道管理员', riskLevel: 'L2', priority: 'P1', status: 'Suggested' },
      { id: 'a3', title: '推送项目草案', riskLevel: 'L3', priority: 'P0', status: 'NeedsHuman' },
      { id: 'a4', title: '启动研究任务', riskLevel: 'L1', priority: 'P2', status: 'Running' },
    ];

    const filtered = getActionItemsByRisk(actions, 'L1');

    expect(filtered.map((action) => action.id)).toEqual(['a3', 'a2', 'a4']);
  });
});

describe('buildChannelWorkspace', () => {
  it('builds an IM-style channel workspace with participants, messages, and in-channel smart links', () => {
    const channel: Channel = {
      id: 'channel-sales',
      name: '中型客户转化',
      type: '议题型',
      status: 'Active',
      aiMode: '协作',
      members: 3,
      summary: '围绕中型客户预算审批、ROI 证明和销售推进阻塞进行讨论。',
    };
    const members: ChannelMember[] = [
      {
        id: 'member-owner',
        channelId: 'channel-sales',
        name: '销售负责人',
        kind: 'human',
        role: '频道创建者',
        presence: 'online',
        isAdmin: true,
      },
      {
        id: 'member-ai',
        channelId: 'channel-sales',
        name: 'AI 专家同事',
        kind: 'ai',
        role: '专家同事',
        presence: 'online',
        aiMode: '协作',
      },
    ];
    const messages: ChannelMessage[] = [
      {
        id: 'message-1',
        channelId: 'channel-sales',
        authorId: 'member-owner',
        authorName: '销售负责人',
        authorKind: 'human',
        authorRole: '频道创建者',
        content: '最近三个中型客户不是卡在价格，而是 champion 无法把价值讲给预算委员会。',
        createdAt: '2026-05-20T09:00:00.000Z',
        kind: 'message',
      },
      {
        id: 'message-2',
        channelId: 'channel-sales',
        authorId: 'member-ai',
        authorName: 'AI 专家同事',
        authorKind: 'ai',
        authorRole: '专家同事',
        content: '这里的隐含判断是：预算审批阻塞更接近 ROI 证明不足。',
        createdAt: '2026-05-20T09:04:00.000Z',
        kind: 'ai_insight',
      },
    ];
    const channelTopics: Topic[] = [
      {
        id: 'topic-roi-proof',
        title: 'ROI 证明材料',
        status: 'Active',
        heat: 86,
        channelIds: ['channel-sales'],
        change: 'Rising',
      },
    ];
    const diffs: CognitiveDiff[] = [
      {
        id: 'diff-1',
        title: '讨论重心转向 ROI 证明不足',
        type: 'Shifted',
        channelId: 'channel-sales',
        evidenceCount: 4,
        confidence: 0.82,
        suggestedAction: '启动研究任务。',
      },
    ];
    const actions: ActionItem[] = [
      {
        id: 'action-1',
        title: '生成 ROI 证明材料调研任务',
        riskLevel: 'L1',
        priority: 'P1',
        status: 'Running',
      },
    ];

    const threads: ChannelThread[] = [
      {
        id: 'thread-sales',
        channelId: 'channel-sales',
        rootMessageId: 'message-1',
        participantIds: ['member-owner', 'member-ai'],
        followerIds: ['member-owner'],
        replyCount: 2,
        unreadByUserIds: ['member-owner'],
        status: 'active',
        linkedSignalIds: [],
        linkedIdeaIds: [],
        createdAt: '2026-05-20T09:01:00.000Z',
        updatedAt: '2026-05-20T09:05:00.000Z',
      },
      {
        id: 'thread-support',
        channelId: 'channel-support',
        rootMessageId: 'message-other',
        participantIds: ['member-support'],
        followerIds: ['member-support'],
        replyCount: 1,
        unreadByUserIds: ['member-support'],
        status: 'active',
        linkedSignalIds: [],
        linkedIdeaIds: [],
        createdAt: '2026-05-20T10:01:00.000Z',
        updatedAt: '2026-05-20T10:05:00.000Z',
      },
    ];
    const discussions: ChannelDiscussion[] = [
      {
        id: 'discussion-sales',
        parentChannelId: 'channel-sales',
        sourceRefs: ['thread-sales'],
        title: '预算审批材料口径',
        topic: 'ROI 证明材料',
        sensitivity: 'internal',
        participantIds: ['member-owner', 'member-ai'],
        status: 'decision_pending',
        outcome: 'none',
        linkedSignalIds: [],
        linkedOpportunityIds: [],
        linkedIdeaIds: [],
        createdBy: 'member-owner',
        createdAt: '2026-05-20T09:08:00.000Z',
      },
      {
        id: 'discussion-support',
        parentChannelId: 'channel-support',
        sourceRefs: ['thread-support'],
        title: '支持响应模板',
        topic: '支持运营',
        sensitivity: 'internal',
        participantIds: ['member-support'],
        status: 'open',
        outcome: 'none',
        linkedSignalIds: [],
        linkedOpportunityIds: [],
        linkedIdeaIds: [],
        createdBy: 'member-support',
        createdAt: '2026-05-20T10:08:00.000Z',
      },
    ];
    const pinnedItems: ChannelPinnedItem[] = [
      {
        id: 'pin-sales',
        channelId: 'channel-sales',
        sourceRef: 'message-1',
        label: 'Champion 预算审批阻塞',
        kind: 'message',
        pinnedBy: 'member-owner',
        pinnedAt: '2026-05-20T09:10:00.000Z',
      },
      {
        id: 'pin-support',
        channelId: 'channel-support',
        sourceRef: 'message-other',
        label: '支持模板',
        kind: 'message',
        pinnedBy: 'member-support',
        pinnedAt: '2026-05-20T10:10:00.000Z',
      },
    ];
    const workArtifacts = materializeChannelWorkArtifactsForTemplate({
      actorId: 'member-owner',
      channelId: 'channel-sales',
      now: '2026-05-20T09:12:00.000Z',
      sourceRefs: ['idea:idea-roi'],
      templateKind: 'idea_validation',
    });

    const workspace = buildChannelWorkspace(
      channel,
      members,
      messages,
      channelTopics,
      diffs,
      actions,
      threads,
      discussions,
      pinnedItems,
      workArtifacts.canvases,
      workArtifacts.canvasBlocks,
      workArtifacts.lists,
      workArtifacts.listItems,
    );

    expect(workspace.admins.map((member) => member.name)).toEqual(['销售负责人']);
    expect(workspace.aiParticipants.map((member) => member.name)).toEqual(['AI 专家同事']);
    expect(workspace.messages.map((message) => message.id)).toEqual(['message-1', 'message-2']);
    expect(workspace.threads.map((thread) => thread.id)).toEqual(['thread-sales']);
    expect(workspace.discussions.map((discussion) => discussion.id)).toEqual(['discussion-sales']);
    expect(workspace.pinnedItems.map((item) => item.id)).toEqual(['pin-sales']);
    expect(workspace.canvases.map((canvas) => canvas.id)).toEqual(['canvas-channel-sales-idea_validation']);
    expect(workspace.canvasBlocks.map((block) => block.kind)).toEqual(['assumption', 'experiment']);
    expect(workspace.lists.map((list) => list.kind)).toEqual(['experiment_tracker', 'decision_tracker']);
    expect(workspace.smartLinks.map((link) => link.label)).toEqual([
      '每日洞察',
      'Daily Diff',
      '主题雷达',
      '行动建议',
      '知识素材',
      '复盘学习',
      '治理与权限',
    ]);
    expect(workspace.contextMetrics).toMatchObject({
      participants: 2,
      topics: 1,
      diffs: 1,
      actions: 1,
    });
  });
});

describe('channel governance policy', () => {
  const channel: Channel = {
    id: 'channel-sales',
    name: '中型客户转化',
    type: '议题型',
    status: 'Active',
    aiMode: '协作',
    members: 3,
    summary: '围绕中型客户预算审批、ROI 证明和销售推进阻塞进行讨论。',
  };
  const members: ChannelMember[] = [
    {
      id: 'member-owner',
      channelId: 'channel-sales',
      name: '销售负责人',
      kind: 'human',
      role: '频道创建者',
      presence: 'online',
      isAdmin: true,
    },
    {
      id: 'member-product',
      channelId: 'channel-sales',
      name: '产品经理',
      kind: 'human',
      role: '产品负责人',
      presence: 'away',
    },
    {
      id: 'member-ai',
      channelId: 'channel-sales',
      name: 'AI 专家同事',
      kind: 'ai',
      role: '专家同事',
      presence: 'online',
      aiMode: '协作',
    },
  ];
  const workspace = buildChannelWorkspace(channel, members, [], [], [], []);
  const packet = buildChannelKnowledgePacket(
    workspace,
    {
      channelId: 'channel-sales',
      updatedAt: '2026-05-21T09:00:00.000Z',
      primaryTheme: 'ROI 证明材料',
      consensus: [],
      relationships: ['ROI 证明材料 ↔ 预算审批链条'],
      tacitPatterns: ['champion 能否把价值转译给预算委员会，是中型客户推进的关键默会模式。'],
      scenarios: ['销售需要帮助 champion 在预算委员会前复述采购价值。'],
      openQuestions: ['优先选择哪些行业进入试点？'],
      knowledgeCandidates: [],
      relatedIdeas: [],
      evidenceTrailCount: 0,
    },
    [],
    [],
    '2026-05-21T09:00:00.000Z',
  );

  it('summarizes what AI can do in the channel and what needs admin confirmation', () => {
    const policy = buildChannelGovernancePolicy(workspace, packet);

    expect(policy.admins).toEqual(['销售负责人']);
    expect(policy.aiParticipants).toEqual(['AI 专家同事']);
    expect(policy.aiParticipation).toMatchObject({
      mode: '协作',
      canObserve: true,
      canRespondWhenMentioned: true,
      canProactivelySuggest: true,
    });
    expect(policy.knowledgeSync).toMatchObject({
      visibility: 'channel_members',
      reviewStatus: 'pending_admin_review',
      canSyncToKnowledgeBase: false,
      requiresAdminApproval: true,
    });
    expect(policy.roleAssignments).toEqual([
      expect.objectContaining({
        memberId: 'member-owner',
        name: '销售负责人',
        governanceRole: 'channel_admin',
        canInviteMembers: true,
        canApproveKnowledge: true,
        canApproveHighRiskActions: true,
      }),
      expect.objectContaining({
        memberId: 'member-product',
        name: '产品经理',
        governanceRole: 'channel_member',
        canInviteMembers: false,
        canApproveKnowledge: false,
      }),
      expect.objectContaining({
        memberId: 'member-ai',
        name: 'AI 专家同事',
        governanceRole: 'ai_expert_colleague',
        canProposeKnowledge: true,
        canApproveKnowledge: false,
      }),
    ]);
    expect(policy.knowledgeRecommendation).toMatchObject({
      status: 'pending_admin_review',
      requiresAdminConfirmation: true,
      approverIds: ['member-owner'],
      confirmationAction: '频道管理员确认后写入知识库 outbox',
    });
    expect(policy.crossChannelReferences).toMatchObject({
      canDiscoverRelatedContent: true,
      canRecommendIntoChannel: false,
      requiresSourceAdminConfirmation: true,
      requiresTargetAdminConfirmation: true,
      visibility: 'channel_members',
    });
    expect(policy.approvalChain.find((step) => step.riskLevel === 'L3')).toMatchObject({
      riskLevel: 'L3',
      requiredApproverRole: '频道创建者',
      requiredApproverCount: 1,
      actionScope: 'external_write',
    });
    expect(policy.riskRules.map((rule) => rule.riskLevel)).toEqual(['L0', 'L1', 'L2', 'L3', 'L4']);
  });

  it('projects invitation records, AI role directory, and member permission matrix for operations', () => {
    const augmentedWorkspace = buildChannelWorkspace(
      channel,
      [
        ...members,
        {
          id: 'member-ops-pending',
          channelId: 'channel-sales',
          name: '运营负责人',
          kind: 'human',
          role: '运营协同',
          presence: 'offline',
          invitationStatus: 'pending',
          invitedAt: '2026-05-22T10:00:00.000Z',
          invitedBy: 'member-owner',
        },
        {
          id: 'member-legal-revoked',
          channelId: 'channel-sales',
          name: '法务负责人',
          kind: 'human',
          role: '风险审查',
          presence: 'offline',
          invitationStatus: 'expired',
          invitedAt: '2026-05-22T10:03:00.000Z',
          invitedBy: 'member-owner',
          revokedAt: '2026-05-22T10:05:00.000Z',
        },
      ],
      [],
      [],
      [],
      [],
    );

    const policy = buildChannelGovernancePolicy(augmentedWorkspace, packet);

    expect(policy.invitationRecords).toEqual([
      expect.objectContaining({
        memberId: 'member-ops-pending',
        name: '运营负责人',
        status: 'pending',
        invitedByName: '销售负责人',
        nextAction: '等待本人接受/拒绝；频道管理员可撤回',
      }),
      expect.objectContaining({
        memberId: 'member-legal-revoked',
        name: '法务负责人',
        status: 'expired',
        decidedAt: '2026-05-22T10:05:00.000Z',
        nextAction: '邀请已撤回，可重新邀请',
      }),
    ]);
    expect(policy.aiRoleDirectory).toEqual([
      expect.objectContaining({
        memberId: 'member-ai',
        name: 'AI 专家同事',
        aiMode: '协作',
        canRespondWhenMentioned: true,
        canProactivelySuggest: true,
        canActWithoutMention: false,
      }),
    ]);
    expect(policy.permissionMatrix).toEqual([
      expect.objectContaining({
        memberId: 'member-owner',
        name: '销售负责人',
        canInviteMembers: true,
        canManageAiRoles: true,
        canApproveHighRiskActions: true,
        canRecommendCrossChannelContent: true,
      }),
      expect.objectContaining({
        memberId: 'member-product',
        name: '产品经理',
        canInviteMembers: false,
        canManageAiRoles: false,
        canApproveHighRiskActions: false,
        canRecommendCrossChannelContent: false,
      }),
      expect.objectContaining({
        memberId: 'member-ai',
        name: 'AI 专家同事',
        canProposeKnowledge: true,
        canApproveKnowledge: false,
        canRecommendCrossChannelContent: false,
      }),
    ]);
  });

  it('allows low-risk AI recommendations but blocks high-risk external actions before approval', () => {
    const policy = buildChannelGovernancePolicy(workspace, packet);

    expect(
      evaluateAiActionPermission(policy, {
        action: 'suggest_research_task',
        riskLevel: 'L1',
      }),
    ).toMatchObject({
      decision: 'allowed_with_log',
      requiresAdminApproval: false,
    });
    expect(
      evaluateAiActionPermission(policy, {
        action: 'push_project_handoff',
        riskLevel: 'L3',
      }),
    ).toMatchObject({
      decision: 'blocked_until_approval',
      requiresAdminApproval: true,
    });
    expect(
      evaluateAiActionPermission(policy, {
        action: 'push_project_handoff',
        riskLevel: 'L3',
        hasAdminApproval: true,
      }),
    ).toMatchObject({
      decision: 'allowed_after_approval',
      requiresAdminApproval: true,
    });
  });

  it('blocks cross-channel recommendations until source and target channel admins confirm', () => {
    const policy = buildChannelGovernancePolicy(workspace, packet);

    expect(
      evaluateAiActionPermission(policy, {
        action: 'recommend_cross_channel_content',
        riskLevel: 'L2',
      }),
    ).toMatchObject({
      decision: 'blocked_until_approval',
      requiresAdminApproval: true,
      reason: '跨频道关联可被 AI 发现，但推荐到频道前需要来源频道和目标频道管理员确认。',
    });
    expect(
      evaluateAiActionPermission(policy, {
        action: 'recommend_cross_channel_content',
        riskLevel: 'L2',
        hasAdminApproval: true,
      }),
    ).toMatchObject({
      decision: 'allowed_after_approval',
      requiresAdminApproval: true,
    });
  });
});

describe('buildChannelSummarySnapshot', () => {
  it('summarizes a channel into AI-friendly tacit knowledge, relationships, patterns, and scenarios', () => {
    const channel: Channel = {
      id: 'channel-sales',
      name: '中型客户转化',
      type: '议题型',
      status: 'Active',
      aiMode: '协作',
      members: 3,
      summary: '围绕中型客户预算审批、ROI 证明和销售推进阻塞进行讨论。',
    };
    const workspace = buildChannelWorkspace(
      channel,
      [
        {
          id: 'member-owner',
          channelId: 'channel-sales',
          name: '销售负责人',
          kind: 'human',
          role: '频道创建者',
          presence: 'online',
          isAdmin: true,
        },
        {
          id: 'member-ai',
          channelId: 'channel-sales',
          name: 'AI 专家同事',
          kind: 'ai',
          role: '专家同事',
          presence: 'online',
          aiMode: '协作',
        },
      ],
      [
        {
          id: 'message-1',
          channelId: 'channel-sales',
          authorId: 'member-owner',
          authorName: '销售负责人',
          authorKind: 'human',
          authorRole: '频道创建者',
          content: 'champion 无法把价值讲给预算委员会。',
          createdAt: '2026-05-20T09:00:00.000Z',
          kind: 'message',
        },
      ],
      [
        {
          id: 'topic-roi-proof',
          title: 'ROI 证明材料',
          status: 'Active',
          heat: 86,
          channelIds: ['channel-sales'],
          change: 'Rising',
        },
        {
          id: 'topic-budget-approval',
          title: '预算审批链条',
          status: 'Emerging',
          heat: 72,
          channelIds: ['channel-sales'],
          change: 'New',
        },
      ],
      [
        {
          id: 'diff-1',
          title: '讨论重心转向 ROI 证明不足',
          type: 'Shifted',
          channelId: 'channel-sales',
          evidenceCount: 4,
          confidence: 0.82,
          suggestedAction: '启动研究任务。',
        },
      ],
      [
        {
          id: 'action-1',
          title: '生成 ROI 证明材料调研任务',
          riskLevel: 'L1',
          priority: 'P1',
          status: 'Running',
        },
      ],
    );
    const idea: IdeaRecord = {
      id: 'idea-roi',
      title: '行业化 ROI 证明材料',
      status: 'Project Candidate',
      summary: '帮助 champion 在内部预算审批中证明采购价值。',
      sourceChannelId: 'channel-sales',
      relatedTopicIds: ['topic-roi-proof', 'topic-budget-approval'],
      evidence: [{ id: 'ev-1', label: '3 个客户反馈审批材料不足', strength: 0.8 }],
      assumptions: [{ id: 'asm-1', label: 'ROI 材料提高内部推动能力', status: 'supported' }],
      successMetrics: ['预算审批阶段推进率'],
      risks: ['客户不信任 ROI 假设'],
      knowledgeLinks: ['knowledge-budget-approval'],
      productType: '运营实验型',
    };

    const summary = buildChannelSummarySnapshot(workspace, [idea], [
      {
        id: 'kc-diff-1',
        type: 'CognitiveDiff',
        title: '预算审批链条成为新增高频主题',
        summary: '预算审批链条成为新增高频主题',
        sourceChannelId: 'channel-sales',
        evidenceIds: ['diff-1'],
        confidence: 0.74,
        sensitivity: 'internal',
        reviewStatus: 'auto_synced_temporary',
        targetZone: '临时区',
      },
    ]);

    expect(summary.primaryTheme).toBe('ROI 证明材料');
    expect(summary.relationships).toContain('ROI 证明材料 ↔ 预算审批链条');
    expect(summary.tacitPatterns[0]).toContain('champion');
    expect(summary.scenarios[0]).toContain('预算委员会');
    expect(summary.openQuestions[0]).toContain('行业');
    expect(summary.knowledgeCandidates).toEqual(['预算审批链条成为新增高频主题']);
    expect(summary.relatedIdeas).toEqual(['行业化 ROI 证明材料']);
  });
});

describe('buildChannelKnowledgePacket', () => {
  it('turns channel tacit knowledge into a permissioned knowledge-base handoff packet', () => {
    const channel: Channel = {
      id: 'channel-sales',
      name: '中型客户转化',
      type: '议题型',
      status: 'Active',
      aiMode: '协作',
      members: 3,
      summary: '围绕中型客户预算审批、ROI 证明和销售推进阻塞进行讨论。',
    };
    const workspace = buildChannelWorkspace(
      channel,
      [
        {
          id: 'member-owner',
          channelId: 'channel-sales',
          name: '销售负责人',
          kind: 'human',
          role: '频道创建者',
          presence: 'online',
          isAdmin: true,
        },
        {
          id: 'member-ai',
          channelId: 'channel-sales',
          name: 'AI 专家同事',
          kind: 'ai',
          role: '专家同事',
          presence: 'online',
          aiMode: '协作',
        },
      ],
      [
        {
          id: 'message-1',
          channelId: 'channel-sales',
          authorId: 'member-owner',
          authorName: '销售负责人',
          authorKind: 'human',
          authorRole: '频道创建者',
          content: 'champion 无法把价值讲给预算委员会。',
          createdAt: '2026-05-20T09:00:00.000Z',
          kind: 'message',
        },
      ],
      [
        {
          id: 'topic-roi-proof',
          title: 'ROI 证明材料',
          status: 'Active',
          heat: 86,
          channelIds: ['channel-sales'],
          change: 'Rising',
        },
        {
          id: 'topic-budget-approval',
          title: '预算审批链条',
          status: 'Emerging',
          heat: 72,
          channelIds: ['channel-sales'],
          change: 'New',
        },
      ],
      [
        {
          id: 'diff-1',
          title: '讨论重心转向 ROI 证明不足',
          type: 'Shifted',
          channelId: 'channel-sales',
          evidenceCount: 4,
          confidence: 0.82,
          suggestedAction: '启动研究任务。',
        },
      ],
      [
        {
          id: 'action-1',
          title: '生成 ROI 证明材料调研任务',
          riskLevel: 'L1',
          priority: 'P1',
          status: 'Running',
        },
      ],
    );
    const summary = buildChannelSummarySnapshot(workspace, [], []);

    const packet = buildChannelKnowledgePacket(workspace, summary, [], [], '2026-05-20T12:00:00.000Z');

    expect(packet).toMatchObject({
      id: 'ckp-channel-sales-2026-05-20',
      sourceChannelId: 'channel-sales',
      targetKnowledgeBase: 'external-knowledge-base',
      reviewStatus: 'pending_admin_review',
      sensitivity: 'internal',
      permission: {
        visibility: 'channel_members',
        requiresAdminApproval: true,
        adminRole: '频道创建者',
      },
    });
    expect(packet.blocks.map((block) => block.type)).toEqual([
      'relationship',
      'pattern',
      'scenario',
      'open_question',
    ]);
    expect(packet.vectorHints.topics).toEqual(['ROI 证明材料', '预算审批链条']);
    expect(packet.vectorHints.retrievalScenarios[0]).toContain('预算委员会');
    expect(packet.traceability.messageIds).toEqual(['message-1']);
    expect(packet.traceability.diffIds).toEqual(['diff-1']);
  });

  it('lets a channel admin approve the packet for knowledge-base sync', () => {
    const packet = buildChannelKnowledgePacket(
      buildChannelWorkspace(
        {
          id: 'channel-sales',
          name: '中型客户转化',
          type: '议题型',
          status: 'Active',
          aiMode: '协作',
          members: 1,
          summary: '围绕中型客户预算审批、ROI 证明和销售推进阻塞进行讨论。',
        },
        [],
        [],
        [],
        [],
        [],
      ),
      {
        channelId: 'channel-sales',
        updatedAt: '2026-05-20T12:00:00.000Z',
        primaryTheme: 'ROI 证明材料',
        consensus: [],
        relationships: ['ROI 证明材料 ↔ 预算审批链条'],
        tacitPatterns: ['champion 能否把价值转译给预算委员会，是中型客户推进的关键默会模式。'],
        scenarios: ['销售需要帮助 champion 在预算委员会前复述采购价值。'],
        openQuestions: ['优先选择哪些行业进入试点？'],
        knowledgeCandidates: [],
        relatedIdeas: [],
        evidenceTrailCount: 0,
      },
      [],
      [],
      '2026-05-20T12:00:00.000Z',
    );

    const result = reviewChannelKnowledgePacket(packet, 'approve', '销售负责人');

    expect(result.item.reviewStatus).toBe('approved_for_sync');
    expect(result.auditEvent).toMatchObject({
      action: 'channel_knowledge.approved',
      actor: '销售负责人',
      targetId: 'ckp-channel-sales-2026-05-20',
      targetType: 'ChannelKnowledgePacket',
    });
  });
});

describe('channel idea candidates', () => {
  const channel: Channel = {
    id: 'channel-sales',
    name: '中型客户转化',
    type: '议题型',
    status: 'Active',
    aiMode: '协作',
    members: 3,
    summary: '围绕中型客户预算审批、ROI 证明和销售推进阻塞进行讨论。',
  };
  const workspace = buildChannelWorkspace(
    channel,
    [
      {
        id: 'member-owner',
        channelId: 'channel-sales',
        name: '销售负责人',
        kind: 'human',
        role: '频道创建者',
        presence: 'online',
        isAdmin: true,
      },
      {
        id: 'member-ai',
        channelId: 'channel-sales',
        name: 'AI 专家同事',
        kind: 'ai',
        role: '专家同事',
        presence: 'online',
        aiMode: '协作',
      },
    ],
    [
      {
        id: 'message-1',
        channelId: 'channel-sales',
        authorId: 'member-owner',
        authorName: '销售负责人',
        authorKind: 'human',
        authorRole: '频道创建者',
        content: 'champion 无法把价值讲给预算委员会。',
        createdAt: '2026-05-20T09:00:00.000Z',
        kind: 'message',
      },
    ],
    [
      {
        id: 'topic-roi-proof',
        title: 'ROI 证明材料',
        status: 'Active',
        heat: 86,
        channelIds: ['channel-sales'],
        change: 'Rising',
      },
      {
        id: 'topic-budget-approval',
        title: '预算审批链条',
        status: 'Emerging',
        heat: 72,
        channelIds: ['channel-sales'],
        change: 'New',
      },
    ],
    [
      {
        id: 'diff-1',
        title: '讨论重心转向 ROI 证明不足',
        type: 'Shifted',
        channelId: 'channel-sales',
        evidenceCount: 4,
        confidence: 0.82,
        suggestedAction: '启动研究任务。',
      },
    ],
    [],
  );
  const summary = buildChannelSummarySnapshot(workspace, [], [], '2026-05-21T09:00:00.000Z');
  const packet = buildChannelKnowledgePacket(workspace, summary, [], [], '2026-05-21T09:00:00.000Z');

  it('turns a channel summary and knowledge packet into a reviewable Idea candidate', () => {
    const candidate = buildChannelIdeaCandidate(
      workspace,
      summary,
      packet,
      '2026-05-21T09:00:00.000Z',
    );

    expect(candidate).toMatchObject({
      id: 'cic-channel-sales-2026-05-21',
      sourceChannelId: 'channel-sales',
      sourceKnowledgePacketId: 'ckp-channel-sales-2026-05-21',
      reviewStatus: 'suggested',
      title: '预算委员会价值转译助手',
      idea: {
        id: 'idea-channel-sales-2026-05-21',
        title: '预算委员会价值转译助手',
        status: 'Enriched Idea',
        sourceChannelId: 'channel-sales',
        relatedTopicIds: ['topic-roi-proof', 'topic-budget-approval'],
        productType: 'AI Agent/自动化型',
      },
    });
    expect(candidate.rationale[0]).toContain('ROI 证明材料 ↔ 预算审批链条');
    expect(candidate.idea.summary).toContain('champion');
    expect(candidate.idea.evidence.map((item) => item.id)).toEqual([
      'cic-channel-sales-2026-05-21-evidence-messages',
      'cic-channel-sales-2026-05-21-evidence-diffs',
    ]);
    expect(candidate.idea.assumptions.map((item) => item.status)).toEqual(['supported', 'needs-experiment']);
    expect(candidate.idea.successMetrics).toContain('预算审批阶段推进率');
    expect(candidate.idea.knowledgeLinks).toEqual(['ckp-channel-sales-2026-05-21']);
  });

  it('lets a channel admin accept the candidate into the Idea Center research flow', () => {
    const candidate = buildChannelIdeaCandidate(
      workspace,
      summary,
      packet,
      '2026-05-21T09:00:00.000Z',
    );

    const result = reviewChannelIdeaCandidate(candidate, 'accept', '销售负责人');

    expect(result.item.reviewStatus).toBe('accepted_for_research');
    expect(result.item.idea.status).toBe('Researching');
    expect(result.auditEvent).toMatchObject({
      action: 'idea_candidate.accepted',
      actor: '销售负责人',
      targetId: 'cic-channel-sales-2026-05-21',
      targetType: 'ChannelIdeaCandidate',
    });
    expect(buildAiEventPanelContext(result.auditEvent)).toMatchObject({
      primaryActionLabel: '查看 Idea 池',
      primaryView: 'ideas',
    });
  });
});

describe('composeChannelMessage', () => {
  const channel: Channel = {
    id: 'channel-sales',
    name: '中型客户转化',
    type: '议题型',
    status: 'Active',
    aiMode: '协作',
    members: 3,
    summary: '围绕中型客户预算审批、ROI 证明和销售推进阻塞进行讨论。',
  };
  const human: ChannelMember = {
    id: 'member-owner',
    channelId: 'channel-sales',
    name: '销售负责人',
    kind: 'human',
    role: '频道创建者',
    presence: 'online',
    isAdmin: true,
  };
  const ai: ChannelMember = {
    id: 'member-ai',
    channelId: 'channel-sales',
    name: 'AI 专家同事',
    kind: 'ai',
    role: '专家同事',
    presence: 'online',
    aiMode: '协作',
  };

  it('creates a human channel message without AI intervention for ordinary text', () => {
    const result = composeChannelMessage({
      channel,
      content: '客户希望能直接复用一页 ROI 材料。',
      currentMessageCount: 2,
      humanActor: human,
      aiActor: ai,
      now: '2026-05-20T12:00:00.000Z',
    });

    expect(result.messages).toHaveLength(1);
    expect(result.messages[0]).toMatchObject({
      id: 'message-channel-sales-3',
      authorName: '销售负责人',
      kind: 'message',
      content: '客户希望能直接复用一页 ROI 材料。',
    });
    expect(result.auditEvent).toBeUndefined();
    expect(result.openSmartLink).toBeUndefined();
  });

  it('preserves quoted message context when composing a reply', () => {
    const quotedMessage = {
      id: 'message-channel-sales-2',
      channelId: channel.id,
      authorId: 'member-product',
      authorKind: 'human' as const,
      authorName: '产品经理',
      authorRole: '产品',
      content: '客户希望 ROI 证明材料能被 champion 原样转发给预算委员会。',
      createdAt: '2026-05-20T11:58:00.000Z',
      kind: 'message' as const,
    };

    const result = composeChannelMessage({
      channel,
      content: '赞同，先围绕转发场景设计实验。',
      currentMessageCount: 2,
      humanActor: human,
      now: '2026-05-20T12:00:00.000Z',
      replyToMessage: quotedMessage,
    });

    expect(result.messages[0]).toMatchObject({
      replyToAuthorName: '产品经理',
      replyToContentPreview: '客户希望 ROI 证明材料能被 champion 原样转发给预算委员会。',
      replyToMessageId: 'message-channel-sales-2',
    });
  });

  it('composes shared posts as structured channel messages', () => {
    const result = composeChannelMessage({
      channel,
      content: '外部文章里有一个很像我们当前问题的预算审批场景。',
      currentMessageCount: 2,
      humanActor: human,
      now: '2026-05-20T12:02:00.000Z',
      sharedPost: {
        title: '预算审批场景案例',
        url: 'https://example.com/budget-case',
        sourceLabel: '外部扫描',
      },
    });

    expect(result.messages[0]).toMatchObject({
      kind: 'shared_post',
      sharedPost: {
        sourceLabel: '外部扫描',
        title: '预算审批场景案例',
        url: 'https://example.com/budget-case',
      },
    });
  });

  it('preserves source refs on composed human messages', () => {
    const result = composeChannelMessage({
      channel,
      content: '下一步：补充 ROI 决策人反对证据。',
      currentMessageCount: 2,
      humanActor: human,
      now: '2026-05-20T12:03:00.000Z',
      sourceRefs: ['huddle-note:note-1', 'channel:channel-sales', 'huddle-note:note-1', ''],
    });

    expect(result.messages[0].sourceRefs).toEqual(['huddle-note:note-1', 'channel:channel-sales']);
  });

  it('adds an AI insight, audit event, and summary jump when the user mentions @AI', () => {
    const result = composeChannelMessage({
      channel,
      content: '@AI 帮我提炼这里的默会知识，尤其是 champion 和预算委员会的关系。',
      currentMessageCount: 2,
      humanActor: human,
      aiActor: ai,
      now: '2026-05-20T12:00:00.000Z',
    });

    expect(result.messages).toHaveLength(2);
    expect(result.messages[1]).toMatchObject({
      id: 'message-channel-sales-4-ai',
      authorName: 'AI 专家同事',
      kind: 'ai_insight',
    });
    expect(result.messages[1].content).toContain('默会知识');
    expect(result.openSmartLink).toBe('summary');
    expect(result.auditEvent).toMatchObject({
      action: 'channel.ai_intervened',
      targetId: 'channel-sales',
      targetType: 'Channel',
      actor: 'AI 专家同事',
    });
  });
});

describe('resolveAiEventPanelState', () => {
  const event: AuditEvent = {
    id: 'audit-1',
    action: 'learning.synced',
    actor: 'knowledge-admin',
    targetId: 'learning-1',
    targetType: 'WorkOrderLearningEntry',
    summary: '同步执行学习到知识库',
    createdAt: new Date(0).toISOString(),
  };

  it('keeps the AI event panel hidden when there are no trigger events and the user did not open it', () => {
    expect(resolveAiEventPanelState([], false)).toMatchObject({
      isVisible: false,
      triggerCount: 0,
    });
  });

  it('shows the AI event panel after a trigger event or user request', () => {
    expect(resolveAiEventPanelState([event], false)).toMatchObject({
      isVisible: true,
      triggerCount: 1,
      latestEvent: event,
    });
    expect(resolveAiEventPanelState([], true)).toMatchObject({
      isVisible: true,
      triggerCount: 0,
    });
  });

  it('allows the user to dismiss existing AI events until a new trigger opens it again', () => {
    expect(resolveAiEventPanelState([event], false, true)).toMatchObject({
      isVisible: false,
      triggerCount: 1,
      latestEvent: event,
    });
  });

  it('does not auto-open the AI event panel for quiet channel member governance events', () => {
    const memberEvent: AuditEvent = {
      id: 'audit-member-invited',
      action: 'channel.member_invited',
      actor: '销售负责人',
      targetId: 'member-ops',
      targetType: 'ChannelMember',
      summary: '邀请运营负责人加入 B2C',
      createdAt: new Date(0).toISOString(),
    };
    const approvalEvent: AuditEvent = {
      id: 'audit-governance-rejected',
      action: 'governance.approval_rejected',
      actor: '销售负责人',
      targetId: 'member-ops',
      targetType: 'ChannelMember',
      summary: '拒绝邀请运营负责人加入 B2C',
      createdAt: new Date(0).toISOString(),
    };
    const aiRoleEvent: AuditEvent = {
      id: 'audit-ai-role-added',
      action: 'channel.ai_role_added',
      actor: '销售负责人',
      targetId: 'member-ai-growth',
      targetType: 'ChannelMember',
      summary: '添加 AI 增长分析师到 B2C',
      createdAt: new Date(0).toISOString(),
    };
    const aiRoleUpdatedEvent: AuditEvent = {
      id: 'audit-ai-role-updated',
      action: 'channel.ai_role_updated',
      actor: '销售负责人',
      targetId: 'member-ai-growth',
      targetType: 'ChannelMember',
      summary: '调整 AI 增长分析师参与模式',
      createdAt: new Date(0).toISOString(),
    };

    expect(resolveAiEventPanelState([memberEvent], false)).toMatchObject({
      isVisible: false,
      triggerCount: 0,
      latestEvent: undefined,
    });
    expect(resolveAiEventPanelState([approvalEvent], false)).toMatchObject({
      isVisible: false,
      triggerCount: 0,
      latestEvent: undefined,
    });
    expect(resolveAiEventPanelState([aiRoleEvent], false)).toMatchObject({
      isVisible: false,
      triggerCount: 0,
      latestEvent: undefined,
    });
    expect(resolveAiEventPanelState([aiRoleUpdatedEvent], false)).toMatchObject({
      isVisible: false,
      triggerCount: 0,
      latestEvent: undefined,
    });
    expect(resolveAiEventPanelState([memberEvent], true)).toMatchObject({
      isVisible: true,
      triggerCount: 0,
      latestEvent: undefined,
    });
  });
});

describe('buildAiEventPanelContext', () => {
  it('maps the latest AI event to a source label and recommended navigation target', () => {
    const event: AuditEvent = {
      id: 'audit-channel-sales-channel.ai_intervened',
      action: 'channel.ai_intervened',
      actor: 'AI 专家同事',
      targetId: 'channel-sales',
      targetType: 'Channel',
      summary: 'AI 专家同事已介入频道讨论并更新每日洞察建议',
      createdAt: new Date(0).toISOString(),
    };

    expect(buildAiEventPanelContext(event)).toMatchObject({
      sourceLabel: '频道讨论',
      primaryActionLabel: '打开每日洞察',
      primaryView: 'channels',
    });
  });
});

describe('buildProjectInitiationPackage', () => {
  it('builds a project package draft with assumptions, risks, metrics, and knowledge links from an idea', () => {
    const idea: IdeaRecord = {
      id: 'idea-roi',
      title: '行业化 ROI 证明材料',
      status: 'Project Candidate',
      summary: '帮助中型客户 champion 完成内部预算审批。',
      sourceChannelId: 'channel-sales',
      relatedTopicIds: ['topic-roi-proof'],
      evidence: [{ id: 'ev-1', label: '3 个客户反馈审批材料不足', strength: 0.8 }],
      assumptions: [{ id: 'asm-1', label: 'ROI 材料会提高阶段推进率', status: 'supported' }],
      successMetrics: ['预算审批阶段推进率'],
      risks: ['客户不信任 ROI 假设'],
      knowledgeLinks: ['knowledge-budget-approval'],
      productType: '运营实验型',
    };

    const projectPackage = buildProjectInitiationPackage(idea);

    expect(projectPackage.status).toBe('draft');
    expect(projectPackage.ideaId).toBe('idea-roi');
    expect(projectPackage.projectType).toBe('运营实验型');
    expect(projectPackage.summary.readinessScore).toBe(76);
    expect(projectPackage.assumptions).toHaveLength(1);
    expect(projectPackage.risks[0].description).toBe('客户不信任 ROI 假设');
    expect(projectPackage.knowledgeLinks[0].id).toBe('knowledge-budget-approval');
  });

  it('carries structured counter evidence into the project evidence graph', () => {
    const idea: IdeaRecord = {
      id: 'idea-roi',
      title: '行业化 ROI 证明材料',
      status: 'Project Candidate',
      summary: '帮助中型客户 champion 完成内部预算审批。',
      sourceChannelId: 'channel-sales',
      relatedTopicIds: ['topic-roi-proof'],
      evidence: [{ id: 'ev-1', label: '3 个客户反馈审批材料不足', strength: 0.8 }],
      counterEvidence: [
        {
          id: 'ce-no-roi-material-needed',
          label: '预算委员会样本中有客户明确表示无需 ROI 材料',
          strength: 0.64,
        },
      ],
      assumptions: [{ id: 'asm-1', label: 'ROI 材料会提高阶段推进率', status: 'unverified' }],
      successMetrics: ['预算审批阶段推进率'],
      risks: ['客户不信任 ROI 假设'],
      knowledgeLinks: ['knowledge-budget-approval'],
      productType: '运营实验型',
    };

    const projectPackage = buildProjectInitiationPackage(idea);

    expect(projectPackage.evidenceGraph.nodeRefs).toContain('counter_evidence:ce-no-roi-material-needed');
    expect(projectPackage.evidenceGraph.links).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          confidence: 0.64,
          fromRef: 'counter_evidence:ce-no-roi-material-needed',
          relationship: 'contradicts',
          toRef: 'hypothesis:asm-1',
        }),
      ]),
    );
  });

  it('derives Agent research artifact provenance from accepted Idea evidence', () => {
    const idea: IdeaRecord = {
      id: 'idea-roi',
      title: '行业化 ROI 证明材料',
      status: 'Project Candidate',
      summary: '帮助中型客户 champion 完成内部预算审批。',
      sourceChannelId: 'channel-sales',
      relatedTopicIds: ['topic-roi-proof'],
      evidence: [
        { id: 'ev-1', label: '3 个客户反馈审批材料不足', strength: 0.8 },
        {
          id: 'ev-agent-artifact-research-artifact-market',
          label: '市场格局研究：行业化 ROI 证明材料已形成可复核的结构化结论。',
          strength: 0.82,
        },
      ],
      assumptions: [{ id: 'asm-1', label: 'ROI 材料会提高阶段推进率', status: 'supported' }],
      successMetrics: ['预算审批阶段推进率'],
      risks: ['客户不信任 ROI 假设'],
      knowledgeLinks: ['knowledge-budget-approval'],
      productType: '运营实验型',
    };

    const projectPackage = buildProjectInitiationPackage(idea);

    expect(projectPackage.traceability.agentResearchArtifactIds).toEqual(['research-artifact-market']);
    expect(projectPackage.evidenceGraph.nodeRefs).toEqual(
      expect.arrayContaining(['agent_research_artifact:research-artifact-market']),
    );
    expect(projectPackage.evidenceGraph.links).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          fromRef: 'agent_research_artifact:research-artifact-market',
          relationship: 'derived_from',
          toRef: 'evidence:ev-agent-artifact-research-artifact-market',
        }),
      ]),
    );
  });

  it('keeps an auditable Signal -> Opportunity -> Idea -> Evidence -> Hypotheses traceability chain', () => {
    const idea: IdeaRecord = {
      id: 'idea-roi',
      title: '行业化 ROI 证明材料',
      status: 'Project Candidate',
      summary: '帮助中型客户 champion 完成内部预算审批。',
      sourceChannelId: 'channel-sales',
      relatedTopicIds: ['topic-roi-proof'],
      evidence: [{ id: 'ev-1', label: '3 个客户反馈审批材料不足', strength: 0.8 }],
      assumptions: [{ id: 'asm-1', label: 'ROI 材料会提高阶段推进率', status: 'supported' }],
      successMetrics: ['预算审批阶段推进率'],
      risks: ['客户不信任 ROI 假设'],
      knowledgeLinks: ['knowledge-budget-approval'],
      productType: '运营实验型',
    };
    const signal: Signal = {
      id: 'signal-budget-approval',
      title: '预算审批材料不足成为高频阻塞',
      summary: '销售复盘和外部扫描都指向 ROI 论证材料缺口。',
      signalType: 'knowledge_gap',
      sourceRef: { type: 'channel_message', id: 'msg-1', label: '销售复盘' },
      channelIds: ['channel-sales'],
      evidenceRefs: ['ev-1'],
      ontologyRefs: ['ontology:sales-budget-approval'],
      confidence: 0.86,
      heat: 78,
      status: 'promoted_to_opportunity',
      recommendedAction: 'promote_opportunity',
      sensitivity: 'internal',
      permission: {
        visibility: 'channel_members',
        sourceChannelId: 'channel-sales',
        requiresSourceChannelAdminConfirmation: true,
        requiresTargetChannelAdminConfirmation: false,
      },
      tags: ['roi', 'budget'],
      relatedIdeaIds: ['idea-roi'],
      createdAt: new Date(0).toISOString(),
      updatedAt: new Date(0).toISOString(),
    };
    const opportunity: Opportunity = {
      id: 'opp-budget-roi',
      title: '预算审批 ROI 证明机会',
      summary: '把预算审批阻塞转成可复用的行业化证明材料。',
      status: 'ready_for_project',
      ownerRole: '增长 PM',
      channelIds: ['channel-sales'],
      signalIds: ['signal-budget-approval'],
      sourceRefs: [signal.sourceRef],
      evidenceRefs: ['ev-1'],
      ontologyRefs: ['ontology:sales-budget-approval'],
      relatedIdeaIds: ['idea-roi'],
      hypothesisIds: ['hyp-roi-approval'],
      knowledgeInteractionIds: ['knowledge-intake-1'],
      heatScore: 82,
      evidenceStrength: 0.8,
      knowledgeSupport: 0.7,
      businessImpact: 0.76,
      riskLevel: 'L1',
      createdAt: new Date(0).toISOString(),
      updatedAt: new Date(0).toISOString(),
    };
    const hypothesis: HypothesisRecord = {
      id: 'hyp-roi-approval',
      opportunityId: 'opp-budget-roi',
      statement: '行业化 ROI 材料会提高预算审批阶段推进率',
      status: 'supported',
      evidenceRefs: ['ev-1'],
      ontologyRefs: ['ontology:sales-budget-approval'],
      ownerRole: 'AI 研究员',
      createdAt: new Date(0).toISOString(),
      updatedAt: new Date(0).toISOString(),
    };
    const evidenceGraph: EvidenceGraph = {
      id: 'graph-opp-budget-roi',
      opportunityId: 'opp-budget-roi',
      nodeRefs: ['signal:signal-budget-approval', 'opportunity:opp-budget-roi', 'idea:idea-roi', 'evidence:ev-1', 'hypothesis:hyp-roi-approval'],
      links: [
        {
          id: 'link-signal-evidence',
          fromRef: 'signal:signal-budget-approval',
          toRef: 'evidence:ev-1',
          relationship: 'supports',
          confidence: 0.82,
        },
      ],
      ontologyRefs: ['ontology:sales-budget-approval'],
      updatedAt: new Date(0).toISOString(),
    };

    const projectPackage = buildProjectInitiationPackage(idea, {
      opportunity,
      signals: [signal],
      hypotheses: [hypothesis],
      evidenceGraph,
      decisionLog: [
        {
          id: 'decision-approve-research',
          at: new Date(0).toISOString(),
          actor: '频道管理员',
          decision: 'ready_for_project',
          summary: '确认该机会进入立项包草案。',
          sourceRefs: ['opp-budget-roi', 'signal-budget-approval'],
        },
      ],
    });

    expect(projectPackage.traceability).toMatchObject({
      ideaId: 'idea-roi',
      opportunityId: 'opp-budget-roi',
      signalIds: ['signal-budget-approval'],
      evidenceRefs: ['ev-1'],
      hypothesisIds: ['hyp-roi-approval'],
      ontologyRefs: ['ontology:sales-budget-approval'],
      knowledgeInteractionIds: ['knowledge-intake-1'],
    });
    expect(projectPackage.hypothesisLedger[0]).toMatchObject({
      id: 'hyp-roi-approval',
      statement: '行业化 ROI 材料会提高预算审批阶段推进率',
      evidenceRefs: ['ev-1'],
    });
    expect(projectPackage.evidenceGraph.nodeRefs).toEqual(
      expect.arrayContaining(['signal:signal-budget-approval', 'opportunity:opp-budget-roi', 'idea:idea-roi']),
    );
    expect(projectPackage.decisionLog[0].decision).toBe('ready_for_project');
  });
});

describe('evaluateProjectQualityGate', () => {
  it('allows a project draft when required evidence, assumptions, metrics, risks, and knowledge links exist', () => {
    const idea: IdeaRecord = {
      id: 'idea-roi',
      title: '行业化 ROI 证明材料',
      status: 'Project Candidate',
      summary: '帮助中型客户 champion 完成内部预算审批。',
      sourceChannelId: 'channel-sales',
      relatedTopicIds: ['topic-roi-proof'],
      evidence: [{ id: 'ev-1', label: '3 个客户反馈审批材料不足', strength: 0.8 }],
      assumptions: [{ id: 'asm-1', label: 'ROI 材料会提高阶段推进率', status: 'supported' }],
      successMetrics: ['预算审批阶段推进率'],
      risks: ['客户不信任 ROI 假设'],
      knowledgeLinks: ['knowledge-budget-approval'],
      productType: '运营实验型',
    };

    const gate = evaluateProjectQualityGate(idea);

    expect(gate.canCreateDraft).toBe(true);
    expect(gate.checks.every((check) => check.passed)).toBe(true);
  });

  it('blocks a project draft when metrics and knowledge links are missing', () => {
    const idea: IdeaRecord = {
      id: 'idea-weak',
      title: '模糊想法',
      status: 'Raw Idea',
      summary: '还没有明确论证。',
      sourceChannelId: 'channel-sales',
      relatedTopicIds: [],
      evidence: [],
      assumptions: [],
      successMetrics: [],
      risks: [],
      knowledgeLinks: [],
      productType: '产品功能型',
    };

    const gate = evaluateProjectQualityGate(idea);

    expect(gate.canCreateDraft).toBe(false);
    expect(gate.blockers).toContain('至少一条证据');
    expect(gate.blockers).toContain('至少一个成功指标');
    expect(gate.blockers).toContain('至少一个知识库引用或知识缺口说明');
  });

  it('blocks a project draft when hypothesis ledger is empty or the knowledge platform reports conflicts', () => {
    const idea: IdeaRecord = {
      id: 'idea-roi',
      title: '行业化 ROI 证明材料',
      status: 'Project Candidate',
      summary: '帮助中型客户 champion 完成内部预算审批。',
      sourceChannelId: 'channel-sales',
      relatedTopicIds: ['topic-roi-proof'],
      evidence: [{ id: 'ev-1', label: '3 个客户反馈审批材料不足', strength: 0.8 }],
      assumptions: [{ id: 'asm-1', label: 'ROI 材料会提高阶段推进率', status: 'supported' }],
      successMetrics: ['预算审批阶段推进率'],
      risks: ['客户不信任 ROI 假设'],
      knowledgeLinks: ['knowledge-budget-approval'],
      productType: '运营实验型',
    };

    const gate = evaluateProjectQualityGate(idea, {
      hypotheses: [],
      knowledgeConflictRefs: ['knowledge-conflict-roi-model'],
    });

    expect(gate.canCreateDraft).toBe(false);
    expect(gate.blockers).toContain('假设台账已生成');
    expect(gate.blockers).toContain('知识库冲突已清理');
  });

  it('derives project quality blockers from related failed knowledge interactions', () => {
    const idea: IdeaRecord = {
      id: 'idea-roi',
      title: '行业化 ROI 证明材料',
      status: 'Project Candidate',
      summary: '帮助中型客户 champion 完成内部预算审批。',
      sourceChannelId: 'channel-sales',
      relatedTopicIds: ['topic-roi-proof'],
      evidence: [{ id: 'ev-1', label: '3 个客户反馈审批材料不足', strength: 0.8 }],
      assumptions: [{ id: 'asm-1', label: 'ROI 材料会提高阶段推进率', status: 'supported' }],
      successMetrics: ['预算审批阶段推进率'],
      risks: ['客户不信任 ROI 假设'],
      knowledgeLinks: ['ontology:budget-approval'],
      productType: '运营实验型',
    };
    const opportunity: Opportunity = {
      id: 'opp-roi',
      title: 'ROI 证明机会',
      summary: '中型客户预算审批需要更可信材料。',
      status: 'validating',
      channelIds: ['channel-sales'],
      signalIds: ['signal-roi'],
      sourceRefs: [],
      evidenceRefs: ['ev-1'],
      ontologyRefs: ['ontology:budget-approval'],
      relatedIdeaIds: ['idea-roi'],
      hypothesisIds: ['hyp-roi'],
      knowledgeInteractionIds: ['knowledge-interaction-conflict'],
      heatScore: 82,
      evidenceStrength: 0.8,
      knowledgeSupport: 0.7,
      businessImpact: 0.85,
      riskLevel: 'L1',
      createdAt: '2026-05-21T10:00:00.000Z',
      updatedAt: '2026-05-21T10:00:00.000Z',
    };
    const interactions: KnowledgeInteractionRecord[] = [
      {
        id: 'knowledge-interaction-conflict',
        direction: 'knowledge_to_cognitive_os',
        status: 'failed',
        summary: '知识库发现“预算委员会”在 B2C 和 C2B 本体中的定义冲突。',
        channelId: 'channel-sales',
        opportunityId: 'opp-roi',
        knowledgeBaseRef: 'ontology:budget-approval',
        ontologyRefs: ['ontology:budget-approval'],
        sourceRefs: ['idea:idea-roi'],
        createdAt: '2026-05-21T10:00:00.000Z',
        updatedAt: '2026-05-21T10:00:00.000Z',
      },
      {
        id: 'knowledge-interaction-unrelated',
        direction: 'knowledge_to_cognitive_os',
        status: 'failed',
        summary: '知识库发现不相关频道的本体冲突。',
        channelId: 'channel-product',
        opportunityId: 'opp-unrelated',
        ontologyRefs: ['ontology:unrelated'],
        sourceRefs: ['idea:idea-other'],
        createdAt: '2026-05-21T10:00:00.000Z',
        updatedAt: '2026-05-21T10:00:00.000Z',
      },
    ];

    const conflictRefs = resolveProjectKnowledgeConflictRefs({
      idea,
      interactions,
      opportunity,
    });
    const gate = evaluateProjectQualityGate(idea, { knowledgeConflictRefs: conflictRefs });

    expect(conflictRefs).toEqual(['knowledge-interaction-conflict']);
    expect(gate.canCreateDraft).toBe(false);
    expect(gate.blockers).toContain('知识库冲突已清理');

    expect(
      resolveProjectKnowledgeConflictRefs({
        idea,
        interactions: interactions.map((interaction) =>
          interaction.id === 'knowledge-interaction-conflict'
            ? { ...interaction, status: 'approved' }
            : interaction,
        ),
        opportunity,
      }),
    ).toEqual([]);
  });
});

describe('buildKnowledgeCandidates', () => {
  it('turns cognitive diffs and ideas into knowledge candidates with evidence and review states', () => {
    const idea: IdeaRecord = {
      id: 'idea-roi',
      title: '行业化 ROI 证明材料',
      status: 'Project Candidate',
      summary: '帮助中型客户 champion 完成内部预算审批。',
      sourceChannelId: 'channel-sales',
      relatedTopicIds: ['topic-roi-proof'],
      evidence: [{ id: 'ev-1', label: '3 个客户反馈审批材料不足', strength: 0.8 }],
      assumptions: [{ id: 'asm-1', label: 'ROI 材料会提高阶段推进率', status: 'supported' }],
      successMetrics: ['预算审批阶段推进率'],
      risks: ['客户不信任 ROI 假设'],
      knowledgeLinks: ['knowledge-budget-approval'],
      productType: '运营实验型',
    };
    const diff: CognitiveDiff = {
      id: 'diff-1',
      title: '预算审批链条成为新增高频主题',
      type: 'Rising',
      channelId: 'channel-sales',
      evidenceCount: 4,
      confidence: 0.74,
      suggestedAction: '建议创建频道：中型客户 ROI 证明机制。',
    };

    const candidates = buildKnowledgeCandidates([idea], [diff]);

    expect(candidates).toHaveLength(2);
    expect(candidates[0]).toMatchObject({
      id: 'kc-diff-1',
      type: 'CognitiveDiff',
      reviewStatus: 'auto_synced_temporary',
      targetZone: '临时区',
    });
    expect(candidates[1]).toMatchObject({
      id: 'kc-idea-roi',
      type: 'IdeaRecord',
      reviewStatus: 'pending_human_review',
      targetZone: '候选区',
    });
    expect(candidates[1].evidenceIds).toEqual(['ev-1']);
  });
});

describe('workflow transitions', () => {
  it('approves an action item and records an audit event', () => {
    const action: ActionItem = {
      id: 'action-1',
      title: '建议创建频道',
      riskLevel: 'L2',
      priority: 'P1',
      status: 'Suggested',
    };

    const result = transitionActionItem(action, 'approve', 'channel-admin');

    expect(result.item.status).toBe('Approved');
    expect(result.auditEvent).toMatchObject({
      action: 'action.approved',
      actor: 'channel-admin',
      targetId: 'action-1',
      targetType: 'ActionItem',
    });
  });

  it('approves a knowledge candidate and records an audit event', () => {
    const candidate = buildKnowledgeCandidates([], [
      {
        id: 'diff-1',
        title: '预算审批链条成为新增高频主题',
        type: 'Rising',
        channelId: 'channel-sales',
        evidenceCount: 4,
        confidence: 0.74,
        suggestedAction: '建议创建频道：中型客户 ROI 证明机制。',
      },
    ])[0];

    const result = reviewKnowledgeCandidate(candidate, 'approve', 'knowledge-admin');

    expect(result.item.reviewStatus).toBe('approved');
    expect(result.auditEvent).toMatchObject({
      action: 'knowledge.approved',
      actor: 'knowledge-admin',
      targetId: 'kc-diff-1',
      targetType: 'KnowledgeCandidate',
    });
  });

  it('submits a project package for approval only when the quality gate passes', () => {
    const idea: IdeaRecord = {
      id: 'idea-roi',
      title: '行业化 ROI 证明材料',
      status: 'Project Candidate',
      summary: '帮助中型客户 champion 完成内部预算审批。',
      sourceChannelId: 'channel-sales',
      relatedTopicIds: ['topic-roi-proof'],
      evidence: [{ id: 'ev-1', label: '3 个客户反馈审批材料不足', strength: 0.8 }],
      assumptions: [{ id: 'asm-1', label: 'ROI 材料会提高阶段推进率', status: 'supported' }],
      successMetrics: ['预算审批阶段推进率'],
      risks: ['客户不信任 ROI 假设'],
      knowledgeLinks: ['knowledge-budget-approval'],
      productType: '运营实验型',
    };
    const projectPackage = buildProjectInitiationPackage(idea);
    const gate = evaluateProjectQualityGate(idea);

    const result = submitProjectPackageForApproval(projectPackage, gate, 'project-owner');

    expect(result.item.status).toBe('pending_approval');
    expect(result.auditEvent.action).toBe('project.submitted_for_approval');
  });

  it('approves a pending project package and records an audit event', () => {
    const idea: IdeaRecord = {
      id: 'idea-roi',
      title: '行业化 ROI 证明材料',
      status: 'Project Candidate',
      summary: '帮助中型客户 champion 完成内部预算审批。',
      sourceChannelId: 'channel-sales',
      relatedTopicIds: ['topic-roi-proof'],
      evidence: [{ id: 'ev-1', label: '3 个客户反馈审批材料不足', strength: 0.8 }],
      assumptions: [{ id: 'asm-1', label: 'ROI 材料会提高阶段推进率', status: 'supported' }],
      successMetrics: ['预算审批阶段推进率'],
      risks: ['客户不信任 ROI 假设'],
      knowledgeLinks: ['knowledge-budget-approval'],
      productType: '运营实验型',
    };
    const projectPackage = {
      ...buildProjectInitiationPackage(idea),
      status: 'pending_approval' as const,
    };

    const result = approveProjectPackage(projectPackage, 'project-admin');

    expect(result.item.status).toBe('approved');
    expect(result.auditEvent).toMatchObject({
      action: 'project.approved',
      actor: 'project-admin',
      targetType: 'ProjectInitiationPackage',
    });
  });
});

describe('buildProductionPipeline', () => {
  const idea: IdeaRecord = {
    id: 'idea-roi',
    title: '行业化 ROI 证明材料',
    status: 'Project Candidate',
    summary: '帮助中型客户 champion 完成内部预算审批。',
    sourceChannelId: 'channel-sales',
    relatedTopicIds: ['topic-roi-proof'],
    evidence: [{ id: 'ev-1', label: '3 个客户反馈审批材料不足', strength: 0.8 }],
    assumptions: [{ id: 'asm-1', label: 'ROI 材料会提高阶段推进率', status: 'supported' }],
    successMetrics: ['预算审批阶段推进率'],
    risks: ['客户不信任 ROI 假设'],
    knowledgeLinks: ['knowledge-budget-approval'],
    productType: '运营实验型',
  };

  it('turns a project package into traceable production workstreams and stage gates', () => {
    const projectPackage = {
      ...buildProjectInitiationPackage(idea),
      status: 'pending_approval' as const,
    };

    const pipeline = buildProductionPipeline(projectPackage);
    const tasks = pipeline.workstreams.flatMap((workstream) => workstream.tasks);

    expect(pipeline.projectPackageId).toBe('pip-idea-roi');
    expect(pipeline.lifecycle).toBe('waiting_project_approval');
    expect(pipeline.workstreams.map((workstream) => workstream.name)).toEqual([
      '研究与定义',
      '方案与生产',
      '上线与学习',
    ]);
    expect(tasks.some((task) => task.linkedAssumptionIds.includes('asm-1'))).toBe(true);
    expect(tasks.some((task) => task.linkedRiskIds.includes('idea-roi-risk-1'))).toBe(true);
    expect(tasks.some((task) => task.linkedKnowledgeIds.includes('knowledge-budget-approval'))).toBe(true);
    expect(tasks.some((task) => task.successMetric === '预算审批阶段推进率')).toBe(true);
    expect(pipeline.stageGates[0]).toMatchObject({
      name: '立项审批',
      status: 'pending_human',
    });
  });

  it('marks the approval gate as passed once the project package is approved', () => {
    const projectPackage = {
      ...buildProjectInitiationPackage(idea),
      status: 'approved' as const,
    };

    const pipeline = buildProductionPipeline(projectPackage);

    expect(pipeline.lifecycle).toBe('ready_for_production');
    expect(pipeline.stageGates[0]).toMatchObject({
      name: '立项审批',
      status: 'passed',
    });
  });

  it('turns production tasks into AI executable work orders with artifacts and traceability', () => {
    const projectPackage = {
      ...buildProjectInitiationPackage(idea),
      status: 'approved' as const,
    };
    const pipeline = buildProductionPipeline(projectPackage);

    const workOrders = buildProductionWorkOrders(pipeline);
    const riskWorkOrder = workOrders.find((workOrder) => workOrder.linkedRiskIds.includes('idea-roi-risk-1'));

    expect(workOrders).toHaveLength(4);
    expect(workOrders[0]).toMatchObject({
      id: 'work-order-pip-idea-roi-task-assumption-asm-1',
      pipelineId: 'pipeline-pip-idea-roi',
      workstreamName: '研究与定义',
      agentRole: 'AI 研究员',
      status: 'ready',
      autonomyLevel: 'L2_execute_with_review',
      linkedAssumptionIds: ['asm-1'],
    });
    expect(workOrders[0].expectedArtifacts).toHaveLength(3);
    expect(riskWorkOrder).toMatchObject({
      status: 'awaiting_human',
      requiresHumanApproval: true,
      autonomyLevel: 'L1_assist',
    });
  });

  it('blocks AI work orders until the production pipeline is approved', () => {
    const projectPackage = {
      ...buildProjectInitiationPackage(idea),
      status: 'pending_approval' as const,
    };
    const pipeline = buildProductionPipeline(projectPackage);

    const workOrders = buildProductionWorkOrders(pipeline);
    const summary = summarizeProductionWorkOrders(workOrders);

    expect(workOrders.every((workOrder) => workOrder.status === 'blocked')).toBe(true);
    expect(workOrders[0].blockedReason).toBe('项目交接尚未进入 ready_for_production');
    expect(summary).toMatchObject({
      total: 4,
      blocked: 4,
      ready: 0,
      approvalRequired: 1,
    });
  });

  it('summarizes the approved pipeline into a production activation plan with ontology nodes and autonomy lanes', () => {
    const projectPackage = {
      ...buildProjectInitiationPackage(idea),
      status: 'approved' as const,
    };
    const pipeline = buildProductionPipeline(projectPackage);
    const workOrders = buildProductionWorkOrders(pipeline);
    const handoff = buildProjectHandoffPayload(projectPackage, pipeline);

    const plan = buildProductionActivationPlan(projectPackage, pipeline, workOrders, handoff);

    expect(plan).toMatchObject({
      id: 'activation-pipeline-pip-idea-roi',
      pipelineId: 'pipeline-pip-idea-roi',
      status: 'ready_to_launch',
      readiness: {
        canLaunch: true,
        blockers: [],
      },
      autonomySummary: {
        l1Assist: 1,
        l2Review: 2,
        l3Autonomous: 1,
        humanApprovalRequired: 1,
      },
    });
    expect(plan.capabilityNodes.map((node) => node.type)).toEqual([
      'agent_capability',
      'knowledge_constraint',
      'risk_control',
      'data_metric',
    ]);
    expect(plan.capabilityNodes.find((node) => node.type === 'knowledge_constraint')).toMatchObject({
      label: 'knowledge-budget-approval',
      sourceRefs: ['knowledge-budget-approval'],
    });
    expect(plan.launchSequence.map((step) => step.status)).toEqual([
      'ready',
      'ready',
      'waiting_human',
      'ready',
    ]);
  });

  it('keeps the production activation plan blocked while approval or project handoff is missing', () => {
    const projectPackage = {
      ...buildProjectInitiationPackage(idea),
      status: 'pending_approval' as const,
    };
    const pipeline = buildProductionPipeline(projectPackage);
    const workOrders = buildProductionWorkOrders(pipeline);
    const handoff = buildProjectHandoffPayload(projectPackage, pipeline);

    const plan = buildProductionActivationPlan(projectPackage, pipeline, workOrders, handoff);

    expect(plan.status).toBe('blocked');
    expect(plan.readiness.canLaunch).toBe(false);
    expect(plan.readiness.blockers).toEqual(['立项包尚未审批通过', '项目系统交接包未就绪']);
    expect(plan.launchSequence.every((step) => step.status === 'blocked')).toBe(true);
  });

  it('moves an AI work order through approval, running, and completion with audit events', () => {
    const projectPackage = {
      ...buildProjectInitiationPackage(idea),
      status: 'approved' as const,
    };
    const pipeline = buildProductionPipeline(projectPackage);
    const riskWorkOrder = buildProductionWorkOrders(pipeline).find((workOrder) =>
      workOrder.linkedRiskIds.includes('idea-roi-risk-1'),
    );
    if (!riskWorkOrder) {
      throw new Error('Risk work order missing');
    }

    const approved = transitionProductionWorkOrder(riskWorkOrder, 'approve', 'project-admin');
    const running = transitionProductionWorkOrder(approved.item, 'start', 'ai-worker');
    const completed = transitionProductionWorkOrder(running.item, 'complete', 'ai-worker');

    expect(approved.item.status).toBe('ready');
    expect(approved.auditEvent.action).toBe('work_order.approved');
    expect(running.item.status).toBe('running');
    expect(running.auditEvent.action).toBe('work_order.started');
    expect(completed.item).toMatchObject({
      status: 'completed',
      expectedArtifacts: [
        { status: 'accepted' },
        { status: 'accepted' },
        { status: 'accepted' },
      ],
    });
    expect(completed.auditEvent).toMatchObject({
      action: 'work_order.completed',
      targetType: 'ProductionWorkOrder',
    });
  });

  it('turns completed AI work orders into learning entries ready for knowledge sync', () => {
    const projectPackage = {
      ...buildProjectInitiationPackage(idea),
      status: 'approved' as const,
    };
    const pipeline = buildProductionPipeline(projectPackage);
    const workOrder = buildProductionWorkOrders(pipeline).find((item) => item.linkedAssumptionIds.includes('asm-1'));
    if (!workOrder) {
      throw new Error('Assumption work order missing');
    }

    const running = transitionProductionWorkOrder(workOrder, 'start', 'ai-worker');
    const completed = transitionProductionWorkOrder(running.item, 'complete', 'ai-worker');
    const learningEntries = buildWorkOrderLearningEntries([workOrder, completed.item]);

    expect(learningEntries).toHaveLength(1);
    expect(learningEntries[0]).toMatchObject({
      id: `learning-${completed.item.id}`,
      workOrderId: completed.item.id,
      pipelineId: 'pipeline-pip-idea-roi',
      type: 'assumption_validation',
      targetKnowledgeZone: '证据库',
      syncStatus: 'ready_to_sync',
      traceability: {
        assumptionIds: ['asm-1'],
        riskIds: [],
        knowledgeIds: [],
      },
    });
    expect(learningEntries[0].sourceArtifactIds).toEqual(
      completed.item.expectedArtifacts.map((artifact) => artifact.id),
    );
  });

  it('syncs a learning entry back to the knowledge gateway with an audit event', () => {
    const projectPackage = {
      ...buildProjectInitiationPackage(idea),
      status: 'approved' as const,
    };
    const pipeline = buildProductionPipeline(projectPackage);
    const workOrder = buildProductionWorkOrders(pipeline).find((item) => item.successMetric === '预算审批阶段推进率');
    if (!workOrder) {
      throw new Error('Metric work order missing');
    }

    const running = transitionProductionWorkOrder(workOrder, 'start', 'ai-worker');
    const completed = transitionProductionWorkOrder(running.item, 'complete', 'ai-worker');
    const [learningEntry] = buildWorkOrderLearningEntries([completed.item]);
    const result = syncWorkOrderLearningEntry(learningEntry, 'knowledge-admin');

    expect(result.item).toMatchObject({
      syncStatus: 'synced',
      targetKnowledgeZone: '指标库',
      syncedAt: new Date(0).toISOString(),
    });
    expect(result.auditEvent).toMatchObject({
      action: 'learning.synced',
      actor: 'knowledge-admin',
      targetType: 'WorkOrderLearningEntry',
      targetId: learningEntry.id,
    });
  });

  it('summarizes synced learning entries into a closed-loop review with metric signals and suggested actions', () => {
    const projectPackage = {
      ...buildProjectInitiationPackage(idea),
      status: 'approved' as const,
    };
    const pipeline = buildProductionPipeline(projectPackage);
    const workOrders = buildProductionWorkOrders(pipeline);
    const completedWorkOrders = workOrders
      .filter((workOrder) => workOrder.linkedAssumptionIds.includes('asm-1') || workOrder.successMetric)
      .map((workOrder) => {
        const running = transitionProductionWorkOrder(workOrder, 'start', 'ai-worker');
        return transitionProductionWorkOrder(running.item, 'complete', 'ai-worker').item;
      });
    const syncedEntries = buildWorkOrderLearningEntries(completedWorkOrders).map(
      (entry) => syncWorkOrderLearningEntry(entry, 'knowledge-admin').item,
    );

    const review = buildLearningLoopReview(projectPackage, pipeline, syncedEntries);

    expect(review).toMatchObject({
      id: 'learning-loop-pipeline-pip-idea-roi',
      projectTitle: '行业化 ROI 证明材料',
      status: 'closed_loop',
      totalLearningEntries: 2,
      syncedLearningEntries: 2,
    });
    expect(review.metricSignals.map((signal) => signal.label)).toEqual(['预算审批阶段推进率']);
    expect(review.suggestedActions).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          sourceLearningEntryId: expect.stringContaining('task-assumption-asm-1'),
          priority: 'P2',
          riskLevel: 'L1',
        }),
        expect.objectContaining({
          sourceLearningEntryId: expect.stringContaining('task-metric-'),
          priority: 'P1',
          riskLevel: 'L1',
        }),
      ]),
    );
  });

  it('extracts failure patterns, reusable patterns, and knowledge sync status from review results', () => {
    const projectPackage = {
      ...buildProjectInitiationPackage(idea),
      status: 'approved' as const,
    };
    const pipeline = buildProductionPipeline(projectPackage);
    const workOrders = buildProductionWorkOrders(pipeline);
    const completedWorkOrders = workOrders
      .filter((workOrder) => workOrder.linkedAssumptionIds.includes('asm-1') || workOrder.successMetric)
      .map((workOrder) => {
        const running = transitionProductionWorkOrder(workOrder, 'start', 'ai-worker');
        return transitionProductionWorkOrder(running.item, 'complete', 'ai-worker').item;
      });
    const syncedEntries = buildWorkOrderLearningEntries(completedWorkOrders).map(
      (entry) => syncWorkOrderLearningEntry(entry, 'knowledge-admin').item,
    );
    const analysis: PostLaunchAnalysisModel = {
      id: 'analysis-pipeline-pip-idea-roi',
      sourceStatusRecordId: 'production-status-pipeline-pip-idea-roi',
      projectTitle: projectPackage.summary.title,
      status: 'ready_for_review',
      overallAchievementRate: 0,
      summary: '预算审批阶段推进率未达成，需要复盘偏差。',
      recommendedReviewFocus: ['预算审批阶段推进率 偏差归因'],
      metricModels: [
        {
          id: 'metric-pipeline-pip-idea-roi-1',
          metric: '预算审批阶段推进率',
          ontologyRefs: ['ontology:budget-approval'],
          eventName: 'metric.idea_roi.1',
          databaseTable: 'fact_project_metric_daily',
          databaseField: 'metric_value',
          sql: 'SELECT metric_value FROM fact_project_metric_daily;',
          baseline: 100,
          current: 108,
          target: 120,
          achieved: false,
          interpretation: '预算审批阶段推进率 未达到目标，需要解释偏差来源。',
        },
      ],
    };

    const review = buildLearningLoopReview(projectPackage, pipeline, syncedEntries, analysis);

    expect(review.knowledgeSync).toMatchObject({
      status: 'synced',
      readyCount: 0,
      syncedCount: 2,
      targetZones: ['证据库', '指标库'],
    });
    expect(review.failurePatterns[0]).toMatchObject({
      id: 'failure-pipeline-pip-idea-roi-metric-pipeline-pip-idea-roi-1',
      title: '指标未达成：预算审批阶段推进率',
      severity: 'L2',
      sourceRefs: ['metric-pipeline-pip-idea-roi-1'],
    });
    expect(review.reusablePatterns).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          title: expect.stringContaining('假设验证'),
          targetKnowledgeZone: '证据库',
        }),
        expect.objectContaining({
          title: expect.stringContaining('指标观测'),
          targetKnowledgeZone: '指标库',
        }),
      ]),
    );
  });

  it('turns a completed review into new opportunity signals and updates Opportunity confidence', () => {
    const projectPackage = {
      ...buildProjectInitiationPackage(idea, {
        opportunity: {
          id: 'opp-budget-roi',
          title: '预算审批 ROI 证明机会',
          summary: '把预算审批阻塞转成可复用的行业化证明材料。',
          status: 'launched',
          channelIds: ['channel-sales'],
          signalIds: ['signal-budget-approval'],
          sourceRefs: [{ type: 'channel_message', id: 'msg-1', label: '销售复盘' }],
          evidenceRefs: ['ev-1'],
          ontologyRefs: ['ontology:budget-approval'],
          relatedIdeaIds: ['idea-roi'],
          hypothesisIds: ['asm-1'],
          knowledgeInteractionIds: ['knowledge-intake-1'],
          heatScore: 62,
          evidenceStrength: 0.62,
          knowledgeSupport: 0.5,
          businessImpact: 0.72,
          riskLevel: 'L1',
          createdAt: new Date(0).toISOString(),
          updatedAt: new Date(0).toISOString(),
        },
      }),
      status: 'approved' as const,
    };
    const opportunity = {
      id: 'opp-budget-roi',
      title: '预算审批 ROI 证明机会',
      summary: '把预算审批阻塞转成可复用的行业化证明材料。',
      status: 'launched' as const,
      channelIds: ['channel-sales'],
      signalIds: ['signal-budget-approval'],
      sourceRefs: [{ type: 'channel_message' as const, id: 'msg-1', label: '销售复盘' }],
      evidenceRefs: ['ev-1'],
      ontologyRefs: ['ontology:budget-approval'],
      relatedIdeaIds: ['idea-roi'],
      hypothesisIds: ['asm-1'],
      knowledgeInteractionIds: ['knowledge-intake-1'],
      heatScore: 62,
      evidenceStrength: 0.62,
      knowledgeSupport: 0.5,
      businessImpact: 0.72,
      riskLevel: 'L1' as const,
      createdAt: new Date(0).toISOString(),
      updatedAt: new Date(0).toISOString(),
    };
    const pipeline = buildProductionPipeline(projectPackage);
    const completedWorkOrders = buildProductionWorkOrders(pipeline)
      .filter((workOrder) => workOrder.linkedAssumptionIds.includes('asm-1') || workOrder.successMetric)
      .map((workOrder) => {
        const running = transitionProductionWorkOrder(workOrder, 'start', 'ai-worker');
        return transitionProductionWorkOrder(running.item, 'complete', 'ai-worker').item;
      });
    const syncedEntries = buildWorkOrderLearningEntries(completedWorkOrders).map(
      (entry) => syncWorkOrderLearningEntry(entry, 'knowledge-admin').item,
    );
    const review = buildLearningLoopReview(projectPackage, pipeline, syncedEntries);

    const impact = buildLearningLoopImpact(review, idea, opportunity);

    expect(impact.idea.status).toBe('Completed');
    expect(impact.opportunity).toMatchObject({
      id: 'opp-budget-roi',
      status: 'reviewing',
      knowledgeSupport: 0.6,
    });
    expect(impact.opportunity?.evidenceStrength).toBeGreaterThan(opportunity.evidenceStrength);
    expect(impact.signals.map((signal) => signal.signalType)).toEqual(['reuse_pattern', 'reuse_pattern']);
    expect(impact.signals[0]).toMatchObject({
      sourceRef: { type: 'review', id: review.id },
      relatedIdeaIds: ['idea-roi'],
      channelIds: ['channel-sales'],
      status: 'new',
    });
  });

  it('promotes a review suggestion into an action item with audit traceability', () => {
    const projectPackage = {
      ...buildProjectInitiationPackage(idea),
      status: 'approved' as const,
    };
    const pipeline = buildProductionPipeline(projectPackage);
    const workOrder = buildProductionWorkOrders(pipeline).find((item) => item.linkedAssumptionIds.includes('asm-1'));
    if (!workOrder) {
      throw new Error('Assumption work order missing');
    }
    const running = transitionProductionWorkOrder(workOrder, 'start', 'ai-worker');
    const completed = transitionProductionWorkOrder(running.item, 'complete', 'ai-worker');
    const [entry] = buildWorkOrderLearningEntries([completed.item]).map(
      (item) => syncWorkOrderLearningEntry(item, 'knowledge-admin').item,
    );
    const review = buildLearningLoopReview(projectPackage, pipeline, [entry]);
    const action = review.suggestedActions[0];

    const result = promoteLearningReviewAction(action, 'review-admin');

    expect(result.item).toMatchObject({
      id: `action-${action.id}`,
      title: action.title,
      priority: action.priority,
      riskLevel: action.riskLevel,
      status: 'Suggested',
    });
    expect(result.auditEvent).toMatchObject({
      action: 'learning.action_promoted',
      actor: 'review-admin',
      targetType: 'ActionItem',
      targetId: `action-${action.id}`,
    });
  });
});

describe('project handoff payload', () => {
  const idea: IdeaRecord = {
    id: 'idea-roi',
    title: '行业化 ROI 证明材料',
    status: 'Project Candidate',
    summary: '帮助中型客户 champion 完成内部预算审批。',
    sourceChannelId: 'channel-sales',
    relatedTopicIds: ['topic-roi-proof'],
    evidence: [{ id: 'ev-1', label: '3 个客户反馈审批材料不足', strength: 0.8 }],
    assumptions: [{ id: 'asm-1', label: 'ROI 材料会提高阶段推进率', status: 'supported' }],
    successMetrics: ['预算审批阶段推进率'],
    risks: ['客户不信任 ROI 假设'],
    knowledgeLinks: ['knowledge-budget-approval'],
    productType: '运营实验型',
  };

  it('flattens an approved production pipeline into an external project handoff payload', () => {
    const projectPackage = {
      ...buildProjectInitiationPackage(idea),
      status: 'approved' as const,
    };
    const pipeline = buildProductionPipeline(projectPackage);

    const handoff = buildProjectHandoffPayload(projectPackage, pipeline);

    expect(handoff.status).toBe('ready');
    expect(handoff.targetSystem).toBe('project-management-system');
    expect(handoff.project).toMatchObject({
      externalKey: 'pip-idea-roi',
      title: '行业化 ROI 证明材料',
      projectType: '运营实验型',
    });
    expect(handoff.workItems).toHaveLength(pipeline.workstreams.flatMap((workstream) => workstream.tasks).length);
    expect(handoff.workItems[0]).toMatchObject({
      parentWorkstreamName: '研究与定义',
      externalStatus: 'todo',
      traceability: {
        projectPackageId: 'pip-idea-roi',
        pipelineId: 'pipeline-pip-idea-roi',
        assumptionIds: ['asm-1'],
      },
    });
    expect(handoff.workItems.some((item) => item.traceability.riskIds.includes('idea-roi-risk-1'))).toBe(true);
    expect(handoff.workItems.some((item) => item.traceability.knowledgeIds.includes('knowledge-budget-approval'))).toBe(true);
    expect(handoff.workItems.some((item) => item.traceability.successMetric === '预算审批阶段推进率')).toBe(true);
    expect(handoff.stageGates).toHaveLength(pipeline.stageGates.length);
    expect(handoff.documents.map((document) => document.kind)).toEqual([
      'project_page',
      'requirement_doc',
      'design_doc',
    ]);
    expect(handoff.documents[0]).toMatchObject({
      externalKey: 'pip-idea-roi-page-project-brief',
      title: '立项说明：行业化 ROI 证明材料',
      traceability: {
        ideaId: 'idea-roi',
        projectPackageId: 'pip-idea-roi',
        pipelineId: 'pipeline-pip-idea-roi',
        knowledgeIds: ['knowledge-budget-approval'],
      },
    });
    expect(handoff.documents[1].body).toContain('成功指标');
    expect(handoff.documents[2].body).toContain('方案与生产');
  });

  it('carries opportunity traceability, knowledge references, and assumptions into project pages', () => {
    const projectPackage = {
      ...buildProjectInitiationPackage(idea, {
        opportunity: {
          id: 'opp-budget-roi',
          title: '预算审批 ROI 证明机会',
          summary: '把预算审批阻塞转成可复用的行业化证明材料。',
          status: 'ready_for_project',
          channelIds: ['channel-sales'],
          signalIds: ['signal-budget-approval'],
          sourceRefs: [{ type: 'channel_message', id: 'msg-1', label: '销售复盘' }],
          evidenceRefs: ['ev-1'],
          ontologyRefs: ['ontology:sales-budget-approval'],
          relatedIdeaIds: ['idea-roi'],
          hypothesisIds: ['asm-1'],
          knowledgeInteractionIds: ['knowledge-intake-1'],
          heatScore: 82,
          evidenceStrength: 0.8,
          knowledgeSupport: 0.7,
          businessImpact: 0.76,
          riskLevel: 'L1',
          createdAt: new Date(0).toISOString(),
          updatedAt: new Date(0).toISOString(),
        },
      }),
      status: 'approved' as const,
    };
    const pipeline = buildProductionPipeline(projectPackage);
    const handoff = buildProjectHandoffPayload(projectPackage, pipeline);
    const adapterPayload = buildProjectManagementAdapterPayload(handoff, 'plane');

    expect(handoff.documents[0].body).toContain('来源链路');
    expect(handoff.documents[0].body).toContain('Signal -> Opportunity -> Idea -> Evidence -> Hypotheses');
    expect(handoff.documents[0].body).toContain('opp-budget-roi');
    expect(handoff.documents[0].body).toContain('signal-budget-approval');
    expect(handoff.documents[1].body).toContain('关键假设');
    expect(handoff.documents[1].body).toContain('ROI 材料会提高阶段推进率');
    expect(handoff.documents[1].body).toContain('知识引用');
    expect(adapterPayload.project.fields).toMatchObject({
      opportunityId: 'opp-budget-roi',
      knowledgeRefs: ['knowledge-budget-approval'],
      assumptionIds: ['asm-1'],
    });
    expect(adapterPayload.documents[0]).toMatchObject({
      targetKind: 'Plane Page',
      traceability: {
        opportunityId: 'opp-budget-roi',
        signalIds: ['signal-budget-approval'],
        evidenceRefs: ['ev-1'],
        hypothesisIds: ['asm-1'],
      },
    });
  });

  it('carries accepted Agent research artifact provenance into handoff documents and adapter fields', () => {
    const ideaWithAcceptedArtifact: IdeaRecord = {
      ...idea,
      evidence: [
        ...idea.evidence,
        {
          id: 'ev-agent-artifact-research-artifact-market',
          label: '市场格局研究：行业化 ROI 证明材料已形成可复核的结构化结论。',
          strength: 0.82,
        },
      ],
    };
    const projectPackage = {
      ...buildProjectInitiationPackage(ideaWithAcceptedArtifact),
      status: 'approved' as const,
    };
    const pipeline = buildProductionPipeline(projectPackage);
    const handoff = buildProjectHandoffPayload(projectPackage, pipeline);

    const adapterPayload = buildProjectManagementAdapterPayload(handoff, 'plane');

    expect(handoff.documents[0].traceability.agentResearchArtifactIds).toEqual(['research-artifact-market']);
    expect(handoff.workItems[0].traceability.agentResearchArtifactIds).toEqual(['research-artifact-market']);
    expect(handoff.documents[0].body).toContain('Agent 调研产物：research-artifact-market');
    expect(adapterPayload.project.fields.agentResearchArtifactIds).toEqual(['research-artifact-market']);
    expect(adapterPayload.documents[0].traceability.agentResearchArtifactIds).toEqual(['research-artifact-market']);
  });

  it('blocks handoff before the project package is approved', () => {
    const projectPackage = {
      ...buildProjectInitiationPackage(idea),
      status: 'pending_approval' as const,
    };
    const pipeline = buildProductionPipeline(projectPackage);

    const handoff = buildProjectHandoffPayload(projectPackage, pipeline);

    expect(handoff.status).toBe('blocked');
    expect(handoff.blockedReason).toBe('项目尚未通过立项审批');
  });

  it('submits a ready handoff payload and records an audit event', () => {
    const projectPackage = {
      ...buildProjectInitiationPackage(idea),
      status: 'approved' as const,
    };
    const pipeline = buildProductionPipeline(projectPackage);
    const handoff = buildProjectHandoffPayload(projectPackage, pipeline);

    const result = submitProjectHandoff(handoff, 'project-owner');

    expect(result.item.status).toBe('sent');
    expect(result.auditEvent).toMatchObject({
      action: 'handoff.sent',
      actor: 'project-owner',
      targetId: 'handoff-pipeline-pip-idea-roi',
      targetType: 'ProjectHandoffPayload',
    });
  });

  it('maps a handoff payload into a target-specific Linear adapter payload without losing traceability', () => {
    const projectPackage = {
      ...buildProjectInitiationPackage(idea),
      status: 'approved' as const,
    };
    const pipeline = buildProductionPipeline(projectPackage);
    const handoff = buildProjectHandoffPayload(projectPackage, pipeline);

    const adapterPayload = buildProjectManagementAdapterPayload(handoff, 'linear');

    expect(adapterPayload).toMatchObject({
      targetSystem: 'linear',
      displayName: 'Linear',
      status: 'ready',
      project: {
        name: '行业化 ROI 证明材料',
      },
    });
    expect(adapterPayload.items[0]).toMatchObject({
      title: handoff.workItems[0].title,
      status: 'Todo',
      fields: {
        team: 'AI 原生组织',
        priority: 'Medium',
      },
      traceability: {
        projectPackageId: 'pip-idea-roi',
        assumptionIds: ['asm-1'],
      },
    });
    expect(adapterPayload.items[0].body).toContain('验收标准');
    expect(adapterPayload.stageGates[0].name).toBe('立项审批');
    expect(adapterPayload.documents).toHaveLength(3);
    expect(adapterPayload.documents[0]).toMatchObject({
      externalKey: 'pip-idea-roi-page-project-brief',
      targetKind: 'Linear Project Document',
      title: '立项说明：行业化 ROI 证明材料',
      traceability: {
        ideaId: 'idea-roi',
        projectPackageId: 'pip-idea-roi',
      },
    });
  });

  it('maps the same handoff payload into Jira and Feishu field conventions', () => {
    const projectPackage = {
      ...buildProjectInitiationPackage(idea),
      status: 'approved' as const,
    };
    const pipeline = buildProductionPipeline(projectPackage);
    const handoff = buildProjectHandoffPayload(projectPackage, pipeline);

    const jiraPayload = buildProjectManagementAdapterPayload(handoff, 'jira');
    const feishuPayload = buildProjectManagementAdapterPayload(handoff, 'feishu');
    const planePayload = buildProjectManagementAdapterPayload(handoff, 'plane');

    expect(jiraPayload).toMatchObject({
      targetSystem: 'jira',
      displayName: 'Jira',
    });
    expect(jiraPayload.items[0].fields.issueType).toBe('Task');
    expect(jiraPayload.items[0].fields.statusCategory).toBe('To Do');
    expect(feishuPayload).toMatchObject({
      targetSystem: 'feishu',
      displayName: '飞书项目',
    });
    expect(feishuPayload.items[0].fields.workItemType).toBe('任务');
    expect(feishuPayload.items[0].fields.node).toBe('研究与定义');
    expect(planePayload).toMatchObject({
      targetSystem: 'plane',
      displayName: 'Plane',
    });
    expect(planePayload.items[0].fields.issueType).toBe('Issue');
    expect(planePayload.documents[0].targetKind).toBe('Plane Page');
  });

  it('builds a connector request with a stable idempotency key for the target system', () => {
    const projectPackage = {
      ...buildProjectInitiationPackage(idea),
      status: 'approved' as const,
    };
    const pipeline = buildProductionPipeline(projectPackage);
    const handoff = buildProjectHandoffPayload(projectPackage, pipeline);
    const adapterPayload = buildProjectManagementAdapterPayload(handoff, 'linear');

    const request = buildProjectManagementConnectorRequest(adapterPayload);

    expect(request).toMatchObject({
      id: 'connector-request-adapter-linear-handoff-pipeline-pip-idea-roi',
      targetSystem: 'linear',
      adapterPayloadId: 'adapter-linear-handoff-pipeline-pip-idea-roi',
      method: 'POST',
      endpoint: '/connectors/linear/projects',
      attempt: 1,
      idempotencyKey: 'linear:handoff-pipeline-pip-idea-roi:4:4',
    });
    expect(request.body.project.key).toBe('pip-idea-roi');
    expect(request.body.items).toHaveLength(4);
    expect(request.body.documents).toHaveLength(3);
  });

  it('accepts a ready connector request and returns external project and item ids', () => {
    const projectPackage = {
      ...buildProjectInitiationPackage(idea),
      status: 'approved' as const,
    };
    const pipeline = buildProductionPipeline(projectPackage);
    const handoff = buildProjectHandoffPayload(projectPackage, pipeline);
    const adapterPayload = buildProjectManagementAdapterPayload(handoff, 'feishu');
    const request = buildProjectManagementConnectorRequest(adapterPayload);

    const result = submitProjectManagementConnectorRequest(request, 'project-owner');

    expect(result.item).toMatchObject({
      status: 'accepted',
      targetSystem: 'feishu',
      idempotencyKey: 'feishu:handoff-pipeline-pip-idea-roi:4:4',
      externalProjectId: 'feishu-pip-idea-roi',
    });
    expect(result.item.externalItemIds).toHaveLength(4);
    expect(result.item.externalDocumentIds).toHaveLength(3);
    expect(result.auditEvent).toMatchObject({
      action: 'connector.accepted',
      actor: 'project-owner',
      targetType: 'ProjectManagementConnectorReceipt',
    });
  });

  it('returns a retryable failure receipt for transient connector errors', () => {
    const projectPackage = {
      ...buildProjectInitiationPackage(idea),
      status: 'approved' as const,
    };
    const pipeline = buildProductionPipeline(projectPackage);
    const handoff = buildProjectHandoffPayload(projectPackage, pipeline);
    const adapterPayload = buildProjectManagementAdapterPayload(handoff, 'jira');
    const request = buildProjectManagementConnectorRequest(adapterPayload);

    const result = submitProjectManagementConnectorRequest(request, 'project-owner', {
      outcome: 'transient_error',
    });

    expect(result.item).toMatchObject({
      status: 'failed',
      errorCode: 'CONNECTOR_TRANSIENT_ERROR',
      retryAfterSeconds: 300,
    });
    expect(result.auditEvent.action).toBe('connector.failed');
  });

  it('queues a connector request as an observable async job', () => {
    const projectPackage = {
      ...buildProjectInitiationPackage(idea),
      status: 'approved' as const,
    };
    const pipeline = buildProductionPipeline(projectPackage);
    const handoff = buildProjectHandoffPayload(projectPackage, pipeline);
    const adapterPayload = buildProjectManagementAdapterPayload(handoff, 'linear');
    const request = buildProjectManagementConnectorRequest(adapterPayload);

    const job = buildProjectManagementConnectorJob(request);

    expect(job).toMatchObject({
      id: 'connector-job-connector-request-adapter-linear-handoff-pipeline-pip-idea-roi',
      requestId: request.id,
      targetSystem: 'linear',
      status: 'queued',
      attempt: 1,
      maxAttempts: 3,
      idempotencyKey: 'linear:handoff-pipeline-pip-idea-roi:4:4',
    });
  });

  it('runs a queued connector job to success and stores its receipt', () => {
    const projectPackage = {
      ...buildProjectInitiationPackage(idea),
      status: 'approved' as const,
    };
    const pipeline = buildProductionPipeline(projectPackage);
    const handoff = buildProjectHandoffPayload(projectPackage, pipeline);
    const adapterPayload = buildProjectManagementAdapterPayload(handoff, 'linear');
    const request = buildProjectManagementConnectorRequest(adapterPayload);
    const job = buildProjectManagementConnectorJob(request);

    const result = runProjectManagementConnectorJob(job, request, 'connector-worker');

    expect(result.item).toMatchObject({
      status: 'succeeded',
      attempt: 1,
      receipt: {
        status: 'accepted',
        externalProjectId: 'linear-pip-idea-roi',
      },
    });
    expect(result.auditEvent.action).toBe('connector.job_succeeded');
  });

  it('marks a transient connector job failure retryable and requeues it with the next attempt', () => {
    const projectPackage = {
      ...buildProjectInitiationPackage(idea),
      status: 'approved' as const,
    };
    const pipeline = buildProductionPipeline(projectPackage);
    const handoff = buildProjectHandoffPayload(projectPackage, pipeline);
    const adapterPayload = buildProjectManagementAdapterPayload(handoff, 'jira');
    const request = buildProjectManagementConnectorRequest(adapterPayload);
    const job = buildProjectManagementConnectorJob(request);

    const failed = runProjectManagementConnectorJob(job, request, 'connector-worker', {
      outcome: 'transient_error',
    });
    const retried = retryProjectManagementConnectorJob(failed.item, 'connector-worker');

    expect(failed.item).toMatchObject({
      status: 'failed',
      retryable: true,
      nextRunAt: '1970-01-01T00:05:00.000Z',
      lastErrorCode: 'CONNECTOR_TRANSIENT_ERROR',
    });
    expect(failed.auditEvent.action).toBe('connector.job_failed');
    expect(retried.item).toMatchObject({
      status: 'queued',
      attempt: 2,
      nextRunAt: undefined,
    });
    expect(retried.auditEvent.action).toBe('connector.job_retried');
  });

  it('replays dead-letter connector jobs after operator remediation', () => {
    const projectPackage = {
      ...buildProjectInitiationPackage(idea),
      status: 'approved' as const,
    };
    const pipeline = buildProductionPipeline(projectPackage);
    const handoff = buildProjectHandoffPayload(projectPackage, pipeline);
    const adapterPayload = buildProjectManagementAdapterPayload(handoff, 'jira');
    const request = buildProjectManagementConnectorRequest(adapterPayload);
    const job = {
      ...buildProjectManagementConnectorJob(request),
      attempt: 3,
      blockedReason: {
        code: 'max_attempts_exceeded',
        message: 'Jira 字段映射缺失',
      },
      deadLetteredAt: '1970-01-01T00:05:00.000Z',
      lastErrorCode: 'JIRA_FIELD_MAPPING_INVALID',
      lastErrorMessage: 'Jira 字段映射缺失',
      retryable: false,
      status: 'dead_letter' as const,
    };

    const replayed = retryProjectManagementConnectorJob(job, 'ops-admin', {
      reason: 'Jira 字段映射已修复',
      now: '2026-05-21T12:15:00.000Z',
    });

    expect(replayed.item).toMatchObject({
      attempt: 1,
      previousStatus: 'dead_letter',
      replayCount: 1,
      replayReason: 'Jira 字段映射已修复',
      replayedAt: '2026-05-21T12:15:00.000Z',
      replayedBy: 'ops-admin',
      retryable: false,
      status: 'queued',
    });
    expect(replayed.item.deadLetteredAt).toBeUndefined();
    expect(replayed.item.blockedReason).toBeUndefined();
    expect(replayed.auditEvent.action).toBe('connector.job_replayed');
  });

  it('summarizes connector jobs for a queue operations dashboard', () => {
    const approvedPackage = {
      ...buildProjectInitiationPackage(idea),
      status: 'approved' as const,
    };
    const pipeline = buildProductionPipeline(approvedPackage);
    const handoff = buildProjectHandoffPayload(approvedPackage, pipeline);
    const linearRequest = buildProjectManagementConnectorRequest(
      buildProjectManagementAdapterPayload(handoff, 'linear'),
    );
    const jiraRequest = buildProjectManagementConnectorRequest(buildProjectManagementAdapterPayload(handoff, 'jira'));
    const feishuRequest = buildProjectManagementConnectorRequest(
      buildProjectManagementAdapterPayload(handoff, 'feishu'),
    );

    const queued = buildProjectManagementConnectorJob(linearRequest);
    const failed = runProjectManagementConnectorJob(
      buildProjectManagementConnectorJob(jiraRequest),
      jiraRequest,
      'connector-worker',
      { outcome: 'transient_error' },
    ).item;
    const succeeded = runProjectManagementConnectorJob(
      buildProjectManagementConnectorJob(feishuRequest),
      feishuRequest,
      'connector-worker',
    ).item;

    const summary = summarizeProjectManagementConnectorJobs([queued, failed, succeeded]);

    expect(summary).toMatchObject({
      total: 3,
      queued: 1,
      failed: 1,
      succeeded: 1,
      retryable: 1,
      nextRetryAt: '1970-01-01T00:05:00.000Z',
    });
  });

  it('filters connector jobs by status while keeping the provided queue order', () => {
    const approvedPackage = {
      ...buildProjectInitiationPackage(idea),
      status: 'approved' as const,
    };
    const pipeline = buildProductionPipeline(approvedPackage);
    const handoff = buildProjectHandoffPayload(approvedPackage, pipeline);
    const linearRequest = buildProjectManagementConnectorRequest(
      buildProjectManagementAdapterPayload(handoff, 'linear'),
    );
    const jiraRequest = buildProjectManagementConnectorRequest(buildProjectManagementAdapterPayload(handoff, 'jira'));
    const feishuRequest = buildProjectManagementConnectorRequest(
      buildProjectManagementAdapterPayload(handoff, 'feishu'),
    );

    const queued = buildProjectManagementConnectorJob(linearRequest);
    const failed = runProjectManagementConnectorJob(
      buildProjectManagementConnectorJob(jiraRequest),
      jiraRequest,
      'connector-worker',
      { outcome: 'transient_error' },
    ).item;
    const succeeded = runProjectManagementConnectorJob(
      buildProjectManagementConnectorJob(feishuRequest),
      feishuRequest,
      'connector-worker',
    ).item;

    const visibleJobs = getProjectManagementConnectorJobsByStatus([queued, failed, succeeded], 'failed');

    expect(visibleJobs.map((job) => job.id)).toEqual([failed.id]);
    expect(getProjectManagementConnectorJobsByStatus([queued, failed, succeeded]).map((job) => job.id)).toEqual([
      queued.id,
      failed.id,
      succeeded.id,
    ]);
  });

  it('lists connector definitions with auth requirements and runtime capabilities', () => {
    const definitions = listProjectManagementConnectorDefinitions();
    const planeDefinition = definitions.find((definition) => definition.targetSystem === 'plane');

    expect(definitions.map((definition) => definition.targetSystem)).toEqual(['generic', 'plane', 'linear', 'jira', 'feishu']);
    expect(planeDefinition).toMatchObject({
      displayName: 'Plane',
      authMode: 'api_token',
      requiredSecrets: ['PLANE_API_KEY', 'PLANE_WORKSPACE_SLUG', 'PLANE_PROJECT_ID'],
      supportsRetry: true,
      defaultEndpoint: '/connectors/plane/projects',
      terminology: {
        project: 'Project',
        workItem: 'Issue',
        document: 'Page',
      },
    });
  });

  it('evaluates connector readiness from configured secrets and selected mode', () => {
    const linearDefinition = listProjectManagementConnectorDefinitions().find(
      (definition) => definition.targetSystem === 'linear',
    );
    if (!linearDefinition) {
      throw new Error('Linear definition missing');
    }

    const mockOnly = buildProjectManagementConnectorReadiness(linearDefinition, {
      targetSystem: 'linear',
      enabled: true,
      mode: 'mock',
      configuredSecrets: ['LINEAR_API_KEY'],
      ownerRole: 'platform-admin',
    });
    const ready = buildProjectManagementConnectorReadiness(linearDefinition, {
      targetSystem: 'linear',
      enabled: true,
      mode: 'live',
      configuredSecrets: ['LINEAR_API_KEY', 'LINEAR_TEAM_ID'],
      ownerRole: 'platform-admin',
    });

    expect(mockOnly).toMatchObject({
      status: 'mock_only',
      canRunLive: false,
      canRunMock: true,
      missingSecrets: ['LINEAR_TEAM_ID'],
    });
    expect(ready).toMatchObject({
      status: 'ready',
      canRunLive: true,
      canRunMock: true,
      missingSecrets: [],
    });
  });

  it('evaluates Jira readiness from deployment kind and auth mode specific secrets', () => {
    const jiraDefinition = listProjectManagementConnectorDefinitions().find(
      (definition) => definition.targetSystem === 'jira',
    );
    if (!jiraDefinition) {
      throw new Error('Jira definition missing');
    }

    const dataCenterPatReady = buildProjectManagementConnectorReadiness(jiraDefinition, {
      targetSystem: 'jira',
      enabled: true,
      mode: 'live',
      configuredSecrets: [
        'JIRA_BASE_URL',
        'JIRA_DEPLOYMENT_KIND',
        'JIRA_PROJECT_KEY',
        'JIRA_PERSONAL_ACCESS_TOKEN',
      ],
      ownerRole: 'platform-admin',
      jira: {
        authMode: 'pat',
        deploymentKind: 'data_center',
        fieldMap: {},
        issueTypeMap: {
          epic: 'Epic',
          subtask: 'Sub-task',
          workItem: 'Story',
        },
        secretRefs: {
          baseUrl: 'secret://jira-dc/base-url',
          personalAccessToken: 'secret://jira-dc/pat',
          projectKey: 'secret://jira-dc/project-key',
        },
      },
    });
    const cloudOAuthMissingCloudId = buildProjectManagementConnectorReadiness(jiraDefinition, {
      targetSystem: 'jira',
      enabled: true,
      mode: 'live',
      configuredSecrets: [
        'JIRA_BASE_URL',
        'JIRA_DEPLOYMENT_KIND',
        'JIRA_PROJECT_KEY',
        'JIRA_OAUTH_BEARER_TOKEN',
      ],
      ownerRole: 'platform-admin',
      jira: {
        authMode: 'oauth_app',
        deploymentKind: 'cloud',
        fieldMap: {},
        issueTypeMap: {
          epic: 'Epic',
          subtask: 'Sub-task',
          workItem: 'Task',
        },
        secretRefs: {},
      },
    });

    expect(dataCenterPatReady).toMatchObject({
      status: 'ready',
      canRunLive: true,
      missingSecrets: [],
    });
    expect(cloudOAuthMissingCloudId).toMatchObject({
      status: 'not_configured',
      canRunLive: false,
      missingSecrets: ['JIRA_CLOUD_ID'],
    });
  });

  it('blocks live connector job execution when the target connector is not configured', () => {
    const projectPackage = {
      ...buildProjectInitiationPackage(idea),
      status: 'approved' as const,
    };
    const pipeline = buildProductionPipeline(projectPackage);
    const handoff = buildProjectHandoffPayload(projectPackage, pipeline);
    const adapterPayload = buildProjectManagementAdapterPayload(handoff, 'linear');
    const request = buildProjectManagementConnectorRequest(adapterPayload);
    const job = buildProjectManagementConnectorJob(request);
    const linearDefinition = listProjectManagementConnectorDefinitions().find(
      (definition) => definition.targetSystem === 'linear',
    );
    if (!linearDefinition) {
      throw new Error('Linear definition missing');
    }
    const readiness = buildProjectManagementConnectorReadiness(linearDefinition, {
      targetSystem: 'linear',
      enabled: true,
      mode: 'mock',
      configuredSecrets: [],
      ownerRole: 'platform-admin',
    });

    const result = runProjectManagementConnectorJob(job, request, 'connector-worker', {
      connectorReadiness: readiness,
    });

    expect(result.item).toMatchObject({
      status: 'blocked',
      retryable: false,
      lastErrorCode: 'CONNECTOR_NOT_CONFIGURED',
      receipt: {
        status: 'blocked',
        errorCode: 'CONNECTOR_NOT_CONFIGURED',
      },
    });
    expect(result.auditEvent.action).toBe('connector.job_failed');
  });

  it('builds a post-launch status record and metric analysis model from production回写', () => {
    const projectPackage = {
      ...buildProjectInitiationPackage(idea),
      status: 'approved' as const,
    };
    const pipeline = buildProductionPipeline(projectPackage);
    const handoff = buildProjectHandoffPayload(projectPackage, pipeline);
    const request = buildProjectManagementConnectorRequest(buildProjectManagementAdapterPayload(handoff, 'plane'));
    const receipt = submitProjectManagementConnectorRequest(request, 'project-owner').item;
    const completedWorkOrders = buildProductionWorkOrders(pipeline).map((workOrder) => ({
      ...workOrder,
      status: 'completed' as const,
    }));

    const statusRecord = buildProductionSystemStatusRecord(projectPackage, pipeline, receipt, completedWorkOrders);
    const analysis = buildPostLaunchAnalysisModel(projectPackage, pipeline, statusRecord);

    expect(statusRecord).toMatchObject({
      status: 'measuring',
      sourceSystem: 'plane',
      externalProjectId: 'plane-pip-idea-roi',
      taskCompletionRate: 100,
      documentCompletionRate: 100,
    });
    expect(statusRecord.metricValues[0]).toMatchObject({
      metric: '预算审批阶段推进率',
      achieved: true,
    });
    expect(analysis).toMatchObject({
      status: 'ready_for_review',
      sourceStatusRecordId: statusRecord.id,
      projectTitle: '行业化 ROI 证明材料',
    });
    expect(analysis.metricModels[0]).toMatchObject({
      metric: '预算审批阶段推进率',
      eventName: 'metric.idea_roi.1',
      databaseTable: 'fact_project_metric_daily',
      databaseField: 'metric_value',
    });
    expect(analysis.metricModels[0].ontologyRefs).toContain('knowledge-budget-approval');
    expect(analysis.metricModels[0].sql).toContain('SELECT');
  });

  it('turns analysis and learning signals into a review session and knowledge intake package', () => {
    const projectPackage = {
      ...buildProjectInitiationPackage(idea),
      status: 'approved' as const,
    };
    const pipeline = buildProductionPipeline(projectPackage);
    const handoff = buildProjectHandoffPayload(projectPackage, pipeline);
    const request = buildProjectManagementConnectorRequest(buildProjectManagementAdapterPayload(handoff, 'plane'));
    const receipt = submitProjectManagementConnectorRequest(request, 'project-owner').item;
    const completedWorkOrders = buildProductionWorkOrders(pipeline).map((workOrder) => ({
      ...workOrder,
      status: 'completed' as const,
    }));
    const syncedLearningEntries = buildWorkOrderLearningEntries(completedWorkOrders).map(
      (entry) => syncWorkOrderLearningEntry(entry, 'knowledge-admin').item,
    );
    const learningLoop = buildLearningLoopReview(projectPackage, pipeline, syncedLearningEntries);
    const statusRecord = buildProductionSystemStatusRecord(projectPackage, pipeline, receipt, completedWorkOrders);
    const analysis = buildPostLaunchAnalysisModel(projectPackage, pipeline, statusRecord);

    const reviewSession = buildPostLaunchReviewSession(projectPackage, analysis, learningLoop);
    const intakePackage = buildReviewKnowledgeIntakePackage(reviewSession, analysis, syncedLearningEntries);

    expect(reviewSession).toMatchObject({
      status: 'ready_for_knowledge_intake',
      analysisModelId: analysis.id,
      sourceLearningLoopId: learningLoop.id,
    });
    expect(reviewSession.participants).toContainEqual({
      name: 'AI 复盘主持',
      role: 'AI 复盘主持',
      type: 'ai',
    });
    expect(reviewSession.agenda).toContain('目标达成与指标偏差');
    expect(intakePackage).toMatchObject({
      sourceReviewSessionId: reviewSession.id,
      targetKnowledgeBase: 'Knowledge OS',
      status: 'ready_for_sync',
    });
    expect(intakePackage.artifacts.some((artifact) => artifact.targetZone === '指标库')).toBe(true);
    expect(intakePackage.artifacts.some((artifact) => artifact.targetZone === '经验库')).toBe(true);
    expect(intakePackage.ontologyUpdates[0]).toContain('运营实验型');
  });
});
