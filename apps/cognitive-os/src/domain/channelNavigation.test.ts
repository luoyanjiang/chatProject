import { describe, expect, it } from 'vitest';
import { channels } from './sampleData';
import {
  buildChannelNavigationGroups,
  channelNavigationGroups,
  defaultChannelTreeExpansion,
  resolveChannelNavigationGroup,
  toggleChannelTreeGroup,
} from './channelNavigation';

describe('channel navigation grouping', () => {
  it('builds the requested tree navigation under the channel root', () => {
    expect(channelNavigationGroups.map((group) => group.label)).toEqual(['领域频道', '项目频道', '频道管理']);
    expect(resolveChannelNavigationGroup(channels[0])).toBe('domain');

    const groups = buildChannelNavigationGroups(channels);

    expect(groups.domain.map((channel) => channel.name)).toEqual(['B2C', '自营', 'C2B', '技术', '大模型', '产品']);
    expect(groups.project.map((channel) => channel.name)).toEqual(['收车专项', '加盟商专项', '用户体验专项']);
    expect(groups.management).toEqual([]);
  });

  it('keeps channel tree groups expanded by default and toggles each branch independently', () => {
    expect(defaultChannelTreeExpansion).toEqual({
      domain: true,
      project: true,
    });

    expect(toggleChannelTreeGroup(defaultChannelTreeExpansion, 'domain')).toEqual({
      domain: false,
      project: true,
    });
    expect(toggleChannelTreeGroup(defaultChannelTreeExpansion, 'project')).toEqual({
      domain: true,
      project: false,
    });
  });

  it('keeps archived channels out of the active navigation tree', () => {
    const groups = buildChannelNavigationGroups([
      ...channels,
      {
        ...channels[0],
        id: 'channel-archived-b2c',
        name: '归档 B2C',
        status: 'Archived',
      },
    ]);

    expect(groups.domain.map((channel) => channel.id)).not.toContain('channel-archived-b2c');
    expect(groups.project.every((channel) => channel.status !== 'Archived')).toBe(true);
  });
});
