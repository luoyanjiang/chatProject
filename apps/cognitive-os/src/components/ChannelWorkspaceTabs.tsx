import {
  DatabaseZap,
  FileText,
  GitBranch,
  Lightbulb,
  ListChecks,
  MessageSquareText,
  PackageCheck,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  type LucideIcon,
} from 'lucide-react';
import type { ChannelWorkspace } from '../domain/types';
import {
  channelGovernanceEntry,
  channelLifecycleStages,
  channelTools,
  type ChannelLifecycleStageKey,
  type ChannelWorkspaceTabKey,
} from '../domain/workspaceNavigation';

const channelTabIconByKey: Record<ChannelWorkspaceTabKey, LucideIcon> = {
  discussion: MessageSquareText,
  summary: FileText,
  canvas: FileText,
  lists: ListChecks,
  knowledge: DatabaseZap,
  ideas: Lightbulb,
  validation: Search,
  package: PackageCheck,
  handoff: GitBranch,
  workOrders: ListChecks,
  review: RefreshCw,
  governance: ShieldCheck,
};

export function ChannelWorkspaceTabs({
  activeLifecycleStage,
  activeTab,
  smartLinks,
  workspace,
  onSelectTab,
}: {
  activeLifecycleStage: ChannelLifecycleStageKey;
  activeTab: ChannelWorkspaceTabKey;
  smartLinks: ChannelWorkspace['smartLinks'];
  workspace: ChannelWorkspace;
  onSelectTab: (tab: ChannelWorkspaceTabKey) => void;
}) {
  const smartLinkCounts = new Map(smartLinks.map((link) => [link.key, link.count]));
  const toolCounts: Partial<Record<ChannelWorkspaceTabKey, number>> = {
    canvas: workspace.canvases.length,
    lists: workspace.lists.length,
  };

  return (
    <div className="channel-workspace-navigation" aria-label="频道工作区导航">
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
            aria-label="添加工具"
            className="channel-tab add-tool"
            disabled
            title="后续支持添加文件夹、工作流命令和更多频道工具。"
            type="button"
          >
            <Plus size={16} aria-hidden="true" />
          </button>
        </div>
      </section>

      <nav className="channel-nav-group channel-stage-group" aria-label="孵化流程阶段">
        <span className="channel-nav-label">流程</span>
        <div className="channel-tabbar stage">
          {channelLifecycleStages.map((stage) => {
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
