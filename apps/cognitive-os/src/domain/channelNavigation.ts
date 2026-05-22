import type { Channel } from './types';

export type ChannelNavigationGroupKey = 'domain' | 'project' | 'management';
export type ChannelListNavigationGroupKey = Exclude<ChannelNavigationGroupKey, 'management'>;
export type CollapsibleChannelNavigationGroupKey = ChannelListNavigationGroupKey;
export type ChannelTreeExpansionState = Record<CollapsibleChannelNavigationGroupKey, boolean>;

export interface ChannelNavigationGroup {
  key: ChannelNavigationGroupKey;
  label: string;
  description: string;
}

export const channelNavigationGroups: ChannelNavigationGroup[] = [
  {
    key: 'domain',
    label: '领域频道',
    description: '业务、产品、技术等长期领域讨论频道。',
  },
  {
    key: 'project',
    label: '项目频道',
    description: '围绕项目上线、交接、复盘和阶段结果的频道。',
  },
  {
    key: 'management',
    label: '频道管理',
    description: '系统管理人员维护频道目录、成员和治理默认值。',
  },
];

export const defaultChannelTreeExpansion: ChannelTreeExpansionState = {
  domain: true,
  project: true,
};

export type ChannelNavigationGroups = Record<ChannelNavigationGroupKey, Channel[]>;

export function resolveChannelNavigationGroup(channel: Pick<Channel, 'name' | 'type' | 'status'>): ChannelListNavigationGroupKey {
  const searchable = `${channel.name} ${channel.type} ${channel.status}`.toLocaleLowerCase();

  if (
    searchable.includes('复盘') ||
    searchable.includes('项目') ||
    searchable.includes('专项') ||
    searchable.includes('review')
  ) {
    return 'project';
  }

  return 'domain';
}

export function buildChannelNavigationGroups(channels: Channel[]): ChannelNavigationGroups {
  return channels.filter((channel) => channel.status !== 'Archived').reduce<ChannelNavigationGroups>(
    (groups, channel) => {
      groups[resolveChannelNavigationGroup(channel)].push(channel);
      return groups;
    },
    {
      domain: [],
      management: [],
      project: [],
    },
  );
}

export function toggleChannelTreeGroup(
  expansion: ChannelTreeExpansionState,
  group: CollapsibleChannelNavigationGroupKey,
): ChannelTreeExpansionState {
  return {
    ...expansion,
    [group]: !expansion[group],
  };
}
