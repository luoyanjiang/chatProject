import type {
  CognitiveOsBackendCommandApi,
  CognitiveOsBackendResourceApi,
} from '../domain/backendApi';
import type { CognitiveOsSnapshot } from '../domain/mockApi';
import { getChannelNavigationLabel } from '../domain/channelNavigation';
import { buildChannelMessageSingleSelectPoll } from '../domain/channelMessages';
import { composeChannelMessage } from '../domain/selectors';
import type {
  AuditEvent,
  Channel,
  ChannelMember,
  ChannelMessage,
  ChannelMessageAttachmentInput,
  ChannelMessagePoll,
  ChannelSmartLinkKey,
  ChannelThread,
} from '../domain/types';

type StateSetter<T> = (value: T | ((current: T) => T)) => void;

interface LocalChannelCommandMessage {
  humanMessage: ChannelMessage;
  now: string;
  openSmartLink?: ChannelSmartLinkKey;
}

interface CreateChannelMessageSendActionsOptions {
  addAuditEvent: (event: AuditEvent, options?: { openPanel?: boolean }) => void;
  aiActor?: ChannelMember;
  applySnapshotToState: (snapshot: CognitiveOsSnapshot) => void;
  channelMemberRows: ChannelMember[];
  channelMessageRows: ChannelMessage[];
  channelRows: Channel[];
  commandApi?: CognitiveOsBackendCommandApi;
  humanActor?: ChannelMember;
  isBackendMode: boolean;
  resourceApi?: CognitiveOsBackendResourceApi;
  selectedChannel: Channel;
  setChannelMessageRows: StateSetter<ChannelMessage[]>;
  setChannelThreads: StateSetter<ChannelThread[]>;
  setIsAiEventPanelDismissed: (value: boolean) => void;
  setIsAiEventPanelOpen: (value: boolean) => void;
}

const PROJECT_MANAGEMENT_CHANNEL_ID = 'channel-project-management';
const PROJECT_PRIORITY_ANNOUNCEMENT_TITLE = '项目优先级发布';
const PROJECT_PRIORITY_BROADCAST_TITLE = '项目优先级接收';
const PROJECT_PRIORITY_SYNC_POLL_TITLE = '优先级同步确认';
const PROJECT_PRIORITY_SYNC_POLL_OPTIONS = ['已确认资源', '资源有冲突', '需要 PMO 协调'];
const PROJECT_TRACKING_SYNC_TITLE_PREFIX = '项目跟进同步：';
const PROJECT_TRACKING_SYNC_POLL_TITLE = '项目跟进确认';
const PROJECT_TRACKING_SYNC_POLL_OPTIONS = ['进展已确认', '风险需更新', '需要 PMO 协调'];
const PROJECT_EFFECT_RECAP_TITLE_PREFIX = '项目效果回收：';
const PROJECT_EFFECT_RECAP_FOLLOW_UP_TITLE_PREFIX = '项目效果回收追问：';
const PROJECT_EFFECT_RECAP_SYNC_POLL_TITLE = '效果回收确认';
const PROJECT_EFFECT_RECAP_SYNC_POLL_OPTIONS = ['效果已确认', '数据需补充', '需要复盘讨论'];
const PROJECT_PMO_COORDINATION_TITLE_PREFIX = 'PMO 协调：';
const PROJECT_PMO_COORDINATION_BROADCAST_TITLE = 'PMO 协调同步';
const PROJECT_PMO_COORDINATION_SYNC_POLL_TITLE = 'PMO 协调确认';
const PROJECT_PMO_COORDINATION_SYNC_POLL_OPTIONS = ['接受调整', '还需协调', '风险升级'];
const PROJECT_INITIATION_DECISION_TITLE_PREFIX = '委员会结论：';
const PROJECT_INITIATION_DECISION_BROADCAST_TITLE = '立项评审结论同步';
const PROJECT_INITIATION_DECISION_CONFIRMATION_POLL_TITLE = '立项结论确认';
const PROJECT_INITIATION_DECISION_CONFIRMATION_POLL_OPTIONS = ['已收到结论', '需要解释', '已开始后续动作'];
const PROJECT_ONTOCORE_RETURN_REQUEST_TITLE_PREFIX = 'OntoCore 知识回流请求：';
const PROJECT_ONTOCORE_RETURN_BROADCAST_TITLE = '知识回流同步';
const PROJECT_ONTOCORE_RETURN_SYNC_POLL_TITLE = '知识回流确认';
const PROJECT_ONTOCORE_RETURN_SYNC_POLL_OPTIONS = ['确认准确', '补充证据', '有异议'];
const PROJECT_KNOWLEDGE_PROPOSAL_TITLE_PREFIX = '项目知识提案：';
const PROJECT_KNOWLEDGE_PROPOSAL_BROADCAST_TITLE = '知识提案同步';
const PROJECT_KNOWLEDGE_PROPOSAL_FOLLOW_UP_TITLE_PREFIX = '知识提案追问：';
const PROJECT_KNOWLEDGE_PROPOSAL_FOLLOW_UP_BROADCAST_TITLE = '知识提案追问同步';
const PROJECT_KNOWLEDGE_PROPOSAL_SYNC_POLL_TITLE = '知识提案确认';
const PROJECT_KNOWLEDGE_PROPOSAL_SYNC_POLL_OPTIONS = ['确认可回流', '补充证据', '有异议'];
const PROJECT_KNOWLEDGE_RETURN_FOLLOW_UP_TITLE_PREFIX = '知识回流追问：';
const PROJECT_KNOWLEDGE_RETURN_FOLLOW_UP_BROADCAST_TITLE = '知识回流追问同步';
const PROJECT_LEARNING_ARCHIVE_TITLE_PREFIX = '项目学习归档：';
const PROJECT_LEARNING_ARCHIVE_BROADCAST_TITLE = '学习归档同步';
const PROJECT_LEARNING_ARCHIVE_FOLLOW_UP_TITLE_PREFIX = '学习归档追问：';
const PROJECT_LEARNING_ARCHIVE_FOLLOW_UP_BROADCAST_TITLE = '学习归档追问同步';
const PROJECT_LEARNING_ARCHIVE_SYNC_POLL_TITLE = '学习归档确认';
const PROJECT_LEARNING_ARCHIVE_SYNC_POLL_OPTIONS = ['已归档', '需要补充', '不适用'];

function stripChannelMessageMarkupToText(content: string) {
  return content
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(?:p|div|li|h[1-6])>/gi, '\n')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>');
}

function getPriorityAnnouncementLines(content: string) {
  return stripChannelMessageMarkupToText(content)
    .split('\n')
    .map((line) => line.replace(/\s+/g, ' ').trim())
    .filter(Boolean);
}

function getSectionLines(lines: string[], sectionTitle: string, nextSectionTitle: string, maxLines: number) {
  const sectionIndex = lines.findIndex((line) => line === sectionTitle);
  if (sectionIndex < 0) {
    return [];
  }

  const nextSectionIndex = lines.findIndex((line, index) => index > sectionIndex && line === nextSectionTitle);
  const sectionLines = lines.slice(sectionIndex + 1, nextSectionIndex > sectionIndex ? nextSectionIndex : undefined);
  return sectionLines.slice(0, maxLines);
}

function buildProjectPriorityBroadcastContent(targetChannel: Channel, announcementContent: string) {
  const lines = getPriorityAnnouncementLines(announcementContent);
  const modelLine = lines.find((line) => line.startsWith('评估模型：'));
  const targetProjectLine = lines.find((line) => line.includes(`${targetChannel.name} ·`));
  const sGradeLines = getSectionLines(lines, 'S级项目', '本轮优先保障', 3);
  const targetChannelLabel = getChannelNavigationLabel(targetChannel);

  return [
    `${PROJECT_PRIORITY_BROADCAST_TITLE}：${targetChannelLabel}`,
    '',
    '来自项目管理频道的最新排序已发布，请本频道 Owner 结合 BRD、需求 List 和里程碑更新执行承诺。',
    modelLine,
    targetProjectLine ? `本频道项目：${targetProjectLine}` : '本频道项目：请 Owner 检查本轮排序是否影响资源承诺。',
    '',
    'S级项目',
    ...(sGradeLines.length > 0 ? sGradeLines : ['详见项目管理频道完整排序。']),
    '',
    '下一步：如本频道项目进入 S级或资源优先保障范围，请在讨论区确认本周资源、风险和需求拆解负责人。',
  ]
    .filter((line): line is string => typeof line === 'string')
    .join('\n');
}

