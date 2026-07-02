import { describe, expect, it } from 'vitest';
import { createChannelCanvasFromTemplate } from './channelCanvasTemplates';
import { evaluateChannelCanvasBlockDeletion } from './channelCanvasTemplateGuards';

describe('channelCanvasTemplateGuards', () => {
  it('blocks deletion of fixed project BRD template blocks', () => {
    const projectBrd = createChannelCanvasFromTemplate({
      actorId: 'member-owner',
      channelId: 'channel-project-owned-cars',
      now: '2026-07-02T08:00:00.000Z',
      templateId: 'project_brd',
    });

    expect(projectBrd).toBeDefined();
    const result = evaluateChannelCanvasBlockDeletion({
      block: projectBrd!.blocks[0],
      canvas: projectBrd!.canvas,
    });

    expect(result.allowed).toBe(false);
    if (result.allowed) {
      throw new Error('Expected fixed project BRD template block deletion to be blocked.');
    }
    expect(result.reasonCode).toBe('PROJECT_BRD_FIXED_TEMPLATE_BLOCK');
    expect(result.message).toContain('项目立项模板固定块不能删除');
  });

  it('allows user-added blocks inside project BRD documents', () => {
    const projectBrd = createChannelCanvasFromTemplate({
      actorId: 'member-owner',
      channelId: 'channel-project-owned-cars',
      now: '2026-07-02T08:00:00.000Z',
      templateId: 'project_brd',
    });
    const addedBlock = {
      ...projectBrd!.blocks[0],
      id: 'canvas-block-user-note',
      sourceRefs: ['channel:channel-project-owned-cars', 'canvas:user-added'],
      title: '补充材料',
    };

    expect(evaluateChannelCanvasBlockDeletion({ block: addedBlock, canvas: projectBrd!.canvas })).toEqual({
      allowed: true,
    });
  });

  it('does not apply project BRD deletion locks to other canvas templates', () => {
    const opportunityBrief = createChannelCanvasFromTemplate({
      actorId: 'member-owner',
      channelId: 'channel-b2c',
      now: '2026-07-02T08:00:00.000Z',
      templateId: 'opportunity_brief',
    });

    expect(opportunityBrief).toBeDefined();
    expect(
      evaluateChannelCanvasBlockDeletion({
        block: opportunityBrief!.blocks[0],
        canvas: opportunityBrief!.canvas,
      }),
    ).toEqual({
      allowed: true,
    });
  });
});
