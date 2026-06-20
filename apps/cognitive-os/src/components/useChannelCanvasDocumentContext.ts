import { useEffect, useMemo, useState } from 'react';
import type { ChannelCanvasBlock, ChannelWorkspace } from '../domain/types';
import { resolveChannelDefaultCanvasId } from '../domain/channelDefaultCanvas';
import { getVisibleChannelCanvasSourceRefs } from './channelCanvasDiscussionModel';
import { formatChannelDocumentTitle } from './channelWorkArtifactModel';

type UseChannelCanvasDocumentContextOptions = {
  focusCanvasId?: string;
  onFocusCanvasSettled?: (canvasId: string) => void;
  workspace: Pick<ChannelWorkspace, 'canvasBlocks' | 'canvases'>;
};

export function useChannelCanvasDocumentContext({
  focusCanvasId,
  onFocusCanvasSettled,
  workspace,
}: UseChannelCanvasDocumentContextOptions) {
  const validFocusCanvasId = focusCanvasId && workspace.canvases.some((canvas) => canvas.id === focusCanvasId)
    ? focusCanvasId
    : undefined;
  const defaultCanvasId = resolveChannelDefaultCanvasId(workspace.canvases);
  const [activeCanvasId, setActiveCanvasId] = useState<string | undefined>(
    validFocusCanvasId ?? defaultCanvasId ?? workspace.canvases[0]?.id,
  );
  const [appliedFocusCanvasId, setAppliedFocusCanvasId] = useState<string | undefined>();
  if (validFocusCanvasId && (appliedFocusCanvasId !== validFocusCanvasId || activeCanvasId !== validFocusCanvasId)) {
    setAppliedFocusCanvasId(validFocusCanvasId);
    if (activeCanvasId !== validFocusCanvasId) {
      setActiveCanvasId(validFocusCanvasId);
    }
  }
  const blocksByCanvasId = useMemo(() => {
    const nextBlocksByCanvasId = new Map<string, ChannelCanvasBlock[]>();
    for (const block of workspace.canvasBlocks) {
      const blocks = nextBlocksByCanvasId.get(block.canvasId) ?? [];
      blocks.push(block);
      nextBlocksByCanvasId.set(block.canvasId, blocks);
    }

    return nextBlocksByCanvasId;
  }, [workspace.canvasBlocks]);

  useEffect(() => {
    if (!validFocusCanvasId) {
      return;
    }

    onFocusCanvasSettled?.(validFocusCanvasId);
  }, [onFocusCanvasSettled, validFocusCanvasId]);

  const activeCanvas = workspace.canvases.find((canvas) => canvas.id === activeCanvasId) ?? workspace.canvases[0];
  const activeCanvasTitle = formatChannelDocumentTitle(activeCanvas?.title);
  const activeCanvasVisibleSourceRefs = activeCanvas ? getVisibleChannelCanvasSourceRefs(activeCanvas.sourceRefs) : [];
  const activeCanvasBlocks = activeCanvas
    ? [...(blocksByCanvasId.get(activeCanvas.id) ?? [])].sort((first, second) => first.order - second.order)
    : [];

  return {
    activeCanvas,
    activeCanvasBlocks,
    activeCanvasTitle,
    activeCanvasVisibleSourceRefs,
    blocksByCanvasId,
    setActiveCanvasId,
  };
}
