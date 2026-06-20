import type { ChannelCanvas } from './types';

const uniqueStrings = (values: string[]) => Array.from(new Set(values.filter(Boolean)));

export const getChannelDefaultCanvasSourceRef = (channelId: string) => `channel-default-canvas:${channelId}`;

export const isChannelDefaultCanvas = (canvas: Pick<ChannelCanvas, 'channelId' | 'sourceRefs'>) =>
  canvas.sourceRefs.includes(getChannelDefaultCanvasSourceRef(canvas.channelId));

export const resolveChannelDefaultCanvasId = (canvases: Array<Pick<ChannelCanvas, 'channelId' | 'id' | 'sourceRefs'>>) =>
  canvases.find((canvas) => isChannelDefaultCanvas(canvas))?.id;

export const applyChannelDefaultCanvasSelection = ({
  canvasId,
  canvases,
  channelId,
}: {
  canvasId?: string;
  canvases: ChannelCanvas[];
  channelId: string;
}) => {
  const defaultSourceRef = getChannelDefaultCanvasSourceRef(channelId);
  return canvases.map((canvas) => {
    if (canvas.channelId !== channelId) {
      return canvas;
    }

    const sourceRefs = canvas.id === canvasId
      ? uniqueStrings([...canvas.sourceRefs, defaultSourceRef])
      : canvas.sourceRefs.filter((sourceRef) => sourceRef !== defaultSourceRef);

    return { ...canvas, sourceRefs };
  });
};