function buildDomainPriorityBroadcastContent(
  targetChannel: Channel,
  relatedProjectChannels: Channel[],
  announcementContent: string,
) {
  const lines = getPriorityAnnouncementLines(announcementContent);
  const modelLine = lines.find((line) => line.startsWith('评估模型：'));
  const sGradeLines = getSectionLines(lines, 'S级项目', '本轮优先保障', 3);
  const relatedProjectLines = relatedProjectChannels
    .map((projectChannel) => lines.find((line) => line.includes(`${projectChannel.name} ·`)))
    .filter((line): line is string => Boolean(line))
    .slice(0, 5);
  const targetChannelLabel = getChannelNavigationLabel(targetChannel);

  return [
    `${PROJECT_PRIORITY_BROADCAST_TITLE}：${targetChannelLabel}`,
    '',
    '来自项目管理频道的最新排序已发布，请本领域结合业务目标、资源承诺和项目频道讨论调整本周推进重点。',
    modelLine,
    '',
    '领域相关项目',
    ...(relatedProjectLines.length > 0 ? relatedProjectLines : ['本领域暂无本轮排序明细，请查看项目管理频道完整排序。']),
    '',
    'S级项目',
    ...(sGradeLines.length > 0 ? sGradeLines : ['详见项目管理频道完整排序。']),
    '',
    '下一步：领域负责人可在本频道收敛资源冲突、风险口径和跨项目依赖，具体 BRD 与需求拆解仍回到项目频道维护。',
  ]
    .filter((line): line is string => typeof line === 'string')
    .join('\n');
}

function getProjectPmoCoordinationTargetTitle(content: string) {
  const firstLine = getPriorityAnnouncementLines(content)[0] ?? '';

  if (!firstLine.startsWith(PROJECT_PMO_COORDINATION_TITLE_PREFIX)) {
    return undefined;
  }

  return firstLine.slice(PROJECT_PMO_COORDINATION_TITLE_PREFIX.length).trim() || undefined;
}

function getProjectTrackingSyncTargetTitle(content: string) {
  const firstLine = getPriorityAnnouncementLines(content)[0] ?? '';

  if (!firstLine.startsWith(PROJECT_TRACKING_SYNC_TITLE_PREFIX)) {
    return undefined;
  }

  return firstLine.slice(PROJECT_TRACKING_SYNC_TITLE_PREFIX.length).trim() || undefined;
}

function getProjectEffectRecapTargetTitle(content: string) {
  const firstLine = getPriorityAnnouncementLines(content)[0] ?? '';

  if (firstLine.startsWith(PROJECT_EFFECT_RECAP_FOLLOW_UP_TITLE_PREFIX)) {
    return firstLine.slice(PROJECT_EFFECT_RECAP_FOLLOW_UP_TITLE_PREFIX.length).trim() || undefined;
  }

  if (firstLine.startsWith(PROJECT_EFFECT_RECAP_TITLE_PREFIX)) {
    return firstLine.slice(PROJECT_EFFECT_RECAP_TITLE_PREFIX.length).trim() || undefined;
  }

  return undefined;
}

function getProjectOntoCoreReturnRequestTargetTitle(content: string) {
  const firstLine = getPriorityAnnouncementLines(content)[0] ?? '';

  if (!firstLine.startsWith(PROJECT_ONTOCORE_RETURN_REQUEST_TITLE_PREFIX)) {
    return undefined;
  }

  return firstLine.slice(PROJECT_ONTOCORE_RETURN_REQUEST_TITLE_PREFIX.length).trim() || undefined;
}

function getProjectKnowledgeProposalTargetTitle(content: string) {
  const firstLine = getPriorityAnnouncementLines(content)[0] ?? '';

  if (!firstLine.startsWith(PROJECT_KNOWLEDGE_PROPOSAL_TITLE_PREFIX)) {
    return undefined;
  }

  return firstLine.slice(PROJECT_KNOWLEDGE_PROPOSAL_TITLE_PREFIX.length).trim() || undefined;
}

function getProjectKnowledgeProposalFollowUpTargetTitle(content: string) {
  const firstLine = getPriorityAnnouncementLines(content)[0] ?? '';

  if (!firstLine.startsWith(PROJECT_KNOWLEDGE_PROPOSAL_FOLLOW_UP_TITLE_PREFIX)) {
    return undefined;
  }

  return firstLine.slice(PROJECT_KNOWLEDGE_PROPOSAL_FOLLOW_UP_TITLE_PREFIX.length).trim() || undefined;
}

function getProjectKnowledgeReturnFollowUpTargetTitle(content: string) {
  const firstLine = getPriorityAnnouncementLines(content)[0] ?? '';

  if (!firstLine.startsWith(PROJECT_KNOWLEDGE_RETURN_FOLLOW_UP_TITLE_PREFIX)) {
    return undefined;
  }

  return firstLine.slice(PROJECT_KNOWLEDGE_RETURN_FOLLOW_UP_TITLE_PREFIX.length).trim() || undefined;
}

function getProjectLearningArchiveTargetTitle(content: string) {
  const firstLine = getPriorityAnnouncementLines(content)[0] ?? '';

  if (!firstLine.startsWith(PROJECT_LEARNING_ARCHIVE_TITLE_PREFIX)) {
    return undefined;
  }

  return firstLine.slice(PROJECT_LEARNING_ARCHIVE_TITLE_PREFIX.length).trim() || undefined;
}

function getProjectLearningArchiveFollowUpTargetTitle(content: string) {
  const firstLine = getPriorityAnnouncementLines(content)[0] ?? '';

  if (!firstLine.startsWith(PROJECT_LEARNING_ARCHIVE_FOLLOW_UP_TITLE_PREFIX)) {
    return undefined;
  }

  return firstLine.slice(PROJECT_LEARNING_ARCHIVE_FOLLOW_UP_TITLE_PREFIX.length).trim() || undefined;
}

function getProjectInitiationDecisionTargetChannelId(sourceRefs?: string[]) {
  const channelRef = sourceRefs?.find((sourceRef) => sourceRef.startsWith('project-initiation-channel:'));

  return channelRef?.slice('project-initiation-channel:'.length);
}

function buildProjectInitiationDecisionBroadcastContent(targetChannel: Channel, decisionContent: string) {
  const lines = getPriorityAnnouncementLines(decisionContent);
  const decisionLine = lines.find((line) => line.startsWith(PROJECT_INITIATION_DECISION_TITLE_PREFIX));
  const voteSummaryLine = lines.find((line) => line.startsWith('投票摘要：'));
  const nextStepLine = lines.find((line) => line.startsWith('后续动作：'));

  return [
    `${PROJECT_INITIATION_DECISION_BROADCAST_TITLE}：${targetChannel.name}`,
    '',
    '来自项目管理频道的立项评审结论，请项目 Owner 根据结论更新 BRD、需求拆解和里程碑。',
    decisionLine,
    voteSummaryLine,
    nextStepLine,
    '',
    '本频道动作',
    '- 通过：同步进入项目优先级排序、需求 List 和项目跟进。',
    '- 退回：Owner 修改 Canvas BRD 后再次申请立项。',
  ]
    .filter((line): line is string => typeof line === 'string')
    .join('\n');
}

function createProjectInitiationDecisionBroadcastMessages({
  channelMemberRows,
  channelRows,
  currentMessageRows,
  decisionContent,
  decisionMessage,
  humanActor,
  now,
  selectedChannel,
  sourceRefs,
}: {
  channelMemberRows: ChannelMember[];
  channelRows: Channel[];
  currentMessageRows: ChannelMessage[];
  decisionContent: string;
  decisionMessage?: ChannelMessage;
  humanActor: ChannelMember;
  now: string;
  selectedChannel: Channel;
  sourceRefs?: string[];
}) {
  if (
    selectedChannel.id !== PROJECT_MANAGEMENT_CHANNEL_ID ||
    !getPriorityAnnouncementLines(decisionContent)[0]?.startsWith(PROJECT_INITIATION_DECISION_TITLE_PREFIX)
  ) {
    return [];
  }

  const targetChannelId = getProjectInitiationDecisionTargetChannelId(sourceRefs);
  if (!targetChannelId) {
    return [];
  }

  const targetChannel = channelRows.find(
    (channel) =>
      channel.id === targetChannelId &&
      channel.type === '项目型' &&
      channel.templateKind === 'project_handoff' &&
      channel.status !== 'Archived',
  );
  if (!targetChannel) {
    return [];
  }

  const currentMessageCount = currentMessageRows.filter((message) => message.channelId === targetChannel.id).length;

  return composeChannelMessage({
    channel: targetChannel,
    channelMembers: channelMemberRows,
    content: buildProjectInitiationDecisionBroadcastContent(targetChannel, decisionContent),
    currentMessageCount,
    humanActor,
    now,
    poll: buildChannelMessageSingleSelectPoll({
      id: `poll-project-initiation-decision-${targetChannel.id}-${currentMessageCount + 1}`,
      options: PROJECT_INITIATION_DECISION_CONFIRMATION_POLL_OPTIONS,
      title: PROJECT_INITIATION_DECISION_CONFIRMATION_POLL_TITLE,
    }),
    sourceRefs: Array.from(
      new Set([
        ...(sourceRefs ?? []),
        `channel:${selectedChannel.id}`,
        ...(decisionMessage ? [`message:${decisionMessage.id}`] : []),
        `project-initiation-decision-broadcast:${targetChannel.id}`,
      ]),
    ),
  }).messages;
}

