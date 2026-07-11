import { describe, expect, it } from 'vitest';
import {
  buildChannelHeaderTabGroups,
  isChannelHeaderOverflowActive,
  isChannelHeaderStageActive,
} from './channelHeaderTabsModel';
import { channelWorkspaceTabs } from './workspaceNavigation';

describe('channelHeaderTabsModel', () => {
  it('单行频道头直接展示 讨论 / 文档 / Lists 三个主 tab', () => {
    const groups = buildChannelHeaderTabGroups({ channelId: 'channel-sales', channelType: '领域型' });

    expect(groups.primaryTabs.map((tab) => tab.key)).toEqual(['discussion', 'canvas', 'lists']);
  });

  it('具体项目频道主 tab 以「项目仪表盘」打头并追加「日历」；领域频道与项目管理频道不追加', () => {
    expect(
      buildChannelHeaderTabGroups({ channelId: 'channel-project-owned-cars', channelType: '项目型' }).primaryTabs.map(
        (tab) => tab.key,
      ),
    ).toEqual(['dashboard', 'discussion', 'canvas', 'lists', 'calendar']);

    expect(
      buildChannelHeaderTabGroups({ channelId: 'channel-sales', channelType: '领域型' }).primaryTabs.map(
        (tab) => tab.key,
      ),
    ).toEqual(['discussion', 'canvas', 'lists']);

    expect(
      buildChannelHeaderTabGroups({ channelId: 'channel-project-management', channelType: '项目型' }).primaryTabs.map(
        (tab) => tab.key,
      ),
    ).toEqual(['discussion', 'canvas', 'lists']);
  });

  it('项目频道的「项目阶段」组收进 阶段▾ 下拉（沿用现状：项目频道不含 每日洞察）', () => {
    const groups = buildChannelHeaderTabGroups({
      channelId: 'channel-project-owned-cars',
      channelType: '项目型',
    });

    expect(groups.stageTabs.map((tab) => tab.key)).toEqual([
      'summary',
      'priority',
      'ideas',
      'validation',
      'package',
      'handoff',
      'workOrders',
      'review',
      'knowledge',
    ].filter((key) => key !== 'summary'));
  });

  it('非项目频道与项目管理频道沿用现状：不显示 阶段▾ 下拉', () => {
    expect(
      buildChannelHeaderTabGroups({ channelId: 'channel-sales', channelType: '领域型' }).stageTabs,
    ).toEqual([]);
    expect(
      buildChannelHeaderTabGroups({ channelId: 'channel-project-management', channelType: '项目型' }).stageTabs,
    ).toEqual([]);
  });

  it('⋯溢出收纳 工作台 与 频道治理', () => {
    const groups = buildChannelHeaderTabGroups({ channelId: 'channel-sales', channelType: '领域型' });

    expect(groups.overflowTabs.map((tab) => tab.key)).toEqual(['workbench', 'governance']);
  });

  it('项目频道分组覆盖除 每日洞察 外的全部 channelWorkspaceTabs（一个不丢）', () => {
    const groups = buildChannelHeaderTabGroups({
      channelId: 'channel-project-owned-cars',
      channelType: '项目型',
    });
    const coveredKeys = new Set(
      [...groups.primaryTabs, ...groups.stageTabs, ...groups.overflowTabs].map((tab) => tab.key),
    );

    for (const tab of channelWorkspaceTabs) {
      if (tab.key === 'summary') {
        continue;
      }

      expect(coveredKeys.has(tab.key)).toBe(true);
    }
  });

  it('判定 阶段▾ 与 ⋯ 触发器的激活态', () => {
    const groups = buildChannelHeaderTabGroups({
      channelId: 'channel-project-owned-cars',
      channelType: '项目型',
    });

    expect(isChannelHeaderStageActive(groups, 'package')).toBe(true);
    expect(isChannelHeaderStageActive(groups, 'discussion')).toBe(false);

    expect(isChannelHeaderOverflowActive(groups, 'workbench', false)).toBe(true);
    expect(isChannelHeaderOverflowActive(groups, 'governance', false)).toBe(true);
    expect(isChannelHeaderOverflowActive(groups, 'discussion', true)).toBe(true);
    expect(isChannelHeaderOverflowActive(groups, 'discussion', false)).toBe(false);
  });
});
