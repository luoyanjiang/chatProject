import type { ChannelMessage } from './types';

export type ProjectEffectRecap = {
  link?: string;
  messageId: string;
  projectTitle: string;
  summary: string;
};

export type ProjectEffectRecapConfirmation = {
  actionLabel: string;
  messageId: string;
  projectTitle: string;
  statusLabel: string;
  voteCount: number;
};

export type ProjectRetrospectiveNoteRecap = {
  messageId: string;
  projectTitle: string;
  summary: string;
};

export type ProjectKnowledgeProposalRecap = {
  messageId: string;
  projectTitle: string;
  summary: string;
};

export type ProjectKnowledgeProposalConfirmation = {
  actionLabel: string;
  messageId: string;
  projectTitle: string;
  statusLabel: string;
  voteCount: number;
};

export type ProjectOntoCoreReturnRequestRecap = {
  messageId: string;
  projectTitle: string;
  summary: string;
};

export type ProjectLearningArchiveRecap = {
  messageId: string;
  projectTitle: string;
  summary: string;
};

export type ProjectLearningArchiveConfirmation = {
  actionLabel: string;
  messageId: string;
  projectTitle: string;
  statusLabel: string;
  voteCount: number;
};

export type ProjectKnowledgeReturnConfirmation = {
  actionLabel: string;
  messageId: string;
  projectTitle: string;
  statusLabel: string;
  voteCount: number;
};

export function getLeadingPollOption(message?: ChannelMessage) {
  return message?.poll
    ? [...message.poll.options]
        .filter((option) => option.voterIds.length > 0)
        .sort((left, right) => right.voterIds.length - left.voterIds.length)[0]
    : undefined;
}

export const stripProjectMessageMarkupToText = (content: string) =>
  content
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(?:p|div|li|h[1-6])>/gi, '\n')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>');

export const extractProjectMessageSection = (content: string, sectionTitle: string) => {
  const lines = stripProjectMessageMarkupToText(content).split(/\r?\n/);
  const sectionIndex = lines.findIndex((line) => line.trim() === sectionTitle);

  if (sectionIndex < 0) {
    return undefined;
  }

  const sectionLines: string[] = [];

  for (const line of lines.slice(sectionIndex + 1)) {
    const trimmedLine = line.trim();
    if (trimmedLine.startsWith('分析链接：') && sectionLines.length > 0) {
      break;
    }

    const isNextSection =
      trimmedLine.length > 0 &&
      !trimmedLine.startsWith('http') &&
      /^[^\s：:]{2,12}[：:]?$/.test(trimmedLine);

    if (isNextSection && sectionLines.length > 0) {
      break;
    }

    sectionLines.push(line);
  }

  return sectionLines.join('\n').trim() || undefined;
};

export const extractProjectEffectRecap = (message: ChannelMessage): ProjectEffectRecap | undefined => {
  const normalizedContent = stripProjectMessageMarkupToText(message.content);
  const projectTitle = normalizedContent.match(/^项目效果回收：(.+)$/m)?.[1]?.trim();

  if (!projectTitle) {
    return undefined;
  }

  const summary = extractProjectMessageSection(normalizedContent, '效果内容');

  if (!summary) {
    return undefined;
  }

  return {
    link: normalizedContent.match(/^分析链接：(.+)$/m)?.[1]?.trim(),
    messageId: message.id,
    projectTitle,
    summary,
  };
};

export const projectEffectRecapSyncPollTitle = '效果回收确认';
export const projectEffectRecapConfirmationActionByLabel: Record<string, string> = {
  数据需补充: 'PMO 暂缓复盘定稿，回到项目频道补充数据证据和分析链接。',
  效果已确认: '项目频道已确认上线效果，可继续生成复盘文档和知识提案。',
  需要复盘讨论: '项目频道请求复盘讨论，PMO 应组织 Owner、成员和相关评审人收敛口径。',
};

