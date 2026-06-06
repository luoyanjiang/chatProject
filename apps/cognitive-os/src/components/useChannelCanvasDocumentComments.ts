import { useState } from 'react';
import type { ChannelCanvas } from '../domain/types';
import { createUiTemporalIdPart } from './channelWorkArtifactModel';
import {
  getChannelCanvasComments,
  serializeChannelCanvasCommentRef,
  type ChannelCanvasComment,
} from './channelCanvasDiscussionModel';
import type { ChannelCanvasPatch } from './channelWorkArtifactTypes';

type UseChannelCanvasDocumentCommentsOptions = {
  activeCanvas?: ChannelCanvas;
  onUpdateCanvas: (canvasId: string, patch: ChannelCanvasPatch) => void;
};

export function useChannelCanvasDocumentComments({
  activeCanvas,
  onUpdateCanvas,
}: UseChannelCanvasDocumentCommentsOptions) {
  const [documentCommentDraft, setDocumentCommentDraft] = useState('');
  const activeCanvasComments = activeCanvas ? getChannelCanvasComments(activeCanvas.sourceRefs) : [];

  const handleAddCanvasComment = (commentInput: Omit<ChannelCanvasComment, 'createdAt' | 'id'>) => {
    if (!activeCanvas) {
      return undefined;
    }

    const commentText = commentInput.text.trim();
    if (!commentText) {
      return undefined;
    }

    const comment: ChannelCanvasComment = {
      ...commentInput,
      anchorText: commentInput.anchorText?.trim() || undefined,
      createdAt: new Date().toISOString(),
      id: `comment-${activeCanvas.id}-${createUiTemporalIdPart()}`,
      text: commentText,
    };
    onUpdateCanvas(activeCanvas.id, {
      sourceRefs: [...activeCanvas.sourceRefs, serializeChannelCanvasCommentRef(comment)],
    });

    return comment;
  };

  const handleSubmitDocumentComment = () => {
    const comment = handleAddCanvasComment({
      scope: 'document',
      text: documentCommentDraft,
    });
    if (comment) {
      setDocumentCommentDraft('');
    }
  };

  return {
    activeCanvasComments,
    documentCommentDraft,
    handleAddCanvasComment,
    handleSubmitDocumentComment,
    setDocumentCommentDraft,
  };
}
