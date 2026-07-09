import { Fragment, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Bell,
  ChevronDown,
  Clock3,
  Cog,
  Copy,
  FolderInput,
  Hash,
  Inbox,
  MessagesSquare,
  MoreHorizontal,
  MoveRight,
  PanelLeftClose,
  PanelLeftOpen,
  PanelRightOpen,
  PencilLine,
  Rows3,
  Settings,
  SquarePen,
  X,
  Zap,
  type LucideIcon,
} from 'lucide-react';
import {
  appRailDocumentsNavItem,
  appRailMoreNavItems,
  appRailPrimaryNavItems,
  appRailPrimaryNavLabelByKey,
  channelNavigationIconByKey,
} from '../app/appNavigationModel';
import {
  channelNavigationGroups as channelNavigationGroupDefinitions,
  type ChannelNavigationSelection,
  type ChannelNavigationGroupKey,
  type ChannelNavigationNode,
  type ChannelNavigationTree,
  type ChannelTreeExpansionState,
  type CollapsibleChannelNavigationGroupKey,
} from '../domain/channelNavigation';
import type { ChannelAttentionRailItem } from '../domain/channelAttention';
import type { SidebarDirectMessageEntry } from '../domain/directMessageConversations';
import {
  projectManagementScenarioGroups,
  type ProjectManagementScenarioGroupKey,
  type ProjectManagementScenarioKey,
} from '../domain/projectPriority';
import type { PrimaryWorkspaceKey } from '../domain/workspaceNavigation';

export type SidebarInboxQuickFilter = 'all' | 'threads' | 'reminders';

type SidebarContextMenu =
  | {
      channelId: string;
      title: string;
      type: 'channel';
    }
  | {
      groupKey: CollapsibleChannelNavigationGroupKey;
      isExpanded: boolean;
      title: string;
      type: 'group';
    }
  | {
      title: string;
      type: 'management';
    };

interface SidebarMenuAction {
  description: string;
  icon: LucideIcon;
  label: string;
  onClick: () => void;
}

const channelTreeGroupActionLabelByKey: Record<CollapsibleChannelNavigationGroupKey, string> = {
  department: '部门',
  domain: '领域',
  personal: '个人',
  project: '项目',
};

/** 设计定稿：侧栏分组顺序为 项目频道 → 领域频道 → 部门频道 → 个人频道。 */
const channelTreeGroupOrder: CollapsibleChannelNavigationGroupKey[] = [
  'project',
  'domain',
  'department',
  'personal',
];

const railMoreMenuWidth = 280;

/** 项目管理场景节点的飞轮阶段标签（战略/组合/执行/复盘），用于侧栏分组小标题。 */
const projectManagementScenarioGroupLabelByKey = projectManagementScenarioGroups.reduce(
  (labels, group) => {
    labels[group.key] = group.label;
    return labels;
  },
  {} as Record<ProjectManagementScenarioGroupKey, string>,
);

