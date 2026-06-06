import type {
  ActionItem,
  AssumptionStatus,
  AuditEvent,
  AgentRoleTemplate,
  AgentTrace,
  AgentTraceProjection,
  AgentTraceToolCall,
  AgentRuntimeRun,
  AiEventPanelState,
  AiEventPanelContext,
  AiActionPermissionRequest,
  AiActionPermissionResult,
  Channel,
  ChannelCanvas,
  ChannelCanvasBlock,
  ChannelDiscussion,
  ChannelHuddleNote,
  ChannelGovernancePolicy,
  ChannelGovernanceRoleAssignment,
  ChannelIdeaCandidate,
  ChannelIdeaCandidateReviewStatus,
  ChannelRiskRule,
  ChannelList,
  ChannelListItem,
  ChannelMember,
  ChannelKnowledgePacket,
  ChannelMessage,
  ChannelMessageCompositionResult,
  ChannelPinnedItem,
  ChannelKnowledgePacketReviewStatus,
  ChannelSmartLink,
  ChannelSummarySnapshot,
  ChannelThread,
  ChannelWorkspace,
  ComposeChannelMessageInput,
  CognitiveDiff,
  EvidenceGraph,
  EvidenceGraphLink,
  HypothesisRecord,
  IdeaResearchCompletionResult,
  IdeaResearchDossier,
  IdeaResearchRecommendation,
  IdeaRecord,
  KnowledgeCandidate,
  KnowledgeInteractionRecord,
  LearningLoopReview,
  LearningReviewAction,
  ProjectManagementAdapterPayload,
  ProjectManagementConnectorConfig,
  ProjectManagementConnectorDefinition,
  ProjectManagementConnectorJob,
  ProjectManagementConnectorJobStatus,
  ProjectManagementConnectorJobSummary,
  ProjectManagementConnectorReadiness,
  ProjectManagementConnectorReceipt,
  ProjectManagementConnectorRequest,
  ProjectManagementTargetSystem,
  ProjectHandoffDocumentKind,
  ProjectHandoffPayload,
  ProjectInitiationDecisionLogEntry,
  PostLaunchAnalysisModel,
  PostLaunchReviewSession,
  ProductionActivationPlan,
  ProductionCapabilityNode,
  ProductionLaunchStepStatus,
  ProductionSystemStatusRecord,
  ProductionWorkOrder,
  ProductionWorkOrderSummary,
  ProductionWorkOrderTransition,
  ProductionPipeline,
  ProjectInitiationPackage,
  ProjectQualityGate,
  ReadinessScore,
  ReviewKnowledgeIntakePackage,
  RiskLevel,
  Opportunity,
  Signal,
  Topic,
  TransitionResult,
  WorkOrderLearningEntry,
  WorkOrderLearningSummary,
  WorkOrderLearningTargetZone,
  WorkOrderLearningType,
} from './types';
import { buildIdeaResearchPlaybookSnapshot } from './researchPlaybooks';

const riskRank: Record<RiskLevel, number> = {
  L0: 0,
  L1: 1,
  L2: 2,
  L3: 3,
  L4: 4,
};

const priorityRank: Record<ActionItem['priority'], number> = {
  P0: 0,
  P1: 1,
  P2: 2,
  P3: 3,
};

const assumptionWeights: Record<AssumptionStatus, number> = {
  validated: 100,
  supported: 70,
  'needs-experiment': 55,
  unverified: 50,
  contradicted: 20,
  invalidated: 0,
};

const average = (values: number[]) => {
  if (values.length === 0) {
    return 0;
  }

  return values.reduce((sum, value) => sum + value, 0) / values.length;
};

const uniqueStrings = (values: Array<string | undefined>) =>
  [...new Set(values.filter((value): value is string => Boolean(value)))];

export function buildChannelWorkspace(
  channel: Channel,
  members: ChannelMember[],
  messages: ChannelMessage[],
  topicRows: Topic[],
  diffs: CognitiveDiff[],
  actions: ActionItem[],
  channelThreads: ChannelThread[] = [],
  channelDiscussions: ChannelDiscussion[] = [],
  channelPinnedItems: ChannelPinnedItem[] = [],
  channelCanvases: ChannelCanvas[] = [],
  channelCanvasBlocks: ChannelCanvasBlock[] = [],
  channelLists: ChannelList[] = [],
  channelListItems: ChannelListItem[] = [],
  channelHuddleNotes: ChannelHuddleNote[] = [],
): ChannelWorkspace {
  const channelMembers = members.filter((member) => member.channelId === channel.id);
  const channelMessages = messages
    .filter((message) => message.channelId === channel.id)
    .sort((left, right) => left.createdAt.localeCompare(right.createdAt));
  const threads = channelThreads.filter((thread) => thread.channelId === channel.id);
  const discussions = channelDiscussions.filter((discussion) => discussion.parentChannelId === channel.id);
  const pinnedItems = channelPinnedItems.filter((item) => item.channelId === channel.id);
  const canvases = channelCanvases
    .filter((canvas) => canvas.channelId === channel.id)
    .sort((left, right) => left.createdAt.localeCompare(right.createdAt));
  const canvasIds = new Set(canvases.map((canvas) => canvas.id));
  const canvasBlocks = channelCanvasBlocks
    .filter((block) => block.channelId === channel.id && canvasIds.has(block.canvasId))
    .sort((left, right) => left.order - right.order || left.createdAt.localeCompare(right.createdAt));
  const lists = channelLists
    .filter((list) => list.channelId === channel.id)
    .sort((left, right) => left.createdAt.localeCompare(right.createdAt));
  const listIds = new Set(lists.map((list) => list.id));
  const listItems = channelListItems
    .filter((item) => item.channelId === channel.id && listIds.has(item.listId))
    .sort((left, right) => left.order - right.order || left.createdAt.localeCompare(right.createdAt));
  const huddleNotes = channelHuddleNotes
    .filter((note) => note.channelId === channel.id && note.status !== 'archived')
    .sort((left, right) => right.createdAt.localeCompare(left.createdAt));
  const relatedTopics = topicRows.filter((topic) => topic.channelIds.includes(channel.id));
  const relatedDiffs = diffs.filter((diff) => diff.channelId === channel.id);
  const smartLinks: ChannelSmartLink[] = [
    {
      key: 'summary',
      label: '每日洞察',
      description: '打开当前频道的每日摘要、外部信号、共识和开放问题。',
      count: relatedTopics.length + relatedDiffs.length,
    },
    {
      key: 'diff',
      label: 'Daily Diff',
      description: '查看今日认知变化与历史对比。',
      count: relatedDiffs.length,
    },
    {
      key: 'radar',
      label: '主题雷达',
      description: '查看本频道相关主题、热度和生命周期。',
      count: relatedTopics.length,
    },
    {
      key: 'actions',
      label: '行动建议',
      description: '查看 AI 从讨论中抽取的后续动作。',
      count: actions.length,
    },
    {
      key: 'knowledge',
      label: '知识素材',
      description: '查看可交给知识管理系统抽取的候选素材。',
    },
    {
      key: 'review',
      label: '复盘学习',
      description: '查看执行结果、学习信号和复盘行动。',
    },
    {
      key: 'governance',
      label: '治理与权限',
      description: '查看 AI 角色、风险等级和管理员确认规则。',
    },
  ];

  return {
    channel,
    admins: channelMembers.filter((member) => member.isAdmin),
    participants: channelMembers,
    aiParticipants: channelMembers.filter((member) => member.kind === 'ai'),
    messages: channelMessages,
    threads,
    discussions,
    pinnedItems,
    canvases,
    canvasBlocks,
    lists,
    listItems,
    huddleNotes,
    smartLinks,
    relatedTopics,
    relatedDiffs,
    relatedActions: actions,
    contextMetrics: {
      participants: channelMembers.length,
      topics: relatedTopics.length,
      diffs: relatedDiffs.length,
      actions: actions.length,
    },
  };
}

export function buildChannelSummarySnapshot(
  workspace: ChannelWorkspace,
  ideaRows: IdeaRecord[],
  knowledgeCandidates: KnowledgeCandidate[],
  now = new Date(0).toISOString(),
): ChannelSummarySnapshot {
  const sortedTopics = [...workspace.relatedTopics].sort((left, right) => right.heat - left.heat);
  const primaryTheme = sortedTopics[0]?.title ?? workspace.channel.name;
  const secondaryTheme = sortedTopics[1]?.title ?? workspace.relatedDiffs[0]?.title ?? workspace.channel.name;
  const relatedIdeas = ideaRows.filter(
    (idea) =>
      idea.sourceChannelId === workspace.channel.id ||
      idea.relatedTopicIds.some((topicId) => workspace.relatedTopics.some((topic) => topic.id === topicId)),
  );
  const channelKnowledgeCandidates = knowledgeCandidates.filter(
    (candidate) => candidate.sourceChannelId === workspace.channel.id,
  );
  const hasChampionSignal = workspace.messages.some((message) => /champion|预算委员会|内部推动/.test(message.content));

  return {
    channelId: workspace.channel.id,
    updatedAt: now,
    primaryTheme,
    consensus: [
      workspace.channel.summary,
      ...workspace.relatedDiffs.slice(0, 2).map((diff) => diff.title),
    ],
    relationships: [`${primaryTheme} ↔ ${secondaryTheme}`],
    tacitPatterns: [
      hasChampionSignal
        ? 'champion 能否把价值转译给预算委员会，是中型客户推进的关键默会模式。'
        : `${primaryTheme} 的讨论正在形成可复用判断，但仍需要更多场景证据。`,
    ],
    scenarios: [
      hasChampionSignal
        ? '销售需要帮助 champion 在预算委员会前复述采购价值，而不是只解释产品功能。'
        : `围绕 ${primaryTheme} 的场景需要继续补充真实对话和证据。`,
    ],
    openQuestions: ['优先选择哪些行业进入试点，并由谁确认价值证明口径？'],
    knowledgeCandidates: channelKnowledgeCandidates.map((candidate) => candidate.title),
    relatedIdeas: relatedIdeas.map((idea) => idea.title),
    evidenceTrailCount:
      workspace.messages.length +
      workspace.relatedDiffs.reduce((sum, diff) => sum + diff.evidenceCount, 0) +
      channelKnowledgeCandidates.reduce((sum, candidate) => sum + candidate.evidenceIds.length, 0),
  };
}

export function composeChannelMessage({
  aiActor,
  channel,
  channelMembers = [],
  content,
  currentMessageCount,
  humanActor,
  now,
  replyToMessage,
  sharedPost,
}: ComposeChannelMessageInput): ChannelMessageCompositionResult {
  const normalizedContent = content.trim();
  const messageNumber = currentMessageCount + 1;
  const normalizedSharedPost = sharedPost?.title.trim()
    ? {
        title: sharedPost.title.trim(),
        ...(sharedPost.url?.trim() ? { url: sharedPost.url.trim() } : {}),
        ...(sharedPost.sourceLabel?.trim() ? { sourceLabel: sharedPost.sourceLabel.trim() } : {}),
      }
    : undefined;
  const replyContext = replyToMessage
    ? {
        replyToMessageId: replyToMessage.id,
        replyToAuthorName: replyToMessage.authorName,
        replyToContentPreview: replyToMessage.content.trim(),
      }
    : {};
  const mentionedUserIds = resolveChannelMentionedUserIds({
    aiActor,
    channelId: channel.id,
    channelMembers,
    content: normalizedContent,
  });
  const humanMessage: ChannelMessage = {
    id: `message-${channel.id}-${messageNumber}`,
    channelId: channel.id,
    authorId: humanActor.id,
    authorName: humanActor.name,
    authorKind: humanActor.kind,
    authorRole: humanActor.role,
    content: normalizedContent,
    createdAt: now,
    kind: normalizedSharedPost ? 'shared_post' : 'message',
    ...(normalizedSharedPost ? { sharedPost: normalizedSharedPost } : {}),
    ...(mentionedUserIds.length > 0 ? { mentionedUserIds } : {}),
    ...replyContext,
  };
  const shouldIntervene = /@ai|@AI/.test(normalizedContent);

  if (!shouldIntervene || !aiActor) {
    return { messages: [humanMessage] };
  }

  const aiMessage: ChannelMessage = {
    id: `message-${channel.id}-${messageNumber + 1}-ai`,
    channelId: channel.id,
    authorId: aiActor.id,
    authorName: aiActor.name,
    authorKind: 'ai',
    authorRole: aiActor.role,
    content:
      '我已捕获到新的默会知识线索：这不是单点观点，而是角色关系、决策场景和预算语言之间的模式。建议打开每日洞察，先确认关系、场景和开放问题，再决定是否生成研究任务。',
    createdAt: now,
    kind: 'ai_insight',
  };

  return {
    messages: [humanMessage, aiMessage],
    openSmartLink: 'summary',
    auditEvent: makeAuditEvent(
      'channel.ai_intervened',
      aiActor.name,
      channel.id,
      'Channel',
      `${aiActor.name}已介入频道讨论并更新每日洞察建议：${channel.name}`,
    ),
  };
}

function resolveChannelMentionedUserIds({
  aiActor,
  channelId,
  channelMembers,
  content,
}: {
  aiActor?: ChannelMember;
  channelId: string;
  channelMembers: ChannelMember[];
  content: string;
}) {
  const mentionedIds = channelMembers
    .filter((member) => member.channelId === channelId)
    .filter((member) => content.includes(`@${member.name}`))
    .map((member) => member.id);

  if (aiActor && /@ai/i.test(content)) {
    mentionedIds.push(aiActor.id);
  }

  return [...new Set(mentionedIds)];
}

const compactDate = (isoString: string) => isoString.slice(0, 10);

const sourceRefsFor = (workspace: ChannelWorkspace) => [
  ...workspace.messages.map((message) => message.id),
  ...workspace.relatedDiffs.map((diff) => diff.id),
];

export function buildChannelKnowledgePacket(
  workspace: ChannelWorkspace,
  summary: ChannelSummarySnapshot,
  ideaRows: IdeaRecord[],
  knowledgeCandidates: KnowledgeCandidate[],
  now = new Date(0).toISOString(),
): ChannelKnowledgePacket {
  const channelIdeaIds = ideaRows
    .filter(
      (idea) =>
        idea.sourceChannelId === workspace.channel.id ||
        idea.relatedTopicIds.some((topicId) => workspace.relatedTopics.some((topic) => topic.id === topicId)),
    )
    .map((idea) => idea.id);
  const channelKnowledgeCandidates = knowledgeCandidates.filter(
    (candidate) => candidate.sourceChannelId === workspace.channel.id,
  );
  const evidenceRefs = sourceRefsFor(workspace);
  const adminRole = workspace.admins[0]?.role ?? '频道管理员';

  return {
    id: `ckp-${workspace.channel.id}-${compactDate(now)}`,
    sourceChannelId: workspace.channel.id,
    sourceChannelName: workspace.channel.name,
    summaryUpdatedAt: summary.updatedAt,
    targetKnowledgeBase: 'external-knowledge-base',
    reviewStatus: 'pending_admin_review',
    sensitivity: 'internal',
    permission: {
      visibility: 'channel_members',
      requiresAdminApproval: true,
      adminRole,
    },
    blocks: [
      {
        id: `ckb-${workspace.channel.id}-relationship`,
        type: 'relationship',
        title: '关系结构',
        content: summary.relationships.join('；') || `${summary.primaryTheme} 与频道讨论上下文相关`,
        sourceEvidenceRefs: evidenceRefs,
      },
      {
        id: `ckb-${workspace.channel.id}-pattern`,
        type: 'pattern',
        title: '默会模式',
        content: summary.tacitPatterns.join('；'),
        sourceEvidenceRefs: evidenceRefs,
      },
      {
        id: `ckb-${workspace.channel.id}-scenario`,
        type: 'scenario',
        title: '高价值场景',
        content: summary.scenarios.join('；'),
        sourceEvidenceRefs: evidenceRefs,
      },
      {
        id: `ckb-${workspace.channel.id}-open-question`,
        type: 'open_question',
        title: '开放问题',
        content: summary.openQuestions.join('；'),
        sourceEvidenceRefs: evidenceRefs,
      },
    ],
    vectorHints: {
      topics: workspace.relatedTopics.map((topic) => topic.title),
      entities: [workspace.channel.name, ...workspace.aiParticipants.map((member) => member.name)],
      relationships: summary.relationships,
      retrievalScenarios: summary.scenarios,
    },
    traceability: {
      messageIds: workspace.messages.map((message) => message.id),
      diffIds: workspace.relatedDiffs.map((diff) => diff.id),
      topicIds: workspace.relatedTopics.map((topic) => topic.id),
      ideaIds: channelIdeaIds,
      knowledgeCandidateIds: channelKnowledgeCandidates.map((candidate) => candidate.id),
    },
    createdAt: now,
  };
}

