/**
 * @vitest-environment jsdom
 */
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { ChannelCanvasBlock } from '../domain/types';
import { ChannelCanvasRichTextBlockEditor } from './ChannelCanvasRichTextBlockEditor';

const createBlock = (patch: Partial<ChannelCanvasBlock> = {}): ChannelCanvasBlock => ({
  body: '先写市场机会',
  canvasId: 'canvas-project-brd',
  channelId: 'channel-project-owned-cars',
  createdAt: '2026-06-25T08:00:00.000Z',
  createdBy: 'member-project-owner',
  id: 'block-market-opportunity',
  kind: 'note',
  linkedIdeaIds: [],
  linkedSignalIds: [],
  order: 1,
  sourceRefs: [],
  title: '市场机会',
  updatedAt: '2026-06-25T08:00:00.000Z',
  ...patch,
});

describe('ChannelCanvasRichTextBlockEditor', () => {
  afterEach(() => {
    cleanup();
  });

  it('only shows formatting controls while the block body is actively edited', async () => {
    render(
      <>
        <input aria-label="文档标题" />
        <ChannelCanvasRichTextBlockEditor
          block={createBlock()}
          blockTitle="市场机会"
          onAddComment={vi.fn()}
          onSelect={vi.fn()}
          onUpdateBlock={vi.fn()}
        />
      </>,
    );

    expect(screen.queryByRole('toolbar', { name: '块格式工具：市场机会' })).toBeNull();

    await userEvent.click(screen.getByRole('textbox', { name: '编辑块：市场机会' }));
    const toolbar = screen.getByRole('toolbar', { name: '块格式工具：市场机会' });
    expect(within(toolbar).getByRole('button', { name: '文本操作：市场机会' })).toBeTruthy();

    await userEvent.click(screen.getByRole('textbox', { name: '文档标题' }));
    expect(screen.queryByRole('toolbar', { name: '块格式工具：市场机会' })).toBeNull();
  });

  it('keeps repeated Enter presses inside the current document block', () => {
    const handleExitToInsertLine = vi.fn();
    render(
      <ChannelCanvasRichTextBlockEditor
        block={createBlock()}
        blockTitle="市场机会"
        onAddComment={vi.fn()}
        onExitToInsertLine={handleExitToInsertLine}
        onUpdateBlock={vi.fn()}
      />,
    );

    const editor = screen.getByRole('textbox', { name: '编辑块：市场机会' });

    expect(fireEvent.keyDown(editor, { bubbles: true, cancelable: true, key: 'Enter' })).toBe(true);
    expect(fireEvent.keyDown(editor, { bubbles: true, cancelable: true, key: 'Enter' })).toBe(true);
    expect(handleExitToInsertLine).not.toHaveBeenCalled();
  });

  it('persists consecutive blank lines from the contenteditable body', () => {
    const handleUpdateBlock = vi.fn();
    render(
      <ChannelCanvasRichTextBlockEditor
        block={createBlock()}
        blockTitle="市场机会"
        onAddComment={vi.fn()}
        onUpdateBlock={handleUpdateBlock}
      />,
    );

    const editor = screen.getByRole('textbox', { name: '编辑块：市场机会' });
    editor.innerHTML = '第一段<br><br><br>第二段';
    fireEvent.input(editor);

    expect(handleUpdateBlock).toHaveBeenLastCalledWith('block-market-opportunity', {
      body: '第一段<br><br><br>第二段',
    });
  });

  it('hides legacy project BRD guidance that was persisted in old local data', () => {
    render(
      <ChannelCanvasRichTextBlockEditor
        block={createBlock({
          body: '描述市场机会。\n\nAI 可根据频道讨论、已有 Canvas 文档、List、数据分析、用户调研、市场调研和竞对调研辅助补齐。本模板块为项目立项固定块，不建议删除。',
        })}
        blockTitle="市场机会"
        onAddComment={vi.fn()}
        onUpdateBlock={vi.fn()}
      />,
    );

    const editor = screen.getByRole('textbox', { name: '编辑块：市场机会' });
    expect(editor.textContent).toBe('描述市场机会。');
    expect(editor.textContent).not.toContain('不建议删除');
  });
});
