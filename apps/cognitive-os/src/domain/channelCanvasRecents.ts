import type { ChannelCanvas } from './types';

const recentSourceRefPrefix = (actorId: string) => `canvas-recent:${actorId}:`;

export interface ChannelCanvasRecentEntry {
  canvas: ChannelCanvas;
  visitedAtMs: number;
}

export const getChannelCanvasRecentSourceRef = (actorId: string, visitedAtMs: number) =>
  `${recentSourceRefPrefix(actorId)}${Math.max(0, Math.floor(visitedAtMs))}`;

export const getChannelCanvasRecentVisitedAtMs = (
  canvas: Pick<ChannelCanvas, 'sourceRefs'>,
  actorId: string | undefined,
) => {
  if (!actorId) {
    return undefined;
  }

  const prefix = recentSourceRefPrefix(actorId);
  const visitedAtValues = canvas.sourceRefs
    .filter((sourceRef) => sourceRef.startsWith(prefix))
    .map((sourceRef) => Number(sourceRef.slice(prefix.length)))
    .filter((value) => Number.isFinite(value) && value > 0);
  return visitedAtValues.length > 0 ? Math.max(...visitedAtValues) : undefined;
};

export const recordChannelCanvasRecentVisit = ({
  actorId,
  canvas,
  visitedAtMs,
}: {
  actorId: string;
  canvas: ChannelCanvas;
  visitedAtMs: number;
}) => {
  const prefix = recentSourceRefPrefix(actorId);
  return {
    ...canvas,
    sourceRefs: [
      ...canvas.sourceRefs.filter((sourceRef) => !sourceRef.startsWith(prefix)),
      getChannelCanvasRecentSourceRef(actorId, visitedAtMs),
    ],
  };
};

export const getRecentChannelCanvases = ({
  actorId,
  canvases,
  limit = 5,
}: {
  actorId: string | undefined;
  canvases: ChannelCanvas[];
  limit?: number;
}): ChannelCanvasRecentEntry[] =>
  actorId
    ? canvases
        .flatMap((canvas) => {
          const visitedAtMs = getChannelCanvasRecentVisitedAtMs(canvas, actorId);
          return visitedAtMs ? [{ canvas, visitedAtMs }] : [];
        })
        .sort((left, right) => right.visitedAtMs - left.visitedAtMs)
        .slice(0, limit)
    : [];