export function reviewChannelKnowledgePacket(
  packet: ChannelKnowledgePacket,
  decision: 'approve' | 'reject',
  actor: string,
): TransitionResult<ChannelKnowledgePacket> {
  const approved = decision === 'approve';
  const reviewStatus: ChannelKnowledgePacketReviewStatus = approved ? 'approved_for_sync' : 'rejected';
  const item: ChannelKnowledgePacket = {
    ...packet,
    reviewStatus,
    approvedAt: approved ? new Date(0).toISOString() : packet.approvedAt,
  };

  return {
    item,
    auditEvent: makeAuditEvent(
      approved ? 'channel_knowledge.approved' : 'channel_knowledge.rejected',
      actor,
      packet.id,
      'ChannelKnowledgePacket',
      `${actor}${approved ? '确认' : '驳回'}频道知识包：${packet.sourceChannelName}`,
    ),
  };
}

const buildIdeaCandidateTitle = (summary: ChannelSummarySnapshot) => {
  const scenarioText = summary.scenarios.join(' ');

  if (/预算委员会/.test(scenarioText)) {
    return '预算委员会价值转译助手';
  }

  return `${summary.primaryTheme}场景验证助手`;
};

export function buildChannelIdeaCandidate(
  workspace: ChannelWorkspace,
  summary: ChannelSummarySnapshot,
  knowledgePacket: ChannelKnowledgePacket,
  now = new Date(0).toISOString(),
): ChannelIdeaCandidate {
  const dateKey = compactDate(now);
  const candidateId = `cic-${workspace.channel.id}-${dateKey}`;
  const ideaTitle = buildIdeaCandidateTitle(summary);
  const relationship = summary.relationships[0] ?? `${summary.primaryTheme} ↔ ${workspace.channel.name}`;
  const tacitPattern =
    summary.tacitPatterns[0] ?? `${summary.primaryTheme} 的推进依赖角色关系、场景语言和证据链的组合判断。`;
  const scenario = summary.scenarios[0] ?? `围绕 ${summary.primaryTheme} 设计一个可被真实业务检验的场景。`;
  const openQuestion = summary.openQuestions[0] ?? `如何确认 ${summary.primaryTheme} 的真实价值和试点边界？`;
  const messageCount = knowledgePacket.traceability.messageIds.length;
  const diffCount = knowledgePacket.traceability.diffIds.length;
  const evidenceVolume = Math.max(summary.evidenceTrailCount, messageCount + diffCount);
  const confidence = Math.min(0.92, Number((0.62 + evidenceVolume * 0.025).toFixed(2)));

  return {
    id: candidateId,
    sourceChannelId: workspace.channel.id,
    sourceChannelName: workspace.channel.name,
    sourceKnowledgePacketId: knowledgePacket.id,
    reviewStatus: 'suggested',
    title: ideaTitle,
    rationale: [
      `关系结构：${relationship}`,
      `默会模式：${tacitPattern}`,
      `场景信号：${scenario}`,
    ],
    researchQuestions: [
      openQuestion,
      `哪些证据能证明“${ideaTitle}”值得进入下一轮调研或实验？`,
    ],
    nextAction: '频道管理员确认后，进入 Idea 池并启动 AI 辅助调研论证。',
    confidence,
    idea: {
      id: `idea-${workspace.channel.id}-${dateKey}`,
      title: ideaTitle,
      status: 'Enriched Idea',
      summary: `基于“${workspace.channel.name}”频道的关系、场景和默会模式，帮助 champion 将 ${summary.primaryTheme} 转译成预算委员会可复述的采购价值。`,
      sourceChannelId: workspace.channel.id,
      relatedTopicIds: knowledgePacket.traceability.topicIds,
      evidence: [
        {
          id: `${candidateId}-evidence-messages`,
          label: `频道讨论 ${messageCount} 条消息形成共识：${summary.consensus[0] ?? workspace.channel.summary}`,
          strength: messageCount > 0 ? 0.72 : 0.56,
        },
        {
          id: `${candidateId}-evidence-diffs`,
          label: `Daily Diff 显示 ${summary.primaryTheme} 已产生 ${diffCount} 个变化信号`,
          strength: diffCount > 0 ? 0.78 : 0.58,
        },
      ],
      assumptions: [
        {
          id: `${candidateId}-assumption-pattern`,
          label: tacitPattern,
          status: 'supported',
        },
        {
          id: `${candidateId}-assumption-scope`,
          label: openQuestion,
          status: 'needs-experiment',
        },
      ],
      successMetrics: ['预算审批阶段推进率', 'champion 材料复述率', '试点客户销售周期'],
      risks: [
        `${summary.primaryTheme} 可能被当作通用模板套用，无法覆盖行业差异。`,
        '未明确行业试点时可能扩大研究范围。',
      ],
      knowledgeLinks: [knowledgePacket.id],
      productType: /AI|助手|自动化/.test(ideaTitle) ? 'AI Agent/自动化型' : '运营实验型',
    },
    createdAt: now,
  };
}

export function reviewChannelIdeaCandidate(
  candidate: ChannelIdeaCandidate,
  decision: 'accept' | 'reject',
  actor: string,
): TransitionResult<ChannelIdeaCandidate> {
  const accepted = decision === 'accept';
  const reviewStatus: ChannelIdeaCandidateReviewStatus = accepted ? 'accepted_for_research' : 'rejected';
  const item: ChannelIdeaCandidate = {
    ...candidate,
    reviewStatus,
    reviewedAt: new Date(0).toISOString(),
    idea: {
      ...candidate.idea,
      status: accepted ? 'Researching' : 'Rejected',
    },
  };

  return {
    item,
    auditEvent: makeAuditEvent(
      accepted ? 'idea_candidate.accepted' : 'idea_candidate.rejected',
      actor,
      candidate.id,
      'ChannelIdeaCandidate',
      `${actor}${accepted ? '确认' : '驳回'}频道 Idea 候选：${candidate.title}`,
    ),
  };
}

const riskRules: ChannelRiskRule[] = [
  {
    riskLevel: 'L0',
    defaultDecision: 'allowed_with_log',
    requiresAdminApproval: false,
    description: '自动整理、摘要、标签和临时知识候选，可记录后自动执行。',
  },
  {
    riskLevel: 'L1',
    defaultDecision: 'allowed_with_log',
    requiresAdminApproval: false,
    description: '研究建议、轻量任务和频道内提醒，可执行但必须留痕。',
  },
  {
    riskLevel: 'L2',
    defaultDecision: 'blocked_until_approval',
    requiresAdminApproval: true,
    description: '创建频道、改变协作结构或推荐跨频道内容，需频道管理员确认。',
  },
  {
    riskLevel: 'L3',
    defaultDecision: 'blocked_until_approval',
    requiresAdminApproval: true,
    description: '推送立项、外部系统写入和项目交接变更，必须显式审批。',
  },
  {
    riskLevel: 'L4',
    defaultDecision: 'blocked_until_approval',
    requiresAdminApproval: true,
    description: '高影响权限、敏感知识外发和不可逆操作，默认阻断。',
  },
];

export function buildChannelGovernancePolicy(
  workspace: ChannelWorkspace,
  knowledgePacket: ChannelKnowledgePacket,
): ChannelGovernancePolicy {
  const canProactivelySuggest = workspace.channel.aiMode === '协作' || workspace.channel.aiMode === '主持';
  const canActWithoutMention = workspace.channel.aiMode === '主持';
  const adminMemberIds = workspace.admins.map((member) => member.id);
  const memberNameById = new Map(workspace.participants.map((member) => [member.id, member.name]));
  const activeGovernanceMembers = workspace.participants.filter(
    (member) =>
      member.invitationStatus !== 'pending' &&
      member.invitationStatus !== 'rejected' &&
      member.invitationStatus !== 'expired',
  );
  const roleAssignments: ChannelGovernanceRoleAssignment[] = activeGovernanceMembers.map((member) => {
    const governanceRole =
      member.kind === 'ai'
        ? member.role.includes('主持')
          ? 'ai_facilitator'
          : 'ai_expert_colleague'
        : member.isAdmin
          ? 'channel_admin'
          : 'channel_member';
    const isAdmin = governanceRole === 'channel_admin';
    const isAi = member.kind === 'ai';

    return {
      memberId: member.id,
      name: member.name,
      kind: member.kind,
      role: member.role,
      governanceRole,
      canInviteMembers: isAdmin,
      canApproveKnowledge: isAdmin,
      canApproveHighRiskActions: isAdmin,
      canProposeKnowledge: isAi || isAdmin,
      canObserve: true,
    };
  });
  const invitationRecords = workspace.participants
    .filter(
      (member): member is ChannelMember & { invitationStatus: NonNullable<ChannelMember['invitationStatus']> } =>
        member.kind === 'human' && Boolean(member.invitationStatus),
    )
    .map((member) => {
      const decidedAt = member.joinedAt ?? member.rejectedAt ?? member.revokedAt;
      const nextAction =
        member.invitationStatus === 'pending'
          ? '等待本人接受/拒绝；频道管理员可撤回'
          : member.invitationStatus === 'accepted'
            ? '成员已加入频道'
            : member.invitationStatus === 'rejected'
              ? '本人已拒绝，可重新邀请'
              : '邀请已撤回，可重新邀请';

      return {
        memberId: member.id,
        name: member.name,
        role: member.role,
        status: member.invitationStatus,
        invitedAt: member.invitedAt,
        invitedBy: member.invitedBy,
        invitedByName: member.invitedBy ? memberNameById.get(member.invitedBy) : undefined,
        decidedAt,
        nextAction,
      };
    });
  const aiRoleDirectory = workspace.aiParticipants.map((member) => ({
    memberId: member.id,
    name: member.name,
    role: member.role,
    aiMode: member.aiMode ?? workspace.channel.aiMode,
    canObserve: true,
    canRespondWhenMentioned: workspace.channel.aiMode !== '观察',
    canProactivelySuggest,
    canActWithoutMention,
  }));
  const permissionMatrix = roleAssignments.map((assignment) => {
    const isAdmin = assignment.governanceRole === 'channel_admin';

    return {
      memberId: assignment.memberId,
      name: assignment.name,
      kind: assignment.kind,
      governanceRole: assignment.governanceRole,
      canInviteMembers: assignment.canInviteMembers,
      canManageAiRoles: isAdmin,
      canApproveKnowledge: assignment.canApproveKnowledge,
      canApproveHighRiskActions: assignment.canApproveHighRiskActions,
      canProposeKnowledge: assignment.canProposeKnowledge,
      canRecommendCrossChannelContent: isAdmin,
    };
  });

  return {
    channelId: workspace.channel.id,
    admins: workspace.admins.map((member) => member.name),
    aiParticipants: workspace.aiParticipants.map((member) => member.name),
    roleAssignments,
    invitationRecords,
    aiRoleDirectory,
    permissionMatrix,
    aiParticipation: {
      mode: workspace.channel.aiMode,
      canObserve: true,
      canRespondWhenMentioned: workspace.channel.aiMode !== '观察',
      canProactivelySuggest,
      canActWithoutMention,
    },
    knowledgeSync: {
      visibility: knowledgePacket.permission.visibility,
      reviewStatus: knowledgePacket.reviewStatus,
      canSyncToKnowledgeBase: knowledgePacket.reviewStatus === 'approved_for_sync',
      requiresAdminApproval: knowledgePacket.permission.requiresAdminApproval,
    },
    knowledgeRecommendation: {
      status: knowledgePacket.reviewStatus,
      requiresAdminConfirmation: knowledgePacket.permission.requiresAdminApproval,
      approverIds: adminMemberIds,
      confirmationAction: '频道管理员确认后写入知识库 outbox',
    },
    crossChannelReferences: {
      canDiscoverRelatedContent: true,
      canRecommendIntoChannel: false,
      requiresSourceAdminConfirmation: true,
      requiresTargetAdminConfirmation: true,
      visibility: knowledgePacket.permission.visibility,
      confirmationAction: '来源频道和目标频道管理员确认后，AI 才能把关联内容推荐到本频道。',
    },
    approvalChain: [
      {
        riskLevel: 'L0',
        requiredApproverRole: '系统日志',
        requiredApproverCount: 0,
        actionScope: 'internal_workflow',
        approvalMode: 'log_only',
      },
      {
        riskLevel: 'L1',
        requiredApproverRole: '系统日志',
        requiredApproverCount: 0,
        actionScope: 'internal_workflow',
        approvalMode: 'log_only',
      },
      {
        riskLevel: 'L2',
        requiredApproverRole: '频道创建者',
        requiredApproverCount: 1,
        actionScope: 'collaboration_structure',
        approvalMode: 'single_admin',
      },
      {
        riskLevel: 'L3',
        requiredApproverRole: '频道创建者',
        requiredApproverCount: 1,
        actionScope: 'external_write',
        approvalMode: 'single_admin',
      },
      {
        riskLevel: 'L4',
        requiredApproverRole: '频道创建者 + 平台管理员',
        requiredApproverCount: 2,
        actionScope: 'sensitive_or_irreversible',
        approvalMode: 'dual_control',
      },
    ],
    riskRules,
  };
}

export function evaluateAiActionPermission(
  policy: ChannelGovernancePolicy,
  request: AiActionPermissionRequest,
): AiActionPermissionResult {
  const rule = policy.riskRules.find((item) => item.riskLevel === request.riskLevel) ?? riskRules[riskRules.length - 1];

  if (request.action === 'sync_knowledge_packet' && !policy.knowledgeSync.canSyncToKnowledgeBase) {
    return {
      decision: 'blocked_until_approval',
      requiresAdminApproval: true,
      reason: '频道知识包尚未由管理员确认为可同步。',
    };
  }

  if (request.action === 'recommend_cross_channel_content') {
    if (request.hasAdminApproval) {
      return {
        decision: 'allowed_after_approval',
        requiresAdminApproval: true,
        reason: '跨频道推荐已获得来源频道和目标频道管理员确认。',
      };
    }

    return {
      decision: 'blocked_until_approval',
      requiresAdminApproval: true,
      reason: '跨频道关联可被 AI 发现，但推荐到频道前需要来源频道和目标频道管理员确认。',
    };
  }

  if (rule.requiresAdminApproval && request.hasAdminApproval) {
    return {
      decision: 'allowed_after_approval',
      requiresAdminApproval: true,
      reason: `${request.riskLevel} 动作已获得管理员确认。`,
    };
  }

  return {
    decision: rule.defaultDecision,
    requiresAdminApproval: rule.requiresAdminApproval,
    reason: rule.description,
  };
}

const quietAiEventPanelActions = new Set<AuditEvent['action']>([
  'channel.member_invited',
  'channel.member_invitation_accepted',
  'channel.member_invitation_rejected',
  'channel.member_invitation_revoked',
  'channel.member_role_updated',
  'channel.member_removed',
  'channel.ai_role_added',
  'channel.ai_role_updated',
  'governance.approval_approved',
  'governance.approval_rejected',
]);

export function isAiEventPanelTriggerEvent(event: AuditEvent) {
  return !quietAiEventPanelActions.has(event.action);
}

export function resolveAiEventPanelState(
  auditEvents: AuditEvent[],
  userRequestedOpen: boolean,
  userDismissed = false,
): AiEventPanelState {
  const triggerEvents = auditEvents.filter(isAiEventPanelTriggerEvent);

  return {
    isVisible: userRequestedOpen || (triggerEvents.length > 0 && !userDismissed),
    triggerCount: triggerEvents.length,
    latestEvent: triggerEvents[0],
  };
}

