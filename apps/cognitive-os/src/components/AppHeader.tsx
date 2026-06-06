import { ArrowRight, Bot } from 'lucide-react';
import { getChannelNavigationLabel } from '../domain/channelNavigation';
import type { Channel, IdeaRecord } from '../domain/types';
import { resolvePrimaryWorkspaceFromView, type WorkspaceViewKey } from '../domain/workspaceNavigation';

export function Header({
  activeView,
  activeWorkspaceLabel,
  aiEventCount,
  selectedChannel,
  selectedIdea,
  onOpenAiEvents,
  onPrepareProject,
}: {
  activeView: WorkspaceViewKey;
  activeWorkspaceLabel: string;
  aiEventCount: number;
  selectedChannel: Channel;
  selectedIdea: IdeaRecord;
  onOpenAiEvents: () => void;
  onPrepareProject: () => void;
}) {
  const activePrimaryWorkspace = resolvePrimaryWorkspaceFromView(activeView);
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

  return (
    <header className="topbar">
      <div>
        <h1>
          {isChannelWorkspace
            ? 'SignalHub 频道工作台'
            : isInboxWorkspace
              ? 'SignalHub 收件箱'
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
      <div className="topbar-actions">
        <button className="event-action" onClick={onOpenAiEvents} type="button" aria-label="打开 AI 事件">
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
      <div className="context-strip">
        <ContextStat label={primaryContextLabel} value={primaryContextValue} />
        <ContextStat label={secondaryContextLabel} value={secondaryContextValue} />
        <ContextStat label={thirdContextLabel} value={thirdContextValue} />
      </div>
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