export const extractProjectEffectRecapConfirmation = (
  message: ChannelMessage,
): ProjectEffectRecapConfirmation | undefined => {
  if (message.poll?.title !== projectEffectRecapSyncPollTitle) {
    return undefined;
  }

  const normalizedContent = stripProjectMessageMarkupToText(message.content);
  const projectTitle = normalizedContent.match(/^项目效果回收(?:追问)?：(.+)$/m)?.[1]?.trim();

  if (!projectTitle) {
    return undefined;
  }

  const leadingOption = getLeadingPollOption(message);
  const statusLabel = leadingOption?.label ?? '待项目确认';
  const voteCount = leadingOption?.voterIds.length ?? 0;

  return {
    actionLabel:
      projectEffectRecapConfirmationActionByLabel[statusLabel] ?? '等待项目 Owner 确认效果口径和证据是否充分。',
    messageId: message.id,
    projectTitle,
    statusLabel,
    voteCount,
  };
};

export const extractProjectRetrospectiveNoteRecap = (message: ChannelMessage): ProjectRetrospectiveNoteRecap | undefined => {
  const normalizedContent = stripProjectMessageMarkupToText(message.content);
  const projectTitle = normalizedContent.match(/^项目复盘(?:文档)?：(.+)$/m)?.[1]?.trim();

  if (!projectTitle) {
    return undefined;
  }

  const summary =
    extractProjectMessageSection(normalizedContent, '项目管理 Agent 初步复盘材料') ??
    extractProjectMessageSection(normalizedContent, 'AI 复盘草案');

  if (!summary) {
    return undefined;
  }

  return {
    messageId: message.id,
    projectTitle,
    summary,
  };
};

export const extractProjectKnowledgeProposalRecap = (message: ChannelMessage): ProjectKnowledgeProposalRecap | undefined => {
  const normalizedContent = stripProjectMessageMarkupToText(message.content);
  const projectTitle = normalizedContent.match(/^项目知识提案：(.+)$/m)?.[1]?.trim();

  if (!projectTitle) {
    return undefined;
  }

  const summary = extractProjectMessageSection(normalizedContent, '知识回流建议');

  if (!summary) {
    return undefined;
  }

  return {
    messageId: message.id,
    projectTitle,
    summary,
  };
};

export const projectKnowledgeProposalSyncPollTitle = '知识提案确认';
export const projectKnowledgeProposalConfirmationActionByLabel: Record<string, string> = {
  有异议: '项目频道存在异议，PMO 应先收敛候选知识口径，再提交 OntoCore。',
  确认可回流: '项目频道已确认知识提案可回流，可继续生成 OntoCore 回流请求。',
  补充证据: 'PMO 暂缓 OntoCore 回流，回到项目频道补充证据、上线效果或数据分析。',
};

export const extractProjectKnowledgeProposalConfirmation = (
  message: ChannelMessage,
): ProjectKnowledgeProposalConfirmation | undefined => {
  if (message.poll?.title !== projectKnowledgeProposalSyncPollTitle) {
    return undefined;
  }

  const normalizedContent = stripProjectMessageMarkupToText(message.content);
  const projectTitle = normalizedContent.match(/^知识提案(?:追问)?同步：(.+)$/m)?.[1]?.trim();

  if (!projectTitle) {
    return undefined;
  }

  const leadingOption = getLeadingPollOption(message);
  const statusLabel = leadingOption?.label ?? '待项目确认';
  const voteCount = leadingOption?.voterIds.length ?? 0;

  return {
    actionLabel:
      projectKnowledgeProposalConfirmationActionByLabel[statusLabel] ?? '等待项目 Owner 确认知识提案是否可回流。',
    messageId: message.id,
    projectTitle,
    statusLabel,
    voteCount,
  };
};

export const extractProjectOntoCoreReturnRequestRecap = (
  message: ChannelMessage,
): ProjectOntoCoreReturnRequestRecap | undefined => {
  const normalizedContent = stripProjectMessageMarkupToText(message.content);
  const projectTitle = normalizedContent.match(/^OntoCore 知识回流请求：(.+)$/m)?.[1]?.trim();

  if (!projectTitle) {
    return undefined;
  }

  const summary = extractProjectMessageSection(normalizedContent, '候选知识');

  if (!summary) {
    return undefined;
  }

  return {
    messageId: message.id,
    projectTitle,
    summary,
  };
};

