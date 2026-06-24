import { useEffect, useMemo, useRef, useState, type ComponentType } from 'react';
import {
  ArrowRight,
  Bot,
  ChevronLeft,
  ChevronRight,
  CircleHelp,
  Clock3,
  Command,
  FileText,
  Hash,
  Inbox,
  ListChecks,
  MessageSquareText,
  Search,
  Send,
  Sparkles,
  X,
  type LucideProps,
} from 'lucide-react';
import { getChannelNavigationLabel } from '../domain/channelNavigation';
import type { Channel, IdeaRecord } from '../domain/types';
import { searchSignalHub, type SignalHubSearchRecord } from '../domain/signalHubSearch';
import type { SlackWorkspaceHistoryEntry } from '../domain/workspaceHistory';
import { SlackAssistantPopover } from './SlackAssistantPopover';
import { SlackHelpMenu } from './SlackHelpMenu';
import {
  resolvePrimaryWorkspaceFromView,
  type ChannelWorkspaceTabKey,
  type PrimaryWorkspaceKey,
  type WorkspaceViewKey,
} from '../domain/workspaceNavigation';

const commandSearchResultKindLabel: Record<SignalHubSearchRecord['kind'], string> = {
  approval: '审批',
  agent_output: 'Agent',
  agent_recommendation: 'Agent 推荐',
  channel: '频道',
  context_signal: '上下文信号',
  context_snapshot: '上下文快照',
  context_topic: '上下文主题',
  document: '文档',
  file: '文件',
  list: 'List',
  message: '消息',
  opportunity: '机会',
  thread: '线程',
  workflow_generation: 'Workflow',
};

type CommandSearchAction = {
  description: string;
  icon: ComponentType<LucideProps>;
  id: string;
  label: string;
  onSelect: () => void;
};

