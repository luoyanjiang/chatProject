import type {
  Channel,
  ChannelSmartLinkKey,
} from './types';

export type WorkspaceViewKey =
  | 'channels'
  | 'channelManagement'
  | 'dms'
  | 'huddles'
  | 'directory'
  | 'inbox'
  | 'search'
  | 'context'
  | 'diff'
  | 'radar'
  | 'actions'
  | 'ideas'
  | 'knowledge'
  | 'review'
  | 'package'
  | 'pipeline'
  | 'workOrders'
  | 'jobs'
  | 'agents'
  | 'assistant'
  | 'settings';

export type ChannelWorkspaceTabKey =
  | 'workbench'
  | 'dashboard'
  | 'discussion'
  | 'summary'
  | 'canvas'
  | 'lists'
  | 'calendar'
  | 'priority'
  | 'ideas'
  | 'validation'
  | 'package'
  | 'handoff'
  | 'workOrders'
  | 'review'
  | 'knowledge'
  | 'governance';

export type ChannelToolKey = Extract<ChannelWorkspaceTabKey, 'canvas' | 'lists'>;
export type ChannelToolDraftKey = 'folder' | 'workflow';
export type ChannelRightPanelEntryKey = 'context';
export type ChannelLifecycleStageKey = Exclude<
  ChannelWorkspaceTabKey,
  'workbench' | 'dashboard' | 'discussion' | 'calendar' | ChannelToolKey | 'governance'
>;
export type ChannelGovernanceEntryKey = Extract<ChannelWorkspaceTabKey, 'governance'>;

export type PrimaryWorkspaceKey =
  | 'channels'
  | 'dms'
  | 'huddles'
  | 'directory'
  | 'inbox'
  | 'search'
  | 'opportunities'
  | 'agents'
  | 'settings';

export type ChannelModuleViewKey = 'ideas' | 'package' | 'pipeline' | 'workOrders' | 'review' | 'knowledge';
export type OrganizationScope =
  | {
      kind: 'all';
    }
  | {
      kind: 'joined_channels';
    }
  | {
      kind: 'followed_channels';
    }
  | {
      kind: 'source_channel';
      channelId: string;
    };

export type ChannelNotificationLevel = 'all' | 'mentions' | 'digest' | 'mute';

export interface UserChannelPreference {
  channelId: string;
  isJoined: boolean;
  isFollowed: boolean;
  isPinned: boolean;
  lastVisitedAt?: string;
  notificationKeywords?: string[];
  notificationLevel?: ChannelNotificationLevel;
}

export interface ChannelWorkspaceTab {
  key: ChannelWorkspaceTabKey;
  label: string;
  description: string;
  view: WorkspaceViewKey;
  smartLink?: ChannelSmartLinkKey;
}

export type ChannelTool = ChannelWorkspaceTab & {
  key: ChannelToolKey;
};

export type ChannelLifecycleStage = ChannelWorkspaceTab & {
  key: ChannelLifecycleStageKey;
};

export type ChannelGovernanceEntry = ChannelWorkspaceTab & {
  key: ChannelGovernanceEntryKey;
};

export interface PrimaryWorkspaceItem {
  key: PrimaryWorkspaceKey;
  label: string;
  description: string;
}

export interface OrganizationScopeChannel {
  id: string;
  name: string;
}

export interface ChannelScopeOption<TChannel extends OrganizationScopeChannel = OrganizationScopeChannel> {
  channel: TChannel;
  preference: UserChannelPreference;
}

export interface ChannelRightPanelEntry {
  key: ChannelRightPanelEntryKey;
  label: string;
  description: string;
}

