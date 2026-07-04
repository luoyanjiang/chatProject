/**
 * @vitest-environment jsdom
 */
import { renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { ChannelCanvas, ChannelCanvasBlock, ChannelList } from '../domain/types';
import { channelCanvasSlashCommandOptions } from './channelCanvasBlockModel';
import { useChannelCanvasBlockCreation } from './useChannelCanvasBlockCreation';

const canvas: ChannelCanvas = {
  channelId: 'channel-project-owned-cars',
  createdAt: '2026-06-25T08:00:00.000Z',
  createdBy: 'member-project-owner',
  id: 'canvas-project-brd',
  purpose: 'idea_validation',
  sourceRefs: [],
  status: 'active',
  title: '项目 BRD',
  updatedAt: '2026-06-25T08:00:00.000Z',
};

const createBlock = (patch: Partial<ChannelCanvasBlock>): ChannelCanvasBlock => ({
  body: '先写市场机会',
  canvasId: canvas.id,
  channelId: canvas.channelId,
  createdAt: '2026-06-25T08:00:00.000Z',
  createdBy: 'member-project-owner',
  id: 'block-first',
  kind: 'note',
  linkedIdeaIds: [],
  linkedSignalIds: [],
  order: 1,
  sourceRefs: [],
  title: '',
  updatedAt: '2026-06-25T08:00:00.000Z',
  ...patch,
});

const activeList: ChannelList = {
  channelId: canvas.channelId,
  createdAt: '2026-06-25T08:00:00.000Z',
  createdBy: 'member-project-owner',
  fields: [],
  id: 'list-signal-tracker',
  kind: 'signal_tracker',
  sourceRefs: [],
  status: 'active',
  title: '信号追踪',
  updatedAt: '2026-06-25T08:00:00.000Z',
};

const noteOption = channelCanvasSlashCommandOptions[0];
const headingOption = channelCanvasSlashCommandOptions[1];
const listRefOption = channelCanvasSlashCommandOptions.find((option) => option.kind === 'list_ref')!;

const renderBlockCreationHook = (blocks: ChannelCanvasBlock[]) => {
  const onCreateBlock = vi.fn().mockReturnValue('block-created');
  const onInviteAgentToDocumentDiscussion = vi.fn();
  const onUpdateBlock = vi.fn();
  const selectSingleBlock = vi.fn();
  const { result } = renderHook(() =>
    useChannelCanvasBlockCreation({
      activeCanvas: canvas,
      activeCanvasBlocks: blocks,
      lists: [activeList],
      onCreateBlock,
      onInviteAgentToDocumentDiscussion,
      onUpdateBlock,
      selectSingleBlock,
    }),
  );

  return { onCreateBlock, onInviteAgentToDocumentDiscussion, onUpdateBlock, result, selectSingleBlock };
};

describe('useChannelCanvasBlockCreation caret slash command', () => {
  it('converts an empty note block in place instead of inserting below', () => {
    const block = createBlock({ body: '' });
    const { onCreateBlock, onUpdateBlock, result, selectSingleBlock } = renderBlockCreationHook([block]);

    result.current.handleApplyCaretSlashCommandOption(block, headingOption, { remainingBodyHtml: '' });

    expect(onCreateBlock).not.toHaveBeenCalled();
    expect(onUpdateBlock).toHaveBeenCalledWith('block-first', { body: '', kind: 'note', title: '标题 1' });
    expect(selectSingleBlock).toHaveBeenCalledWith('block-first');
  });

  it('serializes the default list reference when converting in place', () => {
    const block = createBlock({ body: '' });
    const { onUpdateBlock, result } = renderBlockCreationHook([block]);

    result.current.handleApplyCaretSlashCommandOption(block, listRefOption, { remainingBodyHtml: '' });

    expect(onUpdateBlock).toHaveBeenCalledWith('block-first', {
      body: 'list:list-signal-tracker',
      kind: 'list_ref',
      title: 'List',
    });
  });

  it('inserts the new block below when the note still has content', () => {
    const block = createBlock({});
    const nextBlock = createBlock({ id: 'block-second', order: 2 });
    const { onCreateBlock, onUpdateBlock, result, selectSingleBlock } = renderBlockCreationHook([block, nextBlock]);

    result.current.handleApplyCaretSlashCommandOption(block, noteOption, { remainingBodyHtml: '先写市场机会' });

    expect(onCreateBlock).toHaveBeenCalledWith(canvas.id, 'note');
    expect(onUpdateBlock).toHaveBeenCalledWith('block-created', { order: 1.5 });
    expect(selectSingleBlock).toHaveBeenCalledWith('block-created');
  });

  it('inserts below when the empty block is not a plain note', () => {
    const block = createBlock({ body: '', kind: 'decision' });
    const { onCreateBlock, result } = renderBlockCreationHook([block]);

    result.current.handleApplyCaretSlashCommandOption(block, noteOption, { remainingBodyHtml: '' });

    expect(onCreateBlock).toHaveBeenCalledWith(canvas.id, 'note');
  });
});
