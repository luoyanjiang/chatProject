// @vitest-environment jsdom

import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { ChannelCanvasAiPreviewCard } from './ChannelCanvasAiPreviewCard';
import {
  createChannelCanvasAiPreview,
  reduceChannelCanvasAiPreview,
  type ChannelCanvasAiPreviewState,
} from './channelCanvasAiPreviewModel';

const createGeneratingPreview = (patch: Partial<ChannelCanvasAiPreviewState> = {}): ChannelCanvasAiPreviewState => ({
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

const createReadyPreview = (patch: Partial<ChannelCanvasAiPreviewState> = {}): ChannelCanvasAiPreviewState => ({
  ...reduceChannelCanvasAiPreview(createGeneratingPreview(), {
    body: '<p><strong>草案：</strong>预算委员会需要能复述的成功指标。</p>',
    type: 'completeDraft',
  }),
  ...patch,
});

describe('ChannelCanvasAiPreviewCard', () => {
  afterEach(() => {
    cleanup();
  });

  it('shows the in-progress state with streamed text while generating', () => {
    render(
      <ChannelCanvasAiPreviewCard
        preview={reduceChannelCanvasAiPreview(createGeneratingPreview(), { text: '<p>已流出的部分内容', type: 'appendDraftText' })}
        onApply={vi.fn()}
        onDiscard={vi.fn()}
        onRegenerate={vi.fn()}
      />,
    );

    const card = screen.getByRole('region', { name: 'AI 草案预览：产品经理 Agent 产出' });
    expect(within(card).getByText('正在生成草案')).toBeTruthy();
    expect(within(card).getByText('已流出的部分内容')).toBeTruthy();
    expect(within(card).queryByRole('button', { name: '插入下方' })).toBeNull();
    expect(within(card).getByText('确认前不会写入文档 · 写入将记录来源与审计')).toBeTruthy();
  });

  it('renders the full draft, source chips and confirmation actions when ready', async () => {
    const onApply = vi.fn();
    const onDiscard = vi.fn();
    const onRegenerate = vi.fn();

    render(
      <ChannelCanvasAiPreviewCard
        preview={createReadyPreview()}
        onApply={onApply}
        onDiscard={onDiscard}
        onRegenerate={onRegenerate}
      />,
    );

    const card = screen.getByRole('region', { name: 'AI 草案预览：产品经理 Agent 产出' });
    expect(within(card).getByText('产品经理 Agent')).toBeTruthy();
    expect(within(card).getByText('草案待确认')).toBeTruthy();
    expect(within(card).getByText('预算委员会需要能复述的成功指标。', { exact: false })).toBeTruthy();

    const sources = within(card).getByRole('group', { name: '草案来源' });
    expect(within(sources).getByText('agent:document-agent-product_manager')).toBeTruthy();
    expect(within(sources).getByText('canvas:canvas-channel-sales-idea_validation')).toBeTruthy();

    expect(within(card).queryByRole('button', { name: '替换原文' })).toBeNull();

    await userEvent.click(within(card).getByRole('button', { name: '插入下方' }));
    expect(onApply).toHaveBeenCalledWith('insert_below');

    await userEvent.click(within(card).getByRole('button', { name: '重写' }));
    expect(onRegenerate).toHaveBeenCalledTimes(1);

    await userEvent.click(within(card).getByRole('button', { name: '丢弃' }));
    expect(onDiscard).toHaveBeenCalledTimes(1);
  });

  it('offers replace only when the preview targets an existing block', async () => {
    const onApply = vi.fn();

    render(
      <ChannelCanvasAiPreviewCard
        preview={createReadyPreview({ targetBlockId: 'block-target' })}
        onApply={onApply}
        onDiscard={vi.fn()}
        onRegenerate={vi.fn()}
      />,
    );

    const card = screen.getByRole('region', { name: 'AI 草案预览：产品经理 Agent 产出' });
    await userEvent.click(within(card).getByRole('button', { name: '替换原文' }));
    expect(onApply).toHaveBeenCalledWith('replace');
  });

  it('keeps dangerous markup out of the rendered draft body', () => {
    render(
      <ChannelCanvasAiPreviewCard
        preview={createReadyPreview({ draftBody: '<p>安全内容</p><script>window.alert("x")</script>' })}
        onApply={vi.fn()}
        onDiscard={vi.fn()}
        onRegenerate={vi.fn()}
      />,
    );

    const card = screen.getByRole('region', { name: 'AI 草案预览：产品经理 Agent 产出' });
    expect(within(card).getByText('安全内容')).toBeTruthy();
    expect(card.querySelector('script')).toBeNull();
  });
});