export const channelWorkspaceTabs: ChannelWorkspaceTab[] = [
  {
    key: 'workbench',
    label: '工作台',
    description: '频道运行概览、待处理事项、最近文档、Lists、工作流和抱团 follow-up。',
    view: 'channels',
  },
  {
    key: 'dashboard',
    label: '项目仪表盘',
    description: '项目整体进度、目标、里程碑、待办、团队与例会机制的一屏总览。',
    view: 'channels',
  },
  {
    key: 'discussion',
    label: '讨论',
    description: '频道 IM 讨论、参与人和即时 AI 介入。',
    view: 'channels',
  },
  {
    key: 'summary',
    label: '每日洞察',
    description: '每日摘要、外部信号、关系、模式、场景和开放问题。',
    view: 'channels',
    smartLink: 'summary',
  },
  {
    key: 'canvas',
    label: '文档',
    description: '频道长期上下文、证据、假设、实验和决策文档。',
    view: 'channels',
  },
  {
    key: 'lists',
    label: 'Lists',
    description: '频道内信号、实验、决策和风险追踪表。',
    view: 'channels',
  },
  {
    key: 'calendar',
    label: '日历',
    description: '本项目 item 的计划截止 / 完成关键日期月历视图。',
    view: 'channels',
  },
  {
    key: 'priority',
    label: '项目优先级',
    description: '用 RICE、WSJF 和成本收益模型管理项目立项优先级。',
    view: 'channels',
  },
  {
    key: 'ideas',
    label: 'Idea 池',
    description: '本频道机会、候选 Idea、调研、评估和可行性论证。',
    view: 'ideas',
  },
  {
    key: 'validation',
    label: '可行性验证',
    description: '围绕研究任务、实验设计、假设验证和准入门推进 Idea。',
    view: 'ideas',
  },
  {
    key: 'package',
    label: '立项包',
    description: '本频道 Idea 转入立项流程前的质量门。',
    view: 'package',
  },
  {
    key: 'handoff',
    label: '项目交接',
    description: '把本频道立项包推送到 Plane、Jira、飞书等生产调度系统。',
    view: 'pipeline',
  },
  {
    key: 'workOrders',
    label: '生产工单',
    description: '查看立项通过后拆解出的 AI 执行工单、人工批准和执行状态。',
    view: 'workOrders',
  },
  {
    key: 'review',
    label: '复盘学习',
    description: '执行结果、学习信号和复盘动作。',
    view: 'review',
    smartLink: 'review',
  },
  {
    key: 'knowledge',
    label: '知识资产',
    description: '可交给知识管理系统抽取和沉淀的频道素材。',
    view: 'knowledge',
    smartLink: 'knowledge',
  },
  {
    key: 'governance',
    label: '频道治理',
    description: 'AI 角色、权限、跨频道推荐和高风险审批。',
    view: 'channels',
    smartLink: 'governance',
  },
];

export function isChannelWorkspaceTab(tab: string | undefined): tab is ChannelWorkspaceTabKey {
  return Boolean(tab && channelWorkspaceTabs.some((item) => item.key === tab));
}

export function resolveChannelDefaultWorkspaceTab(
  channel?: Pick<Channel, 'defaultWorkspaceTab' | 'id' | 'type'>,
): ChannelWorkspaceTabKey {
  const configuredDefaultTab = channel?.defaultWorkspaceTab;

  if (
    isChannelWorkspaceTab(configuredDefaultTab) &&
    !(channel?.type === '项目型' && configuredDefaultTab === 'summary')
  ) {
    return configuredDefaultTab;
  }

  return channel?.id === 'channel-project-management' ? 'priority' : 'discussion';
}

export const channelRightPanelEntries: ChannelRightPanelEntry[] = [
  {
    key: 'context',
    label: '频道上下文',
    description: '查看主题订阅、来源分组、上下文信号和本地快照草稿。',
  },
];

export const channelTools: ChannelTool[] = channelWorkspaceTabs.filter((item): item is ChannelTool =>
  item.key === 'canvas' || item.key === 'lists',
);

export const channelLifecycleStages: ChannelLifecycleStage[] = channelWorkspaceTabs.filter(
  (item): item is ChannelLifecycleStage =>
    item.key === 'summary' ||
    item.key === 'ideas' ||
    item.key === 'priority' ||
    item.key === 'validation' ||
    item.key === 'package' ||
    item.key === 'handoff' ||
    item.key === 'workOrders' ||
    item.key === 'review' ||
    item.key === 'knowledge',
);

export function isChannelToolTab(tab: ChannelWorkspaceTabKey): tab is ChannelToolKey {
  return tab === 'canvas' || tab === 'lists';
}

export function isChannelLifecycleStageTab(tab: ChannelWorkspaceTabKey): tab is ChannelLifecycleStageKey {
  return channelLifecycleStages.some((item) => item.key === tab);
}

