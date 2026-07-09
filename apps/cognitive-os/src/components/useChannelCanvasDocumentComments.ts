import { useState } from 'react';
import type { ChannelCanvas } from '../domain/types';
import { createUiTemporalIdPart } from './channelWorkArtifactModel';
import {
  getChannelCanvasComments,
  updateChannelCanvasComments,
  type ChannelCanvasComment,
  type ChannelCanvasCommentInput,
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
  const activeCanvasComments = getChannelCanvasComments(activeCanvas);

  const handleAddCanvasComment = (commentInput: ChannelCanvasCommentInput) => {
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
      replies: commentInput.replies ?? [],
      status: commentInput.status ?? 'open',
      text: commentText,
    };
    onUpdateCanvas(activeCanvas.id, {
      comments: [...activeCanvasComments, comment],
    });

    return comment;
  };

  const handleUpdateCanvasComment = (
    commentId: string,
    updater: (comment: ChannelCanvasComment) => ChannelCanvasComment,
  ) => {
    if (!activeCanvas) {
      return false;
    }

    const update = updateChannelCanvasComments(activeCanvasComments, commentId, updater);
    if (!update.didUpdate) {
      return false;
    }

    onUpdateCanvas(activeCanvas.id, {
      comments: update.comments,
    });
    return true;
  };

  const handleResolveCanvasComment = (commentId: string) =>
    handleUpdateCanvasComment(commentId, (comment) => ({
      ...comment,
      resolvedAt: new Date().toISOString(),
      status: 'resolved',
    }));

  const handleReopenCanvasComment = (commentId: string) =>
    handleUpdateCanvasComment(commentId, (comment) => ({
      ...comment,
      resolvedAt: undefined,
      status: 'open',
    }));

  const handleReplyCanvasComment = (commentId: string, text: string) => {
    if (!activeCanvas) {
      return false;
    }

    const replyText = text.trim();
    if (!replyText) {
      return false;
    }

    return handleUpdateCanvasComment(commentId, (comment) => ({
      ...comment,
      replies: [
        ...(comment.replies ?? []),
        {
          authorLabel: '你',
          createdAt: new Date().toISOString(),
          id: `comment-reply-${activeCanvas.id}-${createUiTemporalIdPart()}`,
          text: replyText,
        },
      ],
    }));
  };

  const handleSubmitDocumentComment = () => {
    const comment = handleAddCanvasComment({
      scope: 'document',
      text: documentCommentDraft,
    });
    if (comment) {
      setDocumentCommentDraft('');
      return true;
    }
    return false;
  };

  return {
    activeCanvasComments,
    documentCommentDraft,
    handleAddCanvasComment,
    handleReopenCanvasComment,
    handleReplyCanvasComment,
    handleResolveCanvasComment,
    handleSubmitDocumentComment,
    setDocumentCommentDraft,
  };
}
