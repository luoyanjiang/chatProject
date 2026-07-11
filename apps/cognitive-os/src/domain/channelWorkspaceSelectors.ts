import type {
  ActionItem,
  AiActionPermissionRequest,
  AiActionPermissionResult,
  Channel,
  ChannelCanvas,
  ChannelCanvasBlock,
  ChannelDiscussion,
  ChannelGovernancePolicy,
  ChannelGovernanceRoleAssignment,
  ChannelHuddleNote,
  ChannelIdeaCandidate,
  ChannelIdeaCandidateReviewStatus,
  ChannelKnowledgePacket,
  ChannelKnowledgePacketReviewStatus,
  ChannelList,
  ChannelListItem,
  ChannelMember,
  ChannelMessage,
  ChannelMessageCompositionResult,
  ChannelPinnedItem,
  ChannelRiskRule,
  ChannelSmartLink,
  ChannelSummarySnapshot,
  ChannelThread,
  ChannelWorkspace,
  CognitiveDiff,
  ComposeChannelMessageInput,
  IdeaRecord,
  KnowledgeCandidate,
  Topic,
  TransitionResult,
} from './types';
import { normalizeChannelMessageAttachments } from './channelMessageAttachments';
import { canRoleEditProjectDashboard } from './projectDashboardPermission';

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
    (candidate) => candidate.sourceChannelId === workspace.channel.id && candidate.origin !== 'retrospective',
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
  attachments,
  channel,
  channelMembers = [],
  content,
  currentMessageCount,
  humanActor,
  now,
  poll,
  replyToMessage,
  sharedPost,
  sourceRefs,
}: ComposeChannelMessageInput): ChannelMessageCompositionResult {
  const normalizedContent = content.trim();
  const messageNumber = currentMessageCount + 1;
  const messageId = `message-${channel.id}-${messageNumber}`;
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
  const normalizedAttachments = normalizeChannelMessageAttachments({
    attachments,
    actor: humanActor,
    messageId,
    now,
  });
  const normalizedSourceRefs = Array.from(
    new Set((sourceRefs ?? []).map((sourceRef) => sourceRef.trim()).filter(Boolean)),
  );
  const humanMessage: ChannelMessage = {
    id: messageId,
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
    ...(normalizedAttachments.length > 0 ? { attachments: normalizedAttachments } : {}),
    ...(poll ? { poll } : {}),
    ...(normalizedSourceRefs.length > 0 ? { sourceRefs: normalizedSourceRefs } : {}),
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
    (candidate) => candidate.sourceChannelId === workspace.channel.id && candidate.origin !== 'retrospective',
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
      canEditProjectDashboard: canRoleEditProjectDashboard({
        kind: assignment.kind,
        role: assignment.role,
        isAdmin,
      }),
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
