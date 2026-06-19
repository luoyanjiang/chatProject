import {
  channelCanvasRoleAgentProfiles,
  type ChannelCanvasRoleAgentKey,
} from './channelWorkArtifactModel';
import { channelCanvasVersionRefPrefix } from './channelCanvasVersionModel';

export type ChannelCanvasComment = {
  anchorText?: string;
  blockId?: string;
  createdAt: string;
  id: string;
  replies?: ChannelCanvasCommentReply[];
  resolvedAt?: string;
  status: 'open' | 'resolved';
  scope: 'annotation' | 'document';
  text: string;
};

export type ChannelCanvasCommentReply = {
  authorLabel?: string;
  createdAt: string;
  id: string;
  text: string;
};

export type ChannelCanvasCommentInput = Omit<ChannelCanvasComment, 'createdAt' | 'id' | 'replies' | 'resolvedAt' | 'status'> &
  Partial<Pick<ChannelCanvasComment, 'replies' | 'resolvedAt' | 'status'>>;

export type ChannelCanvasDocumentDiscussionActionKind =
  | 'create_list_item'
  | 'handoff_deliveryhub'
  | 'propose_opportunity'
  | 'query_ontocore';

export type ChannelCanvasDocumentDiscussionActionStatus = 'confirmed' | 'done' | 'pending';

export type ChannelCanvasDocumentDiscussionActionProposal = {
  confirmationRequired?: boolean;
  description: string;
  id: string;
  kind: ChannelCanvasDocumentDiscussionActionKind;
  label: string;
  resultLabel?: string;
  status?: ChannelCanvasDocumentDiscussionActionStatus;
  targetSystem: 'DeliveryHub' | 'OntoCore' | 'SignalHub';
};

export type ChannelCanvasDocumentDiscussionMessage = {
  actionProposals?: ChannelCanvasDocumentDiscussionActionProposal[];
  authorLabel: string;
  authorType: 'agent' | 'user';
  bodyToAppend?: string;
  id: string;
  isAppendedToDocument?: boolean;
  titleToAppend?: string;
  text: string;
};

export type ChannelCanvasDocumentDiscussionParticipants = {
  managedAgentIds: string[];
  memberIds: string[];
  roleKeys: ChannelCanvasRoleAgentKey[];
};

const channelCanvasCommentRefPrefix = 'canvas-comment:';
export const channelCanvasDocumentDiscussionRefPrefix = 'canvas-discussion-message:';
export const channelCanvasDocumentDiscussionParticipantsRefPrefix = 'canvas-discussion-participants:';

export const serializeChannelCanvasCommentRef = (comment: ChannelCanvasComment) =>
  `${channelCanvasCommentRefPrefix}${encodeURIComponent(JSON.stringify(comment))}`;

const parseChannelCanvasCommentRef = (ref: string): ChannelCanvasComment | undefined => {
  if (!ref.startsWith(channelCanvasCommentRefPrefix)) {
    return undefined;
  }

  try {
    const parsed = JSON.parse(decodeURIComponent(ref.slice(channelCanvasCommentRefPrefix.length))) as Partial<ChannelCanvasComment>;
    if (!parsed.id || !parsed.text || !parsed.scope || !parsed.createdAt) {
      return undefined;
    }

    return {
      anchorText: parsed.anchorText,
      blockId: parsed.blockId,
      createdAt: parsed.createdAt,
      id: parsed.id,
      replies: Array.isArray(parsed.replies)
        ? parsed.replies
            .map((reply) => ({
              authorLabel: typeof reply.authorLabel === 'string' ? reply.authorLabel : undefined,
              createdAt: typeof reply.createdAt === 'string' ? reply.createdAt : '',
              id: typeof reply.id === 'string' ? reply.id : '',
              text: typeof reply.text === 'string' ? reply.text.trim() : '',
            }))
            .filter((reply) => reply.id && reply.text && reply.createdAt)
        : [],
      resolvedAt: typeof parsed.resolvedAt === 'string' ? parsed.resolvedAt : undefined,
      status: parsed.status === 'resolved' ? 'resolved' : 'open',
      scope: parsed.scope === 'annotation' ? 'annotation' : 'document',
      text: parsed.text,
    };
  } catch {
    return undefined;
  }
};

