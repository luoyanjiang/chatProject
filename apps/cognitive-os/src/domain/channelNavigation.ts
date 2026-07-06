import type { Channel, ChannelThread } from './types';
import {
  projectManagementScenarioTabs,
  type ProjectManagementScenarioGroupKey,
  type ProjectManagementScenarioKey,
} from './projectPriority';

export type ChannelNavigationGroupKey = 'domain' | 'project' | 'department' | 'personal' | 'management';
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
  projectManagementScenario?: ProjectManagementScenarioKey;
  projectManagementScenarioGroup?: ProjectManagementScenarioGroupKey;
  unreadBadgeCount?: number;
}

export interface ChannelNavigationSelection {
  projectManagementScenario?: ProjectManagementScenarioKey;
}

export type ChannelNavigationTree = Record<ChannelListNavigationGroupKey, ChannelNavigationNode[]>;

export const channelNavigationGroups: ChannelNavigationGroup[] = [
  {
    key: 'domain',
    label: '领域频道',
    description: '业务、产品、技术等长期领域讨论频道。',
  },
  {
    key: 'project',
    label: '项目频道',
    description: '跨领域项目、立项评估、优先级排序和交接准备频道。',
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
  project: true,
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
  'channel-project-management': {
    group: 'project',
    label: '项目管理',
  },
  'channel-franchise': {
    group: 'domain',
    label: '加盟商专项',
  },
};

const isVisibleNavigationChannel = (channel: Channel) => channel.status !== 'Archived';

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

  if (channel.type === '项目型') {
    return channel.id === 'channel-project-management' ? 'project' : 'domain';
  }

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
  return channels.filter(isVisibleNavigationChannel).reduce<ChannelNavigationGroups>(
    (groups, channel) => {
      groups[resolveChannelNavigationGroup(channel)].push(channel);
      return groups;
    },
    {
      department: [],
      domain: [],
      management: [],
      personal: [],
      project: [],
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
  const activeChannelIds = new Set(activeChannels.map((channel) => channel.id));
  const unreadBadgeCounts = buildChannelUnreadBadgeCounts({
    activeActorId: options.activeActorId,
    channels,
    threads: options.threads,
  });

  const createChannelNode = (channelId: string): ChannelNavigationNode => {
    const channel = channelById.get(channelId)!;
    return {
      id: `nav-${channelId}`,
      channelId,
      label: getChannelNavigationLabel(channel),
      unreadBadgeCount: resolveUnreadBadgeCount(unreadBadgeCounts, channelId),
    };
  };

  const buildOrderedNodes = (
    orderedChannelIds: string[],
    group: ChannelListNavigationGroupKey,
    {
      excludeChannelIds = new Set<string>(),
    }: {
      excludeChannelIds?: Set<string>;
    } = {},
  ): ChannelNavigationNode[] => {
    const orderedChannelIdSet = new Set(orderedChannelIds);
    const configuredNodes = orderedChannelIds
      .filter((channelId) => activeChannelIds.has(channelId) && !excludeChannelIds.has(channelId))
      .map(createChannelNode);
    const appendedNodes = activeChannels
      .filter(
        (channel) =>
          !orderedChannelIdSet.has(channel.id) &&
          !excludeChannelIds.has(channel.id) &&
          resolveChannelNavigationGroup(channel) === group,
      )
      .map((channel) => createChannelNode(channel.id));

    return [...configuredNodes, ...appendedNodes];
  };

  const projectChannelOrder = [
    'channel-project-owned-cars',
    'channel-project-category-motion',
    'channel-project-dcn',
    'channel-store-sales',
    'channel-franchise',
    'channel-dealer-model',
    'channel-project-c2c',
  ];
  const projectChannelOrderIndex = new Map(projectChannelOrder.map((channelId, index) => [channelId, index]));
  const orderedProjectChannels = activeChannels
    .filter((channel) => channel.type === '项目型' && channel.id !== 'channel-project-management')
    .sort(
      (left, right) =>
        (projectChannelOrderIndex.get(left.id) ?? Number.MAX_SAFE_INTEGER) -
          (projectChannelOrderIndex.get(right.id) ?? Number.MAX_SAFE_INTEGER) ||
        getChannelNavigationLabel(left).localeCompare(getChannelNavigationLabel(right), 'zh-Hans-CN'),
    );
  const projectChildrenByDomainChannelId = orderedProjectChannels.reduce<Map<string, string[]>>((children, channel) => {
    const domainParentId = channel.sectionIds?.find((sectionId) => {
      const parentChannel = channelById.get(sectionId);
      return parentChannel && resolveChannelNavigationGroup(parentChannel) === 'domain';
    });

    if (!domainParentId) {
      return children;
    }

    children.set(domainParentId, [...(children.get(domainParentId) ?? []), channel.id]);
    return children;
  }, new Map());
  const nestedProjectChannelIds = new Set([...projectChildrenByDomainChannelId.values()].flat());
  const standaloneProjectChannelIds = orderedProjectChannels
    .map((channel) => channel.id)
    .filter((channelId) => !nestedProjectChannelIds.has(channelId));
  const domainNodes = buildOrderedNodes(
    ['channel-sales', 'channel-owned', 'channel-c2b', ...standaloneProjectChannelIds],
    'domain',
    {
      excludeChannelIds: nestedProjectChannelIds,
    },
  ).map((node) => {
    const childChannelIds = node.channelId ? projectChildrenByDomainChannelId.get(node.channelId) ?? [] : [];

    if (childChannelIds.length === 0) {
      return node;
    }

    return {
      ...node,
      children: childChannelIds.filter((channelId) => activeChannelIds.has(channelId)).map(createChannelNode),
    };
  });

  const projectManagementChannelId = 'channel-project-management';
  const projectNodes = activeChannelIds.has(projectManagementChannelId)
    ? projectManagementScenarioTabs.map((scenario) => ({
        id: `nav-${projectManagementChannelId}-${scenario.key}`,
        channelId: projectManagementChannelId,
        label: scenario.label,
        projectManagementScenario: scenario.key,
        projectManagementScenarioGroup: scenario.group,
      }))
    : buildOrderedNodes([projectManagementChannelId], 'project');

  const departmentNodes = buildOrderedNodes(
    ['channel-review', 'channel-customer-insight', 'channel-llm', 'channel-tech'],
    'department',
  );

  const personalNodes = buildOrderedNodes(['channel-personal-member-sales-owner'], 'personal');

  return {
    department: departmentNodes,
    domain: domainNodes,
    personal: personalNodes,
    project: projectNodes,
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
