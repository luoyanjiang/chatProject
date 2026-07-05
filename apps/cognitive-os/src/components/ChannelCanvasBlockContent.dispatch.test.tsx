/**
 * @vitest-environment jsdom
 */
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { ChannelCanvasBlock } from '../domain/types';
import { ChannelCanvasBlockContent } from './ChannelCanvasBlockContent';

const createBlock = (patch: Partial<ChannelCanvasBlock> = {}): ChannelCanvasBlock => ({
  body: '正文内容',
  canvasId: 'canvas-1',
  channelId: 'channel-sales',
  createdAt: '2026-07-03T09:00:00.000Z',
  createdBy: 'member-sales-owner',
  id: 'block-1',
  kind: 'note',
  linkedIdeaIds: [],
  linkedSignalIds: [],
  order: 1,
  sourceRefs: [],
  title: '',
  updatedAt: '2026-07-03T09:00:00.000Z',
  ...patch,
});

const renderBlockContent = (block: ChannelCanvasBlock, blockTitle: string) =>
  render(
    <ChannelCanvasBlockContent
      block={block}
      blockTitle={blockTitle}
      isEditing={false}
      isNativeSelectionMode={false}
      listItems={[]}
      lists={[]}
      onAddComment={vi.fn()}
      onCreateList={vi.fn()}
      onCreateListItem={vi.fn()}
      onDeleteBlock={vi.fn()}
      onExitToInsertLine={vi.fn()}
      onUpdateBlock={vi.fn()}
      onUpdateList={vi.fn()}
      onUpdateListItem={vi.fn()}
    />,
  );

describe('ChannelCanvasBlockContent dispatch', () => {
  afterEach(() => {
    cleanup();
  });

  it('renders the todo editor only for note blocks with the explicit todo format', () => {
    renderBlockContent(createBlock({ body: '- [ ] 补充用户', noteFormat: 'todo' }), '待办事项');

    expect(screen.getByRole('checkbox', { name: '完成待办事项' })).toBeTruthy();
    expect(screen.queryByRole('textbox', { name: '编辑块：待办事项' })).toBeNull();
  });

  it('renders the table editor only for note blocks with the explicit table format', async () => {
    renderBlockContent(
      createBlock({ body: '| 列 1 | 列 2 |\n| --- | --- |\n|  |  |', noteFormat: 'table' }),
      '表格',
    );

    expect(await screen.findByRole('table', { name: '表格：表格' })).toBeTruthy();
    expect(screen.queryByRole('textbox', { name: '编辑块：表格' })).toBeNull();
  });

  it('renders todo-looking bodies as rich text when no explicit format is stamped', () => {
    renderBlockContent(createBlock({ body: '- [ ] 看起来像待办的正文' }), '正文');

    expect(screen.getByRole('textbox', { name: '编辑块：正文' })).toBeTruthy();
    expect(screen.queryByRole('checkbox', { name: '完成正文' })).toBeNull();
  });

  it('renders table meta comments as rich text when no explicit format is stamped', () => {
    renderBlockContent(
      createBlock({ body: '| --- |<!-- cognitive-os-table-meta:{"tableWidth":760} -->' }),
      '正文',
    );

    expect(screen.getByRole('textbox', { name: '编辑块：正文' })).toBeTruthy();
    expect(screen.queryByRole('table', { name: '表格：正文' })).toBeNull();
  });
});
