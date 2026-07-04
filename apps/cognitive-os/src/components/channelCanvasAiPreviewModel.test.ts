import { describe, expect, it } from 'vitest';

import {
  canApplyChannelCanvasAiPreview,
  createChannelCanvasAiPreview,
  getChannelCanvasAiPreviewAnchorBlockId,
  isChannelCanvasAiPreviewPending,
  reduceChannelCanvasAiPreview,
  type ChannelCanvasAiPreviewState,
} from './channelCanvasAiPreviewModel';

const createPreview = (patch: Partial<ChannelCanvasAiPreviewState> = {}): ChannelCanvasAiPreviewState => ({
  ...createChannelCanvasAiPreview({
    agentLabel: '产品经理 Agent',
    canvasId: 'canvas-channel-sales-idea_validation',
    draftTitle: '产品经理 Agent 产出',
    id: 'agent-draft-1',
    prompt: '帮我补充预算委员会复述材料',
    roleKey: 'product_manager',
    sourceRefs: ['agent:document-agent-product_manager', 'canvas:canvas-channel-sales-idea_validation'],
  }),
  ...patch,
});

describe('channelCanvasAiPreviewModel state machine', () => {
  it('starts in generating with an empty draft body', () => {
    const preview = createPreview();

    expect(preview.status).toBe('generating');
    expect(preview.draftBody).toBe('');
    expect(preview.prompt).toBe('帮我补充预算委员会复述材料');
    expect(preview.sourceRefs).toContain('agent:document-agent-product_manager');
  });

  it('appends streamed text while generating and ignores it afterwards', () => {
    const generating = reduceChannelCanvasAiPreview(createPreview(), { text: '<p>第一段', type: 'appendDraftText' });
    const streamed = reduceChannelCanvasAiPreview(generating, { text: '结论</p>', type: 'appendDraftText' });

    expect(streamed.draftBody).toBe('<p>第一段结论</p>');

    const ready = reduceChannelCanvasAiPreview(streamed, { body: '<p>完整草案</p>', type: 'completeDraft' });
    expect(reduceChannelCanvasAiPreview(ready, { text: '多余', type: 'appendDraftText' })).toBe(ready);
  });

  it('moves to ready with the final draft body on completeDraft', () => {
    const ready = reduceChannelCanvasAiPreview(createPreview(), {
      body: '<p>完整草案</p>',
      sourceRefs: ['agent:document-agent-product_manager'],
      type: 'completeDraft',
    });

    expect(ready.status).toBe('ready');
    expect(ready.draftBody).toBe('<p>完整草案</p>');
    expect(ready.sourceRefs).toEqual(['agent:document-agent-product_manager']);
  });

  it('marks the preview applied with the written block id and mode', () => {
    const ready = reduceChannelCanvasAiPreview(createPreview(), { body: '<p>完整草案</p>', type: 'completeDraft' });
    const applied = reduceChannelCanvasAiPreview(ready, {
      appliedBlockId: 'block-created',
      mode: 'insert_below',
      type: 'applyDraft',
    });

    expect(applied.status).toBe('applied');
    expect(applied.appliedBlockId).toBe('block-created');
    expect(applied.appliedMode).toBe('insert_below');
  });

  it('refuses to apply while still generating', () => {
    const generating = createPreview();

    expect(
      reduceChannelCanvasAiPreview(generating, { appliedBlockId: 'block-created', mode: 'insert_below', type: 'applyDraft' }),
    ).toBe(generating);
  });

  it('discards from generating or ready and stays terminal afterwards', () => {
    const discardedWhileGenerating = reduceChannelCanvasAiPreview(createPreview(), { type: 'discardDraft' });
    expect(discardedWhileGenerating.status).toBe('discarded');

    const ready = reduceChannelCanvasAiPreview(createPreview(), { body: '<p>完整草案</p>', type: 'completeDraft' });
    const discarded = reduceChannelCanvasAiPreview(ready, { type: 'discardDraft' });
    expect(discarded.status).toBe('discarded');
    expect(
      reduceChannelCanvasAiPreview(discarded, { appliedBlockId: 'block-created', mode: 'insert_below', type: 'applyDraft' }),
    ).toBe(discarded);
  });

  it('returns to generating with a cleared draft on regenerateDraft', () => {
    const ready = reduceChannelCanvasAiPreview(createPreview(), { body: '<p>完整草案</p>', type: 'completeDraft' });
    const regenerating = reduceChannelCanvasAiPreview(ready, { type: 'regenerateDraft' });

    expect(regenerating.status).toBe('generating');
    expect(regenerating.draftBody).toBe('');
    expect(regenerating.prompt).toBe('帮我补充预算委员会复述材料');

    expect(reduceChannelCanvasAiPreview(createPreview(), { type: 'regenerateDraft' })).toEqual(createPreview());
  });

  it('only allows replace mode when a target block exists', () => {
    const readyWithoutTarget = reduceChannelCanvasAiPreview(createPreview(), { body: '<p>草案</p>', type: 'completeDraft' });
    const readyWithTarget = reduceChannelCanvasAiPreview(createPreview({ targetBlockId: 'block-target' }), {
      body: '<p>草案</p>',
      type: 'completeDraft',
    });

    expect(canApplyChannelCanvasAiPreview(readyWithoutTarget, 'insert_below')).toBe(true);
    expect(canApplyChannelCanvasAiPreview(readyWithoutTarget, 'replace')).toBe(false);
    expect(canApplyChannelCanvasAiPreview(readyWithTarget, 'replace')).toBe(true);
    expect(canApplyChannelCanvasAiPreview(createPreview({ targetBlockId: 'block-target' }), 'replace')).toBe(false);
    expect(canApplyChannelCanvasAiPreview(undefined, 'insert_below')).toBe(false);
  });

  it('anchors on the target block first, then the insert-after block', () => {
    expect(getChannelCanvasAiPreviewAnchorBlockId(createPreview())).toBeUndefined();
    expect(getChannelCanvasAiPreviewAnchorBlockId(createPreview({ insertAfterBlockId: 'block-anchor' }))).toBe('block-anchor');
    expect(
      getChannelCanvasAiPreviewAnchorBlockId(createPreview({ insertAfterBlockId: 'block-anchor', targetBlockId: 'block-target' })),
    ).toBe('block-target');
  });

  it('treats only generating and ready previews as pending document UI', () => {
    const ready = reduceChannelCanvasAiPreview(createPreview(), { body: '<p>草案</p>', type: 'completeDraft' });
    const applied = reduceChannelCanvasAiPreview(ready, { appliedBlockId: 'block-created', mode: 'insert_below', type: 'applyDraft' });
    const discarded = reduceChannelCanvasAiPreview(ready, { type: 'discardDraft' });

    expect(isChannelCanvasAiPreviewPending(createPreview())).toBe(true);
    expect(isChannelCanvasAiPreviewPending(ready)).toBe(true);
    expect(isChannelCanvasAiPreviewPending(applied)).toBe(false);
    expect(isChannelCanvasAiPreviewPending(discarded)).toBe(false);
    expect(isChannelCanvasAiPreviewPending(undefined)).toBe(false);
  });
});