function ChannelNavigationTreeNode({
  depth = 0,
  node,
  selectedChannelId,
  selectedProjectManagementScenario,
  onChannelSelect,
  onOpenSidebarMenu,
}: {
  depth?: number;
  node: ChannelNavigationNode;
  selectedChannelId: string;
  selectedProjectManagementScenario?: ProjectManagementScenarioKey;
  onChannelSelect: (channelId: string, selection?: ChannelNavigationSelection) => void;
  onOpenSidebarMenu: (menu: SidebarContextMenu) => void;
}) {
  const isSelected = node.projectManagementScenario
    ? selectedChannelId === node.channelId && selectedProjectManagementScenario === node.projectManagementScenario
    : selectedChannelId === node.channelId;
  const unreadBadgeLabel =
    node.unreadBadgeCount && node.unreadBadgeCount > 0 ? `${node.label} 未读 ${node.unreadBadgeCount} 条线程` : '';
  const unreadBadgeText =
    node.unreadBadgeCount && node.unreadBadgeCount > 99 ? '99+' : String(node.unreadBadgeCount ?? '');
  const openChannelMenu = () => {
    if (!node.channelId) {
      return;
    }

    onOpenSidebarMenu({
      channelId: node.channelId,
      title: node.label,
      type: 'channel',
    });
  };

  return (
    <div className="channel-tree-node" key={node.id}>
      <div className={node.unreadBadgeCount ? 'channel-tree-row has-unread' : 'channel-tree-row'}>
        <button
          className={[
            isSelected ? 'channel-tree-leaf selected' : 'channel-tree-leaf',
            depth > 0 ? 'child' : undefined,
            `depth-${Math.min(depth, 2)}`,
          ]
            .filter(Boolean)
            .join(' ')}
          onClick={() =>
            node.channelId &&
            onChannelSelect(node.channelId, {
              projectManagementScenario: node.projectManagementScenario,
            })
          }
          onContextMenu={(event) => {
            event.preventDefault();
            openChannelMenu();
          }}
          type="button"
        >
          <Hash size={13} aria-hidden="true" />
          <span>{node.label}</span>
        </button>
        {node.unreadBadgeCount && node.unreadBadgeCount > 0 && (
          <span aria-label={unreadBadgeLabel} className="channel-tree-unread-badge">
            {unreadBadgeText}
          </span>
        )}
        {node.channelId && (
          <button
            aria-label={`${node.label} 侧栏更多操作`}
            className="channel-tree-more-button"
            onClick={openChannelMenu}
            title="更多操作"
            type="button"
          >
            <MoreHorizontal size={14} aria-hidden="true" />
          </button>
        )}
      </div>
      {node.children && node.children.length > 0 && (
        <div className="channel-tree-children nested">
          {node.children.map((childNode) => (
            <ChannelNavigationTreeNode
              depth={depth + 1}
              key={childNode.id}
              node={childNode}
              selectedChannelId={selectedChannelId}
              selectedProjectManagementScenario={selectedProjectManagementScenario}
              onChannelSelect={onChannelSelect}
              onOpenSidebarMenu={onOpenSidebarMenu}
            />
          ))}
        </div>
      )}
    </div>
  );
}

