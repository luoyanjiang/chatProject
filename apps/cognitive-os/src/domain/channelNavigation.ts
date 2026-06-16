import type { Channel, ChannelThread } from './types';

export type ChannelNavigationGroupKey = 'domain' | 'department' | 'personal' | 'management';
export type ChannelListNavigationGroupKey = Exclude<ChannelNavigationGroupKey, 'management'>;
export type CollapsibleChannelNavigationGroupKey = ChannelListNavigationGroupKey;
export type ChannelTreeExpansionState = Record<CollapsibleChannelNavigationGroupKey, boolean>;

export interface ChannelNavigationGroup {
  key: ChannelNavigationGroupKey;
  label: string;
  description: string;
}

export interface ChannelNavigationNode {
  id: string;
  label: string;
  channelId?: string;
  children?: ChannelNavigationNode[];
  unreadBadgeCount?: number;
}

export type ChannelNavigationTree = Record<ChannelListNavigationGroupKey, ChannelNavigationNode[]>;

export const channelNavigationGroups: ChannelNavigationGroup[] = [
  {
    key: 'domain',
    label: '领域频道',
    description: '业务、产品、技术等长期领域讨论频道。',
  },
  {
    key: 'department',
    label: '部门频道',
    description: '围绕职能团队、职责边界和跨领域协作形成的部门频道。',
  },
  {
    key: 'personal',
    label: '个人频道',
    description: '只在个人工作区内生效的私有频道和个人自动化入口。',
  },
  {
    key: 'management',
    label: '频道管理',
    description: '系统管理人员维护频道目录、成员和治理默认值。',
  },
];

export const defaultChannelTreeExpansion: ChannelTreeExpansionState = {
  department: true,
  domain: true,
  personal: true,
};

export type ChannelNavigationGroups = Record<ChannelNavigationGroupKey, Channel[]>;

export interface BuildChannelNavigationTreeOptions {
  activeActorId?: string;
  threads?: ChannelThread[];
}

const channelNavigationDisplayById: Record<
  string,
  {
    group: ChannelListNavigationGroupKey;
    label: string;
  }
> = {
  'channel-c2b': {
    group: 'domain',
    label: 'C2B业务',
  },
  'channel-customer-insight': {
    group: 'department',
    label: '用户产品',
  },
  'channel-llm': {
    group: 'department',
    label: '中台产品',
  },
  'channel-owned': {
    group: 'domain',
    label: '自营业务',
  },
  'channel-review': {
    group: 'department',
    label: '增长策略',
  },
  'channel-sales': {
    group: 'domain',
    label: 'B2C业务',
  },
  'channel-tech': {
    group: 'department',
    label: '技术部',
  },
  'channel-personal-member-sales-owner': {
    group: 'personal',
    label: '个人频道',
  },
};

const projectParentDomainByChannelId: Record<string, string> = {
  'channel-car-purchase': 'channel-sales',
  'channel-franchise': 'channel-owned',
};

const defaultProjectParentDomainId = 'channel-sales';

const isProjectChannel = (channel: Pick<Channel, 'type'>) => channel.type === '项目型';

const isVisibleNavigationChannel = (channel: Channel) => channel.status !== 'Archived';

const isTopLevelNavigationChannel = (channel: Channel) =>
  isVisibleNavigationChannel(channel) && !isProjectChannel(channel);

export function getChannelNavigationLabel(channel: Pick<Channel, 'id' | 'name'>): string {
  return channelNavigationDisplayById[channel.id]?.label ?? channel.name;
}

export function resolveChannelNavigationGroup(
  channel: Pick<Channel, 'id' | 'name' | 'type' | 'status'>,
): ChannelListNavigationGroupKey {
  const displayConfig = channelNavigationDisplayById[channel.id];
  if (displayConfig) {
    return displayConfig.group;
  }

  const searchable = `${channel.name} ${channel.type} ${channel.status}`.toLocaleLowerCase();

  if (channel.id.startsWith('channel-personal-') || searchable.includes('个人')) {
    return 'personal';
  }

  if (
    searchable.includes('技术') ||
    searchable.includes('产品') ||
    searchable.includes('增长') ||
    searchable.includes('部门')
  ) {
    return 'department';
  }

  return 'domain';
}

export function buildChannelNavigationGroups(channels: Channel[]): ChannelNavigationGroups {
  return channels.filter(isTopLevelNavigationChannel).reduce<ChannelNavigationGroups>(
    (groups, channel) => {
      groups[resolveChannelNavigationGroup(channel)].push(channel);
      return groups;
    },
    {
      department: [],
      domain: [],
      management: [],
      personal: [],
    },
  );
}

