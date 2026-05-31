import { describe, expect, it } from 'vitest';
import {
  buildChannelWorkflowCommandPreview,
  channelWorkflowCommandRegistry,
  parseChannelWorkflowCommand,
} from './channelWorkflowCommands';

describe('channel workflow command registry', () => {
  it('parses registered channel slash commands into deterministic previews', () => {
    const preview = buildChannelWorkflowCommandPreview('/signal 预算审批材料缺口');

    expect(preview).toEqual({
      commandId: 'signal',
      isReady: true,
      label: '标记为信号',
      payload: '预算审批材料缺口',
      riskLevel: 'L1',
      slash: '/signal',
      summary: '将“预算审批材料缺口”标记为频道信号，进入机会雷达候选证据。',
      target: '频道信号',
    });
  });

  it('keeps the registry scoped to supported channel commands', () => {
    expect(channelWorkflowCommandRegistry.map((command) => command.slash)).toEqual([
      '/signal',
      '/idea',
      '/research',
      '/decision',
      '/experiment',
    ]);
    expect(parseChannelWorkflowCommand('/unknown 做点什么')).toBeUndefined();
  });

  it('requires command payload before it is executable', () => {
    expect(buildChannelWorkflowCommandPreview('/research')).toMatchObject({
      commandId: 'research',
      isReady: false,
      payload: '',
      summary: '输入研究问题后，将生成 AI 调研任务预览。',
    });
  });
});