export function buildAiEventPanelContext(event?: AuditEvent): AiEventPanelContext {
  if (!event) {
    return {
      sourceLabel: '暂无触发',
      primaryActionLabel: '打开频道',
      primaryView: 'channels',
      rationale: '还没有新的 AI 或人工确认事件，面板仅作为手动查看入口。',
    };
  }

  if (event.action === 'channel.ai_intervened') {
    return {
      sourceLabel: '频道讨论',
      primaryActionLabel: '打开每日洞察',
      primaryView: 'channels',
      primarySmartLink: 'summary',
      rationale: 'AI 已从讨论中捕获新的关系、场景或模式线索，需要频道管理员在每日洞察中确认。',
    };
  }

  if (event.targetType === 'ActionItem') {
    return {
      sourceLabel: '行动队列',
      primaryActionLabel: '查看行动队列',
      primaryView: 'actions',
      rationale: '人工已经处理行动建议，下一步适合检查队列状态和风险等级。',
    };
  }

  if (event.targetType === 'KnowledgeCandidate' || event.targetType === 'WorkOrderLearningEntry') {
    return {
      sourceLabel: '知识素材',
      primaryActionLabel: '查看知识素材',
      primaryView: 'knowledge',
      rationale: '事件涉及候选知识或执行学习，适合检查是否进入外部知识库。',
    };
  }

  if (event.targetType === 'ChannelKnowledgePacket') {
    return {
      sourceLabel: '频道知识素材',
      primaryActionLabel: '查看知识素材',
      primaryView: 'channels',
      primarySmartLink: 'knowledge',
      rationale: '频道管理员已处理频道知识素材，适合继续检查权限、证据链和知识库同步候选。',
    };
  }

  if (event.targetType === 'ChannelIdeaCandidate') {
    return {
      sourceLabel: '频道 Idea 候选',
      primaryActionLabel: '查看 Idea 池',
      primaryView: 'ideas',
      rationale: '频道管理员已处理 Idea 候选，适合继续进行 AI 辅助调研论证和立项准备度评估。',
    };
  }

  if (event.targetType === 'IdeaResearchDossier') {
    return {
      sourceLabel: 'AI 调研论证',
      primaryActionLabel: '查看立项包',
      primaryView: 'package',
      rationale: 'AI 已完成 Idea 调研论证，适合检查质量门并决定是否提交立项审批。',
    };
  }

  if (event.targetType === 'ProjectInitiationPackage') {
    return {
      sourceLabel: '立项流程',
      primaryActionLabel: '查看立项包',
      primaryView: 'package',
      rationale: '事件涉及立项包审批状态，适合继续检查质量门和审批结果。',
    };
  }

  if (event.targetType === 'ProjectManagementConnectorJob' || event.targetType === 'ProjectManagementConnectorReceipt') {
    return {
      sourceLabel: '连接器作业',
      primaryActionLabel: '查看连接器作业',
      primaryView: 'jobs',
      rationale: '事件来自外部项目管理系统连接器，适合查看投递、重试和失败原因。',
    };
  }

  if (event.targetType === 'ProductionWorkOrder') {
    return {
      sourceLabel: '生产工单',
      primaryActionLabel: '查看生产工单',
      primaryView: 'workOrders',
      rationale: '事件来自生产工单状态变化，适合检查产物、审批和执行学习。',
    };
  }

  return {
    sourceLabel: 'AI 事件',
    primaryActionLabel: '查看上下文',
    primaryView: 'channels',
    rationale: '该事件需要回到相关业务上下文继续确认。',
  };
}

const scoreRecommendation = (score: number): ReadinessScore['recommendation'] => {
  if (score >= 85) {
    return 'Ready for Project';
  }

  if (score >= 70) {
    return 'Run Experiment First';
  }

  if (score >= 55) {
    return 'Need More Research';
  }

  return 'Do Not Proceed';
};

export function calculateReadinessScore(idea: IdeaRecord): ReadinessScore {
  const dimensions: ReadinessScore['dimensions'] = {
    evidenceStrength: Math.round(average(idea.evidence.map((evidence) => evidence.strength * 100))),
    assumptionConfidence: Math.round(average(idea.assumptions.map((assumption) => assumptionWeights[assumption.status]))),
    metricClarity: Math.min(60 + idea.successMetrics.length * 15, 90),
    riskReadiness: idea.risks.length > 0 ? 75 : 45,
    knowledgeCoverage: idea.knowledgeLinks.length > 0 ? 80 : 40,
    scopeClarity: idea.productType ? 85 : 50,
  };

  const rawScore = average(Object.values(dimensions));
  const evidenceVolumePenalty = idea.evidence.length < 2 ? 2 : 0;
  const overall = Math.round(rawScore - evidenceVolumePenalty);

  return {
    overall,
    recommendation: scoreRecommendation(overall),
    dimensions,
  };
}

export function getActionItemsByRisk(actions: ActionItem[], minimumRiskLevel: RiskLevel) {
  return actions
    .filter((action) => riskRank[action.riskLevel] >= riskRank[minimumRiskLevel])
    .sort((left, right) => priorityRank[left.priority] - priorityRank[right.priority]);
}

const agentRoleTemplates: AgentRoleTemplate[] = [
  {
    id: 'agent-role-opportunity-observer',
    name: '机会观察员',
    responsibility: '发现信号、知识缺口和主题升温。',
    defaultMode: '观察',
    allowedTaskKinds: ['daily_summary', 'discussion_intervention'],
    maxRiskLevel: 'L1',
    primaryOutput: 'Signal / Opportunity candidate',
    handoffTargets: ['Signal', 'Opportunity'],
    autonomyBoundary: '只生成候选信号，不直接创建正式立项。',
  },
  {
    id: 'agent-role-researcher',
    name: '研究员',
    responsibility: '调研内部外部证据，形成可行性论证。',
    defaultMode: '响应',
    allowedTaskKinds: ['idea_research', 'discussion_intervention'],
    maxRiskLevel: 'L2',
    primaryOutput: 'IdeaResearchDossier',
    handoffTargets: ['IdeaResearchDossier', 'ValidationDossier'],
    autonomyBoundary: '输出调研论证，需人类确认后改变 Idea 状态。',
  },
  {
    id: 'agent-role-devils-advocate',
    name: '反方审查员',
    responsibility: '寻找反证、失败案例和风险。',
    defaultMode: '协作',
    allowedTaskKinds: ['discussion_intervention', 'idea_research'],
    maxRiskLevel: 'L2',
    primaryOutput: 'CounterEvidence',
    handoffTargets: ['ValidationDossier', 'RiskRegister'],
    autonomyBoundary: '可主动提示风险，但不能阻断流程，只能生成质量门建议。',
  },
  {
    id: 'agent-role-ontology-liaison',
    name: '本体联络员',
    responsibility: '调用知识平台映射本体、案例和复用模式。',
    defaultMode: '响应',
    allowedTaskKinds: ['idea_research', 'daily_summary'],
    maxRiskLevel: 'L2',
    primaryOutput: 'KnowledgeInteractionRecord',
    handoffTargets: ['KnowledgeInteractionRecord', 'ChannelKnowledgePacket'],
    autonomyBoundary: '只同步候选知识和冲突提示，不能直接覆盖稳定知识。',
  },
  {
    id: 'agent-role-facilitator',
    name: '主持人',
    responsibility: '收敛讨论、生成决策和行动。',
    defaultMode: '协作',
    allowedTaskKinds: ['discussion_intervention', 'daily_summary'],
    maxRiskLevel: 'L2',
    primaryOutput: 'Decision summary',
    handoffTargets: ['ActionItem', 'ChannelMessage'],
    autonomyBoundary: '可推动议程，但高风险动作必须进入审批。',
  },
  {
    id: 'agent-role-project-translator',
    name: '项目转译员',
    responsibility: '把 Idea 转成立项包、项目交接和生产工单。',
    defaultMode: '响应',
    allowedTaskKinds: ['idea_research', 'discussion_intervention'],
    maxRiskLevel: 'L2',
    primaryOutput: 'Project package and handoff',
    handoffTargets: ['ProjectInitiationPackage', 'ProjectHandoffPayload', 'ProductionWorkOrder'],
    autonomyBoundary: '可生成交接包，外部项目系统写入必须审批和走 connector job。',
  },
  {
    id: 'agent-role-review-coach',
    name: '复盘教练',
    responsibility: '组织复盘和学习回流。',
    defaultMode: '协作',
    allowedTaskKinds: ['discussion_intervention', 'daily_summary'],
    maxRiskLevel: 'L2',
    primaryOutput: 'LearningLoopReview',
    handoffTargets: ['ReviewKnowledgeIntakePackage', 'Signal'],
    autonomyBoundary: '可生成复盘建议和知识 intake，正式知识入库需确认。',
  },
];

const agentToolCallsByTaskKind: Record<AgentRuntimeRun['taskKind'], string[]> = {
  daily_summary: ['channel.read', 'summary.diff', 'insight.publish'],
  discussion_intervention: ['channel.read', 'policy.evaluate', 'message.compose'],
  idea_research: ['knowledge.search', 'external.scan', 'evidence.synthesize'],
};

export function buildAgentRoleTemplates() {
  return agentRoleTemplates.map((template) => ({ ...template, handoffTargets: [...template.handoffTargets] }));
}

const resolveAgentTemplate = (run: AgentRuntimeRun, members: ChannelMember[]) => {
  const member = members.find((item) => item.kind === 'ai' && (item.name === run.actor || run.actor.includes(item.name)));
  const roleName = member?.role ?? run.actor;
  const template =
    agentRoleTemplates.find((item) => roleName.includes(item.name) || run.actor.includes(item.name)) ??
    agentRoleTemplates.find((item) => item.allowedTaskKinds.includes(run.taskKind)) ??
    agentRoleTemplates[0];

  return { member, template };
};

const buildAgentToolCalls = (run: AgentRuntimeRun): AgentTraceToolCall[] =>
  agentToolCallsByTaskKind[run.taskKind].map((toolName, index) => ({
    toolName,
    status: run.status === 'failed' ? 'failed' : run.status === 'blocked' ? 'blocked' : 'succeeded',
    latencyMs: run.completedAt ? 120 + index * 80 : undefined,
  }));

const nextAgentAction = (run: AgentRuntimeRun, template: AgentRoleTemplate) => {
  if (run.status === 'blocked' || run.approvalStatus === 'pending') {
    return template.id === 'agent-role-project-translator' ? '等待审批后推送项目交接' : '等待审批或人工解除阻塞';
  }

  if (run.taskKind === 'idea_research') {
    return '提交调研论证给人类确认';
  }

  if (run.taskKind === 'daily_summary') {
    return '发布频道每日洞察';
  }

  return '写入频道讨论并等待反馈';
};

export function buildAgentTraceProjection(
  runs: AgentRuntimeRun[],
  members: ChannelMember[] = [],
): AgentTraceProjection {
  const traces: AgentTrace[] = runs.map((run) => {
    const { member, template } = resolveAgentTemplate(run, members);
    const requiresApproval =
      riskRank[run.riskLevel] > riskRank[template.maxRiskLevel] || run.approvalStatus !== 'not_required';

    return {
      id: `trace-${run.id}`,
      runId: run.id,
      roleTemplateId: template.id,
      agentRole: template.name,
      triggerType: run.taskKind,
      triggerObjectId: run.ideaId ?? run.channelId ?? run.id,
      channelId: run.channelId,
      ideaId: run.ideaId,
      inputRefs: run.inputRefs,
      toolCalls: buildAgentToolCalls(run),
      outputRefs: run.outputRefs,
      riskLevel: run.riskLevel,
      approvalStatus: run.approvalStatus,
      status: run.status,
      startedAt: run.startedAt,
      completedAt: run.completedAt,
      policy: {
        participationMode: member?.aiMode ?? template.defaultMode,
        maxRiskLevel: template.maxRiskLevel,
        requiresApproval,
        evidenceRequired: run.taskKind === 'idea_research' || run.riskLevel !== 'L0',
      },
      handoffMetadata: {
        targetRole: template.handoffTargets[0],
        nextAction: nextAgentAction(run, template),
        outputSummary:
          run.outputRefs.length > 0
            ? `已生成 ${run.outputRefs.length} 个输出引用。`
            : run.error ?? '尚未生成输出。',
      },
    };
  });
  const latestTrace = traces.reduce<AgentTrace | undefined>(
    (latest, trace) => (!latest || trace.startedAt > latest.startedAt ? trace : latest),
    undefined,
  );

  return {
    total: traces.length,
    byRole: traces.reduce<Record<string, number>>(
      (summary, trace) => ({ ...summary, [trace.agentRole]: (summary[trace.agentRole] ?? 0) + 1 }),
      {},
    ),
    highRiskCount: traces.filter((trace) => riskRank[trace.riskLevel] >= riskRank.L3).length,
    approvalRequiredCount: traces.filter((trace) => trace.policy.requiresApproval).length,
    latestTraceId: latestTrace?.id,
    traces,
  };
}

export interface ProjectInitiationPackageBuildContext {
  opportunity?: Opportunity;
  signals?: Signal[];
  hypotheses?: HypothesisRecord[];
  evidenceGraph?: EvidenceGraph;
  decisionLog?: ProjectInitiationDecisionLogEntry[];
  knowledgeConflictRefs?: string[];
}

export type ProjectQualityGateContext = Pick<
  ProjectInitiationPackageBuildContext,
  'evidenceGraph' | 'hypotheses' | 'knowledgeConflictRefs'
>;

const knowledgeConflictKeywords = ['冲突', 'conflict', 'contradiction', '不一致'];
const activeKnowledgeConflictStatuses = new Set<KnowledgeInteractionRecord['status']>(['received', 'proposed', 'failed']);

const hasKnowledgeConflictSignal = (record: KnowledgeInteractionRecord) =>
  activeKnowledgeConflictStatuses.has(record.status) &&
  (record.status === 'failed' ||
    knowledgeConflictKeywords.some((keyword) => record.summary.toLocaleLowerCase().includes(keyword)));

const hasSharedKnowledgeRef = (recordRefs: string[], projectRefs: Set<string>) =>
  recordRefs.some((ref) => projectRefs.has(ref));

export function resolveProjectKnowledgeConflictRefs({
  idea,
  interactions,
  opportunity,
}: {
  idea: IdeaRecord;
  interactions: KnowledgeInteractionRecord[];
  opportunity?: Opportunity;
}) {
  const projectKnowledgeRefs = new Set([
    ...idea.knowledgeLinks,
    ...(opportunity?.ontologyRefs ?? []),
    ...(opportunity?.knowledgeInteractionIds ?? []),
  ]);

  return uniqueStrings(
    interactions
      .filter((record) => {
        if (!hasKnowledgeConflictSignal(record)) {
          return false;
        }

        return (
          Boolean(opportunity && record.opportunityId === opportunity.id) ||
          Boolean(opportunity?.knowledgeInteractionIds.includes(record.id)) ||
          hasSharedKnowledgeRef(record.ontologyRefs, projectKnowledgeRefs) ||
          hasSharedKnowledgeRef(record.knowledgeBaseRef ? [record.knowledgeBaseRef] : [], projectKnowledgeRefs) ||
          record.sourceRefs.some((ref) => ref.includes(idea.id))
        );
      })
      .map((record) => record.id),
  );
}

const signalMatchesIdeaOrOpportunity = (signal: Signal, idea: IdeaRecord, opportunity?: Opportunity) =>
  signal.relatedIdeaIds.includes(idea.id) ||
  signal.channelIds.includes(idea.sourceChannelId) ||
  Boolean(opportunity?.signalIds.includes(signal.id));

const agentResearchArtifactEvidencePrefix = 'ev-agent-artifact-';

const deriveAgentResearchArtifactIds = (evidenceRefs: string[]) =>
  uniqueStrings(
    evidenceRefs
      .filter((ref) => ref.startsWith(agentResearchArtifactEvidencePrefix))
      .map((ref) => ref.replace(agentResearchArtifactEvidencePrefix, '')),
  );

const buildProjectHypothesisLedger = (idea: IdeaRecord, hypotheses?: HypothesisRecord[]) => {
  if (hypotheses) {
    return hypotheses.map((hypothesis) => ({
      id: hypothesis.id,
      statement: hypothesis.statement,
      status: hypothesis.status,
      evidenceRefs: hypothesis.evidenceRefs,
      ontologyRefs: hypothesis.ontologyRefs,
      ownerRole: hypothesis.ownerRole,
    }));
  }

  return idea.assumptions.map((assumption) => ({
    id: assumption.id,
    statement: assumption.label,
    status: assumption.status,
    evidenceRefs: idea.evidence.map((evidence) => evidence.id),
    ontologyRefs: [] as string[],
  }));
};