function buildProjectOntoCoreReturnBroadcastContent(targetChannel: Channel, returnRequestContent: string) {
  const lines = getPriorityAnnouncementLines(returnRequestContent);
  const candidateLines = getSectionLines(lines, '候选知识', '来源知识提案', 3);
  const calibrationLines = getSectionLines(lines, '模型校准建议', '治理说明', 2);

  return [
    `${PROJECT_ONTOCORE_RETURN_BROADCAST_TITLE}：${targetChannel.name}`,
    '',
    '来自项目管理频道的 OntoCore 知识回流请求。请项目 Owner 和项目成员确认本项目沉淀的假设、证据和模型校准建议是否准确。',
    '',
    '候选知识',
    ...(candidateLines.length > 0 ? candidateLines : ['详见项目管理频道的完整回流请求。']),
    '',
    '模型校准建议',
    ...(calibrationLines.length > 0 ? calibrationLines : ['等待项目管理委员会补齐模型校准口径。']),
    '',
    '本频道动作',
    '- Owner 确认候选知识是否反映真实项目经验。',
    '- 项目成员补充遗漏证据、风险或上线效果。',
    '- 若有异议，在本频道讨论后由项目管理频道更新回流请求。',
  ].join('\n');
}

function createProjectOntoCoreReturnBroadcastMessages({
  channelMemberRows,
  channelRows,
  currentMessageRows,
  humanActor,
  now,
  returnRequestContent,
  returnRequestMessage,
  selectedChannel,
  sourceRefs,
}: {
  channelMemberRows: ChannelMember[];
  channelRows: Channel[];
  currentMessageRows: ChannelMessage[];
  humanActor: ChannelMember;
  now: string;
  returnRequestContent: string;
  returnRequestMessage?: ChannelMessage;
  selectedChannel: Channel;
  sourceRefs?: string[];
}) {
  if (selectedChannel.id !== PROJECT_MANAGEMENT_CHANNEL_ID) {
    return [];
  }

  const targetTitle = getProjectOntoCoreReturnRequestTargetTitle(returnRequestContent);
  if (!targetTitle) {
    return [];
  }

  const targetChannel = channelRows.find(
    (channel) =>
      channel.id !== selectedChannel.id &&
      channel.type === '项目型' &&
      channel.templateKind === 'project_handoff' &&
      channel.status !== 'Archived' &&
      channel.name === targetTitle,
  );
  if (!targetChannel) {
    return [];
  }

  const currentMessageCount = currentMessageRows.filter((message) => message.channelId === targetChannel.id).length;

  return composeChannelMessage({
    channel: targetChannel,
    channelMembers: channelMemberRows,
    content: buildProjectOntoCoreReturnBroadcastContent(targetChannel, returnRequestContent),
    currentMessageCount,
    humanActor,
    now,
    poll: buildChannelMessageSingleSelectPoll({
      id: `poll-project-ontocore-return-${targetChannel.id}-${currentMessageCount + 1}`,
      options: PROJECT_ONTOCORE_RETURN_SYNC_POLL_OPTIONS,
      title: PROJECT_ONTOCORE_RETURN_SYNC_POLL_TITLE,
    }),
    sourceRefs: Array.from(
      new Set([
        ...(sourceRefs ?? []),
        `channel:${selectedChannel.id}`,
        ...(returnRequestMessage ? [`message:${returnRequestMessage.id}`] : []),
        `project-ontocore-return-broadcast:${targetChannel.id}`,
      ]),
    ),
  }).messages;
}

function buildProjectKnowledgeProposalBroadcastContent(targetChannel: Channel, proposalContent: string) {
  const lines = getPriorityAnnouncementLines(proposalContent);
  const suggestionLines = getSectionLines(lines, '知识回流建议', '复盘依据', 3);
  const evidenceLines = getSectionLines(lines, '效果证据', '假设验证', 3);
  const hypothesisLines = getSectionLines(lines, '假设验证', '模型校准建议', 3);
  const calibrationLines = getSectionLines(lines, '模型校准建议', '下一步', 3);

  return [
    `${PROJECT_KNOWLEDGE_PROPOSAL_BROADCAST_TITLE}：${targetChannel.name}`,
    '',
    '来自项目管理频道的项目知识提案。请项目 Owner 和成员确认这份经验、证据和模型校准建议是否真实可回流。',
    '',
    '知识回流建议',
    ...(suggestionLines.length > 0 ? suggestionLines : ['详见项目管理频道的完整知识提案。']),
    '',
    '效果证据',
    ...(evidenceLines.length > 0 ? evidenceLines : ['等待项目频道补充实际效果、数据分析或用户反馈。']),
    '',
    '假设验证',
    ...(hypothesisLines.length > 0 ? hypothesisLines : ['请 Owner 确认核心假设是否被实际结果支持。']),
    '',
    '模型校准建议',
    ...(calibrationLines.length > 0 ? calibrationLines : ['等待项目管理委员会补齐模型校准口径。']),
    '',
    '本频道动作',
    '- Owner 确认该知识是否反映真实项目经验。',
    '- 项目成员补充遗漏证据、风险或上线效果。',
    '- 若有异议，请在下方投票并在讨论区说明修正口径。',
  ].join('\n');
}

function createProjectKnowledgeProposalBroadcastMessages({
  channelMemberRows,
  channelRows,
  currentMessageRows,
  humanActor,
  now,
  proposalContent,
  proposalMessage,
  selectedChannel,
  sourceRefs,
}: {
  channelMemberRows: ChannelMember[];
  channelRows: Channel[];
  currentMessageRows: ChannelMessage[];
  humanActor: ChannelMember;
  now: string;
  proposalContent: string;
  proposalMessage?: ChannelMessage;
  selectedChannel: Channel;
  sourceRefs?: string[];
}) {
  if (selectedChannel.id !== PROJECT_MANAGEMENT_CHANNEL_ID) {
    return [];
  }

  const targetTitle = getProjectKnowledgeProposalTargetTitle(proposalContent);
  if (!targetTitle) {
    return [];
  }

  const targetChannel = channelRows.find(
    (channel) =>
      channel.id !== selectedChannel.id &&
      channel.type === '项目型' &&
      channel.templateKind === 'project_handoff' &&
      channel.status !== 'Archived' &&
      channel.name === targetTitle,
  );
  if (!targetChannel) {
    return [];
  }

  const currentMessageCount = currentMessageRows.filter((message) => message.channelId === targetChannel.id).length;

  return composeChannelMessage({
    channel: targetChannel,
    channelMembers: channelMemberRows,
    content: buildProjectKnowledgeProposalBroadcastContent(targetChannel, proposalContent),
    currentMessageCount,
    humanActor,
    now,
    poll: buildChannelMessageSingleSelectPoll({
      id: `poll-project-knowledge-proposal-${targetChannel.id}-${currentMessageCount + 1}`,
      options: PROJECT_KNOWLEDGE_PROPOSAL_SYNC_POLL_OPTIONS,
      title: PROJECT_KNOWLEDGE_PROPOSAL_SYNC_POLL_TITLE,
    }),
    sourceRefs: Array.from(
      new Set([
        ...(sourceRefs ?? []),
        `channel:${selectedChannel.id}`,
        ...(proposalMessage ? [`message:${proposalMessage.id}`] : []),
        `project-knowledge-proposal-broadcast:${targetChannel.id}`,
      ]),
    ),
  }).messages;
}

function buildProjectKnowledgeProposalFollowUpBroadcastContent(targetChannel: Channel, followUpContent: string) {
  const lines = getPriorityAnnouncementLines(followUpContent);
  const confirmationLines = getSectionLines(lines, '项目频道确认状态', '需要补充', 2);
  const evidenceLines = getSectionLines(lines, '需要补充', '知识提案', 3);
  const proposalLines = getSectionLines(lines, '知识提案', 'PMO 下一步', 3);
  const nextStepLines = getSectionLines(lines, 'PMO 下一步', '本频道动作', 2);

  return [
    `${PROJECT_KNOWLEDGE_PROPOSAL_FOLLOW_UP_BROADCAST_TITLE}：${targetChannel.name}`,
    '',
    '来自项目管理频道的知识提案追问。请项目 Owner 补充证据、修正表述或说明异议后，在本频道重新确认。',
    '',
    '上一轮确认状态',
    ...(confirmationLines.length > 0 ? confirmationLines : ['等待项目管理频道补齐确认状态。']),
    '',
    '需要补充',
    ...(evidenceLines.length > 0 ? evidenceLines : ['请补充上线效果、数据分析、用户反馈或其他可回流证据。']),
    '',
    '知识提案',
    ...(proposalLines.length > 0 ? proposalLines : ['详见项目管理频道的知识提案追问。']),
    '',
    'PMO 下一步',
    ...(nextStepLines.length > 0 ? nextStepLines : ['补齐后由项目管理频道更新知识提案，并同步项目频道重新确认。']),
    '',
    '本频道动作',
    '- Owner 补齐证据或修订知识提案表述。',
    '- 项目成员在讨论区补充遗漏的风险、上线效果和数据分析。',
    '- 补齐后重新投票确认，PMO 再生成 OntoCore 回流请求。',
  ].join('\n');
}

