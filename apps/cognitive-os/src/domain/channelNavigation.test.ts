import { describe, expect, it } from 'vitest';
import { channels } from './sampleData';
import {
  buildChannelNavigationGroups,
  channelNavigationGroups,
  resolveChannelNavigationGroup,
} from './channelNavigation';

describe('channel navigation grouping', () => {
  it('splits channels into domain channels, project channels, and a management entry', () => {
    expect(channelNavigationGroups.map((group) => group.label)).toEqual(['领域频道', '项目频道', '频道管理']);
    expect(resolveChannelNavigationGroup(channels[0])).toBe('domain');
    expect(resolveChannelNavigationGroup(channels[1])).toBe('domain');
    expect(resolveChannelNavigationGroup(channels[2])).toBe('project');

    const groups = buildChannelNavigationGroups(channels);

    expect(groups.domain.map((channel) => channel.id)).toEqual(['channel-sales', 'channel-customer-insight']);
    expect(groups.project.map((channel) => channel.id)).toEqual(['channel-review']);
    expect(groups.management).toEqual([]);
  });
});