const buildProjectTraceability = (
  idea: IdeaRecord,
  context: ProjectInitiationPackageBuildContext,
) => {
  const matchingSignals = (context.signals ?? []).filter((signal) =>
    signalMatchesIdeaOrOpportunity(signal, idea, context.opportunity),
  );
  const signalIds = uniqueStrings([...(context.opportunity?.signalIds ?? []), ...matchingSignals.map((signal) => signal.id)]);
  const hypothesisLedger = buildProjectHypothesisLedger(idea, context.hypotheses);
  const evidenceRefs = uniqueStrings([
    ...idea.evidence.map((evidence) => evidence.id),
    ...(context.opportunity?.evidenceRefs ?? []),
    ...matchingSignals.flatMap((signal) => signal.evidenceRefs),
    ...hypothesisLedger.flatMap((hypothesis) => hypothesis.evidenceRefs),
  ]);
  const ontologyRefs = uniqueStrings([
    ...(context.opportunity?.ontologyRefs ?? []),
    ...matchingSignals.flatMap((signal) => signal.ontologyRefs),
    ...hypothesisLedger.flatMap((hypothesis) => hypothesis.ontologyRefs),
    ...(context.evidenceGraph?.ontologyRefs ?? []),
  ]);

  return {
    ideaId: idea.id,
    opportunityId: context.opportunity?.id,
    signalIds,
    evidenceRefs,
    agentResearchArtifactIds: deriveAgentResearchArtifactIds(evidenceRefs),
    hypothesisIds: uniqueStrings([
      ...(context.opportunity?.hypothesisIds ?? []),
      ...hypothesisLedger.map((hypothesis) => hypothesis.id),
    ]),
    ontologyRefs,
    knowledgeLinkIds: idea.knowledgeLinks,
    knowledgeInteractionIds: context.opportunity?.knowledgeInteractionIds ?? [],
  };
};

const buildProjectEvidenceGraph = (
  idea: IdeaRecord,
  context: ProjectInitiationPackageBuildContext,
  traceability: ProjectInitiationPackage['traceability'],
): EvidenceGraph => {
  const opportunityNode = traceability.opportunityId ? [`opportunity:${traceability.opportunityId}`] : [];
  const hypothesisNodes = traceability.hypothesisIds.map((id) => `hypothesis:${id}`);
  const signalNodes = traceability.signalIds.map((id) => `signal:${id}`);
  const evidenceNodes = traceability.evidenceRefs.map((id) => `evidence:${id}`);
  const agentResearchArtifactNodes = (traceability.agentResearchArtifactIds ?? []).map(
    (id) => `agent_research_artifact:${id}`,
  );
  const counterEvidenceNodes = (idea.counterEvidence ?? []).map((counterEvidence) => `counter_evidence:${counterEvidence.id}`);
  const knowledgeNodes = traceability.knowledgeLinkIds.map((id) => `knowledge:${id}`);
  const baseLinks = context.evidenceGraph?.links ?? [];
  const evidenceLinks: EvidenceGraphLink[] = traceability.evidenceRefs.flatMap((evidenceId) =>
    traceability.hypothesisIds.map((hypothesisId) => ({
      id: `link-${idea.id}-${evidenceId}-${hypothesisId}`,
      fromRef: `evidence:${evidenceId}`,
      toRef: `hypothesis:${hypothesisId}`,
      relationship: 'supports' as const,
      confidence: idea.evidence.find((evidence) => evidence.id === evidenceId)?.strength ?? 0.7,
    })),
  );
  const agentArtifactEvidenceLinks: EvidenceGraphLink[] = (traceability.agentResearchArtifactIds ?? []).flatMap(
    (artifactId) => {
      const evidenceId = `${agentResearchArtifactEvidencePrefix}${artifactId}`;
      const evidence = idea.evidence.find((item) => item.id === evidenceId);

      if (!evidence) {
        return [];
      }

      return [
        {
          id: `link-${idea.id}-${artifactId}-${evidenceId}`,
          fromRef: `agent_research_artifact:${artifactId}`,
          toRef: `evidence:${evidenceId}`,
          relationship: 'derived_from' as const,
          confidence: evidence.strength,
        },
      ];
    },
  );
  const opportunityLinks: EvidenceGraphLink[] = traceability.opportunityId
    ? traceability.signalIds.map((signalId) => ({
        id: `link-${idea.id}-${signalId}-${traceability.opportunityId}`,
        fromRef: `signal:${signalId}`,
        toRef: `opportunity:${traceability.opportunityId}`,
        relationship: 'derived_from' as const,
        confidence: 0.8,
      }))
    : [];
  const counterEvidenceLinks: EvidenceGraphLink[] = (idea.counterEvidence ?? []).flatMap((counterEvidence) =>
    traceability.hypothesisIds.map((hypothesisId) => ({
      id: `link-${idea.id}-${counterEvidence.id}-${hypothesisId}`,
      fromRef: `counter_evidence:${counterEvidence.id}`,
      toRef: `hypothesis:${hypothesisId}`,
      relationship: 'contradicts' as const,
      confidence: counterEvidence.strength,
    })),
  );

  return {
    id: context.evidenceGraph?.id ?? `graph-${context.opportunity?.id ?? idea.id}`,
    opportunityId: context.evidenceGraph?.opportunityId ?? context.opportunity?.id ?? `opportunity-${idea.id}`,
    nodeRefs: uniqueStrings([
      ...(context.evidenceGraph?.nodeRefs ?? []),
      ...signalNodes,
      ...opportunityNode,
      `idea:${idea.id}`,
      ...evidenceNodes,
      ...agentResearchArtifactNodes,
      ...counterEvidenceNodes,
      ...hypothesisNodes,
      ...knowledgeNodes,
    ]),
    links: [...baseLinks, ...evidenceLinks, ...agentArtifactEvidenceLinks, ...counterEvidenceLinks, ...opportunityLinks],
    ontologyRefs: uniqueStrings([...(context.evidenceGraph?.ontologyRefs ?? []), ...traceability.ontologyRefs]),
    updatedAt: context.evidenceGraph?.updatedAt ?? context.opportunity?.updatedAt ?? new Date(0).toISOString(),
  };
};

const buildDefaultProjectDecisionLog = (
  idea: IdeaRecord,
  traceability: ProjectInitiationPackage['traceability'],
): ProjectInitiationDecisionLogEntry[] => [
  {
    id: `decision-pip-${idea.id}-draft-created`,
    at: new Date(0).toISOString(),
    actor: 'AI PM',
    decision: 'draft_created',
    summary: `根据 ${idea.title} 的证据、假设和知识引用生成立项包草案。`,
    sourceRefs: uniqueStrings([
      traceability.opportunityId,
      idea.id,
      ...traceability.signalIds,
      ...traceability.evidenceRefs,
      ...traceability.hypothesisIds,
    ]),
  },
];

export function buildProjectInitiationPackage(
  idea: IdeaRecord,
  context: ProjectInitiationPackageBuildContext = {},
): ProjectInitiationPackage {
  const readiness = calculateReadinessScore(idea);
  const traceability = buildProjectTraceability(idea, context);
  const hypothesisLedger = buildProjectHypothesisLedger(idea, context.hypotheses);
  const evidenceGraph = buildProjectEvidenceGraph(idea, context, traceability);

  return {
    packageId: `pip-${idea.id}`,
    ideaId: idea.id,
    status: 'draft',
    projectType: idea.productType,
    summary: {
      title: idea.title,
      oneLiner: idea.summary,
      readinessScore: readiness.overall,
      recommendation: readiness.recommendation,
    },
    assumptions: idea.assumptions.map((assumption) => ({
      id: assumption.id,
      statement: assumption.label,
      status: assumption.status,
    })),
    risks: idea.risks.map((risk, index) => ({
      id: `${idea.id}-risk-${index + 1}`,
      description: risk,
    })),
    successMetrics: idea.successMetrics,
    knowledgeLinks: idea.knowledgeLinks.map((link) => ({
      id: link,
      usage: 'supports_problem_definition',
    })),
    traceability,
    hypothesisLedger,
    evidenceGraph,
    decisionLog: context.decisionLog ?? buildDefaultProjectDecisionLog(idea, traceability),
  };
}

const researchRecommendationByReadiness: Record<ReadinessScore['recommendation'], IdeaResearchRecommendation> = {
  'Ready for Project': 'proceed_to_project_package',
  'Run Experiment First': 'run_experiment_first',
  'Need More Research': 'needs_more_research',
  'Do Not Proceed': 'do_not_proceed',
};

const ideaStatusByResearchRecommendation: Record<IdeaResearchRecommendation, IdeaRecord['status']> = {
  proceed_to_project_package: 'Researched',
  run_experiment_first: 'Needs Experiment',
  needs_more_research: 'Researching',
  do_not_proceed: 'Rejected',
};

const researchRecommendationLabel: Record<IdeaResearchRecommendation, string> = {
  proceed_to_project_package: '证据、假设和知识引用已足够进入立项包。',
  run_experiment_first: '建议先运行受控实验，再提交立项审批。',
  needs_more_research: '需要继续补充关键证据和业务边界。',
  do_not_proceed: '当前证据不足或风险过高，不建议继续推进。',
};

export function buildIdeaResearchDossier(
  idea: IdeaRecord,
  diffs: CognitiveDiff[],
  knowledgeCandidates: KnowledgeCandidate[],
  now = new Date(0).toISOString(),
): IdeaResearchDossier {
  const readiness = calculateReadinessScore(idea);
  const projectPackage = buildProjectInitiationPackage(idea);
  const qualityGate = evaluateProjectQualityGate(idea);
  const recommendation = researchRecommendationByReadiness[readiness.recommendation];
  const matchingDiffs = diffs.filter((diff) => diff.channelId === idea.sourceChannelId);
  const matchingKnowledgeCandidates = knowledgeCandidates.filter(
    (candidate) =>
      candidate.sourceChannelId === idea.sourceChannelId ||
      candidate.id === `kc-${idea.id}` ||
      candidate.title === idea.title,
  );
  const researchQuestions = idea.assumptions
    .filter((assumption) => ['unverified', 'needs-experiment', 'contradicted'].includes(assumption.status))
    .map((assumption) => `需要验证：${assumption.label}`);

  const dossier: IdeaResearchDossier = {
    id: `ird-${idea.id}-${compactDate(now)}`,
    ideaId: idea.id,
    title: `${idea.title}调研论证`,
    status: 'ready_for_human_review',
    sourceChannelId: idea.sourceChannelId,
    targetProjectPackageId: projectPackage.packageId,
    generatedAt: now,
    internalSignals: [
      ...idea.evidence.map((evidence) => ({
        id: evidence.id,
        label: evidence.label,
        sourceType: 'idea_evidence' as const,
        strength: evidence.strength,
      })),
      ...matchingKnowledgeCandidates.map((candidate) => ({
        id: candidate.id,
        label: candidate.title,
        sourceType: 'knowledge_candidate' as const,
        strength: candidate.confidence,
      })),
    ],
    externalSignals: matchingDiffs.map((diff) => ({
      id: diff.id,
      label: diff.title,
      sourceType: 'cognitive_diff',
      strength: diff.confidence,
    })),
    keyFindings: [
      `准备度 ${readiness.overall}/100，系统建议：${readiness.recommendation}。`,
      `知识引用 ${idea.knowledgeLinks.length} 条，风险登记 ${idea.risks.length} 条，成功指标 ${idea.successMetrics.length} 个。`,
      matchingDiffs[0]?.suggestedAction ?? `继续围绕 ${idea.title} 补充真实业务证据。`,
    ],
    researchQuestions:
      researchQuestions.length > 0
        ? researchQuestions
        : [`哪些证据能进一步证明“${idea.title}”可规模化交付？`],
    suggestedExperiments: idea.successMetrics.map(
      (metric) => `围绕“${metric}”设计小范围试点，验证价值、数据可采集性和执行成本。`,
    ),
    feasibility: {
      score: readiness.overall,
      recommendation,
      rationale: researchRecommendationLabel[recommendation],
    },
    projectPackageIntent: {
      canCreateDraft: qualityGate.canCreateDraft,
      blockers: qualityGate.blockers,
      packageId: projectPackage.packageId,
    },
  };

  return {
    ...dossier,
    researchPlaybook: buildIdeaResearchPlaybookSnapshot(idea, dossier),
  };
}

export function completeIdeaResearchDossier(
  dossier: IdeaResearchDossier,
  idea: IdeaRecord,
  actor: string,
): IdeaResearchCompletionResult {
  const item: IdeaResearchDossier = {
    ...dossier,
    status: 'completed',
    completedAt: new Date(0).toISOString(),
  };
  const researchedIdea: IdeaRecord = {
    ...idea,
    status: ideaStatusByResearchRecommendation[dossier.feasibility.recommendation],
  };

  return {
    item,
    idea: researchedIdea,
    auditEvent: makeAuditEvent(
      'idea_research.completed',
      actor,
      dossier.id,
      'IdeaResearchDossier',
      `${actor}确认 AI 调研论证：${dossier.title}`,
    ),
  };
}

export function evaluateProjectQualityGate(
  idea: IdeaRecord,
  context: ProjectQualityGateContext = {},
): ProjectQualityGate {
  const hypothesisLedger = buildProjectHypothesisLedger(idea, context.hypotheses);
  const evidenceRefs = uniqueStrings([
    ...idea.evidence.map((evidence) => evidence.id),
    ...(context.evidenceGraph?.nodeRefs
      .filter((nodeRef) => nodeRef.startsWith('evidence:'))
      .map((nodeRef) => nodeRef.replace('evidence:', '')) ?? []),
  ]);
  const knowledgeConflictRefs = context.knowledgeConflictRefs ?? [];
  const checks = [
    { label: '标题和一句话定义', passed: idea.title.trim().length > 0 && idea.summary.trim().length > 0 },
    { label: '至少一条证据', passed: evidenceRefs.length > 0 },
    { label: '至少一个关键假设', passed: idea.assumptions.length > 0 },
    { label: '假设台账已生成', passed: hypothesisLedger.length > 0 },
    { label: '至少一个成功指标', passed: idea.successMetrics.length > 0 },
    { label: '至少一个风险登记', passed: idea.risks.length > 0 },
    { label: '至少一个知识库引用或知识缺口说明', passed: idea.knowledgeLinks.length > 0 },
    { label: '知识库冲突已清理', passed: knowledgeConflictRefs.length === 0 },
  ];
  const blockers = checks.filter((check) => !check.passed).map((check) => check.label);

  return {
    canCreateDraft: blockers.length === 0,
    blockers,
    knowledgeConflictRefs,
    checks,
  };
}

export function buildKnowledgeCandidates(ideaRecords: IdeaRecord[], diffs: CognitiveDiff[]): KnowledgeCandidate[] {
  const diffCandidates: KnowledgeCandidate[] = diffs.map((diff) => ({
    id: `kc-${diff.id}`,
    type: 'CognitiveDiff',
    title: diff.title,
    summary: diff.suggestedAction,
    sourceChannelId: diff.channelId,
    evidenceIds: [`${diff.id}-evidence-count-${diff.evidenceCount}`],
    confidence: diff.confidence,
    sensitivity: 'internal',
    reviewStatus: 'auto_synced_temporary',
    targetZone: '临时区',
  }));

  const ideaCandidates: KnowledgeCandidate[] = ideaRecords.map((idea) => {
    const readiness = calculateReadinessScore(idea);

    return {
      id: `kc-${idea.id}`,
      type: 'IdeaRecord',
      title: idea.title,
      summary: idea.summary,
      sourceChannelId: idea.sourceChannelId,
      evidenceIds: idea.evidence.map((evidence) => evidence.id),
      confidence: readiness.overall / 100,
      sensitivity: 'internal',
      reviewStatus: 'pending_human_review',
      targetZone: '候选区',
    };
  });

  return [...diffCandidates, ...ideaCandidates];
}

const makeAuditEvent = (
  action: TransitionResult<unknown>['auditEvent']['action'],
  actor: string,
  targetId: string,
  targetType: TransitionResult<unknown>['auditEvent']['targetType'],
  summary: string,
): TransitionResult<unknown>['auditEvent'] => ({
  id: `audit-${targetId}-${action}`,
  action,
  actor,
  targetId,
  targetType,
  summary,
  createdAt: new Date(0).toISOString(),
});