export const extractProjectLearningArchiveRecap = (message: ChannelMessage): ProjectLearningArchiveRecap | undefined => {
  const normalizedContent = stripProjectMessageMarkupToText(message.content);
  const projectTitle = normalizedContent.match(/^项目学习归档：(.+)$/m)?.[1]?.trim();

  if (!projectTitle) {
    return undefined;
  }

  const summary = extractProjectMessageSection(normalizedContent, '知识回流结论');

  if (!summary) {
    return undefined;
  }

  return {
    messageId: message.id,
    projectTitle,
    summary,
  };
};

export const projectLearningArchiveSyncPollTitle = '学习归档确认';
export const projectLearningArchiveConfirmationActionByLabel: Record<string, string> = {
  不适用: '项目频道认为该归档暂不适用，PMO 应回到项目频道说明适用边界。',
  已归档: '项目频道已确认学习归档进入后续项目上下文，可作为相似项目证据引用。',
  需要补充: '项目频道需要继续补充归档材料，PMO 应追踪补齐链接、效果或适用范围。',
};

export const extractProjectLearningArchiveConfirmation = (
  message: ChannelMessage,
): ProjectLearningArchiveConfirmation | undefined => {
  if (message.poll?.title !== projectLearningArchiveSyncPollTitle) {
    return undefined;
  }

  const normalizedContent = stripProjectMessageMarkupToText(message.content);
  const projectTitle = normalizedContent.match(/^学习归档(?:追问)?同步：(.+)$/m)?.[1]?.trim();

  if (!projectTitle) {
    return undefined;
  }

  const leadingOption = getLeadingPollOption(message);
  const statusLabel = leadingOption?.label ?? '待项目确认';
  const voteCount = leadingOption?.voterIds.length ?? 0;

  return {
    actionLabel:
      projectLearningArchiveConfirmationActionByLabel[statusLabel] ?? '等待项目 Owner 确认学习归档是否进入项目频道上下文。',
    messageId: message.id,
    projectTitle,
    statusLabel,
    voteCount,
  };
};

export const projectOntoCoreReturnSyncPollTitle = '知识回流确认';
export const projectOntoCoreReturnConfirmationActionByLabel: Record<string, string> = {
  有异议: '项目频道存在异议，PMO 应回到项目频道收敛争议后更新回流请求。',
  确认准确: '项目 Owner 已确认候选知识、证据和模型校准建议准确，可继续等待 OntoCore 审核入库。',
  补充证据: '项目频道正在补充证据，PMO 暂缓入库确认并追踪新增材料。',
};

export const extractProjectKnowledgeReturnConfirmation = (
  message: ChannelMessage,
): ProjectKnowledgeReturnConfirmation | undefined => {
  if (message.poll?.title !== projectOntoCoreReturnSyncPollTitle) {
    return undefined;
  }

  const normalizedContent = stripProjectMessageMarkupToText(message.content);
  const projectTitle = normalizedContent.match(/^知识回流(?:追问)?同步：(.+)$/m)?.[1]?.trim();

  if (!projectTitle) {
    return undefined;
  }

  const leadingOption = getLeadingPollOption(message);
  const statusLabel = leadingOption?.label ?? '待项目确认';
  const voteCount = leadingOption?.voterIds.length ?? 0;

  return {
    actionLabel:
      projectOntoCoreReturnConfirmationActionByLabel[statusLabel] ?? '等待项目 Owner 确认候选知识是否准确。',
    messageId: message.id,
    projectTitle,
    statusLabel,
    voteCount,
  };
};

export const buildLatestProjectEffectRecapByTitle = (messages: ChannelMessage[]) => {
  const recapByTitle = new Map<string, ProjectEffectRecap>();

  for (const message of [...messages].sort((left, right) => Date.parse(left.createdAt) - Date.parse(right.createdAt))) {
    const recap = extractProjectEffectRecap(message);

    if (recap) {
      recapByTitle.set(recap.projectTitle, recap);
    }
  }

  return recapByTitle;
};

