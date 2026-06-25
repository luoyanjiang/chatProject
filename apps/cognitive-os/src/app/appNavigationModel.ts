import {
  BookOpen,
  Bot,
  Cog,
  Gauge,
  Headphones,
  Inbox,
  MessagesSquare,
  MessageSquareText,
  Network,
  Search,
  User,
  Users,
} from 'lucide-react';

import type { ChannelNavigationGroupKey } from '../domain/channelNavigation';
import {
  primaryWorkspaceItems,
  type PrimaryWorkspaceKey,
  type WorkspaceViewKey,
} from '../domain/workspaceNavigation';

export type ViewKey = WorkspaceViewKey;

const primaryNavIconByKey: Record<PrimaryWorkspaceKey, typeof MessageSquareText> = {
  agents: Bot,
  channels: MessageSquareText,
  directory: BookOpen,
  dms: MessagesSquare,
  huddles: Headphones,
  inbox: Inbox,
  opportunities: Gauge,
  search: Search,
  settings: Cog,
};

export const primaryNavItems = primaryWorkspaceItems.map((item) => ({
  ...item,
  icon: primaryNavIconByKey[item.key],
}));

export const settingsNavItem = primaryNavItems.find((item) => item.key === 'settings');
export const topPrimaryNavItems = primaryNavItems.filter((item) => item.key !== 'settings');

export const channelNavigationIconByKey: Record<ChannelNavigationGroupKey, typeof MessageSquareText> = {
  department: Users,
  domain: Network,
  management: Cog,
  personal: User,
  project: Gauge,
};

export const workspaceFallbackLabelByView: Partial<Record<ViewKey, string>> = {
  actions: '行动建议',
  agents: 'Agent',
  channelManagement: '频道管理',
  channels: '频道',
  context: '上下文',
  directory: '目录',
  dms: '私信',
  huddles: '抱团',
  diff: 'Daily Diff',
  inbox: '收件箱',
  knowledge: '知识素材',
  radar: '机会雷达',
  review: '复盘学习',
  search: '搜索',
  settings: '设置',
  workOrders: '生产工单',
};

export const p0LifecycleViews: ViewKey[] = ['ideas', 'package', 'pipeline', 'workOrders', 'review'];