function createProjectKnowledgeProposalFollowUpBroadcastMessages({
  channelMemberRows,
  channelRows,
  currentMessageRows,
  followUpContent,
  followUpMessage,
  humanActor,
  now,
  selectedChannel,
  sourceRefs,
}: {
  channelMemberRows: ChannelMember[];
  channelRows: Channel[];
  currentMessageRows: ChannelMessage[];
  followUpContent: string;
  followUpMessage?: ChannelMessage;
  humanActor: ChannelMember;
  now: string;
  selectedChannel: Channel;
  sourceRefs?: string[];
}) {
  if (selectedChannel.id !== PROJECT_MANAGEMENT_CHANNEL_ID) {
    return [];
  }

  const targetTitle = getProjectKnowledgeProposalFollowUpTargetTitle(followUpContent);
  if (!targetTitle) {
    return [];
  }

  const targetChannel = channelRows.find(
    (channel) =>
      channel.id !== selectedChannel.id &&
      channel.type === '项目型' &&
      channel.templateKind === 'project_handoff' &&
      channel.status !== 'Archived' &&
      channel.name === targetTitle,
  );
  if (!targetChannel) {
    return [];
  }

  const currentMessageCount = currentMessageRows.filter((message) => message.channelId === targetChannel.id).length;

  return composeChannelMessage({
    channel: targetChannel,
    channelMembers: channelMemberRows,
    content: buildProjectKnowledgeProposalFollowUpBroadcastContent(targetChannel, followUpContent),
    currentMessageCount,
    humanActor,
    now,
    poll: buildChannelMessageSingleSelectPoll({
      id: `poll-project-knowledge-proposal-follow-up-${targetChannel.id}-${currentMessageCount + 1}`,
      options: PROJECT_KNOWLEDGE_PROPOSAL_SYNC_POLL_OPTIONS,
      title: PROJECT_KNOWLEDGE_PROPOSAL_SYNC_POLL_TITLE,
    }),
    sourceRefs: Array.from(
      new Set([
        ...(sourceRefs ?? []),
        `channel:${selectedChannel.id}`,
        ...(followUpMessage ? [`message:${followUpMessage.id}`] : []),
        `project-knowledge-proposal-follow-up-broadcast:${targetChannel.id}`,
      ]),
    ),
  }).messages;
}

function buildProjectKnowledgeReturnFollowUpBroadcastContent(targetChannel: Channel, followUpContent: string) {
  const lines = getPriorityAnnouncementLines(followUpContent);
  const confirmationLines = getSectionLines(lines, '项目频道确认状态', '需要补充', 2);
  const evidenceLines = getSectionLines(lines, '需要补充', '候选知识', 3);
  const nextStepLines = getSectionLines(lines, 'PMO 下一步', '本频道动作', 2);

  return [
    `${PROJECT_KNOWLEDGE_RETURN_FOLLOW_UP_BROADCAST_TITLE}：${targetChannel.name}`,
    '',
    '来自项目管理频道的知识回流追问。请项目 Owner 补充证据、修正表述或说明异议后，在本频道重新确认。',
    '',
    '上一轮确认状态',
    ...(confirmationLines.length > 0 ? confirmationLines : ['等待项目管理频道补齐确认状态。']),
    '',
    '需要补充',
    ...(evidenceLines.length > 0 ? evidenceLines : ['请补充可被 OntoCore 审核的证据链接、上线效果或数据分析结论。']),
    '',
    'PMO 下一步',
    ...(nextStepLines.length > 0 ? nextStepLines : ['补齐后由项目管理频道更新回流请求，并同步项目频道重新确认。']),
    '',
    '本频道动作',
    '- Owner 补齐证据或修订候选知识表述。',
    '- 项目成员在讨论区补充遗漏的风险、上线效果和数据分析。',
    '- 补齐后重新投票确认，PMO 再提交 OntoCore 审核。',
  ].join('\n');
}

function createProjectKnowledgeReturnFollowUpBroadcastMessages({
  channelMemberRows,
  channelRows,
  currentMessageRows,
  followUpContent,
  followUpMessage,
  humanActor,
  now,
  selectedChannel,
  sourceRefs,
}: {
  channelMemberRows: ChannelMember[];
  channelRows: Channel[];
  currentMessageRows: ChannelMessage[];
  followUpContent: string;
  followUpMessage?: ChannelMessage;
  humanActor: ChannelMember;
  now: string;
  selectedChannel: Channel;
  sourceRefs?: string[];
}) {
  if (selectedChannel.id !== PROJECT_MANAGEMENT_CHANNEL_ID) {
    return [];
  }

  const targetTitle = getProjectKnowledgeReturnFollowUpTargetTitle(followUpContent);
  if (!targetTitle) {
    return [];
  }

  const targetChannel = channelRows.find(
    (channel) =>
      channel.id !== selectedChannel.id &&
      channel.type === '项目型' &&
      channel.templateKind === 'project_handoff' &&
      channel.status !== 'Archived' &&
      channel.name === targetTitle,
  );
  if (!targetChannel) {
    return [];
  }

  const currentMessageCount = currentMessageRows.filter((message) => message.channelId === targetChannel.id).length;

  return composeChannelMessage({
    channel: targetChannel,
    channelMembers: channelMemberRows,
    content: buildProjectKnowledgeReturnFollowUpBroadcastContent(targetChannel, followUpContent),
    currentMessageCount,
    humanActor,
    now,
    poll: buildChannelMessageSingleSelectPoll({
      id: `poll-project-knowledge-return-follow-up-${targetChannel.id}-${currentMessageCount + 1}`,
      options: PROJECT_ONTOCORE_RETURN_SYNC_POLL_OPTIONS,
      title: PROJECT_ONTOCORE_RETURN_SYNC_POLL_TITLE,
    }),
    sourceRefs: Array.from(
      new Set([
        ...(sourceRefs ?? []),
        `channel:${selectedChannel.id}`,
        ...(followUpMessage ? [`message:${followUpMessage.id}`] : []),
        `project-knowledge-return-follow-up-broadcast:${targetChannel.id}`,
      ]),
    ),
  }).messages;
}

function buildProjectLearningArchiveBroadcastContent(targetChannel: Channel, archiveContent: string) {
  const lines = getPriorityAnnouncementLines(archiveContent);
  const conclusionLines = getSectionLines(lines, '知识回流结论', '候选知识', 3);
  const candidateLines = getSectionLines(lines, '候选知识', '后续模型校准', 3);
  const calibrationLines = getSectionLines(lines, '后续模型校准', '项目频道同步', 3);

  return [
    `${PROJECT_LEARNING_ARCHIVE_BROADCAST_TITLE}：${targetChannel.name}`,
    '',
    '来自项目管理频道的项目学习归档。此条用于把已确认的项目经验沉淀回项目频道，便于后续立项、需求拆解和复盘引用。',
    '',
    '知识回流结论',
    ...(conclusionLines.length > 0 ? conclusionLines : ['候选知识已由项目频道确认准确，可进入组织学习回流。']),
    '',
    '候选知识',
    ...(candidateLines.length > 0 ? candidateLines : ['详见项目管理频道的完整学习归档。']),
    '',
    '后续模型校准',
    ...(calibrationLines.length > 0 ? calibrationLines : ['项目管理频道将根据本次经验校准下一轮优先级模型。']),
    '',
    '本频道动作',
    '- Owner 确认学习归档已进入项目频道上下文。',
    '- 项目成员可继续补充链接、上线效果或后续追踪材料。',
    '- 后续相似项目立项时，可引用此归档作为证据。',
  ].join('\n');
}

