import type { ChannelCanvas, ChannelCanvasBlock, ChannelList, ChannelListItem } from '../domain/types';

export type ChannelListItemPatch = Partial<Pick<ChannelListItem, 'status' | 'title'>> & {
  fieldValues?: ChannelListItem['fieldValues'];
};
export type ChannelListPatch = Partial<Pick<ChannelList, 'fields' | 'title'>>;
export type ChannelListCreateOptions = {
  preserveActiveTab?: boolean;
};
export type ChannelCanvasPatch = Partial<Pick<ChannelCanvas, 'sourceRefs' | 'title'>>;
export type ChannelCanvasBlockPatch = Partial<Pick<ChannelCanvasBlock, 'body' | 'kind' | 'order' | 'title'>>;
