import { useState } from 'react';
import {
  Bell,
  BrainCircuit,
  ChevronDown,
  Cog,
  Copy,
  FolderInput,
  Hash,
  MoreHorizontal,
  MoveRight,
  PanelLeftClose,
  PanelLeftOpen,
  PanelRightOpen,
  PencilLine,
  Rows3,
  Settings,
  X,
  type LucideIcon,
} from 'lucide-react';
import {
  channelNavigationIconByKey,
  settingsNavItem,
  topPrimaryNavItems,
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
import type { ProjectManagementScenarioKey } from '../domain/projectPriority';
import type { PrimaryWorkspaceKey } from '../domain/workspaceNavigation';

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
  channelNavigationGroup,
  channelNavigationTree,
  channelTreeExpansion,
  isCollapsed,
  selectedChannelId,
  selectedProjectManagementScenario,
  onChannelSelect,
  onChannelTreeBranchToggle,
  onCollapseToggle,
  onOpenAssistant,
  onOpenChannelManagement,
  onPrimaryWorkspaceSelect,
}: {
  activePrimaryWorkspace: PrimaryWorkspaceKey;
  channelNavigationGroup: ChannelNavigationGroupKey;
  channelNavigationTree: ChannelNavigationTree;
  channelTreeExpansion: ChannelTreeExpansionState;
  isCollapsed: boolean;
  selectedChannelId: string;
  selectedProjectManagementScenario?: ProjectManagementScenarioKey;
  onChannelSelect: (channelId: string, selection?: ChannelNavigationSelection) => void;
  onChannelTreeBranchToggle: (group: CollapsibleChannelNavigationGroupKey) => void;
  onCollapseToggle: () => void;
  onOpenAssistant: () => void;
  onOpenChannelManagement: () => void;
  onPrimaryWorkspaceSelect: (workspace: PrimaryWorkspaceKey) => void;
}) {
  const [sidebarMenu, setSidebarMenu] = useState<SidebarContextMenu | null>(null);
  const [sidebarMenuStatus, setSidebarMenuStatus] = useState('');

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
  const productRailItems = settingsNavItem ? [...topPrimaryNavItems, settingsNavItem] : topPrimaryNavItems;
  const productRailShortLabelByKey: Record<PrimaryWorkspaceKey, string> = {
    agents: 'AI',
    channels: '#',
    directory: '目录',
    dms: 'DM',
    huddles: '抱团',
    inbox: '收件',
    opportunities: '机会',
    search: '搜索',
    settings: '管理',
  };

  return (
    <>
      <aside className="product-rail" aria-label="NexaOS 应用切换">
        <div className="product-rail-brand">
          <strong>N</strong>
          <span>NexaOS</span>
        </div>
        <nav className="product-rail-nav" aria-label="SignalHub 工作区">
          {productRailItems.map((item) => {
            const Icon = item.icon;

            return (
              <button
                aria-label={item.label}
                className={activePrimaryWorkspace === item.key ? 'product-rail-item active' : 'product-rail-item'}
                key={item.key}
                onClick={() => onPrimaryWorkspaceSelect(item.key)}
                title={item.description}
                type="button"
              >
                <Icon size={16} aria-hidden="true" />
                <span>{productRailShortLabelByKey[item.key]}</span>
              </button>
            );
          })}
        </nav>
        <button
          aria-label="新建频道或工作区对象"
          className="product-rail-create"
          onClick={onOpenChannelManagement}
          type="button"
        >
          +
        </button>
      </aside>
      <aside className={isCollapsed ? 'sidebar collapsed' : 'sidebar'} aria-label="主导航">
        <div className="sidebar-top-row">
          {!isCollapsed ? (
            <div className="brand">
              <div className="brand-mark">
                <BrainCircuit size={22} aria-hidden="true" />
              </div>
              <div>
                <strong>SignalHub</strong>
                <span>NexaOS · 信号到机会</span>
              </div>
            </div>
          ) : (
            <span className="sidebar-collapsed-label">SignalHub</span>
          )}
          <button
            aria-expanded={!isCollapsed}
            aria-label={isCollapsed ? '展开主导航' : '收起主导航'}
            className="sidebar-collapse-toggle"
            onClick={() => {
              closeSidebarMenu();
              onCollapseToggle();
            }}
            title={isCollapsed ? '展开主导航' : '收起主导航'}
            type="button"
          >
            {isCollapsed ? <PanelLeftOpen size={16} aria-hidden="true" /> : <PanelLeftClose size={16} aria-hidden="true" />}
            <span className="sidebar-collapse-toggle-label">{isCollapsed ? '展开' : '收起'}</span>
          </button>
        </div>

        {isCollapsed ? null : (
          <>

            <section className="sidebar-section primary-nav-section" hidden>
              <div className="section-label">主导航</div>
              <nav className="nav-list">
                {topPrimaryNavItems.map((item) => {
                  const Icon = item.icon;
                  return (
                    <button
                      className={activePrimaryWorkspace === item.key ? 'nav-item active' : 'nav-item'}
                      key={item.key}
                      onClick={() => onPrimaryWorkspaceSelect(item.key)}
                      title={item.description}
                      type="button"
                    >
                      <Icon size={18} aria-hidden="true" />
                      <span>{item.label}</span>
                    </button>
                  );
                })}
              </nav>
            </section>

            {activePrimaryWorkspace === 'channels' && (
              <section className="sidebar-section channel-tree-section">
                <div className="section-label">频道</div>
                <nav className="channel-tree" aria-label="频道树状导航">
                  {channelNavigationGroupDefinitions
                    .filter((group) => group.key !== 'management')
                    .map((group) => {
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
                              {nodes.map((node) => (
                                <ChannelNavigationTreeNode
                                  key={node.id}
                                  node={node}
                                  selectedChannelId={selectedChannelId}
                                  selectedProjectManagementScenario={selectedProjectManagementScenario}
                                  onChannelSelect={onChannelSelect}
                                  onOpenSidebarMenu={setSidebarMenu}
                                />
                              ))}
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
            {settingsNavItem &&
              (() => {
                const SettingsIcon = settingsNavItem.icon;

                return (
                  <section className="sidebar-section sidebar-bottom" hidden>
                    <button
                      className={activePrimaryWorkspace === 'settings' ? 'nav-item active' : 'nav-item'}
                      onClick={() => onPrimaryWorkspaceSelect('settings')}
                      title={settingsNavItem.description}
                      type="button"
                    >
                      <SettingsIcon size={18} aria-hidden="true" />
                      <span>{settingsNavItem.label}</span>
                    </button>
                  </section>
                );
              })()}
          </>
        )}
      </aside>
    </>
  );
}