function createProjectLearningArchiveBroadcastMessages({
  archiveContent,
  archiveMessage,
  channelMemberRows,
  channelRows,
  currentMessageRows,
  humanActor,
  now,
  selectedChannel,
  sourceRefs,
}: {
  archiveContent: string;
  archiveMessage?: ChannelMessage;
  channelMemberRows: ChannelMember[];
  channelRows: Channel[];
  currentMessageRows: ChannelMessage[];
  humanActor: ChannelMember;
  now: string;
  selectedChannel: Channel;
  sourceRefs?: string[];
}) {
  if (selectedChannel.id !== PROJECT_MANAGEMENT_CHANNEL_ID) {
    return [];
  }

  const targetTitle = getProjectLearningArchiveTargetTitle(archiveContent);
  if (!targetTitle) {
    return [];
  }

  const targetChannel = channelRows.find(
    (channel) =>
      channel.id !== selectedChannel.id &&
      channel.type === '项目型' &&
      channel.templateKind === 'project_handoff' &&
      channel.status !== 'Archived' &&
      channel.name === targetTitle,
  );
  if (!targetChannel) {
    return [];
  }

  const currentMessageCount = currentMessageRows.filter((message) => message.channelId === targetChannel.id).length;

  return composeChannelMessage({
    channel: targetChannel,
    channelMembers: channelMemberRows,
    content: buildProjectLearningArchiveBroadcastContent(targetChannel, archiveContent),
    currentMessageCount,
    humanActor,
    now,
    poll: buildChannelMessageSingleSelectPoll({
      id: `poll-project-learning-archive-${targetChannel.id}-${currentMessageCount + 1}`,
      options: PROJECT_LEARNING_ARCHIVE_SYNC_POLL_OPTIONS,
      title: PROJECT_LEARNING_ARCHIVE_SYNC_POLL_TITLE,
    }),
    sourceRefs: Array.from(
      new Set([
        ...(sourceRefs ?? []),
        `channel:${selectedChannel.id}`,
        ...(archiveMessage ? [`message:${archiveMessage.id}`] : []),
        `project-learning-archive-broadcast:${targetChannel.id}`,
      ]),
    ),
  }).messages;
}

function buildProjectLearningArchiveFollowUpBroadcastContent(targetChannel: Channel, followUpContent: string) {
  const lines = getPriorityAnnouncementLines(followUpContent);
  const confirmationLines = getSectionLines(lines, '项目频道确认状态', '需要补充', 2);
  const materialLines = getSectionLines(lines, '需要补充', '学习归档', 3);
  const nextStepLines = getSectionLines(lines, 'PMO 下一步', '本频道动作', 2);

  return [
    `${PROJECT_LEARNING_ARCHIVE_FOLLOW_UP_BROADCAST_TITLE}：${targetChannel.name}`,
    '',
    '来自项目管理频道的学习归档追问。请项目 Owner 补充归档材料、适用范围或引用边界后，在本频道重新确认。',
    '',
    '上一轮确认状态',
    ...(confirmationLines.length > 0 ? confirmationLines : ['等待项目管理频道补齐确认状态。']),
    '',
    '需要补充',
    ...(materialLines.length > 0 ? materialLines : ['请补充归档材料、效果链接、适用范围和可引用限制。']),
    '',
    'PMO 下一步',
    ...(nextStepLines.length > 0 ? nextStepLines : ['补齐后由项目管理频道更新学习归档，并同步项目频道重新确认。']),
    '',
    '本频道动作',
    '- Owner 补齐学习归档材料或说明不适用边界。',
    '- 项目成员补充后续引用场景、数据链接和效果分析。',
    '- 补齐后重新投票确认，PMO 再关闭复盘学习闭环。',
  ].join('\n');
}

function createProjectLearningArchiveFollowUpBroadcastMessages({
  channelMemberRows,
  channelRows,
  currentMessageRows,
  followUpContent,
  followUpMessage,
  humanActor,
  now,
  selectedChannel,
  sourceRefs,
}: {
  channelMemberRows: ChannelMember[];
  channelRows: Channel[];
  currentMessageRows: ChannelMessage[];
  followUpContent: string;
  followUpMessage?: ChannelMessage;
  humanActor: ChannelMember;
  now: string;
  selectedChannel: Channel;
  sourceRefs?: string[];
}) {
  if (selectedChannel.id !== PROJECT_MANAGEMENT_CHANNEL_ID) {
    return [];
  }

  const targetTitle = getProjectLearningArchiveFollowUpTargetTitle(followUpContent);
  if (!targetTitle) {
    return [];
  }

  const targetChannel = channelRows.find(
    (channel) =>
      channel.id !== selectedChannel.id &&
      channel.type === '项目型' &&
      channel.templateKind === 'project_handoff' &&
      channel.status !== 'Archived' &&
      channel.name === targetTitle,
  );
  if (!targetChannel) {
    return [];
  }

  const currentMessageCount = currentMessageRows.filter((message) => message.channelId === targetChannel.id).length;

  return composeChannelMessage({
    channel: targetChannel,
    channelMembers: channelMemberRows,
    content: buildProjectLearningArchiveFollowUpBroadcastContent(targetChannel, followUpContent),
    currentMessageCount,
    humanActor,
    now,
    poll: buildChannelMessageSingleSelectPoll({
      id: `poll-project-learning-archive-follow-up-${targetChannel.id}-${currentMessageCount + 1}`,
      options: PROJECT_LEARNING_ARCHIVE_SYNC_POLL_OPTIONS,
      title: PROJECT_LEARNING_ARCHIVE_SYNC_POLL_TITLE,
    }),
    sourceRefs: Array.from(
      new Set([
        ...(sourceRefs ?? []),
        `channel:${selectedChannel.id}`,
        ...(followUpMessage ? [`message:${followUpMessage.id}`] : []),
        `project-learning-archive-follow-up-broadcast:${targetChannel.id}`,
      ]),
    ),
  }).messages;
}

function buildProjectPmoCoordinationBroadcastContent(targetChannel: Channel, coordinationContent: string) {
  const lines = getPriorityAnnouncementLines(coordinationContent);
  const statusLine = lines.find((line) => line.startsWith('回执状态：'));
  const actionLine = lines.find((line) => line.startsWith('建议动作：'));

  return [
    `${PROJECT_PMO_COORDINATION_BROADCAST_TITLE}：${targetChannel.name}`,
    '',
    '来自项目管理频道的 PMO 协调结论，请项目 Owner 在本频道确认资源、里程碑和负责人。',
    statusLine,
    actionLine,
    '',
    '本频道动作',
    '- Owner 确认本周资源承诺和冲突项。',
    '- 项目成员补充里程碑调整、需求取舍或外部系统变更。',
    '- PMO 结论确认后，将执行口径回写到项目跟进。',
  ]
    .filter((line): line is string => typeof line === 'string')
    .join('\n');
}

function createProjectPmoCoordinationBroadcastMessages({
  channelMemberRows,
  channelRows,
  coordinationContent,
  coordinationMessage,
  currentMessageRows,
  humanActor,
  now,
  selectedChannel,
  sourceRefs,
}: {
  channelMemberRows: ChannelMember[];
  channelRows: Channel[];
  coordinationContent: string;
  coordinationMessage?: ChannelMessage;
  currentMessageRows: ChannelMessage[];
  humanActor: ChannelMember;
  now: string;
  selectedChannel: Channel;
  sourceRefs?: string[];
}) {
  if (selectedChannel.id !== PROJECT_MANAGEMENT_CHANNEL_ID) {
    return [];
  }

  const targetTitle = getProjectPmoCoordinationTargetTitle(coordinationContent);
  if (!targetTitle) {
    return [];
  }

  const targetChannel = channelRows.find(
    (channel) =>
      channel.id !== selectedChannel.id &&
      channel.type === '项目型' &&
      channel.templateKind === 'project_handoff' &&
      channel.status !== 'Archived' &&
      channel.name === targetTitle,
  );
  if (!targetChannel) {
    return [];
  }

  const currentMessageCount = currentMessageRows.filter((message) => message.channelId === targetChannel.id).length;

  return composeChannelMessage({
    channel: targetChannel,
    channelMembers: channelMemberRows,
    content: buildProjectPmoCoordinationBroadcastContent(targetChannel, coordinationContent),
    currentMessageCount,
    humanActor,
    now,
    poll: buildChannelMessageSingleSelectPoll({
      id: `poll-project-pmo-coordination-${targetChannel.id}-${currentMessageCount + 1}`,
      options: PROJECT_PMO_COORDINATION_SYNC_POLL_OPTIONS,
      title: PROJECT_PMO_COORDINATION_SYNC_POLL_TITLE,
    }),
    sourceRefs: Array.from(
      new Set([
        ...(sourceRefs ?? []),
        `channel:${selectedChannel.id}`,
        ...(coordinationMessage ? [`message:${coordinationMessage.id}`] : []),
        `project-pmo-coordination:${targetChannel.id}`,
      ]),
    ),
  }).messages;
}

