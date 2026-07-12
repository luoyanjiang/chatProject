import { describe, expect, it } from 'vitest';

import { buildDocmostMigrationHtml, realSourceRefsOfBlock } from './docmostCanvasMigration';
import { serializeChannelCanvasCommentRef } from './channelCanvasSourceRefMigration';
import type { ChannelCanvasBlock } from './types';

const block = (over: Partial<ChannelCanvasBlock>): ChannelCanvasBlock =>
  ({
    id: 'b1',
    canvasId: 'c1',
    channelId: 'ch1',
    kind: 'note',
    title: '',
    body: '',
    sourceRefs: [],
    linkedSignalIds: [],
    linkedIdeaIds: [],
    order: 0,
    ...over,
  }) as unknown as ChannelCanvasBlock;

describe('docmostCanvasMigration', () => {
  it('emits heading + paragraphs per block and a sourceRef-marked 来源 line', () => {
    const res = buildDocmostMigrationHtml([
      block({
        title: '赢单率现状',
        body: '本季度赢单率承压。\n\n门店转化偏低。',
        sourceRefs: ['ontocore:metric.win_rate', 'signal:s-1'],
      }),
    ]);
    expect(res.html).toContain('<h2>赢单率现状</h2>');
    expect(res.html).toContain('<p>本季度赢单率承压。</p>');
    expect(res.html).toContain('<p>门店转化偏低。</p>');
    expect(res.html).toContain('data-source-refs="ontocore:metric.win_rate,signal:s-1"');
    expect(res.sourcedBlockCount).toBe(1);
    expect(res.refCount).toBe(2);
    expect(res.blockCount).toBe(1);
  });

  it('strips legacy hosted refs (comments/versions) — only real refs migrate', () => {
    const legacy = serializeChannelCanvasCommentRef({
      id: 'cm1',
      text: 'hi',
      scope: 'document',
      status: 'open',
      createdAt: '2026-01-01T00:00:00.000Z',
      replies: [],
    } as never);
    const refs = realSourceRefsOfBlock(
      block({ sourceRefs: ['idea:i-1', legacy, 'idea:i-1'] }),
    );
    expect(refs).toEqual(['idea:i-1']); // deduped + legacy dropped
  });

  it('skips empty blocks and dedupes refs across blocks', () => {
    const res = buildDocmostMigrationHtml([
      block({ title: '', body: '' }),
      block({ title: 'A', body: 'x', sourceRefs: ['url:https://e.co'] }),
      block({ title: 'B', body: 'y', sourceRefs: ['url:https://e.co'] }),
    ]);
    expect(res.blockCount).toBe(2);
    expect(res.refCount).toBe(1); // same url deduped across blocks
    expect(res.sourcedBlockCount).toBe(2);
  });

  it('produces empty html for no migratable content', () => {
    expect(buildDocmostMigrationHtml([]).html).toBe('');
    expect(buildDocmostMigrationHtml([block({})]).html).toBe('');
  });
});
