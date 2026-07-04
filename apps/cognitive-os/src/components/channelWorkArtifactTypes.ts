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