function createProjectPriorityBroadcastMessages({
  announcementContent,
  announcementMessage,
  channelMemberRows,
  channelRows,
  currentMessageRows,
  humanActor,
  now,
  selectedChannel,
  sourceRefs,
}: {
  announcementContent: string;
  announcementMessage?: ChannelMessage;
  channelMemberRows: ChannelMember[];
  channelRows: Channel[];
  currentMessageRows: ChannelMessage[];
  humanActor: ChannelMember;
  now: string;
  selectedChannel: Channel;
  sourceRefs?: string[];
}) {
  if (
    selectedChannel.id !== PROJECT_MANAGEMENT_CHANNEL_ID ||
    !announcementContent.includes(PROJECT_PRIORITY_ANNOUNCEMENT_TITLE)
  ) {
    return [];
  }

  const targetProjectChannels = channelRows.filter(
    (channel) =>
      channel.id !== selectedChannel.id &&
      channel.type === '项目型' &&
      channel.templateKind === 'project_handoff' &&
      channel.status !== 'Archived',
  );
  const targetParentChannels = channelRows.filter(
    (channel) =>
      channel.id !== selectedChannel.id &&
      channel.status !== 'Archived' &&
      targetProjectChannels.some((projectChannel) => projectChannel.sectionIds?.includes(channel.id)),
  );

  const generatedMessages: ChannelMessage[] = [];
  for (const targetChannel of targetProjectChannels) {
    const currentMessageCount =
      currentMessageRows.filter((message) => message.channelId === targetChannel.id).length +
      generatedMessages.filter((message) => message.channelId === targetChannel.id).length;
    const result = composeChannelMessage({
      channel: targetChannel,
      channelMembers: channelMemberRows,
      content: buildProjectPriorityBroadcastContent(targetChannel, announcementContent),
      currentMessageCount,
      humanActor,
      now,
      poll: buildChannelMessageSingleSelectPoll({
        id: `poll-project-priority-sync-${targetChannel.id}-${currentMessageCount + 1}`,
        options: PROJECT_PRIORITY_SYNC_POLL_OPTIONS,
        title: PROJECT_PRIORITY_SYNC_POLL_TITLE,
      }),
      sourceRefs: Array.from(
        new Set([
          ...(sourceRefs ?? []),
          `channel:${selectedChannel.id}`,
          ...(announcementMessage ? [`message:${announcementMessage.id}`] : []),
          `project-priority-broadcast:${targetChannel.id}`,
        ]),
      ),
    });
    generatedMessages.push(...result.messages);
  }

  for (const targetChannel of targetParentChannels) {
    const relatedProjectChannels = targetProjectChannels.filter((projectChannel) =>
      projectChannel.sectionIds?.includes(targetChannel.id),
    );
    const result = composeChannelMessage({
      channel: targetChannel,
      channelMembers: channelMemberRows,
      content: buildDomainPriorityBroadcastContent(targetChannel, relatedProjectChannels, announcementContent),
      currentMessageCount:
        currentMessageRows.filter((message) => message.channelId === targetChannel.id).length +
        generatedMessages.filter((message) => message.channelId === targetChannel.id).length,
      humanActor,
      now,
      sourceRefs: Array.from(
        new Set([
          ...(sourceRefs ?? []),
          `channel:${selectedChannel.id}`,
          ...(announcementMessage ? [`message:${announcementMessage.id}`] : []),
          `project-priority-broadcast:${targetChannel.id}`,
          ...relatedProjectChannels.map((projectChannel) => `project-priority-parent:${projectChannel.id}`),
        ]),
      ),
    });
    generatedMessages.push(...result.messages);
  }

  return generatedMessages;
}

function buildProjectTrackingSyncBroadcastContent(targetChannel: Channel, trackingContent: string) {
  const lines = getPriorityAnnouncementLines(trackingContent);
  const executionLines = getSectionLines(lines, '执行来源', '需求完成', 4);
  const requirementLines = getSectionLines(lines, '需求完成', '上线内容', 2);
  const launchLines = getSectionLines(lines, '上线内容', 'PRD / 沟通问题', 2);
  const riskLines = getSectionLines(lines, '风险评估', '效果回收', 3);
  const effectLines = getSectionLines(lines, '效果回收', '立项评审来源', 2);

  return [
    `${PROJECT_TRACKING_SYNC_TITLE_PREFIX}${targetChannel.name}`,
    '',
    '来自项目管理频道的项目跟进同步。请项目 Owner 对需求完成、风险、里程碑和效果回收状态确认。',
    '',
    '需求完成',
    ...(requirementLines.length > 0 ? requirementLines : ['等待项目管理频道补齐需求完成口径。']),
    '',
    '风险评估',
    ...(riskLines.length > 0 ? riskLines : ['暂无新的风险摘要，请 Owner 在项目频道补充。']),
    '',
    '上线内容',
    ...(launchLines.length > 0 ? launchLines : ['暂无上线内容摘要。']),
    '',
    '效果回收',
    ...(effectLines.length > 0 ? effectLines : ['等待项目 Owner 补充效果数据或分析链接。']),
    '',
    '执行来源',
    ...(executionLines.length > 0 ? executionLines : ['详见项目管理频道的跟进同步。']),
    '',
    '本频道动作',
    '- Owner 确认需求完成、风险和里程碑是否准确。',
    '- 项目成员在讨论区补充阻塞、范围变化或上线效果。',
    '- 如风险需更新或需要 PMO 协调，请在下方投票并补充说明。',
  ].join('\n');
}

function createProjectTrackingSyncBroadcastMessages({
  channelMemberRows,
  channelRows,
  currentMessageRows,
  humanActor,
  now,
  selectedChannel,
  sourceRefs,
  trackingContent,
  trackingMessage,
}: {
  channelMemberRows: ChannelMember[];
  channelRows: Channel[];
  currentMessageRows: ChannelMessage[];
  humanActor: ChannelMember;
  now: string;
  selectedChannel: Channel;
  sourceRefs?: string[];
  trackingContent: string;
  trackingMessage?: ChannelMessage;
}) {
  if (selectedChannel.id !== PROJECT_MANAGEMENT_CHANNEL_ID) {
    return [];
  }

  const targetTitle = getProjectTrackingSyncTargetTitle(trackingContent);
  if (!targetTitle) {
    return [];
  }

  const targetChannel = channelRows.find(
    (channel) =>
      channel.id !== selectedChannel.id &&
      channel.type === '项目型' &&
      channel.templateKind === 'project_handoff' &&
      channel.status !== 'Archived' &&
      channel.name === targetTitle,
  );
  if (!targetChannel) {
    return [];
  }

  const currentMessageCount = currentMessageRows.filter((message) => message.channelId === targetChannel.id).length;

  return composeChannelMessage({
    channel: targetChannel,
    channelMembers: channelMemberRows,
    content: buildProjectTrackingSyncBroadcastContent(targetChannel, trackingContent),
    currentMessageCount,
    humanActor,
    now,
    poll: buildChannelMessageSingleSelectPoll({
      id: `poll-project-tracking-sync-${targetChannel.id}-${currentMessageCount + 1}`,
      options: PROJECT_TRACKING_SYNC_POLL_OPTIONS,
      title: PROJECT_TRACKING_SYNC_POLL_TITLE,
    }),
    sourceRefs: Array.from(
      new Set([
        ...(sourceRefs ?? []),
        `channel:${selectedChannel.id}`,
        ...(trackingMessage ? [`message:${trackingMessage.id}`] : []),
        `project-tracking-sync-broadcast:${targetChannel.id}`,
      ]),
    ),
  }).messages;
}

function buildProjectEffectRecapBroadcastContent(targetChannel: Channel, effectRecapContent: string) {
  const lines = getPriorityAnnouncementLines(effectRecapContent);
  const effectLines = getSectionLines(lines, '效果内容', '对比目标', 4);
  const targetLines = getSectionLines(lines, '对比目标', '复盘建议', 3);
  const nextStepLines = getSectionLines(lines, '复盘建议', '本频道动作', 3);

  return [
    `${PROJECT_EFFECT_RECAP_TITLE_PREFIX}${targetChannel.name}`,
    '',
    '来自项目管理频道的项目效果回收，请项目 Owner 和成员确认上线效果、分析链接和后续复盘口径。',
    '',
    '效果内容',
    ...(effectLines.length > 0 ? effectLines : ['等待项目管理频道补齐效果数据或分析链接。']),
    '',
    '对比目标',
    ...(targetLines.length > 0 ? targetLines : ['详见项目管理频道的效果回收同步。']),
    '',
    '复盘建议',
    ...(nextStepLines.length > 0 ? nextStepLines : ['请在项目频道补充真实上线效果，再由 PMO 纳入复盘管理。']),
    '',
    '本频道动作',
    '- Owner 确认效果口径和分析链接是否准确。',
    '- 项目成员补充遗漏的数据证据、用户反馈或风险影响。',
    '- 如数据不足或口径有争议，请在下方投票并进入复盘讨论。',
  ].join('\n');
}