export function resolveChannelLifecycleStageFromTab(
  tab: ChannelWorkspaceTabKey | undefined,
  fallback: ChannelLifecycleStageKey = 'summary',
): ChannelLifecycleStageKey {
  return tab && isChannelLifecycleStageTab(tab) ? tab : fallback;
}

export const channelGovernanceEntry: ChannelGovernanceEntry = channelWorkspaceTabs.find(
  (item): item is ChannelGovernanceEntry => item.key === 'governance',
) ?? {
  key: 'governance',
  label: '频道治理',
  description: 'AI 角色、权限、跨频道推荐和高风险审批。',
  view: 'channels',
  smartLink: 'governance',
};

export const primaryWorkspaceItems: PrimaryWorkspaceItem[] = [
  {
    key: 'channels',
    label: '频道',
    description: '选择业务、产品或技术频道，在频道内完成机会孵化闭环。',
  },
  {
    key: 'dms',
    label: '私信',
    description: '点对点和小组私聊，先对齐上下文，再把结论回流到频道。',
  },
  {
    key: 'huddles',
    label: '抱团',
    description: '像 Slack Huddles 一样从人或频道快速发起临时讨论，并沉淀为会议记录。',
  },
  {
    key: 'directory',
    label: '目录',
    description: '像 Slack Directory 一样浏览人员、频道和应用，但复用 SignalHub 的成员与治理状态。',
  },
  {
    key: 'inbox',
    label: '收件箱',
    description: '聚合提及、线程、文档批注、List 分配、Agent 请求、机会待处理和系统审批。',
  },
  {
    key: 'search',
    label: '搜索',
    description: '跨频道搜索消息、线程、文档、Lists、机会、文件和 Agent 输出，并生成带引用回答。',
  },
  {
    key: 'opportunities',
    label: '机会雷达',
    description: '跨频道查看信号聚合后的机会、热度、证据强度和下一步动作。',
  },
  {
    key: 'agents',
    label: 'Agent',
    description: '发现、试用、评价和接入 Agent，创建个人智能体草稿并保留外部生命周期边界。',
  },
  {
    key: 'settings',
    label: '设置',
    description: '管理员配置系统连接器、AI 角色、权限边界和后台运营。',
  },
];

export const channelModuleViews: ChannelModuleViewKey[] = [
  'ideas',
  'package',
  'pipeline',
  'workOrders',
  'review',
  'knowledge',
];

const legacyChannelViewToTab: Partial<Record<WorkspaceViewKey, ChannelWorkspaceTabKey>> = {
  channels: 'discussion',
  diff: 'summary',
  actions: 'summary',
};

const channelViewToTab: Partial<Record<WorkspaceViewKey, ChannelWorkspaceTabKey>> = {
  ...legacyChannelViewToTab,
  ideas: 'ideas',
  knowledge: 'knowledge',
  review: 'review',
  package: 'package',
  pipeline: 'handoff',
  workOrders: 'workOrders',
};

const smartLinkToTab: Record<ChannelSmartLinkKey, ChannelWorkspaceTabKey> = {
  summary: 'summary',
  diff: 'summary',
  radar: 'summary',
  actions: 'summary',
  knowledge: 'knowledge',
  review: 'review',
  governance: 'governance',
};

export function isChannelWorkspaceView(view: string): view is keyof typeof channelViewToTab {
  return Object.hasOwn(legacyChannelViewToTab, view);
}

export function isChannelModuleView(view: WorkspaceViewKey): view is ChannelModuleViewKey {
  return channelModuleViews.includes(view as ChannelModuleViewKey);
}

export function resolveChannelTabFromView(
  view: WorkspaceViewKey,
  fallback: ChannelWorkspaceTabKey = 'discussion',
): ChannelWorkspaceTabKey {
  return channelViewToTab[view] ?? fallback;
}

export function resolveChannelTabFromSmartLink(smartLink: ChannelSmartLinkKey): ChannelWorkspaceTabKey {
  return smartLinkToTab[smartLink];
}

export function resolveSmartLinkForChannelTab(tab: ChannelWorkspaceTabKey): ChannelSmartLinkKey | undefined {
  return channelWorkspaceTabs.find((item) => item.key === tab)?.smartLink;
}

export function resolveWorkspaceViewForChannelTab(tab: ChannelWorkspaceTabKey): WorkspaceViewKey {
  return channelWorkspaceTabs.find((item) => item.key === tab)?.view ?? 'channels';
}

