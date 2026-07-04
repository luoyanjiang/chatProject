import { describe, expect, it } from 'vitest';
import {
  formatChannelCanvasTodoItems,
  isChannelCanvasTodoBlock,
  parseChannelCanvasTodoItems,
} from './channelCanvasTodoModel';
import type { ChannelCanvasBlock } from '../domain/types';

const createBlock = (
  body: string,
  kind: ChannelCanvasBlock['kind'] = 'note',
  noteFormat?: ChannelCanvasBlock['noteFormat'],
): ChannelCanvasBlock => ({
  body,
  canvasId: 'canvas-1',
  channelId: 'channel-sales',
  createdAt: '2026-05-23T09:00:00.000Z',
  createdBy: 'member-sales-owner',
  id: 'block-1',
  kind,
  linkedIdeaIds: [],
  noteFormat,
  linkedSignalIds: [],
  order: 1,
  sourceRefs: [],
  title: '',
  updatedAt: '2026-05-23T09:00:00.000Z',
});

describe('channel canvas todo block editor model helpers', () => {
  it('parses todo items and falls back to one empty item', () => {
    expect(parseChannelCanvasTodoItems('- [ ] 补充用户\n- [x] 完成验证\n普通文本')).toEqual([
      { checked: false, text: '补充用户' },
      { checked: true, text: '完成验证' },
    ]);
    expect(parseChannelCanvasTodoItems('普通文本')).toEqual([{ checked: false, text: '' }]);
  });

  it('formats todo items back to markdown-compatible text', () => {
    expect(
      formatChannelCanvasTodoItems([
        { checked: false, text: '补充用户' },
        { checked: true, text: '完成验证' },
      ]),
    ).toBe('- [ ] 补充用户\n- [x] 完成验证');
  });

  it('recognizes todo note blocks by the explicit note format instead of sniffing the body', () => {
    expect(isChannelCanvasTodoBlock(createBlock('- [ ] 补充用户', 'note', 'todo'))).toBe(true);
    expect(isChannelCanvasTodoBlock(createBlock('', 'note', 'todo'))).toBe(true);
    expect(isChannelCanvasTodoBlock(createBlock('- [ ] 未迁移不嗅探'))).toBe(false);
    expect(isChannelCanvasTodoBlock(createBlock('普通文本'))).toBe(false);
    expect(isChannelCanvasTodoBlock(createBlock('- [ ] 补充用户', 'note', 'rich_text'))).toBe(false);
    expect(isChannelCanvasTodoBlock(createBlock('- [ ] 补充用户', 'attachment', 'todo'))).toBe(false);
  });
});