function buildProjectEffectRecapFollowUpBroadcastContent(targetChannel: Channel, followUpContent: string) {
  const lines = getPriorityAnnouncementLines(followUpContent);
  const confirmationLines = getSectionLines(lines, '项目频道确认状态', '需要补充', 3);
  const evidenceLines = getSectionLines(lines, '效果证据', 'PMO 下一步', 4);
  const requestedLines = getSectionLines(lines, '需要补充', '效果证据', 4);
  const nextStepLines = getSectionLines(lines, 'PMO 下一步', '本频道动作', 2);

  return [
    `${PROJECT_EFFECT_RECAP_FOLLOW_UP_TITLE_PREFIX}${targetChannel.name}`,
    '',
    '来自项目管理频道的效果回收追问。请项目 Owner 和成员补齐证据或收敛复盘讨论口径后重新确认。',
    '',
    '项目频道确认状态',
    ...(confirmationLines.length > 0 ? confirmationLines : ['等待项目管理频道补齐确认状态。']),
    '',
    '需要补充',
    ...(requestedLines.length > 0 ? requestedLines : ['请补充数据证据、分析链接、用户反馈或上线范围说明。']),
    '',
    '效果证据',
    ...(evidenceLines.length > 0 ? evidenceLines : ['详见项目管理频道的效果回收记录。']),
    '',
    'PMO 下一步',
    ...(nextStepLines.length > 0
      ? nextStepLines
      : ['补齐证据并重新确认后，PMO 再生成项目频道复盘文档和知识提案。']),
    '',
    '本频道动作',
    '- Owner 补充数据证据、分析链接和样本口径。',
    '- 项目成员确认是否仍需复盘讨论。',
    '- 补齐后在下方重新投票确认，PMO 再定稿复盘。',
  ].join('\n');
}

function createProjectEffectRecapBroadcastMessages({
  channelMemberRows,
  channelRows,
  currentMessageRows,
  effectRecapContent,
  effectRecapMessage,
  humanActor,
  now,
  selectedChannel,
  sourceRefs,
}: {
  channelMemberRows: ChannelMember[];
  channelRows: Channel[];
  currentMessageRows: ChannelMessage[];
  effectRecapContent: string;
  effectRecapMessage?: ChannelMessage;
  humanActor: ChannelMember;
  now: string;
  selectedChannel: Channel;
  sourceRefs?: string[];
}) {
  if (selectedChannel.id !== PROJECT_MANAGEMENT_CHANNEL_ID) {
    return [];
  }

  const targetTitle = getProjectEffectRecapTargetTitle(effectRecapContent);
  if (!targetTitle) {
    return [];
  }

  const targetChannel = channelRows.find(
    (channel) =>
      channel.id !== selectedChannel.id &&
      channel.type === '项目型' &&
      channel.templateKind === 'project_handoff' &&
      channel.status !== 'Archived' &&
      channel.name === targetTitle,
  );
  if (!targetChannel) {
    return [];
  }

  const currentMessageCount = currentMessageRows.filter((message) => message.channelId === targetChannel.id).length;
  const isFollowUp = getPriorityAnnouncementLines(effectRecapContent)[0]?.startsWith(
    PROJECT_EFFECT_RECAP_FOLLOW_UP_TITLE_PREFIX,
  );

  return composeChannelMessage({
    channel: targetChannel,
    channelMembers: channelMemberRows,
    content: isFollowUp
      ? buildProjectEffectRecapFollowUpBroadcastContent(targetChannel, effectRecapContent)
      : buildProjectEffectRecapBroadcastContent(targetChannel, effectRecapContent),
    currentMessageCount,
    humanActor,
    now,
    poll: buildChannelMessageSingleSelectPoll({
      id: `poll-project-effect-recap-${targetChannel.id}-${currentMessageCount + 1}`,
      options: PROJECT_EFFECT_RECAP_SYNC_POLL_OPTIONS,
      title: PROJECT_EFFECT_RECAP_SYNC_POLL_TITLE,
    }),
    sourceRefs: Array.from(
      new Set([
        ...(sourceRefs ?? []),
        `channel:${selectedChannel.id}`,
        ...(effectRecapMessage ? [`message:${effectRecapMessage.id}`] : []),
        `project-effect-recap-broadcast:${targetChannel.id}`,
      ]),
    ),
  }).messages;
}