export function Header({
  activeView,
  activeWorkspaceLabel,
  aiEventCount,
  isCompactChannelChrome = false,
  selectedChannel,
  selectedIdea,
  signalHubSearchIndex,
  onOpenAiEvents,
  onOpenGlobalSearch,
  onOpenPrimaryWorkspace,
  onNavigateWorkspaceHistory,
  onPrepareProject,
  onSelectChannelTab,
  workspaceHistoryEntries,
  workspaceHistoryIndex,
}: {
  activeView: WorkspaceViewKey;
  activeWorkspaceLabel: string;
  aiEventCount: number;
  isCompactChannelChrome?: boolean;
  selectedChannel: Channel;
  selectedIdea: IdeaRecord;
  signalHubSearchIndex: SignalHubSearchRecord[];
  onOpenAiEvents: () => void;
  onOpenGlobalSearch: (query?: string) => void;
  onOpenPrimaryWorkspace: (workspace: PrimaryWorkspaceKey) => void;
  onNavigateWorkspaceHistory: (targetIndex: number) => void;
  onPrepareProject: () => void;
  onSelectChannelTab: (tab: ChannelWorkspaceTabKey) => void;
  workspaceHistoryEntries: SlackWorkspaceHistoryEntry[];
  workspaceHistoryIndex: number;
}) {
  const commandInputRef = useRef<HTMLInputElement | null>(null);
  const [isCommandSearchOpen, setIsCommandSearchOpen] = useState(false);
  const [commandSearchQuery, setCommandSearchQuery] = useState('');
  const [isAssistantPopoverOpen, setIsAssistantPopoverOpen] = useState(false);
  const [isHelpMenuOpen, setIsHelpMenuOpen] = useState(false);
  const [isHistoryMenuOpen, setIsHistoryMenuOpen] = useState(false);
  const activePrimaryWorkspace = resolvePrimaryWorkspaceFromView(activeView);
  const isContextWorkspace = activeView === 'context';
  const isChannelWorkspace = activePrimaryWorkspace === 'channels';
  const isInboxWorkspace = activePrimaryWorkspace === 'inbox';
  const isSearchWorkspace = activePrimaryWorkspace === 'search';
  const isOpportunityWorkspace = activePrimaryWorkspace === 'opportunities';
  const isAgentWorkspace = activePrimaryWorkspace === 'agents';
  const isChannelManagementView = activeView === 'channelManagement';
  const selectedChannelLabel = getChannelNavigationLabel(selectedChannel);
  const usesIdeaContext = ['ideas', 'package', 'pipeline', 'workOrders', 'review'].includes(activeView);
  const thirdContextLabel = usesIdeaContext
    ? '当前对象'
    : isChannelManagementView
      ? '管理对象'
      : isChannelWorkspace
        ? '当前频道'
        : isAgentWorkspace
          ? '管理对象'
          : '范围规则';
  const thirdContextValue = usesIdeaContext
    ? selectedIdea.title
    : isChannelManagementView
      ? '全部频道'
      : isChannelWorkspace
        ? selectedChannelLabel
        : isInboxWorkspace
          ? '全部待处理事项'
        : isContextWorkspace
          ? '上下文图谱'
        : isSearchWorkspace
          ? '可见频道与工具'
        : isOpportunityWorkspace
          ? '全部频道'
          : isAgentWorkspace
            ? 'Agent 定义'
            : '全局配置';
  const primaryContextLabel = isChannelWorkspace ? '当前频道' : '工作空间';
  const primaryContextValue = isChannelWorkspace
    ? isChannelManagementView
      ? '频道管理'
      : selectedChannelLabel
    : isInboxWorkspace
      ? '收件箱'
    : isContextWorkspace
      ? 'Context Hub'
    : isSearchWorkspace
      ? '全局搜索'
    : isOpportunityWorkspace
      ? '机会雷达'
      : isAgentWorkspace
        ? 'Agent'
        : activeView === 'settings'
          ? '全局配置'
          : '后台运营';
  const secondaryContextLabel = isChannelManagementView ? '维护范围' : isChannelWorkspace ? 'AI 模式' : '当前模块';
  const secondaryContextValue = isChannelManagementView
    ? '频道目录'
    : isChannelWorkspace
      ? selectedChannel.aiMode
      : activeWorkspaceLabel;
  const openCommandSearch = () => {
    setCommandSearchQuery('');
    setIsCommandSearchOpen(true);
    setIsAssistantPopoverOpen(false);
    setIsHelpMenuOpen(false);
    setIsHistoryMenuOpen(false);
  };
  const closeCommandSearch = () => {
    setIsCommandSearchOpen(false);
  };
  const closeAssistantPopover = () => {
    setIsAssistantPopoverOpen(false);
  };
  const closeHelpMenu = () => {
    setIsHelpMenuOpen(false);
  };
  const handleOpenAiEvents = () => {
    closeAssistantPopover();
    closeHelpMenu();
    onOpenAiEvents();
  };
  const handleSummarizeChannelWithAssistant = () => {
    closeAssistantPopover();
    onOpenPrimaryWorkspace('channels');
    onSelectChannelTab(selectedChannel.type === '项目型' ? 'priority' : 'summary');
  };
  const handleOpenInboxWithAssistant = () => {
    closeAssistantPopover();
    onOpenPrimaryWorkspace('inbox');
  };
  const handleCommandSelect = (onSelect: () => void) => {
    closeCommandSearch();
    onSelect();
  };
  const commandSearchResults = useMemo(
    () => searchSignalHub(signalHubSearchIndex, commandSearchQuery).slice(0, 6),
    [commandSearchQuery, signalHubSearchIndex],
  );
  const commandSearchActions = useMemo<CommandSearchAction[]>(
    () => [
      {
        description: `返回 ${selectedChannelLabel} 的频道讨论流`,
        icon: Hash,
        id: 'channels',
        label: '打开频道',
        onSelect: () => onOpenPrimaryWorkspace('channels'),
      },
      {
        description: '查看点对点和小组私聊',
        icon: MessageSquareText,
        id: 'dms',
        label: '打开私信',
        onSelect: () => onOpenPrimaryWorkspace('dms'),
      },
      {
        description: '处理提及、线程、文档批注、List 分配和审批',
        icon: Inbox,
        id: 'activity',
        label: '打开活动',
        onSelect: () => onOpenPrimaryWorkspace('inbox'),
      },
      {
        description: '在可见素材里搜索文件、附件、文档和 Lists',
        icon: FileText,
        id: 'files',
        label: '打开文件',
        onSelect: () => onOpenGlobalSearch(commandSearchQuery.trim() || '文件'),
      },
      {
        description: '切到当前频道的文档工作区',
        icon: FileText,
        id: 'documents',
        label: '打开频道文档',
        onSelect: () => {
          onOpenPrimaryWorkspace('channels');
          onSelectChannelTab('canvas');
        },
      },
      {
        description: '切到当前频道的 Lists 表格',
        icon: ListChecks,
        id: 'lists',
        label: '打开频道 Lists',
        onSelect: () => {
          onOpenPrimaryWorkspace('channels');
          onSelectChannelTab('lists');
        },
      },
      {
        description: '管理可进入频道、讨论群和文档的 AI Agent',
        icon: Bot,
        id: 'agents',
        label: '打开 Agent',
        onSelect: () => onOpenPrimaryWorkspace('agents'),
      },
    ],
    [commandSearchQuery, onOpenGlobalSearch, onOpenPrimaryWorkspace, onSelectChannelTab, selectedChannelLabel],
  );
  const visibleCommandSearchActions = useMemo(() => {
    const normalizedQuery = commandSearchQuery.trim().toLowerCase();

    if (!normalizedQuery) {
      return commandSearchActions;
    }

    return commandSearchActions.filter((action) =>
      `${action.label} ${action.description}`.toLowerCase().includes(normalizedQuery),
    );
  }, [commandSearchActions, commandSearchQuery]);
  const canNavigateBack = workspaceHistoryIndex > 0;
  const canNavigateForward =
    workspaceHistoryIndex >= 0 && workspaceHistoryIndex < workspaceHistoryEntries.length - 1;
  const visibleWorkspaceHistoryEntries = workspaceHistoryEntries
    .map((entry, index) => ({ entry, index }))
    .slice()
    .reverse();

  useEffect(() => {
    if (!isCommandSearchOpen) {
      return;
    }

    commandInputRef.current?.focus();
  }, [isCommandSearchOpen]);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const isTyping =
        target?.tagName === 'INPUT' ||
        target?.tagName === 'TEXTAREA' ||
        target?.tagName === 'SELECT' ||
        Boolean(target?.isContentEditable) ||
        Boolean(target instanceof HTMLElement && target.closest('[contenteditable="true"]'));

      if (event.key === '/' && !isTyping) {
        event.preventDefault();
        setCommandSearchQuery('');
        setIsAssistantPopoverOpen(false);
        setIsHelpMenuOpen(false);
        setIsCommandSearchOpen(true);
        setIsHistoryMenuOpen(false);
      }

      if (event.key === 'Escape') {
        setIsCommandSearchOpen(false);
        setIsAssistantPopoverOpen(false);
        setIsHelpMenuOpen(false);
        setIsHistoryMenuOpen(false);
      }
    };

    window.addEventListener('keydown', handleKeyDown);

    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  return (
    <header className={isCompactChannelChrome ? 'topbar channel-compact' : 'topbar'}>
      {!isCompactChannelChrome && (
        <div>
          <h1>
            {isChannelWorkspace
              ? 'SignalHub 频道工作台'
              : isInboxWorkspace
                ? 'SignalHub 收件箱'
              : isContextWorkspace
                ? 'SignalHub Context Hub'
              : isSearchWorkspace
                ? 'SignalHub 搜索'
                : isAgentWorkspace
                  ? 'SignalHub Agent 工作台'
                  : 'SignalHub 机会工作台'}
          </h1>
          <p>
            {isChannelManagementView
              ? '系统管理人员维护领域频道、部门频道、成员关系和频道默认治理规则。'
              : isChannelWorkspace
                ? '先选频道，再在频道内完成讨论、文档、Lists、洞察、机会、立项交接和复盘学习。'
                : isInboxWorkspace
                  ? '集中处理提及、线程回复、文档批注、List 分配、Agent 请求、机会待判断和系统审批。'
                : isContextWorkspace
                  ? '按权限查看主题、领域、机会、工作流和订阅健康的上下文投影。'
                : isSearchWorkspace
                  ? '在权限范围内搜索消息、线程、文档、Lists、机会和 Agent 输出，并生成可追溯的引用回答。'
                : isOpportunityWorkspace
                  ? '跨频道查看机会热度、证据强度、知识支持和下一步动作。'
                  : isAgentWorkspace
                    ? '创建、配置和管理可进入频道、讨论群与文档的 AI Agent，也可以接入外部 Agent。'
                    : activeView === 'settings'
                      ? '配置连接器、AI 角色、权限边界和数据源。'
                      : '查看 worker、connector、outbox 和 dead-letter 的运行状态。'}
          </p>
        </div>
      )}
      <div className="topbar-actions">
        <div className="slack-history-nav" aria-label="Slack 式历史导航">
          <button
            aria-label="后退"
            disabled={!canNavigateBack}
            onClick={() => onNavigateWorkspaceHistory(workspaceHistoryIndex - 1)}
            title="后退"
            type="button"
          >
            <ChevronLeft size={16} aria-hidden="true" />
          </button>
          <button
            aria-label="前进"
            disabled={!canNavigateForward}
            onClick={() => onNavigateWorkspaceHistory(workspaceHistoryIndex + 1)}
            title="前进"
            type="button"
          >
            <ChevronRight size={16} aria-hidden="true" />
          </button>
          <button
            aria-expanded={isHistoryMenuOpen}
            aria-label="打开最近位置"
            disabled={workspaceHistoryEntries.length === 0}
            onClick={() => {
              setIsHistoryMenuOpen((current) => !current);
              setIsAssistantPopoverOpen(false);
              setIsHelpMenuOpen(false);
              setIsCommandSearchOpen(false);
            }}
            title="打开最近位置"
            type="button"
          >
            <Clock3 size={16} aria-hidden="true" />
          </button>
          {isHistoryMenuOpen && (
            <section className="slack-history-menu" aria-label="Slack 式最近位置">
              <div className="slack-history-menu-heading">
                <strong>最近位置</strong>
                <span>{workspaceHistoryEntries[workspaceHistoryIndex]?.label ?? '当前工作区'}</span>
              </div>
              <div className="slack-history-menu-list">
                {visibleWorkspaceHistoryEntries.map(({ entry, index }) => (
                  <button
                    aria-current={index === workspaceHistoryIndex ? 'page' : undefined}
                    aria-label={`打开最近位置：${entry.label}`}
                    className={index === workspaceHistoryIndex ? 'active' : undefined}
                    key={`${entry.id}-${index}`}
                    onClick={() => {
                      setIsHistoryMenuOpen(false);
                      onNavigateWorkspaceHistory(index);
                    }}
                    type="button"
                  >
                    <strong>{entry.label}</strong>
                    <small>{index === workspaceHistoryIndex ? '当前' : '最近访问'}</small>
                  </button>
                ))}
              </div>
            </section>
          )}
        </div>
        <button
          aria-label="打开 Slack 式全局搜索"
          className="slack-command-trigger"
          onClick={openCommandSearch}
          type="button"
        >
          <Search size={15} aria-hidden="true" />
          <span>搜索 SignalHub</span>
          <kbd>/</kbd>
        </button>
        <div className="slack-assistant-anchor">
          <button
            aria-expanded={isAssistantPopoverOpen}
            aria-label="打开 AI 助手"
            className="slack-assistant-trigger"
            onClick={() => {
              setIsAssistantPopoverOpen((current) => !current);
              setIsCommandSearchOpen(false);
              setIsHelpMenuOpen(false);
              setIsHistoryMenuOpen(false);
            }}
            title="打开 Slackbot AI 助手"
            type="button"
          >
            <Sparkles size={16} aria-hidden="true" />
          </button>
          {isAssistantPopoverOpen && (
            <SlackAssistantPopover
              selectedChannelLabel={selectedChannelLabel}
              onClose={closeAssistantPopover}
              onOpenAiEvents={handleOpenAiEvents}
              onOpenInbox={handleOpenInboxWithAssistant}
              onSummarizeChannel={handleSummarizeChannelWithAssistant}
            />
          )}
        </div>
        <div className="slack-help-anchor">
          <button
            aria-expanded={isHelpMenuOpen}
            aria-label="打开帮助菜单"
            className="slack-help-trigger"
            onClick={() => {
              setIsHelpMenuOpen((current) => !current);
              setIsAssistantPopoverOpen(false);
              setIsCommandSearchOpen(false);
              setIsHistoryMenuOpen(false);
            }}
            title="打开帮助菜单"
            type="button"
          >
            <CircleHelp size={16} aria-hidden="true" />
          </button>
          {isHelpMenuOpen && <SlackHelpMenu selectedChannelLabel={selectedChannelLabel} onClose={closeHelpMenu} />}
        </div>
        <button className="event-action" onClick={handleOpenAiEvents} type="button" aria-label="打开 AI 事件">
          <Bot size={17} aria-hidden="true" />
          <span>AI 事件</span>
          {aiEventCount > 0 && <strong>{aiEventCount}</strong>}
        </button>
        {isChannelWorkspace && !isChannelManagementView && (
          <button className="primary-action" onClick={onPrepareProject} type="button">
            准备立项
            <ArrowRight size={16} aria-hidden="true" />
          </button>
        )}
      </div>
      {!isCompactChannelChrome && (
        <div className="context-strip">
          <ContextStat label={primaryContextLabel} value={primaryContextValue} />
          <ContextStat label={secondaryContextLabel} value={secondaryContextValue} />
          <ContextStat label={thirdContextLabel} value={thirdContextValue} />
        </div>
      )}
      {isCommandSearchOpen && (
        <div className="slack-command-overlay" onClick={closeCommandSearch} role="presentation">
          <div
            aria-label="Slack 式全局搜索"
            aria-modal="true"
            className="slack-command-dialog"
            onClick={(event) => event.stopPropagation()}
            role="dialog"
          >
            <form
              className="slack-command-input-row"
              role="search"
              onSubmit={(event) => {
                event.preventDefault();
                handleCommandSelect(() => onOpenGlobalSearch(commandSearchQuery.trim()));
              }}
            >
              <Search size={18} aria-hidden="true" />
              <input
                aria-label="Slack 式全局搜索输入"
                onChange={(event) => setCommandSearchQuery(event.target.value)}
                placeholder="搜索或跳转到频道、私信、活动、文件..."
                ref={commandInputRef}
                value={commandSearchQuery}
              />
              <button aria-label="关闭 Slack 式全局搜索" onClick={closeCommandSearch} type="button">
                <X size={16} aria-hidden="true" />
              </button>
            </form>
            <div className="slack-command-body">
              <section aria-label="快捷跳转">
                <div className="slack-command-section-title">
                  <Command size={14} aria-hidden="true" />
                  <span>快捷跳转</span>
                </div>
                <div className="slack-command-action-list">
                  {visibleCommandSearchActions.length > 0 ? (
                    visibleCommandSearchActions.map((action) => {
                      const Icon = action.icon;

                      return (
                        <button key={action.id} onClick={() => handleCommandSelect(action.onSelect)} type="button">
                          <span>
                            <Icon size={16} aria-hidden="true" />
                          </span>
                          <strong>{action.label}</strong>
                          <small>{action.description}</small>
                        </button>
                      );
                    })
                  ) : (
                    <p className="slack-command-empty">没有匹配的快捷跳转</p>
                  )}
                </div>
              </section>
              <section aria-label="搜索建议">
                <div className="slack-command-section-title">
                  <Search size={14} aria-hidden="true" />
                  <span>搜索建议</span>
                </div>
                <div className="slack-command-result-list">
                  {commandSearchResults.length > 0 ? (
                    commandSearchResults.map((result) => (
                      <button
                        aria-label={`打开搜索结果：${result.title}`}
                        key={result.sourceRef}
                        onClick={() =>
                          handleCommandSelect(() => onOpenGlobalSearch(commandSearchQuery.trim() || result.title))
                        }
                        type="button"
                      >
                        <span>{commandSearchResultKindLabel[result.kind]}</span>
                        <strong>{result.title}</strong>
                        <small>{result.channelName ?? result.sourceRef}</small>
                      </button>
                    ))
                  ) : (
                    <p className="slack-command-empty">输入关键词后，会显示可见消息、文档、Lists、文件和机会。</p>
                  )}
                </div>
              </section>
            </div>
            <div className="slack-command-footer">
              <button
                className="primary-action compact"
                disabled={!commandSearchQuery.trim()}
                onClick={() => handleCommandSelect(() => onOpenGlobalSearch(commandSearchQuery.trim()))}
                type="button"
              >
                <Send size={14} aria-hidden="true" />
                进入全局搜索
              </button>
            </div>
          </div>
        </div>
      )}
    </header>
  );
}

function ContextStat({ label, value }: { label: string; value: string }) {
  return (
    <div className="context-stat">
      <span>{label}</span>
      <strong>{value}</strong>
    </div>
  );
}
