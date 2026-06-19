/**
 * @vitest-environment jsdom
 */
import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { ChannelCanvasBlock } from '../domain/types';
import { ChannelCanvasBlockOperationToolbar } from './ChannelCanvasBlockOperationToolbar';

const createBlock = (patch: Partial<ChannelCanvasBlock> = {}): ChannelCanvasBlock => ({
  body: '需要补证据',
  canvasId: 'canvas-sales',
  channelId: 'channel-sales',
  createdAt: '2026-06-19T00:00:00.000Z',
  createdBy: 'member-sales-owner',
  id: 'block-sales-1',
  kind: 'assumption',
  linkedIdeaIds: [],
  linkedSignalIds: [],
  order: 1,
  sourceRefs: [],
  title: '验证假设',
  updatedAt: '2026-06-19T00:00:00.000Z',
  ...patch,
});

describe('ChannelCanvasBlockOperationToolbar', () => {
  afterEach(() => {
    cleanup();
  });

  it('opens compact block actions for link comments and type conversion', async () => {
    const handleAddComment = vi.fn();
    const handleCopy = vi.fn();
    const handleCopyLink = vi.fn();
    const handleCut = vi.fn();
    const handleDelete = vi.fn();
    const handleMoveDown = vi.fn();
    const handleMoveUp = vi.fn();
    const handlePaste = vi.fn();
    const handleTransform = vi.fn();

    render(
      <ChannelCanvasBlockOperationToolbar
        blockTitle="验证假设"
        canMoveDown={true}
        canMoveUp={true}
        operationBlocks={[createBlock()]}
        onAddComment={handleAddComment}
        onCopy={handleCopy}
        onCopyLink={handleCopyLink}
        onCut={handleCut}
        onDelete={handleDelete}
        onMoveDown={handleMoveDown}
        onMoveUp={handleMoveUp}
        onPaste={handlePaste}
        onTransform={handleTransform}
      />,
    );

    const openMenu = async () => {
      await userEvent.click(screen.getByRole('button', { name: '打开块更多操作：验证假设' }));
      return screen.getByRole('menu', { name: '验证假设 块更多操作' });
    };

    let menu = await openMenu();
    await userEvent.click(within(menu).getByRole('menuitem', { name: '上移' }));
    expect(handleMoveUp).toHaveBeenCalledTimes(1);

    menu = await openMenu();
    await userEvent.click(within(menu).getByRole('menuitem', { name: '下移' }));
    expect(handleMoveDown).toHaveBeenCalledTimes(1);

    menu = await openMenu();
    await userEvent.click(within(menu).getByRole('menuitem', { name: '复制块链接' }));
    expect(handleCopyLink).toHaveBeenCalledTimes(1);

    menu = await openMenu();
    await userEvent.click(within(menu).getByRole('menuitem', { name: '评论' }));
    expect(handleAddComment).toHaveBeenCalledTimes(1);

    menu = await openMenu();
    await userEvent.click(within(menu).getByRole('menuitem', { name: '决策' }));
    expect(handleTransform).toHaveBeenCalledWith('decision');
  });

  it('keeps single-block actions disabled for multi-block selection', async () => {
    render(
      <ChannelCanvasBlockOperationToolbar
        blockTitle="验证假设"
        canMoveDown={false}
        canMoveUp={false}
        operationBlocks={[createBlock(), createBlock({ id: 'block-sales-2', order: 2, title: '实验计划' })]}
        onAddComment={vi.fn()}
        onCopy={vi.fn()}
        onCopyLink={vi.fn()}
        onCut={vi.fn()}
        onDelete={vi.fn()}
        onMoveDown={vi.fn()}
        onMoveUp={vi.fn()}
        onPaste={vi.fn()}
        onTransform={vi.fn()}
      />,
    );

    await userEvent.click(screen.getByRole('button', { name: '打开选中 2 个块的更多操作' }));
    const menu = screen.getByRole('menu', { name: '2 个块更多操作' });
    expect(within(menu).getByRole('menuitem', { name: '上移' }).getAttribute('disabled')).not.toBeNull();
    expect(within(menu).getByRole('menuitem', { name: '下移' }).getAttribute('disabled')).not.toBeNull();
    expect(within(menu).getByRole('menuitem', { name: '复制块链接' }).getAttribute('disabled')).not.toBeNull();
    expect(within(menu).getByRole('menuitem', { name: '评论' }).getAttribute('disabled')).not.toBeNull();
  });
});
