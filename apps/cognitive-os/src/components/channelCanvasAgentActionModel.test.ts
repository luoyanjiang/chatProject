import { describe, expect, it } from 'vitest';
import {
  createChannelCanvasManagedAgentActionBody,
  createChannelCanvasRoleAgentActionBody,
} from './channelCanvasAgentActionModel';
import type { ChannelCanvas, ChannelCanvasBlock, ManagedAgentDefinition } from '../domain/types';

const canvas: ChannelCanvas = {
  channelId: 'channel-sales',
  createdAt: '2026-05-23T09:00:00.000Z',
  createdBy: 'member-sales-owner',
  id: 'canvas-1',
  purpose: 'idea_validation',
  sourceRefs: [],
  status: 'active',
  title: 'Idea 验证文档',
  updatedAt: '2026-05-23T09:00:00.000Z',
};

const blocks: ChannelCanvasBlock[] = [
  {
    body: '<p>目标用户是 B2C 增长负责人</p>',
    canvasId: 'canvas-1',
    channelId: 'channel-sales',
    createdAt: '2026-05-23T09:00:00.000Z',
    createdBy: 'member-sales-owner',
    id: 'block-1',
    kind: 'note',
    linkedIdeaIds: [],
    linkedSignalIds: [],
    order: 1,
    sourceRefs: [],
    title: '目标用户',
    updatedAt: '2026-05-23T09:00:00.000Z',
  },
];

describe('channel canvas agent action model', () => {
  it('creates role agent output with document context and escaped prompts', () => {
    const body = createChannelCanvasRoleAgentActionBody('product_manager', '<script>坏输入</script>', {
      blocks,
      canvas,
    });

    expect(body).toContain('产品经理');
    expect(body).toContain('Idea 验证文档');
    expect(body).toContain('目标用户');
    expect(body).toContain('&amp;lt;script&amp;gt;坏输入&amp;lt;/script&amp;gt;');
  });

  it('creates managed agent output with responsibilities and scope', () => {
    const agent: ManagedAgentDefinition = {
      id: 'agent-1',
      mode: '协作',
      name: '商业分析 Agent',
      responsibility: '评估 ROI <高风险>',
      scope: '仅当前频道',
      source: 'internal',
      status: 'active',
      templateName: '商业分析',
    };

    const body = createChannelCanvasManagedAgentActionBody(agent, '补充商业测算', { blocks, canvas });

    expect(body).toContain('商业分析 Agent');
    expect(body).toContain('补充商业测算');
    expect(body).toContain('仅当前频道');
    expect(body).toContain('评估 ROI &amp;lt;高风险&amp;gt;');
  });
});