export function transitionActionItem(
  actionItem: ActionItem,
  decision: 'approve' | 'reject',
  actor: string,
  options: { rejectionReason?: string } = {},
): TransitionResult<ActionItem> {
  const approved = decision === 'approve';
  const item: ActionItem = {
    ...actionItem,
    status: approved ? 'Approved' : 'Rejected',
  };
  const reasonSuffix = !approved && options.rejectionReason ? `，原因：${options.rejectionReason}` : '';

  return {
    item,
    auditEvent: makeAuditEvent(
      approved ? 'action.approved' : 'action.rejected',
      actor,
      actionItem.id,
      'ActionItem',
      `${actor}${approved ? '批准' : '驳回'}行动项：${actionItem.title}${reasonSuffix}`,
    ),
  };
}

export function reviewKnowledgeCandidate(
  candidate: KnowledgeCandidate,
  decision: 'approve' | 'reject',
  actor: string,
): TransitionResult<KnowledgeCandidate> {
  const approved = decision === 'approve';
  const item: KnowledgeCandidate = {
    ...candidate,
    reviewStatus: approved ? 'approved' : 'rejected',
  };

  return {
    item,
    auditEvent: makeAuditEvent(
      approved ? 'knowledge.approved' : 'knowledge.rejected',
      actor,
      candidate.id,
      'KnowledgeCandidate',
      `${actor}${approved ? '确认' : '驳回'}知识候选：${candidate.title}`,
    ),
  };
}

export function submitProjectPackageForApproval(
  projectPackage: ProjectInitiationPackage,
  qualityGate: ProjectQualityGate,
  actor: string,
): TransitionResult<ProjectInitiationPackage> {
  const canSubmit = qualityGate.canCreateDraft;
  const item: ProjectInitiationPackage = {
    ...projectPackage,
    status: canSubmit ? 'pending_approval' : projectPackage.status,
  };

  return {
    item,
    auditEvent: makeAuditEvent(
      canSubmit ? 'project.submitted_for_approval' : 'project.submission_blocked',
      actor,
      projectPackage.packageId,
      'ProjectInitiationPackage',
      canSubmit
        ? `${actor}提交立项包进入审批：${projectPackage.summary.title}`
        : `${actor}尝试提交立项包但质量门未通过：${qualityGate.blockers.join('、')}`,
    ),
  };
}

export function approveProjectPackage(
  projectPackage: ProjectInitiationPackage,
  actor: string,
): TransitionResult<ProjectInitiationPackage> {
  const canApprove = projectPackage.status === 'pending_approval';
  const item: ProjectInitiationPackage = {
    ...projectPackage,
    status: canApprove ? 'approved' : projectPackage.status,
  };

  return {
    item,
    auditEvent: makeAuditEvent(
      canApprove ? 'project.approved' : 'project.approval_blocked',
      actor,
      projectPackage.packageId,
      'ProjectInitiationPackage',
      canApprove
        ? `${actor}批准立项包进入生产 pipeline：${projectPackage.summary.title}`
        : `${actor}尝试批准立项包但当前状态不可批准：${projectPackage.status}`,
    ),
  };
}

export function buildProductionPipeline(projectPackage: ProjectInitiationPackage): ProductionPipeline {
  const lifecycleByStatus: Record<ProjectInitiationPackage['status'], ProductionPipeline['lifecycle']> = {
    draft: 'needs_project_approval',
    pending_approval: 'waiting_project_approval',
    approved: 'ready_for_production',
    rejected: 'blocked',
  };

  const approvalGateStatus: ProductionPipeline['stageGates'][number]['status'] =
    projectPackage.status === 'approved'
      ? 'passed'
      : projectPackage.status === 'pending_approval'
        ? 'pending_human'
        : 'blocked';

  const assumptionTasks = projectPackage.assumptions.map((assumption) => ({
    id: `${projectPackage.packageId}-task-assumption-${assumption.id}`,
    title: `验证假设：${assumption.statement}`,
    ownerRole: 'AI 研究员 + 业务负责人',
    objective: '把立项假设转成可观察证据，确认是否进入生产实施。',
    acceptanceCriteria: [
      '补齐支持或反驳该假设的内部与外部证据',
      '形成继续、调整或中止的判断记录',
      '将判断同步回业务领域知识库',
    ],
    linkedAssumptionIds: [assumption.id],
    linkedRiskIds: [],
    linkedKnowledgeIds: [],
  }));

  const knowledgeTasks = projectPackage.knowledgeLinks.map((knowledgeLink) => ({
    id: `${projectPackage.packageId}-task-knowledge-${knowledgeLink.id}`,
    title: `抽取知识引用：${knowledgeLink.id}`,
    ownerRole: '产品设计 AI + 领域专家',
    objective: '将知识库中的业务模式、本体关系和历史经验转成方案约束。',
    acceptanceCriteria: [
      '明确知识引用对问题定义、边界或方案的影响',
      '产出可复用的需求、服务或 Agent 能力清单',
    ],
    linkedAssumptionIds: [],
    linkedRiskIds: [],
    linkedKnowledgeIds: [knowledgeLink.id],
  }));

  const riskTasks = projectPackage.risks.map((risk) => ({
    id: `${projectPackage.packageId}-task-risk-${risk.id}`,
    title: `设计风险缓释：${risk.description}`,
    ownerRole: '项目负责人 + AI PM',
    objective: '把立项风险转成上线前必须处理的约束和预案。',
    acceptanceCriteria: ['定义风险触发条件', '给出缓释动作和负责人', '确认上线放行前的检查方式'],
    linkedAssumptionIds: [],
    linkedRiskIds: [risk.id],
    linkedKnowledgeIds: [],
  }));

  const metricTasks = projectPackage.successMetrics.map((metric, index) => ({
    id: `${projectPackage.packageId}-task-metric-${index + 1}`,
    title: `上线监测指标：${metric}`,
    ownerRole: '运营 AI + 数据负责人',
    objective: '把成功指标转成上线后的监测、复盘和知识沉淀机制。',
    acceptanceCriteria: ['定义采集口径和基线', '配置日常监测视图', '形成复盘结论并回写知识库'],
    linkedAssumptionIds: [],
    linkedRiskIds: [],
    linkedKnowledgeIds: [],
    successMetric: metric,
  }));

  return {
    id: `pipeline-${projectPackage.packageId}`,
    projectPackageId: projectPackage.packageId,
    projectTitle: projectPackage.summary.title,
    lifecycle: lifecycleByStatus[projectPackage.status],
    projectType: projectPackage.projectType,
    handoffTarget: 'project-management-system',
    workstreams: [
      {
        id: `${projectPackage.packageId}-ws-research`,
        name: '研究与定义',
        objective: '确认问题、假设、边界和决策依据。',
        tasks: assumptionTasks,
      },
      {
        id: `${projectPackage.packageId}-ws-production`,
        name: '方案与生产',
        objective: '把知识引用和风险约束转成产品、服务或 Agent 交付物。',
        tasks: [...knowledgeTasks, ...riskTasks],
      },
      {
        id: `${projectPackage.packageId}-ws-learning`,
        name: '上线与学习',
        objective: '完成上线监测、运营复盘和知识库回写。',
        tasks: metricTasks,
      },
    ],
    stageGates: [
      {
        id: `${projectPackage.packageId}-gate-approval`,
        name: '立项审批',
        status: approvalGateStatus,
        criteria: ['立项包通过质量门', '项目负责人确认进入生产 pipeline'],
      },
      {
        id: `${projectPackage.packageId}-gate-design`,
        name: '方案评审',
        status: projectPackage.status === 'approved' ? 'pending_human' : 'not_started',
        criteria: ['需求边界明确', '风险缓释方案可执行', '知识引用已转成方案约束'],
      },
      {
        id: `${projectPackage.packageId}-gate-launch`,
        name: '上线放行',
        status: 'not_started',
        criteria: ['测试通过', '监测指标已配置', '运营预案已确认'],
      },
      {
        id: `${projectPackage.packageId}-gate-review`,
        name: '复盘入库',
        status: 'not_started',
        criteria: ['复盘结论完成', '经验教训进入知识库', '后续动作进入行动队列'],
      },
    ],
  };
}

const aiAgentRoleFromOwner = (ownerRole: string) => {
  const roles = ownerRole.split('+').map((role) => role.trim());
  return roles.find((role) => role.includes('AI')) ?? roles[0] ?? ownerRole;
};

export function buildProductionWorkOrders(pipeline: ProductionPipeline): ProductionWorkOrder[] {
  const pipelineReady = pipeline.lifecycle === 'ready_for_production';

  return pipeline.workstreams.flatMap((workstream) =>
    workstream.tasks.map((task) => {
      const requiresHumanApproval = task.linkedRiskIds.length > 0;
      const status: ProductionWorkOrder['status'] = !pipelineReady
        ? 'blocked'
        : requiresHumanApproval
          ? 'awaiting_human'
          : 'ready';
      const autonomyLevel: ProductionWorkOrder['autonomyLevel'] = task.successMetric
        ? 'L3_autonomous'
        : requiresHumanApproval
          ? 'L1_assist'
          : 'L2_execute_with_review';

      return {
        id: `work-order-${task.id}`,
        pipelineId: pipeline.id,
        taskId: task.id,
        workstreamName: workstream.name,
        title: task.title,
        objective: task.objective,
        agentRole: aiAgentRoleFromOwner(task.ownerRole),
        ownerRole: task.ownerRole,
        status,
        autonomyLevel,
        requiresHumanApproval,
        expectedArtifacts: task.acceptanceCriteria.map((criterion, index) => ({
          id: `${task.id}-artifact-${index + 1}`,
          title: criterion,
          status: 'pending' as const,
        })),
        linkedAssumptionIds: task.linkedAssumptionIds,
        linkedRiskIds: task.linkedRiskIds,
        linkedKnowledgeIds: task.linkedKnowledgeIds,
        successMetric: task.successMetric,
        blockedReason: pipelineReady ? undefined : '项目交接尚未进入 ready_for_production',
      };
    }),
  );
}

export function summarizeProductionWorkOrders(workOrders: ProductionWorkOrder[]): ProductionWorkOrderSummary {
  return workOrders.reduce(
    (summary, workOrder) => ({
      ...summary,
      blocked: summary.blocked + (workOrder.status === 'blocked' ? 1 : 0),
      awaitingHuman: summary.awaitingHuman + (workOrder.status === 'awaiting_human' ? 1 : 0),
      ready: summary.ready + (workOrder.status === 'ready' ? 1 : 0),
      running: summary.running + (workOrder.status === 'running' ? 1 : 0),
      completed: summary.completed + (workOrder.status === 'completed' ? 1 : 0),
      approvalRequired: summary.approvalRequired + (workOrder.requiresHumanApproval ? 1 : 0),
    }),
    {
      total: workOrders.length,
      blocked: 0,
      awaitingHuman: 0,
      ready: 0,
      running: 0,
      completed: 0,
      approvalRequired: 0,
    },
  );
}

const launchStatusFromWorkOrder = (
  workOrder: ProductionWorkOrder,
  canLaunch: boolean,
): ProductionLaunchStepStatus => {
  if (!canLaunch || workOrder.status === 'blocked') {
    return 'blocked';
  }

  if (workOrder.status === 'awaiting_human') {
    return 'waiting_human';
  }

  if (workOrder.status === 'running') {
    return 'running';
  }

  if (workOrder.status === 'completed') {
    return 'completed';
  }

  return 'ready';
};

const unique = <T extends string>(values: T[]) => [...new Set(values)];

export function buildProductionActivationPlan(
  projectPackage: ProjectInitiationPackage,
  pipeline: ProductionPipeline,
  workOrders: ProductionWorkOrder[],
  handoff: ProjectHandoffPayload,
): ProductionActivationPlan {
  const blockers = [
    ...(projectPackage.status === 'approved' ? [] : ['立项包尚未审批通过']),
    ...(handoff.status === 'ready' || handoff.status === 'sent' ? [] : ['项目系统交接包未就绪']),
  ];
  const canLaunch = blockers.length === 0 && pipeline.lifecycle === 'ready_for_production';
  const autonomySummary = workOrders.reduce(
    (summary, workOrder) => ({
      l1Assist: summary.l1Assist + (workOrder.autonomyLevel === 'L1_assist' ? 1 : 0),
      l2Review: summary.l2Review + (workOrder.autonomyLevel === 'L2_execute_with_review' ? 1 : 0),
      l3Autonomous: summary.l3Autonomous + (workOrder.autonomyLevel === 'L3_autonomous' ? 1 : 0),
      humanApprovalRequired: summary.humanApprovalRequired + (workOrder.requiresHumanApproval ? 1 : 0),
    }),
    { l1Assist: 0, l2Review: 0, l3Autonomous: 0, humanApprovalRequired: 0 },
  );
  const agentCapabilityWorkOrders = workOrders.filter(
    (workOrder) => workOrder.linkedAssumptionIds.length > 0 && workOrder.agentRole.includes('AI'),
  );
  const knowledgeRefs = unique(workOrders.flatMap((workOrder) => workOrder.linkedKnowledgeIds));
  const riskRefs = unique(workOrders.flatMap((workOrder) => workOrder.linkedRiskIds));
  const metricWorkOrders = workOrders.filter((workOrder) => workOrder.successMetric);
  const capabilityNodes: ProductionCapabilityNode[] = [
    {
      id: `${pipeline.id}-capability-agent`,
      type: 'agent_capability',
      label: `${projectPackage.summary.title} AI 执行能力`,
      sourceRefs: projectPackage.assumptions.map((assumption) => assumption.id),
      downstreamWorkOrderIds: agentCapabilityWorkOrders.map((workOrder) => workOrder.id),
    },
    ...knowledgeRefs.map((knowledgeId) => ({
      id: `${pipeline.id}-capability-knowledge-${knowledgeId}`,
      type: 'knowledge_constraint' as const,
      label: knowledgeId,
      sourceRefs: [knowledgeId],
      downstreamWorkOrderIds: workOrders
        .filter((workOrder) => workOrder.linkedKnowledgeIds.includes(knowledgeId))
        .map((workOrder) => workOrder.id),
    })),
    ...riskRefs.map((riskId) => ({
      id: `${pipeline.id}-capability-risk-${riskId}`,
      type: 'risk_control' as const,
      label: riskId,
      sourceRefs: [riskId],
      downstreamWorkOrderIds: workOrders
        .filter((workOrder) => workOrder.linkedRiskIds.includes(riskId))
        .map((workOrder) => workOrder.id),
    })),
    ...metricWorkOrders.map((workOrder) => ({
      id: `${pipeline.id}-capability-metric-${workOrder.taskId}`,
      type: 'data_metric' as const,
      label: workOrder.successMetric ?? workOrder.title,
      sourceRefs: workOrder.successMetric ? [workOrder.successMetric] : [],
      downstreamWorkOrderIds: [workOrder.id],
    })),
  ];
  const launchSequence = workOrders.map((workOrder) => ({
    id: `launch-${workOrder.id}`,
    title: workOrder.title,
    ownerRole: workOrder.ownerRole,
    status: launchStatusFromWorkOrder(workOrder, canLaunch),
    workOrderId: workOrder.id,
    autonomyLevel: workOrder.autonomyLevel,
  }));
  const inExecution = launchSequence.some((step) => step.status === 'running' || step.status === 'completed');

  return {
    id: `activation-${pipeline.id}`,
    pipelineId: pipeline.id,
    projectPackageId: projectPackage.packageId,
    status: canLaunch ? (inExecution ? 'in_execution' : 'ready_to_launch') : 'blocked',
    readiness: {
      canLaunch,
      blockers,
    },
    autonomySummary,
    capabilityNodes,
    launchSequence,
  };
}

export function transitionProductionWorkOrder(
  workOrder: ProductionWorkOrder,
  transition: ProductionWorkOrderTransition,
  actor: string,
): TransitionResult<ProductionWorkOrder> {
  const canApprove = transition === 'approve' && workOrder.status === 'awaiting_human';
  const canStart = transition === 'start' && workOrder.status === 'ready';
  const canComplete = transition === 'complete' && workOrder.status === 'running';
  const item: ProductionWorkOrder = {
    ...workOrder,
    status: canApprove ? 'ready' : canStart ? 'running' : canComplete ? 'completed' : workOrder.status,
    expectedArtifacts: canComplete
      ? workOrder.expectedArtifacts.map((artifact) => ({ ...artifact, status: 'accepted' }))
      : workOrder.expectedArtifacts,
  };
  const auditAction: Record<ProductionWorkOrderTransition, TransitionResult<ProductionWorkOrder>['auditEvent']['action']> = {
    approve: canApprove ? 'work_order.approved' : 'work_order.blocked',
    start: canStart ? 'work_order.started' : 'work_order.blocked',
    complete: canComplete ? 'work_order.completed' : 'work_order.blocked',
  };

  return {
    item,
    auditEvent: makeAuditEvent(
      auditAction[transition],
      actor,
      workOrder.id,
      'ProductionWorkOrder',
      `${actor}处理生产工单：${workOrder.title}`,
    ),
  };
}