export function AppSidebar({
  activePrimaryWorkspace,
  aiEventCount,
  attentionItems = [],
  channelNavigationGroup,
  channelNavigationTree,
  channelTreeExpansion,
  directMessageEntries,
  isCollapsed,
  isDocumentsTabActive = false,
  selectedChannelId,
  selectedProjectManagementScenario,
  onChannelSelect,
  onChannelTreeBranchToggle,
  onCollapseToggle,
  onOpenAiEvents,
  onOpenAssistant,
  onOpenChannelManagement,
  onOpenDocumentsWorkspace,
  onOpenInbox,
  onPrimaryWorkspaceSelect,
}: {
  activePrimaryWorkspace: PrimaryWorkspaceKey;
  aiEventCount: number;
  /** 频道关注事项（我的未读 / 我关注的线程 / 待我处理 / 收藏）——自频道内 attention rail 并入侧栏快捷区。 */
  attentionItems?: ChannelAttentionRailItem[];
  channelNavigationGroup: ChannelNavigationGroupKey;
  channelNavigationTree: ChannelNavigationTree;
  channelTreeExpansion: ChannelTreeExpansionState;
  directMessageEntries: SidebarDirectMessageEntry[];
  isCollapsed: boolean;
  isDocumentsTabActive?: boolean;
  selectedChannelId: string;
  selectedProjectManagementScenario?: ProjectManagementScenarioKey;
  onChannelSelect: (channelId: string, selection?: ChannelNavigationSelection) => void;
  onChannelTreeBranchToggle: (group: CollapsibleChannelNavigationGroupKey) => void;
  onCollapseToggle: () => void;
  onOpenAiEvents: () => void;
  onOpenAssistant: () => void;
  onOpenChannelManagement: () => void;
  onOpenDocumentsWorkspace: () => void;
  onOpenInbox: (filter: SidebarInboxQuickFilter) => void;
  onPrimaryWorkspaceSelect: (workspace: PrimaryWorkspaceKey) => void;
}) {
  const [sidebarMenu, setSidebarMenu] = useState<SidebarContextMenu | null>(null);
  const [sidebarMenuStatus, setSidebarMenuStatus] = useState('');
  const [isRailMoreMenuOpen, setIsRailMoreMenuOpen] = useState(false);
  const [railMoreMenuPosition, setRailMoreMenuPosition] = useState<{ left: number; top: number }>();
  const railMoreButtonRef = useRef<HTMLButtonElement>(null);
  const railMoreMenuRef = useRef<HTMLDivElement>(null);

  const closeSidebarMenu = () => setSidebarMenu(null);

  const runSidebarAction = (status: string, action?: () => void) => {
    action?.();
    setSidebarMenuStatus(status);
    closeSidebarMenu();
  };

  const renderSidebarAction = ({ description, icon: Icon, label, onClick }: SidebarMenuAction) => (
    <button className="sidebar-slack-menu-item" key={label} onClick={onClick} role="menuitem" type="button">
      <Icon size={15} aria-hidden="true" />
      <span>
        <strong>{label}</strong>
        <small>{description}</small>
      </span>
    </button>
  );

  const getSidebarMenuActions = (): SidebarMenuAction[] => {
    if (!sidebarMenu) {
      return [];
    }

    if (sidebarMenu.type === 'channel') {
      const channelLink = `signalhub://channels/${sidebarMenu.channelId}`;

      return [
        {
          description: '选中频道并回到主讨论流。',
          icon: Hash,
          label: '打开频道',
          onClick: () =>
            runSidebarAction(`已打开频道：${sidebarMenu.title}`, () => onChannelSelect(sidebarMenu.channelId)),
        },
        {
          description: '保持频道选中，详情仍复用频道头部面板。',
          icon: PanelRightOpen,
          label: '频道详情',
          onClick: () =>
            runSidebarAction(`已选中 ${sidebarMenu.title}；频道详情可在频道头部打开。`, () =>
              onChannelSelect(sidebarMenu.channelId),
            ),
        },
        {
          description: '记录通知设置意图，后续由频道治理确认。',
          icon: Bell,
          label: '通知设置',
          onClick: () => runSidebarAction(`已准备调整 ${sidebarMenu.title} 的频道通知。`),
        },
        {
          description: channelLink,
          icon: Copy,
          label: '复制链接',
          onClick: () => runSidebarAction(`已复制频道链接：${channelLink}`),
        },
        {
          description: '移动频道目录需要频道管理员确认。',
          icon: MoveRight,
          label: '移动到分组',
          onClick: () => runSidebarAction(`移动 ${sidebarMenu.title} 到分组需要频道管理员确认。`),
        },
      ];
    }

    if (sidebarMenu.type === 'group') {
      const toggleLabel = sidebarMenu.isExpanded ? '折叠分组' : '展开分组';

      return [
        {
          description: '复用当前频道树的展开状态。',
          icon: Rows3,
          label: toggleLabel,
          onClick: () =>
            runSidebarAction(`已${sidebarMenu.isExpanded ? '折叠' : '展开'}${sidebarMenu.title}。`, () =>
              onChannelTreeBranchToggle(sidebarMenu.groupKey),
            ),
        },
        {
          description: '进入现有频道管理，不改写频道归属真相。',
          icon: PencilLine,
          label: '编辑分组',
          onClick: () =>
            runSidebarAction(`已打开频道管理，可调整 ${sidebarMenu.title} 的目录治理。`, onOpenChannelManagement),
        },
        {
          description: '排序属于目录治理意图，先保留审计提示。',
          icon: Settings,
          label: '排序项目',
          onClick: () => runSidebarAction(`${sidebarMenu.title} 的排序调整需要目录管理员确认。`),
        },
        {
          description: '隐藏分组等同于折叠当前分组。',
          icon: FolderInput,
          label: '隐藏分组',
          onClick: () =>
            runSidebarAction(
              `已${sidebarMenu.isExpanded ? '隐藏' : '保持隐藏'}${sidebarMenu.title}。`,
              sidebarMenu.isExpanded ? () => onChannelTreeBranchToggle(sidebarMenu.groupKey) : undefined,
            ),
        },
      ];
    }

    return [
      {
        description: '打开现有频道管理工作区。',
        icon: Cog,
        label: '打开频道管理',
        onClick: () => runSidebarAction('已打开频道管理。', onOpenChannelManagement),
      },
      {
        description: '维护目录、成员和默认治理策略。',
        icon: Settings,
        label: '治理设置',
        onClick: () => runSidebarAction('频道治理设置仍由管理工作区确认。', onOpenChannelManagement),
      },
    ];
  };

  const sidebarMenuKindLabel =
    sidebarMenu?.type === 'channel' ? '频道菜单' : sidebarMenu?.type === 'group' ? '分组菜单' : '管理菜单';
  const isMoreWorkspaceActive = appRailMoreNavItems.some((item) => item.key === activePrimaryWorkspace);
  const updateRailMoreMenuPosition = () => {
    const triggerRect = railMoreButtonRef.current?.getBoundingClientRect();

    if (!triggerRect) {
      return;
    }

    const viewportPadding = 12;
    const top = Math.min(
      Math.max(viewportPadding, triggerRect.top),
      Math.max(viewportPadding, window.innerHeight - 320),
    );

    setRailMoreMenuPosition({
      left: Math.round(triggerRect.right + 8),
      top: Math.round(top),
    });
  };
  const handleToggleRailMoreMenu = () => {
    if (isRailMoreMenuOpen) {
      setIsRailMoreMenuOpen(false);
      return;
    }

    updateRailMoreMenuPosition();
    setIsRailMoreMenuOpen(true);
  };
  const handleRailMoreSelect = (workspace: PrimaryWorkspaceKey) => {
    setIsRailMoreMenuOpen(false);
    onPrimaryWorkspaceSelect(workspace);
  };

  useEffect(() => {
    if (!isRailMoreMenuOpen) {
      return;
    }

    const handlePointerDown = (event: PointerEvent) => {
      const target = event.target;

      if (!(target instanceof Node)) {
        return;
      }

      if (railMoreButtonRef.current?.contains(target) || railMoreMenuRef.current?.contains(target)) {
        return;
      }

      setIsRailMoreMenuOpen(false);
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsRailMoreMenuOpen(false);
      }
    };

    document.addEventListener('pointerdown', handlePointerDown, true);
    document.addEventListener('keydown', handleKeyDown);
    window.addEventListener('resize', updateRailMoreMenuPosition);
    window.addEventListener('scroll', updateRailMoreMenuPosition, true);

    return () => {
      document.removeEventListener('pointerdown', handlePointerDown, true);
      document.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('resize', updateRailMoreMenuPosition);
      window.removeEventListener('scroll', updateRailMoreMenuPosition, true);
    };
  }, [isRailMoreMenuOpen]);

  const railMoreMenu = (
    <div
      aria-label="更多工作区入口"
      className="product-rail-more-menu"
      ref={railMoreMenuRef}
      role="menu"
      style={
        railMoreMenuPosition
          ? { left: railMoreMenuPosition.left, top: railMoreMenuPosition.top, width: railMoreMenuWidth }
          : { visibility: 'hidden', width: railMoreMenuWidth }
      }
    >
      <p>更多工作区</p>
      {appRailMoreNavItems.map((item) => {
        const Icon = item.icon;

        return (
          <button
            aria-label={item.label}
            className={activePrimaryWorkspace === item.key ? 'active' : undefined}
            key={item.key}
            onClick={() => handleRailMoreSelect(item.key)}
            role="menuitem"
            type="button"
          >
            <span className="product-rail-more-icon">
              <Icon size={16} aria-hidden="true" />
            </span>
            <span>
              <strong>{item.label}</strong>
              <small>{item.description}</small>
            </span>
          </button>
        );
      })}
    </div>
  );

  const DocumentsIcon = appRailDocumentsNavItem.icon;
  const quickItems: Array<{
    key: string;
    label: string;
    icon: LucideIcon;
    badgeCount?: number;
    onClick: () => void;
  }> = [
    {
      key: 'inbox',
      label: '收件箱',
      icon: Inbox,
      onClick: () => onOpenInbox('all'),
    },
    {
      key: 'ai-events',
      label: 'AI 事件',
      icon: Zap,
      badgeCount: aiEventCount,
      onClick: onOpenAiEvents,
    },
    {
      key: 'threads',
      label: '线程',
      icon: MessagesSquare,
      onClick: () => onOpenInbox('threads'),
    },
    {
      key: 'later',
      label: '稍后处理',
      icon: Clock3,
      onClick: () => onOpenInbox('reminders'),
    },
  ];
  const orderedChannelGroups = channelTreeGroupOrder
    .map((groupKey) => channelNavigationGroupDefinitions.find((group) => group.key === groupKey))
    .filter((group): group is (typeof channelNavigationGroupDefinitions)[number] => Boolean(group));
  const isProjectManagementSelected =
    activePrimaryWorkspace === 'channels' && selectedChannelId === 'channel-project-management';

  return (
    <>
      <aside className="product-rail" aria-label="SignalHub 应用切换">
        <div className="product-rail-brand">
          <strong>S</strong>
          <span>SignalHub</span>
        </div>
        <nav className="product-rail-nav" aria-label="SignalHub 工作区">
          {appRailPrimaryNavItems.map((item) => {
            const Icon = item.icon;
            const isActive =
              activePrimaryWorkspace === item.key && !(item.key === 'channels' && isDocumentsTabActive);

            return (
              <button
                aria-label={appRailPrimaryNavLabelByKey[item.key] ?? item.label}
                className={isActive ? 'product-rail-item active' : 'product-rail-item'}
                key={item.key}
                onClick={() => onPrimaryWorkspaceSelect(item.key)}
                title={item.description}
                type="button"
              >
                <Icon size={16} aria-hidden="true" />
                <span>{appRailPrimaryNavLabelByKey[item.key] ?? item.label}</span>
              </button>
            );
          })}
          <button
            aria-label="频道文档"
            className={
              activePrimaryWorkspace === 'channels' && isDocumentsTabActive
                ? 'product-rail-item active'
                : 'product-rail-item'
            }
            onClick={onOpenDocumentsWorkspace}
            title={appRailDocumentsNavItem.description}
            type="button"
          >
            <DocumentsIcon size={16} aria-hidden="true" />
            <span>{appRailDocumentsNavItem.label}</span>
          </button>
          <button
            aria-expanded={isRailMoreMenuOpen}
            aria-haspopup="menu"
            aria-label="打开更多工作区"
            className={isMoreWorkspaceActive ? 'product-rail-item more active' : 'product-rail-item more'}
            onClick={handleToggleRailMoreMenu}
            ref={railMoreButtonRef}
            title="更多工作区：搜索、抱团、目录、机会雷达、Agent 和设置。"
            type="button"
          >
            <MoreHorizontal size={16} aria-hidden="true" />
            <span>更多</span>
            <ChevronDown size={11} aria-hidden="true" className="product-rail-more-caret" />
          </button>
          {isRailMoreMenuOpen && createPortal(railMoreMenu, document.body)}
        </nav>
        <div className="product-rail-footer">
          <button
            aria-label="新建频道或工作区对象"
            className="product-rail-create"
            onClick={onOpenChannelManagement}
            type="button"
          >
            +
          </button>
          <button
            aria-label="打开成员目录"
            className="product-rail-avatar"
            onClick={() => onPrimaryWorkspaceSelect('directory')}
            title="销售负责人 · 在线"
            type="button"
          >
            <span aria-hidden="true">销</span>
            <i className="product-rail-presence-dot" aria-hidden="true" />
          </button>
        </div>
      </aside>
      <aside className={isCollapsed ? 'sidebar collapsed' : 'sidebar'} aria-label="主导航">
        <div className="sidebar-top-row">
          {!isCollapsed ? (
            <div className="brand">
              <div>
                <strong>SignalHub</strong>
                <span>NexaOS · 信号到机会</span>
              </div>
            </div>
          ) : (
            <span className="sidebar-collapsed-label">SignalHub</span>
          )}
          <div className="sidebar-top-actions">
            {!isCollapsed && (
              <button
                aria-label="新建私信"
                className="sidebar-compose-button"
                onClick={() => onPrimaryWorkspaceSelect('dms')}
                title="新建私信"
                type="button"
              >
                <SquarePen size={14} aria-hidden="true" />
              </button>
            )}
            <button
              aria-expanded={!isCollapsed}
              aria-label={isCollapsed ? '展开主导航' : '收起主导航'}
              className="sidebar-collapse-toggle"
              onClick={() => {
                closeSidebarMenu();
                onCollapseToggle();
              }}
              title={isCollapsed ? '展开主导航（⌘\\）' : '收起主导航（⌘\\）'}
              type="button"
            >
              {isCollapsed ? <PanelLeftOpen size={16} aria-hidden="true" /> : <PanelLeftClose size={16} aria-hidden="true" />}
              <span className="sidebar-collapse-toggle-label">{isCollapsed ? '展开' : '收起'}</span>
            </button>
          </div>
        </div>

        {isCollapsed ? null : (
          <>
            <nav className="sidebar-quick-section" aria-label="侧栏快捷区">
              {quickItems.map((item) => {
                const Icon = item.icon;

                return (
                  <button
                    aria-label={item.label}
                    className="sidebar-quick-item"
                    key={item.key}
                    onClick={item.onClick}
                    type="button"
                  >
                    <Icon size={15} aria-hidden="true" />
                    <span>{item.label}</span>
                    {typeof item.badgeCount === 'number' && item.badgeCount > 0 && (
                      <strong className="sidebar-quick-badge">{item.badgeCount}</strong>
                    )}
                  </button>
                );
              })}
              {activePrimaryWorkspace === 'channels' && attentionItems.length > 0 && (
                <section className="sidebar-attention-rail" aria-label="频道关注事项">
                  {attentionItems.map((item) => (
                    <button className="sidebar-quick-item attention" key={item.key} type="button">
                      <span>{item.label}</span>
                      <strong className="sidebar-attention-count">{item.count}</strong>
                    </button>
                  ))}
                </section>
              )}
            </nav>

            {activePrimaryWorkspace === 'channels' && (
              <section className="sidebar-section channel-tree-section">
                <div className="section-label">频道</div>
                <nav className="channel-tree" aria-label="频道树状导航">
                  <div className="channel-tree-row management-entry">
                    <button
                      aria-label="项目管理"
                      className={
                        isProjectManagementSelected
                          ? 'channel-tree-leaf project-management-entry selected'
                          : 'channel-tree-leaf project-management-entry'
                      }
                      onClick={() =>
                        onChannelSelect('channel-project-management', {
                          projectManagementScenario: 'overview',
                        })
                      }
                      title="打开项目管理频道的项目总览场景。"
                      type="button"
                    >
                      <Rows3 size={14} aria-hidden="true" />
                      <span>项目管理</span>
                    </button>
                  </div>
                  {orderedChannelGroups.map((group) => {
                    const groupKey = group.key as CollapsibleChannelNavigationGroupKey;
                    const nodes = channelNavigationTree[groupKey];

                    const Icon = channelNavigationIconByKey[group.key];
                    const isExpanded = channelTreeExpansion[groupKey];
                    const openGroupMenu = () =>
                      setSidebarMenu({
                        groupKey,
                        isExpanded,
                        title: group.label,
                        type: 'group',
                      });

                    return (
                      <div className="channel-tree-group" key={group.key}>
                        <div className="channel-tree-row branch">
                          <button
                            aria-expanded={isExpanded}
                            className={
                              channelNavigationGroup === group.key ? 'channel-tree-branch active' : 'channel-tree-branch'
                            }
                            onClick={() => onChannelTreeBranchToggle(groupKey)}
                            onContextMenu={(event) => {
                              event.preventDefault();
                              openGroupMenu();
                            }}
                            title={group.description}
                            type="button"
                          >
                            <ChevronDown
                              className={isExpanded ? 'tree-chevron expanded' : 'tree-chevron'}
                              size={14}
                              aria-hidden="true"
                            />
                            <Icon size={15} aria-hidden="true" />
                            <span>{group.label}</span>
                          </button>
                          <button
                            aria-label={`${channelTreeGroupActionLabelByKey[groupKey]}分组更多操作`}
                            className="channel-tree-more-button"
                            onClick={openGroupMenu}
                            title={`${group.label}更多操作`}
                            type="button"
                          >
                            <MoreHorizontal size={14} aria-hidden="true" />
                          </button>
                        </div>
                        {isExpanded && (
                          <div className="channel-tree-children">
                            {nodes.map((node, index) => {
                              // 项目管理场景节点携带飞轮阶段分组：在每个阶段的首个节点前插入一个轻量小标题，
                              // 纯视觉分组，不改变节点点击/选中行为；其他分组的节点没有该字段，不受影响。
                              const scenarioGroup = node.projectManagementScenarioGroup;
                              const previousScenarioGroup = nodes[index - 1]?.projectManagementScenarioGroup;
                              const shouldRenderSectionLabel =
                                Boolean(scenarioGroup) && scenarioGroup !== previousScenarioGroup;

                              return (
                                <Fragment key={node.id}>
                                  {shouldRenderSectionLabel && scenarioGroup && (
                                    <div className="channel-tree-scenario-section-label">
                                      {projectManagementScenarioGroupLabelByKey[scenarioGroup]}
                                    </div>
                                  )}
                                  <ChannelNavigationTreeNode
                                    node={node}
                                    selectedChannelId={selectedChannelId}
                                    selectedProjectManagementScenario={selectedProjectManagementScenario}
                                    onChannelSelect={onChannelSelect}
                                    onOpenSidebarMenu={setSidebarMenu}
                                  />
                                </Fragment>
                              );
                            })}
                            {groupKey === 'personal' && (
                              // 个人工作区 AI 助理入口：非频道，打开同步流式对话视图（仅本人可见）
                              <button
                                className="channel-tree-leaf"
                                onClick={onOpenAssistant}
                                title="AI 助理 · 个人对话（仅本人可见）"
                                type="button"
                              >
                                <span aria-hidden="true">🤖</span>
                                <span>AI 助理</span>
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </nav>
                {sidebarMenu && (
                  <section className="sidebar-slack-menu" aria-label="Slack 式侧栏菜单">
                    <div className="sidebar-slack-menu-heading">
                      <span>
                        <strong>{sidebarMenu.title}</strong>
                        <small>{sidebarMenuKindLabel}</small>
                      </span>
                      <button aria-label="关闭侧栏菜单" className="icon-button" onClick={closeSidebarMenu} type="button">
                        <X size={14} aria-hidden="true" />
                      </button>
                    </div>
                    <div className="sidebar-slack-menu-list" role="menu">
                      {getSidebarMenuActions().map(renderSidebarAction)}
                    </div>
                  </section>
                )}
                {sidebarMenuStatus && (
                  <p className="sidebar-slack-menu-status" role="status" aria-label="侧栏操作状态">
                    {sidebarMenuStatus}
                  </p>
                )}
              </section>
            )}

            {activePrimaryWorkspace === 'channels' && directMessageEntries.length > 0 && (
              <section className="sidebar-section sidebar-dm-section" aria-label="私信">
                <div className="section-label">私信</div>
                <nav className="sidebar-dm-list" aria-label="侧栏私信列表">
                  {directMessageEntries.map((entry) => (
                    <button
                      aria-label={`打开私信：${entry.title}`}
                      className="sidebar-dm-item"
                      key={entry.id}
                      onClick={() => onPrimaryWorkspaceSelect('dms')}
                      type="button"
                    >
                      <span className="sidebar-dm-avatar" aria-hidden="true">
                        {entry.title.slice(0, 1)}
                      </span>
                      <span className="sidebar-dm-title">{entry.title}</span>
                      {entry.hasAgent && (
                        <span className="sidebar-dm-agent-badge" title="含 AI Agent 成员">
                          ✦
                        </span>
                      )}
                    </button>
                  ))}
                </nav>
              </section>
            )}

            {activePrimaryWorkspace === 'channels' && (
              <section className="sidebar-section sidebar-tools-section" aria-label="工具">
                <div className="section-label">工具</div>
                <div className="channel-tree-row branch">
                  <button
                    className={
                      channelNavigationGroup === 'management' ? 'channel-tree-branch active' : 'channel-tree-branch'
                    }
                    onClick={onOpenChannelManagement}
                    onContextMenu={(event) => {
                      event.preventDefault();
                      setSidebarMenu({
                        title: '频道管理',
                        type: 'management',
                      });
                    }}
                    type="button"
                  >
                    <Cog size={15} aria-hidden="true" />
                    <span>频道管理</span>
                  </button>
                  <button
                    aria-label="频道管理更多操作"
                    className="channel-tree-more-button"
                    onClick={() =>
                      setSidebarMenu({
                        title: '频道管理',
                        type: 'management',
                      })
                    }
                    title="频道管理更多操作"
                    type="button"
                  >
                    <MoreHorizontal size={14} aria-hidden="true" />
                  </button>
                </div>
              </section>
            )}
          </>
        )}
      </aside>
    </>
  );
}
