import type {
  ChannelCanvas,
  ChannelCanvasActionPacketReceipt,
  ChannelCanvasActionPacketStatus,
  ChannelCanvasBlock,
  ChannelCanvasDocumentDiscussionActionKind,
  ChannelList,
  ChannelListItem,
} from '../domain/types';

export type ChannelListItemPatch = Partial<Pick<ChannelListItem, 'comments' | 'sourceRefs' | 'status' | 'title'>> & {
  fieldValues?: ChannelListItem['fieldValues'];
};
export type ChannelListPatch = Partial<
  Pick<ChannelList, 'activeViewId' | 'directoryPath' | 'fields' | 'permissions' | 'sourceRefs' | 'title' | 'updatedBy' | 'views'>
>;
export type ChannelListCreateOptions = {
  preserveActiveTab?: boolean;
};
export type ChannelCanvasPatch = Partial<
  Pick<
    ChannelCanvas,
    | 'comments'
    | 'directoryPath'
    | 'discussionMessages'
    | 'discussionParticipants'
    | 'permissions'
    | 'sourceRefs'
    | 'title'
    | 'updatedBy'
    | 'versionSnapshots'
  >
>;
export type ChannelCanvasBlockPatch = Partial<
  Pick<
    ChannelCanvasBlock,
    | 'body'
    | 'kind'
    | 'linkedIdeaIds'
    | 'linkedSignalIds'
    | 'noteFormat'
    | 'order'
    | 'sourceRefs'
    | 'tableMetadata'
    | 'title'
  >
>;
/** AI 草案经人工确认写入文档块后，用于记录审计的载荷。 */
export type ChannelCanvasAgentDraftAppliedPayload = {
  agentLabel: string;
  blockId: string;
  canvasId: string;
  draftId: string;
  mode: 'insert_below' | 'replace';
  sourceRefs: string[];
  summary: string;
};

/** 文档导出动作（PDF/Word/Markdown/长图）用于记录审计的载荷。 */
export type ChannelCanvasExportedPayload = {
  blockCount: number;
  canvasId: string;
  format: 'docx' | 'image' | 'markdown' | 'pdf';
  title: string;
};

/** 行动包经人工确认执行/拒绝后，用于记录审计的载荷。 */
export type ChannelCanvasActionPacketDecisionPayload = {
  agentLabel: string;
  canvasId: string;
  decision: 'confirmed' | 'rejected';
  executedActionKinds: ChannelCanvasDocumentDiscussionActionKind[];
  messageId: string;
  packetStatus: ChannelCanvasActionPacketStatus;
  receipts: ChannelCanvasActionPacketReceipt[];
};
