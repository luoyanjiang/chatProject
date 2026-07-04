import type { ChannelCanvas, ChannelCanvasBlock, ChannelList, ChannelListItem } from '../domain/types';

export type ChannelListItemPatch = Partial<Pick<ChannelListItem, 'comments' | 'status' | 'title'>> & {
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
    'body' | 'kind' | 'linkedIdeaIds' | 'linkedSignalIds' | 'noteFormat' | 'order' | 'sourceRefs' | 'title'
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
