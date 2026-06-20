import { describe, expect, it } from 'vitest';
import {
  channelCanvasTemplates,
  createChannelCanvasFromTemplate,
} from './channelCanvasTemplates';

describe('channelCanvasTemplates', () => {
  it('exposes compact templates for SignalHub channel documents', () => {
    expect(channelCanvasTemplates.map((template) => template.id)).toEqual([
      'opportunity_brief',
      'decision_record',
      'retro_note',
    ]);
    expect(channelCanvasTemplates.every((template) => template.blocks.length >= 2)).toBe(true);
  });

  it('creates a channel canvas and ordered blocks from a template', () => {
    const result = createChannelCanvasFromTemplate({
      actorId: 'member-sales-owner',
      channelId: 'channel-sales',
      now: '2026-06-20T08:00:00.000Z',
      templateId: 'opportunity_brief',
    });

    expect(result?.canvas).toMatchObject({
      channelId: 'channel-sales',
      directoryPath: ['频道文档', '机会档案'],
      purpose: 'opportunity_discovery',
      title: '机会 Brief',
    });
    expect(result?.canvas.sourceRefs).toContain('template:channel_canvas:opportunity_brief');
    expect(result?.blocks.map((block) => [block.order, block.title, block.kind])).toEqual([
      [1, '机会摘要', 'note'],
      [2, '证据与缺口', 'evidence'],
      [3, '验证计划', 'experiment'],
    ]);
    expect(result?.blocks.every((block) => block.canvasId === result.canvas.id)).toBe(true);
  });
});
