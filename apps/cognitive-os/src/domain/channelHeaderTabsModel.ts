import type { Channel } from './types';
import {
  channelGovernanceEntry,
  channelLifecycleStages,
  channelWorkspaceTabs,
  type ChannelWorkspaceTab,
  type ChannelWorkspaceTabKey,
} from './workspaceNavigation';

/**
 * 单行频道头 tab 收敛分组（2026-07-03 设计定稿 #2）：
 * 讨论 / 文档 / Lists 直接可见；「项目阶段」组收进 阶段▾ 下拉；
 * 工作台、频道治理（以及组件层的 文件夹、＋添加工具）收进 ⋯ 溢出，一个目的地不丢。
 * 阶段可见性沿用现状：仅项目频道显示阶段（项目频道不含 每日洞察），项目管理频道不显示。
 */
export interface ChannelHeaderTabGroupsInput {
  channelId: string;
  channelType: Channel['type'] | string;
}

export interface ChannelHeaderTabGroups {
  primaryTabs: ChannelWorkspaceTab[];
  stageTabs: ChannelWorkspaceTab[];
  overflowTabs: ChannelWorkspaceTab[];
}

const primaryTabKeys: ChannelWorkspaceTabKey[] = ['discussion', 'canvas', 'lists'];

export function buildChannelHeaderTabGroups({
  channelId,
  channelType,
}: ChannelHeaderTabGroupsInput): ChannelHeaderTabGroups {
  const isProjectChannel = channelType === '项目型';
  const isProjectManagementChannel = channelId === 'channel-project-management';
  // 具体项目频道（项目型、非项目管理频道）把「项目仪表盘」作为最左侧主 tab，并在讨论/文档/Lists
  // 之后多一个「日历」主 tab；领域/部门频道与项目管理频道保持现状，不显示仪表盘与日历。
  const primaryTabKeysForChannel =
    isProjectChannel && !isProjectManagementChannel
      ? (['dashboard' as const, ...primaryTabKeys, 'calendar' as const])
      : primaryTabKeys;
  const primaryTabs = primaryTabKeysForChannel
    .map((key) => channelWorkspaceTabs.find((tab) => tab.key === key))
    .filter((tab): tab is ChannelWorkspaceTab => Boolean(tab));
  const stageTabs =
    isProjectChannel && !isProjectManagementChannel
      ? channelLifecycleStages.filter((stage) => stage.key !== 'summary')
      : [];
  const workbenchTab = channelWorkspaceTabs.find((tab) => tab.key === 'workbench');
  const overflowTabs = [workbenchTab, channelGovernanceEntry].filter(
    (tab): tab is ChannelWorkspaceTab => Boolean(tab),
  );

  return {
    primaryTabs,
    stageTabs,
    overflowTabs,
  };
}

export function isChannelHeaderStageActive(
  groups: ChannelHeaderTabGroups,
  activeTab: ChannelWorkspaceTabKey,
): boolean {
  return groups.stageTabs.some((tab) => tab.key === activeTab);
}

export function isChannelHeaderOverflowActive(
  groups: ChannelHeaderTabGroups,
  activeTab: ChannelWorkspaceTabKey,
  isFolderToolActive: boolean,
): boolean {
  return isFolderToolActive || groups.overflowTabs.some((tab) => tab.key === activeTab);
}