export const buildLatestProjectEffectRecapConfirmationByTitle = (messages: ChannelMessage[]) => {
  const confirmationByTitle = new Map<string, ProjectEffectRecapConfirmation>();

  for (const message of [...messages].sort((left, right) => Date.parse(left.createdAt) - Date.parse(right.createdAt))) {
    const confirmation = extractProjectEffectRecapConfirmation(message);

    if (confirmation) {
      confirmationByTitle.set(confirmation.projectTitle, confirmation);
    }
  }

  return confirmationByTitle;
};

export const buildLatestProjectRetrospectiveNoteByTitle = (messages: ChannelMessage[]) => {
  const recapByTitle = new Map<string, ProjectRetrospectiveNoteRecap>();

  for (const message of [...messages].sort((left, right) => Date.parse(left.createdAt) - Date.parse(right.createdAt))) {
    const recap = extractProjectRetrospectiveNoteRecap(message);

    if (recap) {
      recapByTitle.set(recap.projectTitle, recap);
    }
  }

  return recapByTitle;
};

export const buildLatestProjectKnowledgeProposalByTitle = (messages: ChannelMessage[]) => {
  const recapByTitle = new Map<string, ProjectKnowledgeProposalRecap>();

  for (const message of [...messages].sort((left, right) => Date.parse(left.createdAt) - Date.parse(right.createdAt))) {
    const recap = extractProjectKnowledgeProposalRecap(message);

    if (recap) {
      recapByTitle.set(recap.projectTitle, recap);
    }
  }

  return recapByTitle;
};

export const buildLatestProjectKnowledgeProposalConfirmationByTitle = (messages: ChannelMessage[]) => {
  const confirmationByTitle = new Map<string, ProjectKnowledgeProposalConfirmation>();

  for (const message of [...messages].sort((left, right) => Date.parse(left.createdAt) - Date.parse(right.createdAt))) {
    const confirmation = extractProjectKnowledgeProposalConfirmation(message);

    if (confirmation) {
      confirmationByTitle.set(confirmation.projectTitle, confirmation);
    }
  }

  return confirmationByTitle;
};

export const buildLatestProjectOntoCoreReturnRequestByTitle = (messages: ChannelMessage[]) => {
  const recapByTitle = new Map<string, ProjectOntoCoreReturnRequestRecap>();

  for (const message of [...messages].sort((left, right) => Date.parse(left.createdAt) - Date.parse(right.createdAt))) {
    const recap = extractProjectOntoCoreReturnRequestRecap(message);

    if (recap) {
      recapByTitle.set(recap.projectTitle, recap);
    }
  }

  return recapByTitle;
};

export const buildLatestProjectLearningArchiveByTitle = (messages: ChannelMessage[]) => {
  const recapByTitle = new Map<string, ProjectLearningArchiveRecap>();

  for (const message of [...messages].sort((left, right) => Date.parse(left.createdAt) - Date.parse(right.createdAt))) {
    const recap = extractProjectLearningArchiveRecap(message);

    if (recap) {
      recapByTitle.set(recap.projectTitle, recap);
    }
  }

  return recapByTitle;
};

export const buildLatestProjectLearningArchiveConfirmationByTitle = (messages: ChannelMessage[]) => {
  const confirmationByTitle = new Map<string, ProjectLearningArchiveConfirmation>();

  for (const message of [...messages].sort((left, right) => Date.parse(left.createdAt) - Date.parse(right.createdAt))) {
    const confirmation = extractProjectLearningArchiveConfirmation(message);

    if (confirmation) {
      confirmationByTitle.set(confirmation.projectTitle, confirmation);
    }
  }

  return confirmationByTitle;
};

export const buildLatestProjectKnowledgeReturnConfirmationByTitle = (messages: ChannelMessage[]) => {
  const confirmationByTitle = new Map<string, ProjectKnowledgeReturnConfirmation>();

  for (const message of [...messages].sort((left, right) => Date.parse(left.createdAt) - Date.parse(right.createdAt))) {
    const confirmation = extractProjectKnowledgeReturnConfirmation(message);

    if (confirmation) {
      confirmationByTitle.set(confirmation.projectTitle, confirmation);
    }
  }

  return confirmationByTitle;
};
