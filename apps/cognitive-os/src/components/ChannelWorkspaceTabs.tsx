import { useEffect, useRef, useState, type RefObject } from 'react';
import { createPortal } from 'react-dom';
import {
  CalendarDays,
  ChevronDown,
  DatabaseZap,
  FileText,
  Folder,
  Gauge,
  GitBranch,
  LayoutDashboard,
  Lightbulb,
  ListChecks,
  MessageSquareText,
  MoreHorizontal,
  PackageCheck,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  Workflow,
  type LucideIcon,
} from 'lucide-react';
import type { ChannelWorkspace } from '../domain/types';
import {
  buildChannelHeaderTabGroups,
  isChannelHeaderOverflowActive,
  isChannelHeaderStageActive,
} from '../domain/channelHeaderTabsModel';
import {
  type ChannelToolDraftKey,
  type ChannelLifecycleStageKey,
  type ChannelWorkspaceTabKey,
} from '../domain/workspaceNavigation';

const channelTabIconByKey: Record<ChannelWorkspaceTabKey, LucideIcon> = {
  workbench: LayoutDashboard,
  dashboard: Gauge,
  discussion: MessageSquareText,
  summary: FileText,
  canvas: FileText,
  lists: ListChecks,
  calendar: CalendarDays,
  priority: ListChecks,
  knowledge: DatabaseZap,
  ideas: Lightbulb,
  validation: Search,
  package: PackageCheck,
  handoff: GitBranch,
  workOrders: ListChecks,
  review: RefreshCw,
  governance: ShieldCheck,
};

type ChannelAddToolAction = 'canvas' | 'list' | 'folder' | 'workflow';
const channelAddToolMenuWidth = 300;
const channelHeaderDropdownWidth = 260;

const channelAddToolOptions: Array<{
  action: ChannelAddToolAction;
  description: string;
  icon: LucideIcon;
  label: string;
}> = [
  {
    action: 'canvas',
    description: '沉淀背景、说明和频道资料',
    icon: FileText,
    label: '创建画板',
  },
  {
    action: 'list',
    description: '跟踪待办、负责人和截止日期',
    icon: ListChecks,
    label: '创建列表',
  },
  {
    action: 'folder',
    description: '整理频道文档、附件和来源引用',
    icon: Folder,
    label: '添加文件夹',
  },
  {
    action: 'workflow',
    description: '添加可运行的自动化入口',
    icon: Workflow,
    label: '添加工作流程',
  },
];

function useDismissablePopover({
  isOpen,
  onDismiss,
  onReposition,
  panelRef,
  triggerRef,
}: {
  isOpen: boolean;
  onDismiss: () => void;
  onReposition: () => void;
  panelRef: RefObject<HTMLDivElement | null>;
  triggerRef: RefObject<HTMLButtonElement | null>;
}) {
  useEffect(() => {
    if (!isOpen) {
      return;
    }

    const handlePointerDown = (event: PointerEvent) => {
      const target = event.target;

      if (!(target instanceof Node)) {
        return;
      }

      if (triggerRef.current?.contains(target) || panelRef.current?.contains(target)) {
        return;
      }

      onDismiss();
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onDismiss();
      }
    };

    document.addEventListener('pointerdown', handlePointerDown, true);
    document.addEventListener('keydown', handleKeyDown);
    window.addEventListener('resize', onReposition);
    window.addEventListener('scroll', onReposition, true);

    return () => {
      document.removeEventListener('pointerdown', handlePointerDown, true);
      document.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('resize', onReposition);
      window.removeEventListener('scroll', onReposition, true);
    };
  }, [isOpen, onDismiss, onReposition, panelRef, triggerRef]);
}

function resolveDropdownPosition(triggerRect: DOMRect | undefined, width: number) {
  if (!triggerRect) {
    return undefined;
  }

  const viewportPadding = 12;
  const left = Math.min(
    Math.max(viewportPadding, triggerRect.left),
    Math.max(viewportPadding, window.innerWidth - width - viewportPadding),
  );

  return {
    left: Math.round(left),
    top: Math.round(triggerRect.bottom + 6),
  };
}