export function resolvePrimaryWorkspaceFromView(view: WorkspaceViewKey): PrimaryWorkspaceKey {
  if (view === 'inbox') {
    return 'inbox';
  }

  if (view === 'dms') {
    return 'dms';
  }

  if (view === 'huddles') {
    return 'huddles';
  }

  if (view === 'directory') {
    return 'directory';
  }

  if (view === 'search' || view === 'context') {
    return 'search';
  }

  if (view === 'radar') {
    return 'opportunities';
  }

  if (view === 'agents') {
    return 'agents';
  }

  if (view === 'jobs' || view === 'settings') {
    return 'settings';
  }

  return 'channels';
}

export function createAllOrganizationScope(): OrganizationScope {
  return { kind: 'all' };
}

export function createJoinedOrganizationScope(): OrganizationScope {
  return { kind: 'joined_channels' };
}

export function createFollowedOrganizationScope(): OrganizationScope {
  return { kind: 'followed_channels' };
}

export function createSourceChannelOrganizationScope(channelId: string): OrganizationScope {
  return { kind: 'source_channel', channelId };
}

export function createDefaultChannelPreference(channelId: string): UserChannelPreference {
  return {
    channelId,
    isJoined: false,
    isFollowed: false,
    isPinned: false,
    notificationLevel: 'all',
  };
}

export function describeOrganizationScope(
  scope: OrganizationScope,
  channels: OrganizationScopeChannel[],
): string {
  if (scope.kind === 'all') {
    return '全部频道';
  }

  if (scope.kind === 'joined_channels') {
    return '我的频道';
  }

  if (scope.kind === 'followed_channels') {
    return '已关注频道';
  }

  const channelName = channels.find((channel) => channel.id === scope.channelId)?.name ?? scope.channelId;
  return `来源频道：${channelName}`;
}

export function filterRowsByOrganizationScope<T extends { sourceChannelId: string }>(
  rows: T[],
  scope: OrganizationScope,
  preferences: Record<string, UserChannelPreference> = {},
): T[] {
  if (scope.kind === 'all') {
    return rows;
  }

  if (scope.kind === 'joined_channels') {
    return rows.filter((row) => preferences[row.sourceChannelId]?.isJoined);
  }

  if (scope.kind === 'followed_channels') {
    return rows.filter((row) => preferences[row.sourceChannelId]?.isFollowed);
  }

  return rows.filter((row) => row.sourceChannelId === scope.channelId);
}

export function buildChannelScopeOptions<TChannel extends OrganizationScopeChannel>(
  channels: TChannel[],
  preferences: Record<string, UserChannelPreference>,
  options: {
    limit?: number;
    searchQuery?: string;
  } = {},
): Array<ChannelScopeOption<TChannel>> {
  const normalizedQuery = options.searchQuery?.trim().toLocaleLowerCase();
  const rows = channels
    .filter((channel) => {
      if (!normalizedQuery) {
        return true;
      }

      return channel.name.toLocaleLowerCase().includes(normalizedQuery);
    })
    .map((channel) => ({
      channel,
      preference: preferences[channel.id] ?? createDefaultChannelPreference(channel.id),
    }))
    .sort((left, right) => {
      const leftPriority = getChannelPreferencePriority(left.preference);
      const rightPriority = getChannelPreferencePriority(right.preference);

      if (leftPriority !== rightPriority) {
        return rightPriority - leftPriority;
      }

      const leftVisitedAt = left.preference.lastVisitedAt ?? '';
      const rightVisitedAt = right.preference.lastVisitedAt ?? '';
      if (leftVisitedAt !== rightVisitedAt) {
        return rightVisitedAt.localeCompare(leftVisitedAt);
      }

      return left.channel.name.localeCompare(right.channel.name, 'zh-Hans-CN');
    });

  return typeof options.limit === 'number' ? rows.slice(0, options.limit) : rows;
}

function getChannelPreferencePriority(preference: UserChannelPreference): number {
  if (preference.isPinned) {
    return 400;
  }

  if (preference.isJoined) {
    return 300;
  }

  if (preference.isFollowed) {
    return 200;
  }

  if (preference.lastVisitedAt) {
    return 100;
  }

  return 0;
}