export function buildChannelUnreadBadgeCounts({
  activeActorId,
  channels,
  threads = [],
}: {
  activeActorId?: string;
  channels: Channel[];
  threads?: ChannelThread[];
}) {
  if (!activeActorId) {
    return new Map<string, number>();
  }

  const visibleChannelIds = new Set(channels.filter(isVisibleNavigationChannel).map((channel) => channel.id));

  return threads.reduce<Map<string, number>>((counts, thread) => {
    if (
      thread.status === 'archived' ||
      !visibleChannelIds.has(thread.channelId) ||
      !thread.unreadByUserIds.includes(activeActorId)
    ) {
      return counts;
    }

    counts.set(thread.channelId, (counts.get(thread.channelId) ?? 0) + 1);
    return counts;
  }, new Map());
}

const resolveUnreadBadgeCount = (counts: Map<string, number>, channelId: string) => {
  const count = counts.get(channelId) ?? 0;
  return count > 0 ? count : undefined;
};

export function buildChannelNavigationTree(
  channels: Channel[],
  options: BuildChannelNavigationTreeOptions = {},
): ChannelNavigationTree {
  const activeChannels = channels.filter(isVisibleNavigationChannel);
  const channelById = new Map(activeChannels.map((channel) => [channel.id, channel]));
  const topLevelChannels = activeChannels.filter((channel) => !isProjectChannel(channel));
  const activeTopLevelChannelIds = new Set(topLevelChannels.map((channel) => channel.id));
  const unreadBadgeCounts = buildChannelUnreadBadgeCounts({
    activeActorId: options.activeActorId,
    channels,
    threads: options.threads,
  });
  const projectChildrenByParentId = activeChannels.filter(isProjectChannel).reduce<Map<string, Channel[]>>(
    (childrenByParentId, channel) => {
      const parentDomainId = projectParentDomainByChannelId[channel.id] ?? defaultProjectParentDomainId;

      if (!activeTopLevelChannelIds.has(parentDomainId)) {
        return childrenByParentId;
      }

      const children = childrenByParentId.get(parentDomainId) ?? [];
      children.push(channel);
      childrenByParentId.set(parentDomainId, children);
      return childrenByParentId;
    },
    new Map(),
  );

  const domainNodes = ['channel-sales', 'channel-owned', 'channel-c2b']
    .filter((channelId) => activeTopLevelChannelIds.has(channelId))
    .map((channelId): ChannelNavigationNode => {
      const channel = channelById.get(channelId)!;
      return {
        id: `nav-${channelId}`,
        channelId,
        children: (projectChildrenByParentId.get(channelId) ?? []).map((projectChannel) => ({
          id: `nav-${projectChannel.id}`,
          channelId: projectChannel.id,
          label: getChannelNavigationLabel(projectChannel),
          unreadBadgeCount: resolveUnreadBadgeCount(unreadBadgeCounts, projectChannel.id),
        })),
        label: getChannelNavigationLabel(channel),
        unreadBadgeCount: resolveUnreadBadgeCount(unreadBadgeCounts, channelId),
      };
    });

  const departmentNodes = ['channel-review', 'channel-customer-insight', 'channel-llm', 'channel-tech']
    .filter((channelId) => activeTopLevelChannelIds.has(channelId))
    .map((channelId): ChannelNavigationNode => {
      const channel = channelById.get(channelId)!;
      return {
        id: `nav-${channelId}`,
        channelId,
        label: getChannelNavigationLabel(channel),
        unreadBadgeCount: resolveUnreadBadgeCount(unreadBadgeCounts, channelId),
      };
    });
  const personalNodes = ['channel-personal-member-sales-owner']
    .filter((channelId) => activeTopLevelChannelIds.has(channelId))
    .map((channelId): ChannelNavigationNode => {
      const channel = channelById.get(channelId)!;
      return {
        id: `nav-${channelId}`,
        channelId,
        label: getChannelNavigationLabel(channel),
        unreadBadgeCount: resolveUnreadBadgeCount(unreadBadgeCounts, channelId),
      };
    });

  for (const channel of topLevelChannels) {
    const configured = channelNavigationDisplayById[channel.id];
    if (configured) {
      continue;
    }

    const group = resolveChannelNavigationGroup(channel);
    const node = {
      id: `nav-${channel.id}`,
      channelId: channel.id,
      label: getChannelNavigationLabel(channel),
      unreadBadgeCount: resolveUnreadBadgeCount(unreadBadgeCounts, channel.id),
    };
    if (group === 'department') {
      departmentNodes.push(node);
    } else if (group === 'personal') {
      personalNodes.push(node);
    } else {
      domainNodes.push(node);
    }
  }

  return {
    department: departmentNodes,
    domain: domainNodes,
    personal: personalNodes,
  };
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
