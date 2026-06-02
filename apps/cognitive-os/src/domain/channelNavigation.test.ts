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
    expect(channelNavigationGroups.map((group) => group.label)).toEqual(['领域频道', '部门频道', '频道管理']);
    expect(resolveChannelNavigationGroup(channels[0])).toBe('domain');

    const groups = buildChannelNavigationGroups(channels);

    expect(groups.domain.map((channel) => channel.id)).toEqual(['channel-sales', 'channel-owned', 'channel-c2b']);
    expect(groups.department.map((channel) => channel.id)).toEqual([
      'channel-tech',
      'channel-llm',
      'channel-customer-insight',
      'channel-review',
    ]);
    expect(groups.management).toEqual([]);
  });

  it('keeps channel tree groups expanded by default and toggles each branch independently', () => {
    expect(defaultChannelTreeExpansion).toEqual({
      department: true,
      domain: true,
    });

    expect(toggleChannelTreeGroup(defaultChannelTreeExpansion, 'domain')).toEqual({
      department: true,
      domain: false,
    });
    expect(toggleChannelTreeGroup(defaultChannelTreeExpansion, 'department')).toEqual({
      department: false,
      domain: true,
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
    expect(groups.department.every((channel) => channel.status !== 'Archived')).toBe(true);
  });
});
