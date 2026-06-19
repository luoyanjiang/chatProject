import type { ChannelCanvasBlock } from '../domain/types';
import { getChannelCanvasBlockKindLabel } from './channelCanvasBlockModel';

export type ChannelCanvasDocumentOutlineItem = {
  blockId: string;
  kindLabel: string;
  position: number;
  sourceCount: number;
  title: string;
};

export const buildChannelCanvasDocumentOutlineItems = (
  blocks: ChannelCanvasBlock[],
): ChannelCanvasDocumentOutlineItem[] =>
  [...blocks]
    .sort((first, second) => first.order - second.order)
    .map((block, index) => {
      const kindLabel = getChannelCanvasBlockKindLabel(block.kind);

      return {
        blockId: block.id,
        kindLabel,
        position: index + 1,
        sourceCount: block.sourceRefs.length,
        title: block.title.trim() || `${kindLabel} ${index + 1}`,
      };
    });
