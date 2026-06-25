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
      'project_brd',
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

  it('creates a project BRD canvas template with fixed business requirement blocks', () => {
    const result = createChannelCanvasFromTemplate({
      actorId: 'member-sales-owner',
      channelId: 'channel-project-owned-cars',
      now: '2026-06-24T08:00:00.000Z',
      templateId: 'project_brd',
    });

    expect(result?.canvas).toMatchObject({
      channelId: 'channel-project-owned-cars',
      directoryPath: ['频道文档', '项目立项'],
      purpose: 'custom',
      title: '项目业务需求文档',
    });
    expect(result?.canvas.sourceRefs).toContain('template:channel_canvas:project_brd');
    expect(result?.blocks.map((block) => block.title)).toEqual([
      '市场机会',
      '用户 / 客户问题',
      '战略或业绩支撑',
      '核心假设证据',
      '业务目标与成功指标',
      '过程目标',
      '范围与非范围',
      '方案策略',
      '需求轮廓',
      '里程碑计划',
      '风险与依赖',
      '完成标准',
      '资源与成本估算',
    ]);
    expect(result?.blocks.every((block) => !block.body.includes('本模板块为项目立项固定块'))).toBe(true);
  });
});