export function ChannelWorkspaceTabs({
  activeLifecycleStage,
  activeTab,
  activeToolDraft,
  embedded = false,
  smartLinks,
  workspace,
  onCreateCanvas,
  onCreateList,
  onOpenToolDraft,
  onSelectTab,
}: {
  activeLifecycleStage: ChannelLifecycleStageKey;
  activeTab: ChannelWorkspaceTabKey;
  activeToolDraft?: ChannelToolDraftKey;
  embedded?: boolean;
  smartLinks: ChannelWorkspace['smartLinks'];
  workspace: ChannelWorkspace;
  onCreateCanvas?: () => string | undefined;
  onCreateList?: () => string | undefined;
  onOpenToolDraft?: (draft: ChannelToolDraftKey) => void;
  onSelectTab: (tab: ChannelWorkspaceTabKey) => void;
}) {
  const [isAddToolMenuOpen, setIsAddToolMenuOpen] = useState(false);
  const [addToolMenuPosition, setAddToolMenuPosition] = useState<{ left: number; top: number }>();
  const [isStageMenuOpen, setIsStageMenuOpen] = useState(false);
  const [stageMenuPosition, setStageMenuPosition] = useState<{ left: number; top: number }>();
  const [isOverflowMenuOpen, setIsOverflowMenuOpen] = useState(false);
  const [overflowMenuPosition, setOverflowMenuPosition] = useState<{ left: number; top: number }>();
  const addToolButtonRef = useRef<HTMLButtonElement>(null);
  const addToolMenuRef = useRef<HTMLDivElement>(null);
  const stageButtonRef = useRef<HTMLButtonElement>(null);
  const stageMenuRef = useRef<HTMLDivElement>(null);
  const overflowButtonRef = useRef<HTMLButtonElement>(null);
  const overflowMenuRef = useRef<HTMLDivElement>(null);
  const smartLinkCounts = new Map(smartLinks.map((link) => [link.key, link.count]));
  const isFolderToolActive = activeToolDraft === 'folder';
  const tabGroups = buildChannelHeaderTabGroups({
    channelId: workspace.channel.id,
    channelType: workspace.channel.type,
  });
  const isStageActive = isChannelHeaderStageActive(tabGroups, activeTab);
  const isOverflowActive = isChannelHeaderOverflowActive(tabGroups, activeTab, isFolderToolActive);
  const activeStageLabel = tabGroups.stageTabs.find((stage) => stage.key === activeLifecycleStage)?.label;
  const toolCounts: Partial<Record<ChannelWorkspaceTabKey, number>> = {
    canvas: workspace.canvases.length,
    lists: workspace.lists.length,
  };
  const updateAddToolMenuPosition = () => {
    const anchorRect =
      addToolButtonRef.current?.getBoundingClientRect() ?? overflowButtonRef.current?.getBoundingClientRect();
    const position = resolveDropdownPosition(anchorRect, channelAddToolMenuWidth);

    if (position) {
      setAddToolMenuPosition(position);
    }
  };
  const updateStageMenuPosition = () => {
    const position = resolveDropdownPosition(
      stageButtonRef.current?.getBoundingClientRect(),
      channelHeaderDropdownWidth,
    );

    if (position) {
      setStageMenuPosition(position);
    }
  };
  const updateOverflowMenuPosition = () => {
    const position = resolveDropdownPosition(
      overflowButtonRef.current?.getBoundingClientRect(),
      channelHeaderDropdownWidth,
    );

    if (position) {
      setOverflowMenuPosition(position);
    }
  };
  const closeAllMenus = () => {
    setIsAddToolMenuOpen(false);
    setIsStageMenuOpen(false);
    setIsOverflowMenuOpen(false);
  };
  const handleAddToolAction = (action: ChannelAddToolAction) => {
    if (action === 'canvas') {
      onCreateCanvas?.();
      onSelectTab('canvas');
    } else if (action === 'list') {
      onCreateList?.();
      onSelectTab('lists');
    } else if (action === 'folder') {
      onSelectTab('discussion');
      onOpenToolDraft?.('folder');
    } else {
      onSelectTab('discussion');
      onOpenToolDraft?.('workflow');
    }

    closeAllMenus();
  };
  const handleToggleAddToolMenu = () => {
    if (isAddToolMenuOpen) {
      setIsAddToolMenuOpen(false);
      return;
    }

    updateAddToolMenuPosition();
    setIsAddToolMenuOpen(true);
    setIsOverflowMenuOpen(false);
    setIsStageMenuOpen(false);
  };
  const handleToggleStageMenu = () => {
    if (isStageMenuOpen) {
      setIsStageMenuOpen(false);
      return;
    }

    updateStageMenuPosition();
    setIsStageMenuOpen(true);
    setIsOverflowMenuOpen(false);
    setIsAddToolMenuOpen(false);
  };
  const handleToggleOverflowMenu = () => {
    if (isOverflowMenuOpen) {
      setIsOverflowMenuOpen(false);
      return;
    }

    updateOverflowMenuPosition();
    setIsOverflowMenuOpen(true);
    setIsStageMenuOpen(false);
    setIsAddToolMenuOpen(false);
  };
  const handleSelectStage = (tab: ChannelWorkspaceTabKey) => {
    onSelectTab(tab);
    setIsStageMenuOpen(false);
  };

  useDismissablePopover({
    isOpen: isAddToolMenuOpen,
    onDismiss: () => setIsAddToolMenuOpen(false),
    onReposition: updateAddToolMenuPosition,
    panelRef: addToolMenuRef,
    triggerRef: addToolButtonRef,
  });
  useDismissablePopover({
    isOpen: isStageMenuOpen,
    onDismiss: () => setIsStageMenuOpen(false),
    onReposition: updateStageMenuPosition,
    panelRef: stageMenuRef,
    triggerRef: stageButtonRef,
  });
  useDismissablePopover({
    isOpen: isOverflowMenuOpen,
    onDismiss: () => setIsOverflowMenuOpen(false),
    onReposition: updateOverflowMenuPosition,
    panelRef: overflowMenuRef,
    triggerRef: overflowButtonRef,
  });

  const addToolMenu = (
    <div
      aria-label="添加到此频道"
      className="channel-add-tool-menu"
      ref={addToolMenuRef}
      role="menu"
      style={
        addToolMenuPosition
          ? { left: addToolMenuPosition.left, top: addToolMenuPosition.top }
          : { visibility: 'hidden' }
      }
    >
      <p>添加到此频道</p>
      {channelAddToolOptions.map((option) => {
        const Icon = option.icon;

        return (
          <button
            aria-label={option.label}
            key={option.action}
            onClick={() => handleAddToolAction(option.action)}
            role="menuitem"
            type="button"
          >
            <span className="channel-add-tool-icon">
              <Icon size={16} aria-hidden="true" />
            </span>
            <span>
              <strong>{option.label}</strong>
              <small>{option.description}</small>
            </span>
          </button>
        );
      })}
    </div>
  );

  const stageMenu = (
    <div
      className="channel-header-dropdown"
      ref={stageMenuRef}
      style={
        stageMenuPosition ? { left: stageMenuPosition.left, top: stageMenuPosition.top } : { visibility: 'hidden' }
      }
    >
      <nav aria-label="项目阶段" className="channel-header-dropdown-list">
        {tabGroups.stageTabs.map((stage) => {
          const Icon = channelTabIconByKey[stage.key];
          const count = stage.smartLink ? smartLinkCounts.get(stage.smartLink) : undefined;

          return (
            <button
              aria-label={typeof count === 'number' ? `${stage.label} ${count}` : stage.label}
              className={activeLifecycleStage === stage.key ? 'channel-tab stage active' : 'channel-tab stage'}
              key={stage.key}
              onClick={() => handleSelectStage(stage.key)}
              title={stage.description}
              type="button"
            >
              <Icon size={16} aria-hidden="true" />
              <span>{stage.label}</span>
              {typeof count === 'number' && <small aria-hidden="true">{count}</small>}
            </button>
          );
        })}
      </nav>
    </div>
  );

  const overflowMenu = (
    <div
      aria-label="更多频道标签页"
      className="channel-header-dropdown"
      ref={overflowMenuRef}
      style={
        overflowMenuPosition
          ? { left: overflowMenuPosition.left, top: overflowMenuPosition.top }
          : { visibility: 'hidden' }
      }
    >
      <div className="channel-header-dropdown-list">
        {tabGroups.overflowTabs.map((tab) => {
          const Icon = channelTabIconByKey[tab.key];
          const isTabActive =
            tab.key === 'discussion' ? activeTab === tab.key && !isFolderToolActive : activeTab === tab.key;

          return (
            <button
              aria-label={tab.label}
              className={isTabActive && !isFolderToolActive ? 'channel-tab active' : 'channel-tab'}
              key={tab.key}
              onClick={() => {
                onSelectTab(tab.key);
                closeAllMenus();
              }}
              title={tab.description}
              type="button"
            >
              <Icon size={16} aria-hidden="true" />
              <span>{tab.label}</span>
            </button>
          );
        })}
        <button
          aria-label="文件夹"
          className={isFolderToolActive ? 'channel-tab active' : 'channel-tab'}
          onClick={() => {
            onSelectTab('discussion');
            onOpenToolDraft?.('folder');
            closeAllMenus();
          }}
          title="整理频道文档、附件和来源引用。"
          type="button"
        >
          <Folder size={16} aria-hidden="true" />
          <span>文件夹</span>
        </button>
        <button
          aria-label="工作流"
          className={activeToolDraft === 'workflow' ? 'channel-tab active' : 'channel-tab'}
          onClick={() => {
            onSelectTab('discussion');
            onOpenToolDraft?.('workflow');
            closeAllMenus();
          }}
          title="打开频道工作流程构建器。"
          type="button"
        >
          <Workflow size={16} aria-hidden="true" />
          <span>工作流</span>
        </button>
        <button
          aria-expanded={isAddToolMenuOpen}
          aria-haspopup="menu"
          aria-label="添加工具"
          className="channel-tab add-tool"
          onClick={handleToggleAddToolMenu}
          ref={addToolButtonRef}
          title="添加文件夹、工作流命令和更多频道工具。"
          type="button"
        >
          <Plus size={16} aria-hidden="true" />
          <span>添加工具</span>
        </button>
      </div>
    </div>
  );

  return (
    <div
      className={embedded ? 'channel-workspace-navigation compact embedded' : 'channel-workspace-navigation compact'}
      aria-label="频道工作区导航"
    >
      {tabGroups.primaryTabs
        .filter((tab) => tab.key === 'dashboard' || tab.key === 'discussion')
        .map((tab) => {
          const Icon = channelTabIconByKey[tab.key];
          const isTabActive =
            tab.key === 'discussion' ? activeTab === tab.key && !isFolderToolActive : activeTab === tab.key;

          return (
            <button
              aria-label={tab.label}
              className={isTabActive ? 'channel-tab active' : 'channel-tab'}
              key={tab.key}
              onClick={() => onSelectTab(tab.key)}
              title={tab.description}
              type="button"
            >
              <Icon size={16} aria-hidden="true" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      <section className="channel-tool-inline-group" aria-label="频道工具">
        {tabGroups.primaryTabs
          .filter((tab) => tab.key !== 'dashboard' && tab.key !== 'discussion')
          .map((tab) => {
            const Icon = channelTabIconByKey[tab.key];
            const count = toolCounts[tab.key];

            return (
              <button
                aria-label={typeof count === 'number' ? `${tab.label} ${count}` : tab.label}
                className={activeTab === tab.key ? 'channel-tab active' : 'channel-tab'}
                key={tab.key}
                onClick={() => onSelectTab(tab.key)}
                title={tab.description}
                type="button"
              >
                <Icon size={16} aria-hidden="true" />
                <span>{tab.label}</span>
                {typeof count === 'number' && <small aria-hidden="true">{count}</small>}
              </button>
            );
          })}
      </section>

      {tabGroups.stageTabs.length > 0 && (
        <button
          aria-expanded={isStageMenuOpen}
          aria-haspopup="menu"
          aria-label="阶段"
          className={isStageActive ? 'channel-tab stage-trigger active' : 'channel-tab stage-trigger'}
          onClick={handleToggleStageMenu}
          ref={stageButtonRef}
          title="项目阶段：Idea 池、项目优先级、可行性验证、立项包、项目交接、生产工单、复盘学习、知识资产。"
          type="button"
        >
          <span>{activeStageLabel ? `阶段 · ${activeStageLabel}` : '阶段'}</span>
          <ChevronDown size={13} aria-hidden="true" />
        </button>
      )}

      <button
        aria-expanded={isOverflowMenuOpen}
        aria-haspopup="menu"
        aria-label="更多标签页"
        className={isOverflowActive ? 'channel-tab overflow-trigger active' : 'channel-tab overflow-trigger'}
        onClick={handleToggleOverflowMenu}
        ref={overflowButtonRef}
        title="更多标签页：工作台、文件夹、频道治理和添加工具。"
        type="button"
      >
        <MoreHorizontal size={16} aria-hidden="true" />
      </button>

      {isStageMenuOpen && createPortal(stageMenu, document.body)}
      {isOverflowMenuOpen && createPortal(overflowMenu, document.body)}
      {isAddToolMenuOpen && createPortal(addToolMenu, document.body)}
    </div>
  );
}