export const getChannelCanvasComments = (sourceRefs: string[]) =>
  sourceRefs.map(parseChannelCanvasCommentRef).filter((comment): comment is ChannelCanvasComment => Boolean(comment));

export const updateChannelCanvasCommentRefs = (
  sourceRefs: string[],
  commentId: string,
  updater: (comment: ChannelCanvasComment) => ChannelCanvasComment,
) => {
  let didUpdate = false;
  const nextSourceRefs = sourceRefs.map((ref) => {
    const comment = parseChannelCanvasCommentRef(ref);
    if (!comment || comment.id !== commentId) {
      return ref;
    }

    didUpdate = true;
    return serializeChannelCanvasCommentRef(updater(comment));
  });

  return { didUpdate, sourceRefs: nextSourceRefs };
};

const parseChannelCanvasDocumentDiscussionActionProposal = (
  value: unknown,
): ChannelCanvasDocumentDiscussionActionProposal | undefined => {
  if (!value || typeof value !== 'object') {
    return undefined;
  }

  const parsed = value as Partial<ChannelCanvasDocumentDiscussionActionProposal>;
  if (!parsed.id || !parsed.kind || !parsed.label || !parsed.description || !parsed.targetSystem) {
    return undefined;
  }

  if (
    !['create_list_item', 'handoff_deliveryhub', 'propose_opportunity', 'query_ontocore'].includes(parsed.kind) ||
    !['DeliveryHub', 'OntoCore', 'SignalHub'].includes(parsed.targetSystem)
  ) {
    return undefined;
  }

  return {
    confirmationRequired: Boolean(parsed.confirmationRequired),
    description: parsed.description,
    id: parsed.id,
    kind: parsed.kind,
    label: parsed.label,
    resultLabel: parsed.resultLabel,
    status: parsed.status === 'confirmed' || parsed.status === 'done' ? parsed.status : 'pending',
    targetSystem: parsed.targetSystem,
  };
};

export const serializeChannelCanvasDocumentDiscussionMessageRef = (
  message: ChannelCanvasDocumentDiscussionMessage,
) => `${channelCanvasDocumentDiscussionRefPrefix}${encodeURIComponent(JSON.stringify(message))}`;

const parseChannelCanvasDocumentDiscussionMessageRef = (
  ref: string,
): ChannelCanvasDocumentDiscussionMessage | undefined => {
  if (!ref.startsWith(channelCanvasDocumentDiscussionRefPrefix)) {
    return undefined;
  }

  try {
    const parsed = JSON.parse(
      decodeURIComponent(ref.slice(channelCanvasDocumentDiscussionRefPrefix.length)),
    ) as Partial<ChannelCanvasDocumentDiscussionMessage>;
    if (!parsed.id || !parsed.authorLabel || !parsed.authorType || !parsed.text) {
      return undefined;
    }

    return {
      actionProposals: Array.isArray(parsed.actionProposals)
        ? parsed.actionProposals
            .map((action) => parseChannelCanvasDocumentDiscussionActionProposal(action))
            .filter((action): action is ChannelCanvasDocumentDiscussionActionProposal => Boolean(action))
        : undefined,
      authorLabel: parsed.authorLabel,
      authorType: parsed.authorType === 'user' ? 'user' : 'agent',
      bodyToAppend: parsed.bodyToAppend,
      id: parsed.id,
      isAppendedToDocument: Boolean(parsed.isAppendedToDocument),
      text: parsed.text,
      titleToAppend: parsed.titleToAppend,
    };
  } catch {
    return undefined;
  }
};

export const getChannelCanvasDocumentDiscussionMessages = (sourceRefs: string[]) =>
  sourceRefs
    .map(parseChannelCanvasDocumentDiscussionMessageRef)
    .filter((message): message is ChannelCanvasDocumentDiscussionMessage => Boolean(message));

