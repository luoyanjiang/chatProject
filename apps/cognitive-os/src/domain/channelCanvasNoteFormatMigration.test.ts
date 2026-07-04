import { describe, expect, it } from 'vitest';
import type { ChannelCanvas, ChannelCanvasBlock } from './types';
import {
  sniffLegacyChannelCanvasNoteFormat,
  stampChannelCanvasBlockNoteFormat,
  stampChannelCanvasVersionSnapshotNoteFormats,
} from './channelCanvasNoteFormatMigration';

const createBlock = (overrides: Partial<ChannelCanvasBlock> = {}): ChannelCanvasBlock => ({
  body: '',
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
  ...overrides,
});

const createCanvas = (overrides: Partial<ChannelCanvas> = {}): ChannelCanvas => ({
  id: 'canvas-1',
  channelId: 'channel-sales',
  createdAt: '2026-07-03T09:00:00.000Z',
  createdBy: 'member-sales-owner',
  purpose: 'custom',
  sourceRefs: [],
  status: 'active',
  title: '文档',
  updatedAt: '2026-07-03T09:00:00.000Z',
  ...overrides,
});

describe('sniffLegacyChannelCanvasNoteFormat', () => {
  it('sniffs legacy todo bodies by leading checkbox lines', () => {
    expect(sniffLegacyChannelCanvasNoteFormat('- [ ] 补充用户')).toBe('todo');
    expect(sniffLegacyChannelCanvasNoteFormat('  - [x] 完成验证')).toBe('todo');
  });

  it('sniffs legacy table bodies by the markdown separator row', () => {
    expect(sniffLegacyChannelCanvasNoteFormat('| 列 1 | 列 2 |\n| --- | --- |\n|  |  |')).toBe('table');
  });

  it('prefers todo when a body could match both formats, matching the legacy dispatch order', () => {
    expect(sniffLegacyChannelCanvasNoteFormat('- [ ] 看板\n| --- |')).toBe('todo');
  });

  it('returns undefined for plain rich text bodies, including bodies that only carry table meta comments', () => {
    expect(sniffLegacyChannelCanvasNoteFormat('<p>普通正文</p>')).toBeUndefined();
    expect(sniffLegacyChannelCanvasNoteFormat('<!-- cognitive-os-table-meta:{"tableWidth":760} -->')).toBeUndefined();
  });
});

describe('stampChannelCanvasBlockNoteFormat', () => {
  it('stamps todo note blocks sniffed from legacy bodies', () => {
    const block = createBlock({ body: '- [ ] 补充用户\n- [x] 完成验证' });

    expect(stampChannelCanvasBlockNoteFormat(block)).toEqual({ ...block, noteFormat: 'todo' });
  });

  it('stamps table note blocks sniffed from legacy bodies', () => {
    const block = createBlock({ body: '| 名称 | 说明 |\n| --- | --- |' });

    expect(stampChannelCanvasBlockNoteFormat(block)).toEqual({ ...block, noteFormat: 'table' });
  });

  it('keeps rich text note blocks unchanged and returns the same reference', () => {
    const block = createBlock({ body: '<p>正文</p>' });

    expect(stampChannelCanvasBlockNoteFormat(block)).toBe(block);
  });

  it('is idempotent: already stamped blocks are returned as the same reference', () => {
    const block = createBlock({ body: '- [ ] 补充用户', noteFormat: 'todo' });

    expect(stampChannelCanvasBlockNoteFormat(block)).toBe(block);
  });

  it('never re-sniffs an explicitly rich text block even if the body looks like a todo list', () => {
    const block = createBlock({ body: '- [ ] 看起来像待办的正文', noteFormat: 'rich_text' });

    expect(stampChannelCanvasBlockNoteFormat(block)).toBe(block);
  });

  it('does not stamp non-note blocks', () => {
    const block = createBlock({ body: '- [ ] 补充用户', kind: 'attachment' });

    expect(stampChannelCanvasBlockNoteFormat(block)).toBe(block);
  });
});

describe('stampChannelCanvasVersionSnapshotNoteFormats', () => {
  it('stamps note formats onto version snapshot blocks so restore keeps todo and table rendering', () => {
    const canvas = createCanvas({
      versionSnapshots: [
        {
          blocks: [
            { body: '- [ ] 补充用户', kind: 'note', order: 1, title: '待办事项' },
            { body: '| 列 1 | 列 2 |\n| --- | --- |', kind: 'note', order: 2, title: '表格' },
            { body: '<p>正文</p>', kind: 'note', order: 3, title: '' },
            { body: '- [ ] 证据里的清单', kind: 'evidence', order: 4, title: '证据' },
          ],
          createdAt: '2026-07-03T09:10:00.000Z',
          id: 'version-1',
          label: '版本 1',
          title: '文档',
        },
      ],
    });

    const stamped = stampChannelCanvasVersionSnapshotNoteFormats(canvas);

    expect(stamped.versionSnapshots?.[0]?.blocks.map((block) => block.noteFormat)).toEqual([
      'todo',
      'table',
      undefined,
      undefined,
    ]);
  });

  it('is idempotent and keeps untouched canvases as the same reference', () => {
    const plainCanvas = createCanvas();
    expect(stampChannelCanvasVersionSnapshotNoteFormats(plainCanvas)).toBe(plainCanvas);

    const stampedCanvas = createCanvas({
      versionSnapshots: [
        {
          blocks: [{ body: '- [ ] 已迁移', kind: 'note', noteFormat: 'todo', order: 1, title: '待办事项' }],
          createdAt: '2026-07-03T09:10:00.000Z',
          id: 'version-1',
          label: '版本 1',
          title: '文档',
        },
      ],
    });
    expect(stampChannelCanvasVersionSnapshotNoteFormats(stampedCanvas)).toBe(stampedCanvas);
  });
});