export function createChannelMessageSendActions({
  addAuditEvent,
  aiActor,
  applySnapshotToState,
  channelMemberRows,
  channelMessageRows,
  channelRows,
  commandApi,
  humanActor,
  isBackendMode,
  resourceApi,
  selectedChannel,
  setChannelMessageRows,
  setChannelThreads,
  setIsAiEventPanelDismissed,
  setIsAiEventPanelOpen,
}: CreateChannelMessageSendActionsOptions) {
  const createLocalMessageComposition = (
    content: string,
    replyToMessageId?: string,
    sharedPost?: ChannelMessage['sharedPost'],
    attachments?: ChannelMessageAttachmentInput[],
    sourceRefs?: string[],
    poll?: ChannelMessagePoll,
  ) => {
    const trimmedContent = content.trim();
    if (!trimmedContent || !humanActor) {
      return undefined;
    }

    const replyToMessage = replyToMessageId
      ? channelMessageRows.find(
          (message) => message.id === replyToMessageId && message.channelId === selectedChannel.id,
        )
      : undefined;
    const now = new Date().toISOString();
    const result = composeChannelMessage({
      channel: selectedChannel,
      channelMembers: channelMemberRows,
      content: trimmedContent,
      currentMessageCount: channelMessageRows.filter((message) => message.channelId === selectedChannel.id).length,
      humanActor,
      attachments,
      aiActor,
      now,
      replyToMessage,
      sharedPost,
      sourceRefs,
      poll,
    });

    return {
      now,
      replyToMessage,
      result,
    };
  };

  const updateReplyThreadForLocalMessage = (
    replyToMessage: ChannelMessage | undefined,
    messages: ChannelMessage[],
    now: string,
  ) => {
    if (!replyToMessage || !humanActor) {
      return;
    }

    const humanReplyCount = messages.filter(
      (message) => message.authorKind === 'human' && message.replyToMessageId === replyToMessage.id,
    ).length;
    if (humanReplyCount <= 0) {
      return;
    }

    setChannelThreads((current) =>
      current.map((thread) => {
        if (thread.rootMessageId !== replyToMessage.id) {
          return thread;
        }

        const unreadTargets = [...thread.followerIds, replyToMessage.authorId].filter(
          (memberId) => memberId !== humanActor.id,
        );

        return {
          ...thread,
          participantIds: Array.from(new Set([...thread.participantIds, humanActor.id])),
          followerIds: Array.from(new Set([...thread.followerIds, humanActor.id])),
          replyCount: thread.replyCount + humanReplyCount,
          unreadByUserIds: Array.from(new Set([...thread.unreadByUserIds, ...unreadTargets])),
          updatedAt: now,
        };
      }),
    );
  };

  const handleChannelMessageSend = (
    content: string,
    replyToMessageId?: string,
    sharedPost?: ChannelMessage['sharedPost'],
    attachments?: ChannelMessageAttachmentInput[],
    sourceRefs?: string[],
    poll?: ChannelMessagePoll,
  ) => {
    const trimmedContent = content.trim();
    if (!trimmedContent || !humanActor) {
      return undefined;
    }

    const replyToMessage = replyToMessageId
      ? channelMessageRows.find(
          (message) => message.id === replyToMessageId && message.channelId === selectedChannel.id,
        )
      : undefined;

    if (resourceApi && isBackendMode) {
      const shouldTriggerAiIntervention = /@ai|@AI/.test(trimmedContent) && Boolean(aiActor && commandApi);

      void resourceApi
        .createChannelMessage(selectedChannel.id, {
          actorId: humanActor.id,
          content: trimmedContent,
          attachments,
          replyToMessageId: replyToMessage?.id,
          sharedPost,
          sourceRefs,
        })
        .then((response) => {
          setChannelMessageRows((current) =>
            current.some((message) => message.id === response.message.id)
              ? current
              : [...current, response.message],
          );
          addAuditEvent(response.auditEvent);

          if (shouldTriggerAiIntervention && aiActor && commandApi) {
            return commandApi
              .runAgentRuntimeTask({
                actor: aiActor.name,
                channelId: selectedChannel.id,
                kind: 'discussion_intervention',
              })
              .then((agentResponse) => {
                applySnapshotToState(agentResponse.snapshot);
                setIsAiEventPanelOpen(true);
                setIsAiEventPanelDismissed(false);
              });
          }

          return undefined;
        })
        .catch(() => undefined);

      return shouldTriggerAiIntervention ? 'summary' : undefined;
    }

    const composition = createLocalMessageComposition(content, replyToMessageId, sharedPost, attachments, sourceRefs, poll);
    if (!composition) {
      return undefined;
    }

    setChannelMessageRows((current) => {
      const nextMessages = [...current, ...composition.result.messages];
      const priorityBroadcastMessages = createProjectPriorityBroadcastMessages({
        announcementContent: trimmedContent,
        announcementMessage: composition.result.messages.find((message) => message.authorKind === 'human'),
        channelMemberRows,
        channelRows,
        currentMessageRows: nextMessages,
        humanActor,
        now: composition.now,
        selectedChannel,
        sourceRefs,
      });
      const trackingSyncBroadcastMessages = createProjectTrackingSyncBroadcastMessages({
        channelMemberRows,
        channelRows,
        currentMessageRows: [...nextMessages, ...priorityBroadcastMessages],
        humanActor,
        now: composition.now,
        selectedChannel,
        sourceRefs,
        trackingContent: trimmedContent,
        trackingMessage: composition.result.messages.find((message) => message.authorKind === 'human'),
      });
      const effectRecapBroadcastMessages = createProjectEffectRecapBroadcastMessages({
        channelMemberRows,
        channelRows,
        currentMessageRows: [...nextMessages, ...priorityBroadcastMessages, ...trackingSyncBroadcastMessages],
        effectRecapContent: trimmedContent,
        effectRecapMessage: composition.result.messages.find((message) => message.authorKind === 'human'),
        humanActor,
        now: composition.now,
        selectedChannel,
        sourceRefs,
      });
      const knowledgeProposalBroadcastMessages = createProjectKnowledgeProposalBroadcastMessages({
        channelMemberRows,
        channelRows,
        currentMessageRows: [
          ...nextMessages,
          ...priorityBroadcastMessages,
          ...trackingSyncBroadcastMessages,
          ...effectRecapBroadcastMessages,
        ],
        humanActor,
        now: composition.now,
        proposalContent: trimmedContent,
        proposalMessage: composition.result.messages.find((message) => message.authorKind === 'human'),
        selectedChannel,
        sourceRefs,
      });
      const knowledgeProposalFollowUpBroadcastMessages = createProjectKnowledgeProposalFollowUpBroadcastMessages({
        channelMemberRows,
        channelRows,
        currentMessageRows: [
          ...nextMessages,
          ...priorityBroadcastMessages,
          ...trackingSyncBroadcastMessages,
          ...effectRecapBroadcastMessages,
          ...knowledgeProposalBroadcastMessages,
        ],
        followUpContent: trimmedContent,
        followUpMessage: composition.result.messages.find((message) => message.authorKind === 'human'),
        humanActor,
        now: composition.now,
        selectedChannel,
        sourceRefs,
      });
      const pmoCoordinationBroadcastMessages = createProjectPmoCoordinationBroadcastMessages({
        channelMemberRows,
        channelRows,
        coordinationContent: trimmedContent,
        coordinationMessage: composition.result.messages.find((message) => message.authorKind === 'human'),
        currentMessageRows: [
          ...nextMessages,
          ...priorityBroadcastMessages,
          ...trackingSyncBroadcastMessages,
          ...effectRecapBroadcastMessages,
          ...knowledgeProposalBroadcastMessages,
          ...knowledgeProposalFollowUpBroadcastMessages,
        ],
        humanActor,
        now: composition.now,
        selectedChannel,
        sourceRefs,
      });
      const initiationDecisionBroadcastMessages = createProjectInitiationDecisionBroadcastMessages({
        channelMemberRows,
        channelRows,
        currentMessageRows: [
          ...nextMessages,
          ...priorityBroadcastMessages,
          ...trackingSyncBroadcastMessages,
          ...effectRecapBroadcastMessages,
          ...knowledgeProposalBroadcastMessages,
          ...knowledgeProposalFollowUpBroadcastMessages,
          ...pmoCoordinationBroadcastMessages,
        ],
        decisionContent: trimmedContent,
        decisionMessage: composition.result.messages.find((message) => message.authorKind === 'human'),
        humanActor,
        now: composition.now,
        selectedChannel,
        sourceRefs,
      });
      const ontoCoreReturnBroadcastMessages = createProjectOntoCoreReturnBroadcastMessages({
        channelMemberRows,
        channelRows,
        currentMessageRows: [
          ...nextMessages,
          ...priorityBroadcastMessages,
          ...trackingSyncBroadcastMessages,
          ...effectRecapBroadcastMessages,
          ...knowledgeProposalBroadcastMessages,
          ...knowledgeProposalFollowUpBroadcastMessages,
          ...pmoCoordinationBroadcastMessages,
          ...initiationDecisionBroadcastMessages,
        ],
        humanActor,
        now: composition.now,
        returnRequestContent: trimmedContent,
        returnRequestMessage: composition.result.messages.find((message) => message.authorKind === 'human'),
        selectedChannel,
        sourceRefs,
      });
      const knowledgeReturnFollowUpBroadcastMessages = createProjectKnowledgeReturnFollowUpBroadcastMessages({
        channelMemberRows,
        channelRows,
        currentMessageRows: [
          ...nextMessages,
          ...priorityBroadcastMessages,
          ...trackingSyncBroadcastMessages,
          ...effectRecapBroadcastMessages,
          ...knowledgeProposalBroadcastMessages,
          ...knowledgeProposalFollowUpBroadcastMessages,
          ...pmoCoordinationBroadcastMessages,
          ...initiationDecisionBroadcastMessages,
          ...ontoCoreReturnBroadcastMessages,
        ],
        followUpContent: trimmedContent,
        followUpMessage: composition.result.messages.find((message) => message.authorKind === 'human'),
        humanActor,
        now: composition.now,
        selectedChannel,
        sourceRefs,
      });
      const learningArchiveBroadcastMessages = createProjectLearningArchiveBroadcastMessages({
        archiveContent: trimmedContent,
        archiveMessage: composition.result.messages.find((message) => message.authorKind === 'human'),
        channelMemberRows,
        channelRows,
        currentMessageRows: [
          ...nextMessages,
          ...priorityBroadcastMessages,
          ...trackingSyncBroadcastMessages,
          ...effectRecapBroadcastMessages,
          ...knowledgeProposalBroadcastMessages,
          ...knowledgeProposalFollowUpBroadcastMessages,
          ...pmoCoordinationBroadcastMessages,
          ...initiationDecisionBroadcastMessages,
          ...ontoCoreReturnBroadcastMessages,
          ...knowledgeReturnFollowUpBroadcastMessages,
        ],
        humanActor,
        now: composition.now,
        selectedChannel,
        sourceRefs,
      });
      const learningArchiveFollowUpBroadcastMessages = createProjectLearningArchiveFollowUpBroadcastMessages({
        channelMemberRows,
        channelRows,
        currentMessageRows: [
          ...nextMessages,
          ...priorityBroadcastMessages,
          ...trackingSyncBroadcastMessages,
          ...effectRecapBroadcastMessages,
          ...knowledgeProposalBroadcastMessages,
          ...knowledgeProposalFollowUpBroadcastMessages,
          ...pmoCoordinationBroadcastMessages,
          ...initiationDecisionBroadcastMessages,
          ...ontoCoreReturnBroadcastMessages,
          ...knowledgeReturnFollowUpBroadcastMessages,
          ...learningArchiveBroadcastMessages,
        ],
        followUpContent: trimmedContent,
        followUpMessage: composition.result.messages.find((message) => message.authorKind === 'human'),
        humanActor,
        now: composition.now,
        selectedChannel,
        sourceRefs,
      });
      return [
        ...nextMessages,
        ...priorityBroadcastMessages,
        ...trackingSyncBroadcastMessages,
        ...effectRecapBroadcastMessages,
        ...knowledgeProposalBroadcastMessages,
        ...knowledgeProposalFollowUpBroadcastMessages,
        ...pmoCoordinationBroadcastMessages,
        ...initiationDecisionBroadcastMessages,
        ...ontoCoreReturnBroadcastMessages,
        ...knowledgeReturnFollowUpBroadcastMessages,
        ...learningArchiveBroadcastMessages,
        ...learningArchiveFollowUpBroadcastMessages,
      ];
    });
    updateReplyThreadForLocalMessage(composition.replyToMessage, composition.result.messages, composition.now);
    if (composition.result.auditEvent) {
      addAuditEvent(composition.result.auditEvent);
    }

    return composition.result.openSmartLink;
  };

  const createLocalChannelCommandMessage = (
    content: string,
    replyToMessageId?: string,
    sharedPost?: ChannelMessage['sharedPost'],
  ): LocalChannelCommandMessage | undefined => {
    const composition = createLocalMessageComposition(content, replyToMessageId, sharedPost);
    if (!composition) {
      return undefined;
    }

    setChannelMessageRows((current) => [...current, ...composition.result.messages]);
    if (composition.result.auditEvent) {
      addAuditEvent(composition.result.auditEvent);
    }

    return {
      humanMessage:
        composition.result.messages.find((message) => message.authorKind === 'human') ??
        composition.result.messages[0],
      now: composition.now,
      openSmartLink: composition.result.openSmartLink,
    };
  };

  return {
    createLocalChannelCommandMessage,
    handleChannelMessageSend,
  };
}