export const createChannelCanvasDocumentDiscussionActionProposals = (
  authorLabel: string,
): ChannelCanvasDocumentDiscussionActionProposal[] => [
  {
    description: `把 ${authorLabel} 的建议转成当前频道 List 里的后续动作。`,
    id: 'action-create-list-item',
    kind: 'create_list_item',
    label: '创建 List item',
    status: 'pending',
    targetSystem: 'SignalHub',
  },
  {
    description: `把 ${authorLabel} 的判断记录为机会提案，等待人工进入机会流程。`,
    id: 'action-propose-opportunity',
    kind: 'propose_opportunity',
    label: '提出机会',
    status: 'pending',
    targetSystem: 'SignalHub',
  },
  {
    confirmationRequired: true,
    description: `请求 OntoCore 基于当前文档上下文补充本体、决策和治理线索。`,
    id: 'action-query-ontocore',
    kind: 'query_ontocore',
    label: '请求 OntoCore 查询',
    status: 'pending',
    targetSystem: 'OntoCore',
  },
  {
    confirmationRequired: true,
    description: `生成 DeliveryHub 交接意图，等待执行系统确认接收。`,
    id: 'action-handoff-deliveryhub',
    kind: 'handoff_deliveryhub',
    label: '交接 DeliveryHub',
    status: 'pending',
    targetSystem: 'DeliveryHub',
  },
];

export const createEmptyChannelCanvasDocumentDiscussionParticipants = (): ChannelCanvasDocumentDiscussionParticipants => ({
  managedAgentIds: [],
  memberIds: [],
  roleKeys: [],
});

export const serializeChannelCanvasDocumentDiscussionParticipantsRef = (
  participants: ChannelCanvasDocumentDiscussionParticipants,
) => `${channelCanvasDocumentDiscussionParticipantsRefPrefix}${encodeURIComponent(JSON.stringify(participants))}`;

const parseChannelCanvasDocumentDiscussionParticipantsRef = (
  ref: string,
): ChannelCanvasDocumentDiscussionParticipants | undefined => {
  if (!ref.startsWith(channelCanvasDocumentDiscussionParticipantsRefPrefix)) {
    return undefined;
  }

  try {
    const parsed = JSON.parse(
      decodeURIComponent(ref.slice(channelCanvasDocumentDiscussionParticipantsRefPrefix.length)),
    ) as Partial<ChannelCanvasDocumentDiscussionParticipants>;

    return {
      managedAgentIds: Array.isArray(parsed.managedAgentIds)
        ? parsed.managedAgentIds.filter((agentId): agentId is string => typeof agentId === 'string')
        : [],
      memberIds: Array.isArray(parsed.memberIds)
        ? parsed.memberIds.filter((memberId): memberId is string => typeof memberId === 'string')
        : [],
      roleKeys: Array.isArray(parsed.roleKeys)
        ? parsed.roleKeys.filter(
            (roleKey): roleKey is ChannelCanvasRoleAgentKey =>
              typeof roleKey === 'string' && roleKey in channelCanvasRoleAgentProfiles,
          )
        : [],
    };
  } catch {
    return undefined;
  }
};

export const getChannelCanvasDocumentDiscussionParticipants = (sourceRefs: string[]) =>
  sourceRefs
    .map(parseChannelCanvasDocumentDiscussionParticipantsRef)
    .find((participants): participants is ChannelCanvasDocumentDiscussionParticipants => Boolean(participants)) ??
  createEmptyChannelCanvasDocumentDiscussionParticipants();

export const getVisibleChannelCanvasSourceRefs = (sourceRefs: string[]) =>
  sourceRefs.filter(
    (ref) =>
      !ref.startsWith(channelCanvasCommentRefPrefix) &&
      !ref.startsWith(channelCanvasDocumentDiscussionRefPrefix) &&
      !ref.startsWith(channelCanvasDocumentDiscussionParticipantsRefPrefix) &&
      !ref.startsWith(channelCanvasVersionRefPrefix),
  );
