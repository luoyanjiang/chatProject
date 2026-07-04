import {
  BookOpen,
  Bot,
  Cog,
  FileText,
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
  type ChannelWorkspaceTabKey,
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

/**
 * Slack 式 68px rail 分组（2026-07-03 设计定稿 #1）：
 * 直达区 主页(频道)/私信(DM)/活动(收件箱)/文档，其余一级入口收进「更多▾」，全部保留可达。
 */
const appRailPrimaryWorkspaceKeys: PrimaryWorkspaceKey[] = ['channels', 'dms', 'inbox'];

export const appRailPrimaryNavLabelByKey: Partial<Record<PrimaryWorkspaceKey, string>> = {
  channels: '主页',
  dms: '私信',
  inbox: '活动',
};

export const appRailPrimaryNavItems = appRailPrimaryWorkspaceKeys.map(
  (key) => primaryNavItems.find((item) => item.key === key)!,
);

export interface AppRailDocumentsNavItem {
  label: string;
  description: string;
  icon: typeof FileText;
  workspace: PrimaryWorkspaceKey;
  channelTab: ChannelWorkspaceTabKey;
}

export const appRailDocumentsNavItem: AppRailDocumentsNavItem = {
  label: '文档',
  description: '打开当前频道的文档工作区，沉淀长期上下文、证据与决策。',
  icon: FileText,
  workspace: 'channels',
  channelTab: 'canvas',
};

export const appRailMoreNavItems = primaryNavItems.filter(
  (item) => !appRailPrimaryWorkspaceKeys.includes(item.key),
);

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
