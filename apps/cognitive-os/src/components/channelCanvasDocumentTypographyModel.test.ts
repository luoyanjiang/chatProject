import { describe, expect, it } from 'vitest';
import type { ChannelCanvasBlock } from '../domain/types';
import {
  buildChannelCanvasBlockMarginBadges,
  getChannelCanvasChapterBlockClassName,
  isChannelCanvasChapterHeadingBlock,
} from './channelCanvasDocumentTypographyModel';

const createBlock = (overrides: Partial<ChannelCanvasBlock> = {}): ChannelCanvasBlock => ({
  id: 'block-1',
  body: '<p>正文</p>',
  canvasId: 'canvas-1',
  channelId: 'channel-1',
  createdAt: '2026-07-04T08:00:00.000Z',
  createdBy: 'member-1',
  kind: 'note',
  linkedIdeaIds: [],
  linkedSignalIds: [],
  order: 1,
  sourceRefs: [],
  title: '验证假设',
  updatedAt: '2026-07-04T08:00:00.000Z',
  ...overrides,
});

describe('channelCanvasDocumentTypographyModel', () => {
  it('有 title 的块承担章节语义，无 title 的 note 正文块不算章节', () => {
    expect(isChannelCanvasChapterHeadingBlock(createBlock())).toBe(true);
    expect(isChannelCanvasChapterHeadingBlock(createBlock({ title: '' }))).toBe(false);
    expect(isChannelCanvasChapterHeadingBlock(createBlock({ title: '   ' }))).toBe(false);
    expect(isChannelCanvasChapterHeadingBlock(createBlock({ kind: 'evidence', title: '学习证据' }))).toBe(true);
  });

  it('list_ref / 媒体块不承担章节语义，即使带 title', () => {
    expect(isChannelCanvasChapterHeadingBlock(createBlock({ kind: 'list_ref', title: '任务清单' }))).toBe(false);
    expect(isChannelCanvasChapterHeadingBlock(createBlock({ kind: 'image', title: '截图' }))).toBe(false);
    expect(isChannelCanvasChapterHeadingBlock(createBlock({ kind: 'attachment', title: '附件' }))).toBe(false);
  });

  it('章节块得到 chapter-block 类名，非章节块为空串', () => {
    expect(getChannelCanvasChapterBlockClassName(createBlock())).toBe('chapter-block');
    expect(getChannelCanvasChapterBlockClassName(createBlock({ title: '' }))).toBe('');
  });

  it('来源与评论角标默认隐藏、hover 现身（hover-reveal），并带可读标签', () => {
    const badges = buildChannelCanvasBlockMarginBadges({ commentCount: 2, sourceRefCount: 3 });

    expect(badges.map((badge) => badge.key)).toEqual(['refs', 'comments']);
    expect(badges[0].label).toBe('来源 3');
    expect(badges[0].className).toBe('slack-canvas-block-margin-badge hover-reveal');
    expect(badges[1].label).toBe('评论 2');
    expect(badges[1].className).toBe('slack-canvas-block-margin-badge hover-reveal');
  });

  it('计数为零时不产出对应角标', () => {
    expect(buildChannelCanvasBlockMarginBadges({})).toEqual([]);
    expect(buildChannelCanvasBlockMarginBadges({ commentCount: 0, sourceRefCount: 0 })).toEqual([]);
  });

  it('模板固定块锁标默认弱化（lock-muted）、title 提示 hover 展开', () => {
    const badges = buildChannelCanvasBlockMarginBadges({ isLocked: true, sourceRefCount: 1 });

    expect(badges.map((badge) => badge.key)).toEqual(['lock', 'refs']);
    expect(badges[0].label).toBe('固定');
    expect(badges[0].className).toBe('slack-canvas-block-margin-badge lock-muted');
    expect(badges[0].title).toContain('项目立项模板固定块');
  });
});
