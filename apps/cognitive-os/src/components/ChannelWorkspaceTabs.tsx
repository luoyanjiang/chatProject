import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  DatabaseZap,
  FileText,
  Folder,
  GitBranch,
  LayoutDashboard,
  Lightbulb,
  ListChecks,
  MessageSquareText,
  PackageCheck,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  Workflow,
  type LucideIcon,
} from 'lucide-react';
import {
  projectManagementScenarioTabs,
  type ProjectManagementScenarioKey,
} from '../domain/projectPriority';
import type { ChannelWorkspace } from '../domain/types';
import {
  channelGovernanceEntry,
  channelLifecycleStages,
  channelTools,
  type ChannelToolDraftKey,
  type ChannelLifecycleStageKey,
  type ChannelWorkspaceTabKey,
} from '../domain/workspaceNavigation';

const channelTabIconByKey: Record<ChannelWorkspaceTabKey, LucideIcon> = {
  workbench: LayoutDashboard,
  discussion: MessageSquareText,
  summary: FileText,
  canvas: FileText,
  lists: ListChecks,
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

const projectManagementScenarioIconByKey: Record<ProjectManagementScenarioKey, LucideIcon> = {
  decision: FileText,
  handoff: GitBranch,
  intake: PackageCheck,
  learning: RefreshCw,
  overview: LayoutDashboard,
  priority: ListChecks,
};

type ChannelAddToolAction = 'canvas' | 'list' | 'folder' | 'workflow';
const channelAddToolMenuWidth = 300;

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

export function ChannelWorkspaceTabs({
  activeLifecycleStage,
  activeProjectManagementScenario = 'overview',
  activeTab,
  embedded = false,
  smartLinks,
  workspace,
  onCreateCanvas,
  onCreateList,
  onOpenToolDraft,
  onProjectManagementScenarioChange,
  onSelectTab,
}: {
  activeLifecycleStage: ChannelLifecycleStageKey;
  activeProjectManagementScenario?: ProjectManagementScenarioKey;
  activeTab: ChannelWorkspaceTabKey;
  embedded?: boolean;
  smartLinks: ChannelWorkspace['smartLinks'];
  workspace: ChannelWorkspace;
  onCreateCanvas?: () => string | undefined;
  onCreateList?: () => string | undefined;
  onOpenToolDraft?: (draft: ChannelToolDraftKey) => void;
  onProjectManagementScenarioChange?: (scenario: ProjectManagementScenarioKey) => void;
  onSelectTab: (tab: ChannelWorkspaceTabKey) => void;
}) {
  const [isAddToolMenuOpen, setIsAddToolMenuOpen] = useState(false);
  const [addToolMenuPosition, setAddToolMenuPosition] = useState<{ left: number; top: number }>();
  const addToolButtonRef = useRef<HTMLButtonElement>(null);
  const addToolMenuRef = useRef<HTMLDivElement>(null);
  const smartLinkCounts = new Map(smartLinks.map((link) => [link.key, link.count]));
  const isProjectChannel = workspace.channel.type === '项目型';
  const isProjectManagementChannel = workspace.channel.id === 'channel-project-management';
  const visibleLifecycleStages = channelLifecycleStages.filter(
    (stage) => !(isProjectChannel && stage.key === 'summary'),
  );
  const toolCounts: Partial<Record<ChannelWorkspaceTabKey, number>> = {
    canvas: workspace.canvases.length,
    lists: workspace.lists.length,
  };
  const updateAddToolMenuPosition = () => {
    const triggerRect = addToolButtonRef.current?.getBoundingClientRect();

    if (!triggerRect) {
      return;
    }

    const viewportPadding = 12;
    const left = Math.min(
      Math.max(viewportPadding, triggerRect.left),
      window.innerWidth - channelAddToolMenuWidth - viewportPadding,
    );

    setAddToolMenuPosition({
      left: Math.round(left),
      top: Math.round(triggerRect.bottom + 8),
    });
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

    setIsAddToolMenuOpen(false);
  };
  const handleToggleAddToolMenu = () => {
    if (isAddToolMenuOpen) {
      setIsAddToolMenuOpen(false);
      return;
    }

    updateAddToolMenuPosition();
    setIsAddToolMenuOpen(true);
  };
  const handleProjectManagementScenarioSelect = (scenario: ProjectManagementScenarioKey) => {
    onProjectManagementScenarioChange?.(scenario);
    onSelectTab('priority');
  };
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

  useEffect(() => {
    if (!isAddToolMenuOpen) {
      return;
    }

    const handlePointerDown = (event: PointerEvent) => {
      const target = event.target;

      if (!(target instanceof Node)) {
        return;
      }

      if (addToolButtonRef.current?.contains(target) || addToolMenuRef.current?.contains(target)) {
        return;
      }

      setIsAddToolMenuOpen(false);
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsAddToolMenuOpen(false);
      }
    };

    document.addEventListener('pointerdown', handlePointerDown, true);
    document.addEventListener('keydown', handleKeyDown);
    window.addEventListener('resize', updateAddToolMenuPosition);
    window.addEventListener('scroll', updateAddToolMenuPosition, true);

    return () => {
      document.removeEventListener('pointerdown', handlePointerDown, true);
      document.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('resize', updateAddToolMenuPosition);
      window.removeEventListener('scroll', updateAddToolMenuPosition, true);
    };
  }, [isAddToolMenuOpen]);

  return (
    <div
      className={embedded ? 'channel-workspace-navigation compact embedded' : 'channel-workspace-navigation compact'}
      aria-label="频道工作区导航"
    >
      <button
        aria-label="工作台"
        className={activeTab === 'workbench' ? 'channel-tab channel-home-tab active' : 'channel-tab channel-home-tab'}
        onClick={() => onSelectTab('workbench')}
        title="频道运行概览、待处理事项、最近文档、Lists、工作流和抱团 follow-up。"
        type="button"
      >
        <LayoutDashboard size={16} aria-hidden="true" />
        <span>工作台</span>
      </button>

      <button
        aria-label="讨论"
        className={activeTab === 'discussion' ? 'channel-tab channel-home-tab active' : 'channel-tab channel-home-tab'}
        onClick={() => onSelectTab('discussion')}
        title="频道 IM 讨论、参与人和即时 AI 介入。"
        type="button"
      >
        <MessageSquareText size={16} aria-hidden="true" />
        <span>讨论</span>
      </button>

      <section className="channel-nav-group channel-tool-group" aria-label="频道工具">
        <span className="channel-nav-label">工具</span>
        <div className="channel-tabbar compact">
          {channelTools.map((tool) => {
            const Icon = channelTabIconByKey[tool.key];
            const count = toolCounts[tool.key];

            return (
              <button
                aria-label={typeof count === 'number' ? `${tool.label} ${count}` : tool.label}
                className={activeTab === tool.key ? 'channel-tab tool active' : 'channel-tab tool'}
                key={tool.key}
                onClick={() => onSelectTab(tool.key)}
                title={tool.description}
                type="button"
              >
                <Icon size={16} aria-hidden="true" />
                <span>{tool.label}</span>
                {typeof count === 'number' && <small aria-hidden="true">{count}</small>}
              </button>
            );
          })}
          <button
            aria-label="文件夹"
            className="channel-tab tool"
            onClick={() => {
              onSelectTab('discussion');
              onOpenToolDraft?.('folder');
            }}
            title="整理频道文档、附件和来源引用。"
            type="button"
          >
            <Folder size={16} aria-hidden="true" />
            <span>文件夹</span>
          </button>
          <div className="channel-add-tool-wrapper">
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
            </button>
            {isAddToolMenuOpen && createPortal(addToolMenu, document.body)}
          </div>
        </div>
      </section>

      {isProjectManagementChannel && (
        <nav className="channel-nav-group channel-stage-group channel-project-management-group" aria-label="项目管理导航">
          <span className="channel-nav-label">项目管理</span>
          <div className="channel-tabbar stage">
            {projectManagementScenarioTabs.map((scenario) => {
              const Icon = projectManagementScenarioIconByKey[scenario.key];
              const isActive = activeTab === 'priority' && activeProjectManagementScenario === scenario.key;

              return (
                <button
                  aria-label={scenario.label}
                  className={isActive ? 'channel-tab stage active' : 'channel-tab stage'}
                  key={scenario.key}
                  onClick={() => handleProjectManagementScenarioSelect(scenario.key)}
                  title={scenario.description}
                  type="button"
                >
                  <Icon size={16} aria-hidden="true" />
                  <span>{scenario.label}</span>
                </button>
              );
            })}
          </div>
        </nav>
      )}

      {isProjectChannel && !isProjectManagementChannel && (
        <nav className="channel-nav-group channel-stage-group" aria-label="项目阶段">
          <span className="channel-nav-label">项目阶段</span>
          <div className="channel-tabbar stage">
            {visibleLifecycleStages.map((stage) => {
              const Icon = channelTabIconByKey[stage.key];
              const count = stage.smartLink ? smartLinkCounts.get(stage.smartLink) : undefined;

              return (
                <button
                  aria-label={typeof count === 'number' ? `${stage.label} ${count}` : stage.label}
                  className={activeLifecycleStage === stage.key ? 'channel-tab stage active' : 'channel-tab stage'}
                  key={stage.key}
                  onClick={() => onSelectTab(stage.key)}
                  title={stage.description}
                  type="button"
                >
                  <Icon size={16} aria-hidden="true" />
                  <span>{stage.label}</span>
                  {typeof count === 'number' && <small aria-hidden="true">{count}</small>}
                </button>
              );
            })}
          </div>
        </nav>
      )}

      <button
        aria-label={channelGovernanceEntry.label}
        className={activeTab === channelGovernanceEntry.key ? 'channel-tab governance active' : 'channel-tab governance'}
        onClick={() => onSelectTab(channelGovernanceEntry.key)}
        title={channelGovernanceEntry.description}
        type="button"
      >
        <ShieldCheck size={16} aria-hidden="true" />
        <span>{channelGovernanceEntry.label}</span>
      </button>
    </div>
  );
}
