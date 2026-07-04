import type {
  ChannelCanvas,
  ChannelCanvasComment,
  ChannelCanvasDocumentDiscussionActionProposal,
  ChannelCanvasDocumentDiscussionParticipants,
} from '../domain/types';

export type {
  ChannelCanvasComment,
  ChannelCanvasCommentReply,
  ChannelCanvasDocumentDiscussionActionKind,
  ChannelCanvasDocumentDiscussionActionProposal,
  ChannelCanvasDocumentDiscussionActionStatus,
  ChannelCanvasDocumentDiscussionMessage,
  ChannelCanvasDocumentDiscussionParticipants,
} from '../domain/types';

export type ChannelCanvasCommentInput = Omit<ChannelCanvasComment, 'createdAt' | 'id' | 'replies' | 'resolvedAt' | 'status'> &
  Partial<Pick<ChannelCanvasComment, 'replies' | 'resolvedAt' | 'status'>>;

export const getChannelCanvasComments = (canvas: Pick<ChannelCanvas, 'comments'> | undefined) =>
  canvas?.comments ?? [];

export const updateChannelCanvasComments = (
  comments: ChannelCanvasComment[],
  commentId: string,
  updater: (comment: ChannelCanvasComment) => ChannelCanvasComment,
) => {
  let didUpdate = false;
  const nextComments = comments.map((comment) => {
    if (comment.id !== commentId) {
      return comment;
    }

    didUpdate = true;
    return updater(comment);
  });

  return { comments: nextComments, didUpdate };
};

export const getChannelCanvasDocumentDiscussionMessages = (
  canvas: Pick<ChannelCanvas, 'discussionMessages'> | undefined,
) => canvas?.discussionMessages ?? [];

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

export const getChannelCanvasDocumentDiscussionParticipants = (
  canvas: Pick<ChannelCanvas, 'discussionParticipants'> | undefined,
): ChannelCanvasDocumentDiscussionParticipants =>
  canvas?.discussionParticipants ?? createEmptyChannelCanvasDocumentDiscussionParticipants();