const workOrderLearningType = (workOrder: ProductionWorkOrder): WorkOrderLearningType => {
  if (workOrder.successMetric) {
    return 'metric_observation';
  }

  if (workOrder.linkedRiskIds.length > 0) {
    return 'risk_mitigation';
  }

  if (workOrder.linkedKnowledgeIds.length > 0) {
    return 'knowledge_application';
  }

  if (workOrder.linkedAssumptionIds.length > 0) {
    return 'assumption_validation';
  }

  return 'execution_pattern';
};

const learningZoneByType: Record<WorkOrderLearningType, WorkOrderLearningTargetZone> = {
  assumption_validation: '证据库',
  knowledge_application: '模式库',
  risk_mitigation: '风险库',
  metric_observation: '指标库',
  execution_pattern: '经验库',
};

const nextActionByLearningType: Record<WorkOrderLearningType, string> = {
  assumption_validation: '更新假设状态并追加到业务领域知识库',
  knowledge_application: '把知识引用转成可复用方案模式',
  risk_mitigation: '沉淀风险触发条件、缓释动作和放行检查',
  metric_observation: '把指标口径、基线和复盘结论写回指标知识',
  execution_pattern: '沉淀可复用执行步骤和协作经验',
};

export function buildWorkOrderLearningEntries(workOrders: ProductionWorkOrder[]): WorkOrderLearningEntry[] {
  return workOrders
    .filter((workOrder) => workOrder.status === 'completed')
    .map((workOrder) => {
      const type = workOrderLearningType(workOrder);
      const acceptedArtifacts = workOrder.expectedArtifacts.filter((artifact) => artifact.status === 'accepted');

      return {
        id: `learning-${workOrder.id}`,
        workOrderId: workOrder.id,
        pipelineId: workOrder.pipelineId,
        taskId: workOrder.taskId,
        type,
        title: `沉淀：${workOrder.title}`,
        summary: `将完成的生产工单「${workOrder.title}」沉淀为 ${learningZoneByType[type]} 条目，保留制品、来源追溯和复用建议。`,
        targetKnowledgeZone: learningZoneByType[type],
        syncStatus: 'ready_to_sync',
        sourceArtifactIds: acceptedArtifacts.map((artifact) => artifact.id),
        confidence: workOrder.expectedArtifacts.length === 0 ? 0.7 : acceptedArtifacts.length / workOrder.expectedArtifacts.length,
        recommendedNextAction: nextActionByLearningType[type],
        traceability: {
          assumptionIds: workOrder.linkedAssumptionIds,
          riskIds: workOrder.linkedRiskIds,
          knowledgeIds: workOrder.linkedKnowledgeIds,
          successMetric: workOrder.successMetric,
        },
      };
    });
}

export function summarizeWorkOrderLearningEntries(entries: WorkOrderLearningEntry[]): WorkOrderLearningSummary {
  const emptyZones: Record<WorkOrderLearningTargetZone, number> = {
    证据库: 0,
    模式库: 0,
    风险库: 0,
    指标库: 0,
    经验库: 0,
  };

  return entries.reduce(
    (summary, entry) => ({
      ...summary,
      readyToSync: summary.readyToSync + (entry.syncStatus === 'ready_to_sync' ? 1 : 0),
      synced: summary.synced + (entry.syncStatus === 'synced' ? 1 : 0),
      byTargetZone: {
        ...summary.byTargetZone,
        [entry.targetKnowledgeZone]: summary.byTargetZone[entry.targetKnowledgeZone] + 1,
      },
    }),
    {
      total: entries.length,
      readyToSync: 0,
      synced: 0,
      byTargetZone: emptyZones,
    },
  );
}

export function syncWorkOrderLearningEntry(
  entry: WorkOrderLearningEntry,
  actor: string,
): TransitionResult<WorkOrderLearningEntry> {
  const item: WorkOrderLearningEntry = {
    ...entry,
    syncStatus: 'synced',
    syncedAt: new Date(0).toISOString(),
  };

  return {
    item,
    auditEvent: makeAuditEvent(
      'learning.synced',
      actor,
      entry.id,
      'WorkOrderLearningEntry',
      `${actor}同步执行学习到${entry.targetKnowledgeZone}：${entry.title}`,
    ),
  };
}

const reviewActionProfile: Record<WorkOrderLearningType, Pick<ActionItem, 'priority' | 'riskLevel'>> = {
  assumption_validation: { priority: 'P2', riskLevel: 'L1' },
  knowledge_application: { priority: 'P2', riskLevel: 'L0' },
  risk_mitigation: { priority: 'P1', riskLevel: 'L2' },
  metric_observation: { priority: 'P1', riskLevel: 'L1' },
  execution_pattern: { priority: 'P3', riskLevel: 'L0' },
};

const reusablePatternTitleByType: Record<WorkOrderLearningType, string> = {
  assumption_validation: '假设验证模式',
  knowledge_application: '知识应用模式',
  risk_mitigation: '风险缓释模式',
  metric_observation: '指标观测模式',
  execution_pattern: '执行协作模式',
};

const summarizeKnowledgeSync = (learningEntries: WorkOrderLearningEntry[]) => {
  const readyCount = learningEntries.filter((entry) => entry.syncStatus === 'ready_to_sync').length;
  const syncedCount = learningEntries.filter((entry) => entry.syncStatus === 'synced').length;
  const status: LearningLoopReview['knowledgeSync']['status'] =
    learningEntries.length === 0
      ? 'not_started'
      : syncedCount === learningEntries.length
        ? 'synced'
        : syncedCount > 0
          ? 'partially_synced'
          : readyCount > 0
            ? 'ready_to_sync'
            : 'not_started';

  return {
    status,
    readyCount,
    syncedCount,
    targetZones: unique(learningEntries.map((entry) => entry.targetKnowledgeZone)),
  };
};

const buildLearningFailurePatterns = (pipeline: ProductionPipeline, analysis?: PostLaunchAnalysisModel) =>
  analysis?.metricModels
    .filter((metric) => !metric.achieved)
    .map((metric) => ({
      id: `failure-${pipeline.id}-${metric.id}`,
      title: `指标未达成：${metric.metric}`,
      severity: 'L2' as const,
      sourceRefs: [metric.id],
      recommendedAction: `${metric.metric} 需要复盘偏差来源，并生成下一轮机会扫描信号。`,
    })) ?? [];

const buildLearningReusablePatterns = (syncedEntries: WorkOrderLearningEntry[]) =>
  syncedEntries.map((entry) => ({
    id: `pattern-${entry.id}`,
    title: `${reusablePatternTitleByType[entry.type]}：${entry.title}`,
    targetKnowledgeZone: entry.targetKnowledgeZone,
    confidence: entry.confidence,
    sourceRefs: [entry.id, ...entry.sourceArtifactIds],
    recommendedAction: entry.recommendedNextAction,
  }));

export function buildLearningLoopReview(
  projectPackage: ProjectInitiationPackage,
  pipeline: ProductionPipeline,
  learningEntries: WorkOrderLearningEntry[],
  analysis?: PostLaunchAnalysisModel,
): LearningLoopReview {
  const syncedEntries = learningEntries.filter((entry) => entry.syncStatus === 'synced');
  const metricEntries = syncedEntries.filter(
    (entry) => entry.type === 'metric_observation' && entry.traceability.successMetric,
  );
  const knowledgeSync = summarizeKnowledgeSync(learningEntries);
  const failurePatterns = buildLearningFailurePatterns(pipeline, analysis);
  const reusablePatterns = buildLearningReusablePatterns(syncedEntries);
  const metricSignals = projectPackage.successMetrics.map((metric, index) => {
    const sourceEntry = metricEntries.find((entry) => entry.traceability.successMetric === metric);

    return {
      id: `${pipeline.id}-metric-signal-${index + 1}`,
      label: metric,
      status: sourceEntry ? ('tracking' as const) : ('needs_data' as const),
      confidence: sourceEntry?.confidence ?? 0,
      sourceLearningEntryId: sourceEntry?.id,
    };
  });
  const hasTrackingMetric = metricSignals.some((signal) => signal.status === 'tracking');
  const status: LearningLoopReview['status'] =
    syncedEntries.length === 0
      ? 'collecting'
      : hasTrackingMetric && syncedEntries.length === learningEntries.length
        ? 'closed_loop'
        : 'ready_for_review';
  const healthScore =
    learningEntries.length === 0
      ? 0
      : Math.round((syncedEntries.length / learningEntries.length) * 70 + (hasTrackingMetric ? 30 : 0));

  return {
    id: `learning-loop-${pipeline.id}`,
    projectTitle: projectPackage.summary.title,
    status,
    healthScore,
    totalLearningEntries: learningEntries.length,
    syncedLearningEntries: syncedEntries.length,
    narrative:
      status === 'closed_loop'
        ? '执行学习、指标监测和后续行动建议已形成闭环。'
        : status === 'ready_for_review'
          ? '已有同步学习条目，等待补齐指标或人工复盘确认。'
          : '等待生产工单完成并同步到知识库后进入复盘。',
    metricSignals,
    signals: syncedEntries.map((entry) => ({
      id: `signal-${entry.id}`,
      title: entry.title,
      targetKnowledgeZone: entry.targetKnowledgeZone,
      confidence: entry.confidence,
      sourceLearningEntryId: entry.id,
      recommendedNextAction: entry.recommendedNextAction,
    })),
    suggestedActions: syncedEntries.map((entry) => {
      const profile = reviewActionProfile[entry.type];

      return {
        id: `${entry.id}-review-action`,
        title: `复盘动作：${entry.recommendedNextAction}`,
        priority: profile.priority,
        riskLevel: profile.riskLevel,
        sourceLearningEntryId: entry.id,
        rationale: `来自${entry.targetKnowledgeZone}的执行学习：${entry.title}`,
      };
    }),
    knowledgeSync,
    failurePatterns,
    reusablePatterns,
  };
}

export interface LearningLoopImpactResult {
  idea: IdeaRecord;
  opportunity?: Opportunity;
  signals: Signal[];
  confidenceDelta: number;
}

const clampRatio = (value: number) => Math.max(0, Math.min(1, Number(value.toFixed(2))));

export function buildLearningLoopImpact(
  review: LearningLoopReview,
  idea: IdeaRecord,
  opportunity?: Opportunity,
  now = new Date(0).toISOString(),
): LearningLoopImpactResult {
  const reviewClosed = review.status === 'closed_loop';
  const confidenceDelta = reviewClosed
    ? clampRatio(0.08 + Math.min(review.reusablePatterns.length * 0.01, 0.04) - review.failurePatterns.length * 0.03)
    : 0;
  const channelIds = opportunity?.channelIds.length ? opportunity.channelIds : [idea.sourceChannelId];
  const permission = {
    visibility: 'channel_members' as const,
    sourceChannelId: idea.sourceChannelId,
    requiresSourceChannelAdminConfirmation: true,
    requiresTargetChannelAdminConfirmation: false,
  };
  const reusableSignals: Signal[] = review.reusablePatterns.map((pattern, index) => ({
    id: `signal-${review.id}-reusable-${index + 1}`,
    title: pattern.title,
    summary: pattern.recommendedAction,
    signalType: 'reuse_pattern',
    sourceRef: {
      type: 'review',
      id: review.id,
      label: review.projectTitle,
      occurredAt: now,
    },
    channelIds,
    evidenceRefs: pattern.sourceRefs,
    ontologyRefs: opportunity?.ontologyRefs ?? [],
    confidence: pattern.confidence,
    heat: Math.round(pattern.confidence * 100),
    status: 'new',
    recommendedAction: 'promote_opportunity',
    sensitivity: 'internal',
    permission,
    tags: ['learning-loop', pattern.targetKnowledgeZone],
    relatedIdeaIds: [idea.id],
    createdAt: now,
    updatedAt: now,
  }));
  const failureSignals: Signal[] = review.failurePatterns.map((pattern, index) => ({
    id: `signal-${review.id}-failure-${index + 1}`,
    title: pattern.title,
    summary: pattern.recommendedAction,
    signalType: 'metric_shift',
    sourceRef: {
      type: 'review',
      id: review.id,
      label: review.projectTitle,
      occurredAt: now,
    },
    channelIds,
    evidenceRefs: pattern.sourceRefs,
    ontologyRefs: opportunity?.ontologyRefs ?? [],
    confidence: pattern.severity === 'L2' ? 0.72 : 0.6,
    heat: pattern.severity === 'L2' ? 72 : 60,
    status: 'new',
    recommendedAction: 'ask_ai_research',
    sensitivity: 'internal',
    permission,
    tags: ['learning-loop', 'failure-pattern'],
    relatedIdeaIds: [idea.id],
    createdAt: now,
    updatedAt: now,
  }));

  return {
    idea: reviewClosed ? { ...idea, status: 'Completed' } : idea,
    opportunity: opportunity
      ? {
          ...opportunity,
          status: reviewClosed ? 'reviewing' : opportunity.status,
          evidenceStrength: clampRatio(opportunity.evidenceStrength + confidenceDelta),
          knowledgeSupport: clampRatio(
            opportunity.knowledgeSupport +
              (review.knowledgeSync.status === 'synced'
                ? 0.1
                : review.knowledgeSync.status === 'partially_synced'
                  ? 0.05
                  : 0),
          ),
          heatScore: Math.min(100, Math.round(opportunity.heatScore + confidenceDelta * 100)),
          updatedAt: now,
        }
      : undefined,
    signals: [...reusableSignals, ...failureSignals],
    confidenceDelta,
  };
}

export function buildProductionSystemStatusRecord(
  projectPackage: ProjectInitiationPackage,
  pipeline: ProductionPipeline,
  receipt: ProjectManagementConnectorReceipt | undefined,
  workOrders: ProductionWorkOrder[],
): ProductionSystemStatusRecord {
  const completedWorkOrders = workOrders.filter((workOrder) => workOrder.status === 'completed');
  const taskCompletionRate = workOrders.length === 0 ? 0 : Math.round((completedWorkOrders.length / workOrders.length) * 100);
  const externalDocumentIds = receipt?.externalDocumentIds ?? [];
  const documentCompletionRate = Math.round((externalDocumentIds.length / 3) * 100);
  const status: ProductionSystemStatusRecord['status'] =
    receipt?.status !== 'accepted'
      ? 'not_started'
      : taskCompletionRate < 100
        ? 'launched'
        : documentCompletionRate < 100
          ? 'needs_review'
          : 'measuring';

  return {
    id: `production-status-${pipeline.id}`,
    ideaId: projectPackage.ideaId,
    projectPackageId: projectPackage.packageId,
    pipelineId: pipeline.id,
    sourceSystem: receipt?.targetSystem ?? 'manual',
    status,
    externalProjectId: receipt?.externalProjectId,
    releasedAt: status === 'not_started' ? undefined : new Date(0).toISOString(),
    taskCompletionRate,
    documentCompletionRate,
    metricValues: projectPackage.successMetrics.map((metric, index) => {
      const baseline = 100 + index * 5;
      const target = 120 + index * 8;
      const current = taskCompletionRate === 100 ? target + (index === 0 ? 4 : -6) : baseline + 8;

      return {
        metric,
        baseline,
        current,
        target,
        unit: '%',
        trend: current > baseline ? ('up' as const) : current === baseline ? ('flat' as const) : ('down' as const),
        achieved: current >= target,
      };
    }),
  };
}

