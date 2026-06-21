import type { ChannelCanvas, ChannelCanvasBlock } from './types';

export interface ChannelCanvasBacklink {
  blockId: string;
  blockKind: ChannelCanvasBlock['kind'];
  blockTitle: string;
  bodyPreview: string;
  canvasId: string;
  canvasTitle: string;
  sourceRefs: string[];
}

const normalizeBacklinkLabel = (value: string, fallback: string) => {
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : fallback;
};

const buildBodyPreview = (body: string, maxLength = 72) => {
  const normalized = body.trim().replace(/\s+/g, ' ');
  if (normalized.length <= maxLength) {
    return normalized;
  }
  return `${normalized.slice(0, maxLength - 1)}…`;
};

export function buildChannelCanvasBacklinks({
  blocks,
  canvasId,
  canvases,
  limit = 6,
}: {
  blocks: ChannelCanvasBlock[];
  canvasId: string;
  canvases: ChannelCanvas[];
  limit?: number;
}): ChannelCanvasBacklink[] {
  const targetRef = `canvas:${canvasId}`;
  const activeCanvasById = new Map(
    canvases.filter((canvas) => canvas.status === 'active').map((canvas) => [canvas.id, canvas]),
  );

  return blocks
    .filter((block) => block.canvasId !== canvasId && block.sourceRefs.includes(targetRef))
    .flatMap((block) => {
      const sourceCanvas = activeCanvasById.get(block.canvasId);
      if (!sourceCanvas) {
        return [];
      }

      return [
        {
          blockId: block.id,
          blockKind: block.kind,
          blockTitle: normalizeBacklinkLabel(block.title, '未命名块'),
          bodyPreview: buildBodyPreview(block.body),
          canvasId: sourceCanvas.id,
          canvasTitle: normalizeBacklinkLabel(sourceCanvas.title, '未命名文档'),
          sourceRefs: block.sourceRefs,
        },
      ];
    })
    .sort(
      (left, right) =>
        left.canvasTitle.localeCompare(right.canvasTitle, 'zh-Hans-CN') ||
        left.blockTitle.localeCompare(right.blockTitle, 'zh-Hans-CN'),
    )
    .slice(0, limit);
}
