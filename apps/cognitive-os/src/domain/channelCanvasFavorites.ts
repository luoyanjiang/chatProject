import type { ChannelCanvas } from './types';

const uniqueStrings = (values: string[]) => Array.from(new Set(values.filter(Boolean)));

export const getChannelCanvasFavoriteSourceRef = (actorId: string) => `canvas-favorite:${actorId}`;

export const isChannelCanvasFavoritedBy = (
  canvas: Pick<ChannelCanvas, 'sourceRefs'>,
  actorId: string | undefined,
) => Boolean(actorId && canvas.sourceRefs.includes(getChannelCanvasFavoriteSourceRef(actorId)));

export const toggleChannelCanvasFavorite = ({
  actorId,
  canvas,
}: {
  actorId: string;
  canvas: ChannelCanvas;
}) => {
  const favoriteSourceRef = getChannelCanvasFavoriteSourceRef(actorId);
  const isFavorited = isChannelCanvasFavoritedBy(canvas, actorId);
  return {
    ...canvas,
    sourceRefs: isFavorited
      ? canvas.sourceRefs.filter((sourceRef) => sourceRef !== favoriteSourceRef)
      : uniqueStrings([...canvas.sourceRefs, favoriteSourceRef]),
  };
};