export function buildPostLaunchAnalysisModel(
  projectPackage: ProjectInitiationPackage,
  pipeline: ProductionPipeline,
  statusRecord: ProductionSystemStatusRecord,
): PostLaunchAnalysisModel {
  const ontologyRefs = [
    `domain:${projectPackage.projectType}`,
    `pipeline:${pipeline.id}`,
    ...projectPackage.knowledgeLinks.map((link) => link.id),
  ];
  const metricModels = statusRecord.metricValues.map((metricValue, index) => {
    const metricId = `metric-${pipeline.id}-${index + 1}`;

    return {
      id: metricId,
      metric: metricValue.metric,
      ontologyRefs,
      eventName: `metric.${projectPackage.ideaId.replace(/-/g, '_')}.${index + 1}`,
      databaseTable: 'fact_project_metric_daily',
      databaseField: 'metric_value',
      sql: [
        'SELECT metric_date, metric_value',
        'FROM fact_project_metric_daily',
        `WHERE project_package_id = '${projectPackage.packageId}'`,
        `  AND metric_name = '${metricValue.metric}'`,
        'ORDER BY metric_date DESC',
        'LIMIT 30;',
      ].join('\n'),
      baseline: metricValue.baseline,
      current: metricValue.current,
      target: metricValue.target,
      achieved: metricValue.achieved,
      interpretation: metricValue.achieved
        ? `${metricValue.metric} 已达到目标，适合沉淀为可复用模式。`
        : `${metricValue.metric} 未达到目标，需要在复盘中解释偏差来源。`,
    };
  });
  const achievedCount = metricModels.filter((metric) => metric.achieved).length;
  const overallAchievementRate =
    metricModels.length === 0 ? 0 : Math.round((achievedCount / metricModels.length) * 100);
  const recommendedReviewFocus = metricModels
    .filter((metric) => !metric.achieved)
    .map((metric) => `${metric.metric} 偏差归因`);

  return {
    id: `analysis-${pipeline.id}`,
    sourceStatusRecordId: statusRecord.id,
    projectTitle: projectPackage.summary.title,
    status:
      statusRecord.status === 'not_started'
        ? 'waiting_for_launch'
        : statusRecord.status === 'measuring'
          ? 'ready_for_review'
          : 'collecting_data',
    overallAchievementRate,
    summary:
      overallAchievementRate === 100
        ? '所有成功指标均已达成，可进入复盘沉淀。'
        : `已有 ${achievedCount}/${metricModels.length} 个成功指标达成，复盘需关注未达成指标。`,
    recommendedReviewFocus,
    metricModels,
  };
}

export function buildPostLaunchReviewSession(
  projectPackage: ProjectInitiationPackage,
  analysis: PostLaunchAnalysisModel,
  learningLoop: LearningLoopReview,
): PostLaunchReviewSession {
  const readyForIntake = analysis.status === 'ready_for_review' && learningLoop.status !== 'collecting';

  return {
    id: `review-session-${projectPackage.packageId}`,
    title: `复盘：${projectPackage.summary.title}`,
    status: readyForIntake ? 'ready_for_knowledge_intake' : 'scheduled',
    analysisModelId: analysis.id,
    sourceLearningLoopId: learningLoop.id,
    participants: [
      { name: '项目 Owner', role: '业务 Owner', type: 'human' },
      { name: '交付负责人', role: '项目交付', type: 'human' },
      { name: 'AI 复盘主持', role: 'AI 复盘主持', type: 'ai' },
      { name: 'AI 指标分析员', role: 'AI 指标分析员', type: 'ai' },
    ],
    agenda: [
      '目标达成与指标偏差',
      '上线过程中的关键假设验证',
      '风险控制是否有效',
      '可沉淀到知识库的业务模式和方法论',
    ],
    decisions:
      analysis.recommendedReviewFocus.length > 0
        ? analysis.recommendedReviewFocus.map((focus) => `需要解释：${focus}`)
        : ['确认成功模式并进入知识沉淀'],
    knowledgeIntakePackageId: `knowledge-intake-${projectPackage.packageId}`,
  };
}

export function buildReviewKnowledgeIntakePackage(
  reviewSession: PostLaunchReviewSession,
  analysis: PostLaunchAnalysisModel,
  learningEntries: WorkOrderLearningEntry[],
): ReviewKnowledgeIntakePackage {
  const metricArtifacts = analysis.metricModels.map((metric) => ({
    id: `artifact-${metric.id}`,
    title: `指标复盘：${metric.metric}`,
    targetZone: '指标库' as const,
    summary: metric.interpretation,
    sourceRefs: [analysis.id, metric.id],
    confidence: metric.achieved ? 0.86 : 0.64,
  }));
  const learningArtifacts = learningEntries.map((entry) => ({
    id: `artifact-${entry.id}`,
    title: entry.title,
    targetZone: entry.targetKnowledgeZone,
    summary: entry.summary,
    sourceRefs: [reviewSession.id, entry.id, ...entry.sourceArtifactIds],
    confidence: entry.confidence,
  }));
  const methodologyArtifact = {
    id: `artifact-${reviewSession.id}-methodology`,
    title: `方法论复盘：${reviewSession.title}`,
    targetZone: '经验库' as const,
    summary: analysis.summary,
    sourceRefs: [reviewSession.id, analysis.id],
    confidence: 0.78,
  };
  const domainRef =
    analysis.metricModels[0]?.ontologyRefs.find((ref) => ref.startsWith('domain:'))?.replace('domain:', '') ??
    '业务领域';

  return {
    id: reviewSession.knowledgeIntakePackageId,
    sourceReviewSessionId: reviewSession.id,
    targetKnowledgeBase: 'Knowledge OS',
    status: 'ready_for_sync',
    artifacts: [...metricArtifacts, ...learningArtifacts, methodologyArtifact],
    ontologyUpdates: [`${domainRef} 的成功指标、风险控制和执行模式需要更新领域本体。`],
    methodologyUpdates: analysis.recommendedReviewFocus.length
      ? analysis.recommendedReviewFocus.map((focus) => `补充复盘方法：${focus}`)
      : ['沉淀可复用的机会评估和生产交接方法。'],
  };
}

export function promoteLearningReviewAction(
  action: LearningReviewAction,
  actor: string,
): TransitionResult<ActionItem> {
  const item: ActionItem = {
    id: `action-${action.id}`,
    title: action.title,
    riskLevel: action.riskLevel,
    priority: action.priority,
    status: 'Suggested',
  };

  return {
    item,
    auditEvent: makeAuditEvent(
      'learning.action_promoted',
      actor,
      item.id,
      'ActionItem',
      `${actor}将复盘建议推进到行动队列：${action.title}`,
    ),
  };
}

export function buildProjectHandoffPayload(
  projectPackage: ProjectInitiationPackage,
  pipeline: ProductionPipeline,
): ProjectHandoffPayload {
  const approved = projectPackage.status === 'approved' && pipeline.lifecycle === 'ready_for_production';
  const assumptionIds = projectPackage.assumptions.map((assumption) => assumption.id);
  const riskIds = projectPackage.risks.map((risk) => risk.id);
  const knowledgeIds = projectPackage.knowledgeLinks.map((link) => link.id);
  const traceability = projectPackage.traceability;
  const hypothesisStatements = projectPackage.hypothesisLedger.map(
    (hypothesis) => `${hypothesis.statement}（${hypothesis.status}）`,
  );
  const documentTraceability = {
    ideaId: projectPackage.ideaId,
    opportunityId: traceability.opportunityId,
    projectPackageId: projectPackage.packageId,
    pipelineId: pipeline.id,
    signalIds: traceability.signalIds,
    evidenceRefs: traceability.evidenceRefs,
    agentResearchArtifactIds: traceability.agentResearchArtifactIds,
    hypothesisIds: traceability.hypothesisIds,
    ontologyRefs: traceability.ontologyRefs,
    knowledgeInteractionIds: traceability.knowledgeInteractionIds,
    assumptionIds,
    riskIds,
    knowledgeIds,
    successMetrics: projectPackage.successMetrics,
  };
  const documents: ProjectHandoffPayload['documents'] = [
    {
      externalKey: `${projectPackage.packageId}-page-project-brief`,
      kind: 'project_page',
      title: `立项说明：${projectPackage.summary.title}`,
      body: [
        projectPackage.summary.oneLiner,
        '',
        `准备度：${projectPackage.summary.readinessScore}/100`,
        `建议：${projectPackage.summary.recommendation}`,
        `假设：${projectPackage.assumptions.map((assumption) => assumption.statement).join('；') || '无'}`,
        `风险：${projectPackage.risks.map((risk) => risk.description).join('；') || '无'}`,
        `指标：${projectPackage.successMetrics.join('；') || '待补充'}`,
        '',
        '来源链路',
        'Signal -> Opportunity -> Idea -> Evidence -> Hypotheses',
        `机会：${traceability.opportunityId ?? '未绑定机会'}`,
        `信号：${traceability.signalIds.join('、') || '无'}`,
        `Idea：${traceability.ideaId}`,
        `证据：${traceability.evidenceRefs.join('、') || '无'}`,
        `Agent 调研产物：${traceability.agentResearchArtifactIds?.join('、') || '无'}`,
        `假设：${traceability.hypothesisIds.join('、') || '无'}`,
        `本体引用：${traceability.ontologyRefs.join('、') || '待知识系统补齐'}`,
        `知识交互：${traceability.knowledgeInteractionIds.join('、') || '无'}`,
      ].join('\n'),
      labels: ['cognitive-os', projectPackage.projectType, 'project-page'],
      traceability: documentTraceability,
    },
    {
      externalKey: `${projectPackage.packageId}-doc-requirements`,
      kind: 'requirement_doc',
      title: `需求文档：${projectPackage.summary.title}`,
      body: [
        '业务目标',
        projectPackage.summary.oneLiner,
        '',
        '成功指标',
        ...projectPackage.successMetrics.map((metric) => `- ${metric}`),
        '',
        '关键假设',
        ...(hypothesisStatements.length > 0 ? hypothesisStatements.map((statement) => `- ${statement}`) : ['- 待补充']),
        '',
        '知识引用',
        ...(knowledgeIds.length > 0 ? knowledgeIds.map((knowledgeId) => `- ${knowledgeId}`) : ['- 待补充']),
        '',
        '约束与风险',
        ...projectPackage.risks.map((risk) => `- ${risk.description}`),
      ].join('\n'),
      labels: ['cognitive-os', projectPackage.projectType, 'requirements'],
      traceability: documentTraceability,
    },
    {
      externalKey: `${projectPackage.packageId}-doc-design`,
      kind: 'design_doc',
      title: `设计文档：${projectPackage.summary.title}`,
      body: [
        '方案与生产拆解',
        ...pipeline.workstreams.map((workstream) => `- ${workstream.name}：${workstream.objective}`),
        '',
        '本体与知识约束',
        ...(traceability.ontologyRefs.length > 0 ? traceability.ontologyRefs.map((ref) => `- ${ref}`) : ['- 待知识系统补齐']),
        '',
        '阶段门',
        ...pipeline.stageGates.map((gate) => `- ${gate.name}：${gate.criteria.join('；')}`),
      ].join('\n'),
      labels: ['cognitive-os', projectPackage.projectType, 'design'],
      traceability: documentTraceability,
    },
  ];

  return {
    id: `handoff-${pipeline.id}`,
    sourceSystem: 'cognitive-os',
    targetSystem: 'project-management-system',
    status: approved ? 'ready' : 'blocked',
    blockedReason: approved ? undefined : '项目尚未通过立项审批',
    project: {
      externalKey: projectPackage.packageId,
      title: projectPackage.summary.title,
      summary: projectPackage.summary.oneLiner,
      projectType: projectPackage.projectType,
      readinessScore: projectPackage.summary.readinessScore,
    },
    workItems: pipeline.workstreams.flatMap((workstream) =>
      workstream.tasks.map((task) => ({
        externalKey: task.id,
        title: task.title,
        description: task.objective,
        parentWorkstreamName: workstream.name,
        ownerRole: task.ownerRole,
        acceptanceCriteria: task.acceptanceCriteria,
        externalStatus: 'todo',
        labels: ['cognitive-os', projectPackage.projectType, workstream.name],
        traceability: {
          projectPackageId: projectPackage.packageId,
          pipelineId: pipeline.id,
          ideaId: projectPackage.ideaId,
          opportunityId: traceability.opportunityId,
          signalIds: traceability.signalIds,
          evidenceRefs: traceability.evidenceRefs,
          agentResearchArtifactIds: traceability.agentResearchArtifactIds,
          hypothesisIds: task.linkedAssumptionIds.length > 0 ? task.linkedAssumptionIds : [],
          ontologyRefs: traceability.ontologyRefs,
          knowledgeInteractionIds: traceability.knowledgeInteractionIds,
          assumptionIds: task.linkedAssumptionIds,
          riskIds: task.linkedRiskIds,
          knowledgeIds: task.linkedKnowledgeIds,
          successMetric: task.successMetric,
        },
      })),
    ),
    stageGates: pipeline.stageGates.map((gate) => ({
      externalKey: gate.id,
      name: gate.name,
      status: gate.status,
      criteria: gate.criteria,
    })),
    documents,
  };
}

export function submitProjectHandoff(
  handoff: ProjectHandoffPayload,
  actor: string,
): TransitionResult<ProjectHandoffPayload> {
  const canSend = handoff.status === 'ready';
  const item: ProjectHandoffPayload = {
    ...handoff,
    status: canSend ? 'sent' : handoff.status,
  };

  return {
    item,
    auditEvent: makeAuditEvent(
      canSend ? 'handoff.sent' : 'handoff.blocked',
      actor,
      handoff.id,
      'ProjectHandoffPayload',
      canSend
        ? `${actor}已将项目交接包推送到项目管理系统：${handoff.project.title}`
        : `${actor}尝试推送项目交接包但被阻止：${handoff.blockedReason ?? '交接包未就绪'}`,
    ),
  };
}

const targetSystemDisplayNames: Record<ProjectManagementTargetSystem, string> = {
  generic: '项目管理系统',
  plane: 'Plane',
  linear: 'Linear',
  jira: 'Jira',
  feishu: '飞书项目',
};

const targetStatusNames: Record<ProjectManagementTargetSystem, string> = {
  generic: 'todo',
  plane: 'Backlog',
  linear: 'Todo',
  jira: 'To Do',
  feishu: '待处理',
};

const connectorDefinitions: ProjectManagementConnectorDefinition[] = [
  {
    targetSystem: 'generic',
    displayName: targetSystemDisplayNames.generic,
    authMode: 'none',
    requiredSecrets: [],
    defaultEndpoint: '/connectors/generic/projects',
    supportsRetry: true,
    supportsDryRun: true,
    enabledByDefault: true,
    terminology: {
      project: 'Project',
      workItem: 'Task',
      document: 'Document',
    },
  },
  {
    targetSystem: 'plane',
    displayName: targetSystemDisplayNames.plane,
    authMode: 'api_token',
    requiredSecrets: ['PLANE_API_KEY', 'PLANE_WORKSPACE_SLUG', 'PLANE_PROJECT_ID'],
    defaultEndpoint: '/connectors/plane/projects',
    supportsRetry: true,
    supportsDryRun: true,
    enabledByDefault: true,
    terminology: {
      project: 'Project',
      workItem: 'Issue',
      document: 'Page',
    },
  },
  {
    targetSystem: 'linear',
    displayName: targetSystemDisplayNames.linear,
    authMode: 'api_token',
    requiredSecrets: ['LINEAR_API_KEY', 'LINEAR_TEAM_ID'],
    defaultEndpoint: '/connectors/linear/projects',
    supportsRetry: true,
    supportsDryRun: true,
    enabledByDefault: true,
    terminology: {
      project: 'Project',
      workItem: 'Issue',
      document: 'Project Document',
    },
  },
  {
    targetSystem: 'jira',
    displayName: targetSystemDisplayNames.jira,
    authMode: 'api_token',
    requiredSecrets: ['JIRA_BASE_URL', 'JIRA_DEPLOYMENT_KIND', 'JIRA_PROJECT_KEY', 'JIRA_EMAIL', 'JIRA_API_TOKEN'],
    defaultEndpoint: '/connectors/jira/projects',
    supportsRetry: true,
    supportsDryRun: true,
    enabledByDefault: true,
    terminology: {
      project: 'Project',
      workItem: 'Issue',
      document: 'Issue Description',
      page: 'Confluence Page',
      requirement: 'Story',
      design: 'Task',
    },
  },
  {
    targetSystem: 'feishu',
    displayName: targetSystemDisplayNames.feishu,
    authMode: 'oauth_app',
    requiredSecrets: ['FEISHU_APP_ID', 'FEISHU_APP_SECRET'],
    defaultEndpoint: '/connectors/feishu/projects',
    supportsRetry: true,
    supportsDryRun: true,
    enabledByDefault: true,
    terminology: {
      project: '项目',
      workItem: '任务',
      document: '文档',
    },
  },
];

export function listProjectManagementConnectorDefinitions() {
  return connectorDefinitions;
}

const jiraRequiredSecretsForConfig = (config?: ProjectManagementConnectorConfig) => {
  const deploymentKind = config?.jira?.deploymentKind ?? 'cloud';
  const authMode = config?.jira?.authMode ?? (deploymentKind === 'data_center' ? 'pat' : 'api_token');
  const required = ['JIRA_BASE_URL', 'JIRA_DEPLOYMENT_KIND', 'JIRA_PROJECT_KEY'];

  if (authMode === 'pat') {
    required.push('JIRA_PERSONAL_ACCESS_TOKEN');
  } else if (authMode === 'oauth_app') {
    required.push('JIRA_CLOUD_ID', 'JIRA_OAUTH_BEARER_TOKEN');
  } else {
    required.push('JIRA_EMAIL', 'JIRA_API_TOKEN');
  }

  return required;
};

export function buildProjectManagementConnectorReadiness(
  definition: ProjectManagementConnectorDefinition,
  config?: ProjectManagementConnectorConfig,
): ProjectManagementConnectorReadiness {
  const enabled = config?.enabled ?? definition.enabledByDefault;
  const mode = config?.mode ?? 'mock';
  const configuredSecrets = new Set(config?.configuredSecrets ?? []);
  const requiredSecrets =
    definition.targetSystem === 'jira' ? jiraRequiredSecretsForConfig(config) : definition.requiredSecrets;
  const missingSecrets = requiredSecrets.filter((secret) => !configuredSecrets.has(secret));

  if (!enabled) {
    return {
      targetSystem: definition.targetSystem,
      displayName: definition.displayName,
      mode,
      status: 'disabled',
      canRunLive: false,
      canRunMock: false,
      missingSecrets,
      summary: `${definition.displayName} 连接器已停用`,
    };
  }

  if (mode === 'live' && missingSecrets.length === 0) {
    return {
      targetSystem: definition.targetSystem,
      displayName: definition.displayName,
      mode,
      status: 'ready',
      canRunLive: true,
      canRunMock: definition.supportsDryRun,
      missingSecrets,
      summary: `${definition.displayName} 可执行实时推送`,
    };
  }

  if (mode === 'mock') {
    return {
      targetSystem: definition.targetSystem,
      displayName: definition.displayName,
      mode,
      status: 'mock_only',
      canRunLive: false,
      canRunMock: definition.supportsDryRun,
      missingSecrets,
      summary: `${definition.displayName} 当前仅允许模拟运行`,
    };
  }

  return {
    targetSystem: definition.targetSystem,
    displayName: definition.displayName,
    mode,
    status: 'not_configured',
    canRunLive: false,
    canRunMock: definition.supportsDryRun,
    missingSecrets,
    summary: `${definition.displayName} 缺少必需凭证：${missingSecrets.join('、')}`,
  };
}

const adapterFieldsByTarget = (
  targetSystem: ProjectManagementTargetSystem,
  workItem: ProjectHandoffPayload['workItems'][number],
): Record<string, string | number | string[]> => {
  const commonFields = {
    ownerRole: workItem.ownerRole,
    workstream: workItem.parentWorkstreamName,
  };

  if (targetSystem === 'linear') {
    return {
      ...commonFields,
      team: 'AI 原生组织',
      priority: 'Medium',
    };
  }

  if (targetSystem === 'plane') {
    return {
      ...commonFields,
      issueType: 'Issue',
      state: 'Backlog',
    };
  }

  if (targetSystem === 'jira') {
    return {
      ...commonFields,
      issueType: 'Task',
      statusCategory: 'To Do',
    };
  }

  if (targetSystem === 'feishu') {
    return {
      ...commonFields,
      workItemType: '任务',
      node: workItem.parentWorkstreamName,
    };
  }

  return commonFields;
};

const adapterDocumentKindByTarget = (
  targetSystem: ProjectManagementTargetSystem,
  documentKind: ProjectHandoffDocumentKind,
) => {
  if (targetSystem === 'linear' && documentKind === 'project_page') {
    return 'Linear Project Document';
  }

  if (targetSystem === 'linear') {
    return documentKind === 'requirement_doc' ? 'Linear Requirement Document' : 'Linear Design Document';
  }

  if (targetSystem === 'plane') {
    return 'Plane Page';
  }

  if (targetSystem === 'jira') {
    return 'Jira Page';
  }

  if (targetSystem === 'feishu') {
    return '飞书云文档';
  }

  return 'Document';
};

export function buildProjectManagementAdapterPayload(
  handoff: ProjectHandoffPayload,
  targetSystem: ProjectManagementTargetSystem,
): ProjectManagementAdapterPayload {
  const projectTraceability = handoff.documents[0]?.traceability;

  return {
    id: `adapter-${targetSystem}-${handoff.id}`,
    sourceHandoffId: handoff.id,
    targetSystem,
    displayName: targetSystemDisplayNames[targetSystem],
    status: handoff.status,
    project: {
      key: handoff.project.externalKey,
      name: handoff.project.title,
      description: handoff.project.summary,
      fields: {
        projectType: handoff.project.projectType,
        readinessScore: handoff.project.readinessScore,
        sourceSystem: handoff.sourceSystem,
        opportunityId: projectTraceability?.opportunityId ?? '',
        signalIds: projectTraceability?.signalIds ?? [],
        evidenceRefs: projectTraceability?.evidenceRefs ?? [],
        agentResearchArtifactIds: projectTraceability?.agentResearchArtifactIds ?? [],
        hypothesisIds: projectTraceability?.hypothesisIds ?? [],
        assumptionIds: projectTraceability?.assumptionIds ?? [],
        knowledgeRefs: projectTraceability?.knowledgeIds ?? [],
        ontologyRefs: projectTraceability?.ontologyRefs ?? [],
        knowledgeInteractionIds: projectTraceability?.knowledgeInteractionIds ?? [],
      },
    },
    items: handoff.workItems.map((workItem) => ({
      externalKey: workItem.externalKey,
      title: workItem.title,
      body: [
        workItem.description,
        '',
        '验收标准',
        ...workItem.acceptanceCriteria.map((criterion) => `- ${criterion}`),
      ].join('\n'),
      status: targetStatusNames[targetSystem],
      labels: workItem.labels,
      fields: adapterFieldsByTarget(targetSystem, workItem),
      traceability: workItem.traceability,
    })),
    stageGates: handoff.stageGates,
    documents: handoff.documents.map((document) => ({
      externalKey: document.externalKey,
      targetKind: adapterDocumentKindByTarget(targetSystem, document.kind),
      title: document.title,
      body: document.body,
      labels: document.labels,
      fields: {
        sourceSystem: handoff.sourceSystem,
        documentKind: document.kind,
        targetSystem,
      },
      traceability: document.traceability,
    })),
  };
}

export function buildProjectManagementConnectorRequest(
  adapterPayload: ProjectManagementAdapterPayload,
): ProjectManagementConnectorRequest {
  const idempotencyKey = [
    adapterPayload.targetSystem,
    adapterPayload.sourceHandoffId,
    adapterPayload.items.length,
    adapterPayload.stageGates.length,
  ].join(':');

  return {
    id: `connector-request-${adapterPayload.id}`,
    adapterPayloadId: adapterPayload.id,
    sourceHandoffId: adapterPayload.sourceHandoffId,
    targetSystem: adapterPayload.targetSystem,
    idempotencyKey,
    method: 'POST',
    endpoint: `/connectors/${adapterPayload.targetSystem}/projects`,
    attempt: 1,
    body: adapterPayload,
  };
}

export function submitProjectManagementConnectorRequest(
  request: ProjectManagementConnectorRequest,
  actor: string,
  options: { outcome?: 'success' | 'transient_error' } = {},
): TransitionResult<ProjectManagementConnectorReceipt> {
  const payloadReady = request.body.status === 'ready';
  const transientError = options.outcome === 'transient_error';
  const status: ProjectManagementConnectorReceipt['status'] = !payloadReady
    ? 'blocked'
    : transientError
      ? 'failed'
      : 'accepted';
  const receipt: ProjectManagementConnectorReceipt = {
    id: `receipt-${request.id}`,
    requestId: request.id,
    adapterPayloadId: request.adapterPayloadId,
    targetSystem: request.targetSystem,
    status,
    idempotencyKey: request.idempotencyKey,
    attempt: request.attempt,
    submittedAt: new Date(0).toISOString(),
    externalProjectId: status === 'accepted' ? `${request.targetSystem}-${request.body.project.key}` : undefined,
    externalItemIds:
      status === 'accepted'
        ? request.body.items.map((item, index) => ({
            externalKey: item.externalKey,
            externalId: `${request.targetSystem}-item-${index + 1}`,
          }))
        : [],
    externalDocumentIds:
      status === 'accepted'
        ? request.body.documents.map((document, index) => ({
            externalKey: document.externalKey,
            externalId: `${request.targetSystem}-doc-${index + 1}`,
          }))
        : [],
    errorCode: status === 'blocked' ? 'PAYLOAD_NOT_READY' : status === 'failed' ? 'CONNECTOR_TRANSIENT_ERROR' : undefined,
    errorMessage:
      status === 'blocked'
        ? '交接包尚未处于 ready 状态'
        : status === 'failed'
          ? '目标项目系统暂时不可用'
          : undefined,
    retryAfterSeconds: status === 'failed' ? 300 : undefined,
  };

  const action: TransitionResult<ProjectManagementConnectorReceipt>['auditEvent']['action'] =
    status === 'accepted' ? 'connector.accepted' : status === 'failed' ? 'connector.failed' : 'connector.blocked';

  return {
    item: receipt,
    auditEvent: makeAuditEvent(
      action,
      actor,
      receipt.id,
      'ProjectManagementConnectorReceipt',
      status === 'accepted'
        ? `${actor}通过连接器创建外部项目：${request.body.project.name}`
        : `${actor}推送外部项目失败：${receipt.errorMessage}`,
    ),
  };
}

export function buildProjectManagementConnectorJob(
  request: ProjectManagementConnectorRequest,
): ProjectManagementConnectorJob {
  return {
    id: `connector-job-${request.id}`,
    requestId: request.id,
    adapterPayloadId: request.adapterPayloadId,
    targetSystem: request.targetSystem,
    status: 'queued',
    attempt: request.attempt,
    maxAttempts: 3,
    idempotencyKey: request.idempotencyKey,
    queuedAt: new Date(0).toISOString(),
    updatedAt: new Date(0).toISOString(),
    retryable: false,
  };
}

export function runProjectManagementConnectorJob(
  job: ProjectManagementConnectorJob,
  request: ProjectManagementConnectorRequest,
  actor: string,
  options: { outcome?: 'success' | 'transient_error'; connectorReadiness?: ProjectManagementConnectorReadiness } = {},
): TransitionResult<ProjectManagementConnectorJob> {
  if (options.connectorReadiness && !options.connectorReadiness.canRunLive) {
    const missingSecrets = options.connectorReadiness.missingSecrets.join('、') || '实时连接未启用';
    const receipt: ProjectManagementConnectorReceipt = {
      id: `receipt-${request.id}`,
      requestId: request.id,
      adapterPayloadId: request.adapterPayloadId,
      targetSystem: request.targetSystem,
      status: 'blocked',
      idempotencyKey: request.idempotencyKey,
      attempt: job.attempt,
      submittedAt: new Date(0).toISOString(),
      externalItemIds: [],
      externalDocumentIds: [],
      errorCode: 'CONNECTOR_NOT_CONFIGURED',
      errorMessage: `${options.connectorReadiness.displayName} 尚未配置实时推送：${missingSecrets}`,
    };
    const item: ProjectManagementConnectorJob = {
      ...job,
      status: 'blocked',
      updatedAt: new Date(0).toISOString(),
      retryable: false,
      receipt,
      lastErrorCode: receipt.errorCode,
      lastErrorMessage: receipt.errorMessage,
    };

    return {
      item,
      auditEvent: makeAuditEvent(
        'connector.job_failed',
        actor,
        job.id,
        'ProjectManagementConnectorJob',
        `${actor}尝试运行连接器作业但配置未就绪：${receipt.errorMessage}`,
      ),
    };
  }

  const result = submitProjectManagementConnectorRequest(
    {
      ...request,
      attempt: job.attempt,
    },
    actor,
    options,
  );
  const succeeded = result.item.status === 'accepted';
  const retryable = result.item.status === 'failed' && job.attempt < job.maxAttempts;
  const item: ProjectManagementConnectorJob = {
    ...job,
    status: succeeded ? 'succeeded' : result.item.status === 'blocked' ? 'blocked' : 'failed',
    updatedAt: new Date(0).toISOString(),
    nextRunAt: retryable ? new Date((result.item.retryAfterSeconds ?? 0) * 1000).toISOString() : undefined,
    retryable,
    receipt: result.item,
    lastErrorCode: result.item.errorCode,
    lastErrorMessage: result.item.errorMessage,
  };

  return {
    item,
    auditEvent: makeAuditEvent(
      succeeded ? 'connector.job_succeeded' : 'connector.job_failed',
      actor,
      job.id,
      'ProjectManagementConnectorJob',
      succeeded
        ? `${actor}完成连接器作业：${request.body.project.name}`
        : `${actor}运行连接器作业失败：${result.item.errorMessage ?? '未知错误'}`,
    ),
  };
}

export function retryProjectManagementConnectorJob(
  job: ProjectManagementConnectorJob,
  actor: string,
  options: { now?: string; reason?: string } = {},
): TransitionResult<ProjectManagementConnectorJob> {
  if (job.status === 'dead_letter' || job.status === 'blocked') {
    const now = options.now ?? new Date(0).toISOString();
    const item: ProjectManagementConnectorJob = {
      ...job,
      attempt: 1,
      blockedReason: undefined,
      claimedAt: undefined,
      claimedBy: undefined,
      deadLetteredAt: undefined,
      lastErrorCode: undefined,
      lastErrorMessage: undefined,
      leaseExpiresAt: undefined,
      nextRunAt: now,
      previousStatus: job.status,
      replayCount: (job.replayCount ?? 0) + 1,
      replayReason: options.reason ?? 'manual connector replay',
      replayedAt: now,
      replayedBy: actor,
      retryable: false,
      status: 'queued',
      updatedAt: now,
    };

    return {
      item,
      auditEvent: makeAuditEvent(
        'connector.job_replayed',
        actor,
        job.id,
        'ProjectManagementConnectorJob',
        `${actor}重放连接器作业：${options.reason ?? job.blockedReason?.message ?? job.lastErrorMessage ?? '人工重放'}`,
      ),
    };
  }

  const canRetry = job.retryable && job.attempt < job.maxAttempts;
  const item: ProjectManagementConnectorJob = {
    ...job,
    status: canRetry ? 'queued' : job.status,
    attempt: canRetry ? job.attempt + 1 : job.attempt,
    updatedAt: new Date(0).toISOString(),
    nextRunAt: canRetry ? undefined : job.nextRunAt,
    retryable: canRetry ? false : job.retryable,
  };

  return {
    item,
    auditEvent: makeAuditEvent(
      'connector.job_retried',
      actor,
      job.id,
      'ProjectManagementConnectorJob',
      canRetry
        ? `${actor}重新排队连接器作业，第 ${item.attempt} 次尝试`
        : `${actor}尝试重试连接器作业但当前不可重试`,
    ),
  };
}

export function summarizeProjectManagementConnectorJobs(
  jobs: ProjectManagementConnectorJob[],
): ProjectManagementConnectorJobSummary {
  const initial: ProjectManagementConnectorJobSummary = {
    total: jobs.length,
    queued: 0,
    running: 0,
    succeeded: 0,
    failed: 0,
    blocked: 0,
    deadLetter: 0,
    retryable: 0,
  };

  return jobs.reduce((summary, job) => {
    const nextRetryAt =
      job.nextRunAt && (!summary.nextRetryAt || job.nextRunAt < summary.nextRetryAt)
        ? job.nextRunAt
        : summary.nextRetryAt;

    return {
      ...summary,
      [job.status === 'dead_letter' ? 'deadLetter' : job.status]:
        summary[job.status === 'dead_letter' ? 'deadLetter' : job.status] + 1,
      retryable: summary.retryable + (job.retryable ? 1 : 0),
      nextRetryAt,
    };
  }, initial);
}

export function getProjectManagementConnectorJobsByStatus(
  jobs: ProjectManagementConnectorJob[],
  status?: ProjectManagementConnectorJobStatus,
) {
  if (!status) {
    return jobs;
  }

  return jobs.filter((job) => job.status === status);
}
