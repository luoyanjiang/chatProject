import { useState, type FormEvent } from 'react';
import { Archive, ArrowRight, Cog, MessageSquareText, Plus, RotateCcw, ShieldCheck } from 'lucide-react';

import { Badge, PanelHeader, StructuredList } from './commonUi';
import { SettingsAgentModelPanel } from './SettingsAgentModelPanel';
import type {
  AgentModelDryRunResult,
  AgentModelProviderCatalogItem,
  AgentModelRoute,
  AgentModelServiceCredential,
} from '../domain/agentModelSettings';
import { type ChannelCreationGroup } from '../domain/channelCreation';
import { type ChannelInactivityCandidate } from '../domain/channelLifecycle';
import {
  buildChannelNavigationGroups,
  channelNavigationGroups as channelNavigationGroupDefinitions,
  resolveChannelNavigationGroup,
} from '../domain/channelNavigation';
import {
  channelWorkspaceTabs,
  createDefaultChannelPreference,
  resolveChannelDefaultWorkspaceTab,
  type ChannelWorkspaceTabKey,
  type UserChannelPreference,
} from '../domain/workspaceNavigation';
import type { Channel, ChannelMember } from '../domain/types';

function formatChannelPreferenceLabel(preference: UserChannelPreference) {
  const labels = [];
  if (preference.isPinned) {
    labels.push('置顶');
  }
  if (preference.isJoined) {
    labels.push('已加入');
  }
  if (preference.isFollowed) {
    labels.push('已关注');
  }

  return labels.length > 0 ? labels.join(' / ') : '最近或全部';
}

const uniqueValues = (values: Array<string | undefined>) =>
  Array.from(new Set(values.filter((value): value is string => Boolean(value?.trim()))));

type ChannelDirectoryFilter = 'active' | 'archived' | 'inactive' | 'all';

function getChannelDefaultPageOptions(channel: Channel) {
  return channelWorkspaceTabs.filter((tab) => !(channel.type === '项目型' && tab.key === 'summary'));
}

export function ChannelManagementView({
  agentModelDryRunResults,
  agentModelProviders,
  agentModelRoutes,
  archiveCandidates,
  channels,
  members,
  serviceCredentials,
  userChannelPreferences,
  onAgentModelCredentialChange,
  onAgentModelProviderChange,
  onAgentModelRouteChange,
  onAgentModelRouteDryRun,
  onArchiveChannel,
  onArchiveInactiveChannels,
  onCreateChannel,
  onJoinChannel,
  onOpenChannel,
  onRestoreChannel,
  onToggleFollowChannel,
  onUpdateChannelDefaultTab,
}: {
  agentModelDryRunResults: Record<string, AgentModelDryRunResult>;
  agentModelProviders: AgentModelProviderCatalogItem[];
  agentModelRoutes: AgentModelRoute[];
  archiveCandidates: ChannelInactivityCandidate[];
  channels: Channel[];
  members: ChannelMember[];
  serviceCredentials: AgentModelServiceCredential[];
  userChannelPreferences: Record<string, UserChannelPreference>;
  onAgentModelCredentialChange: (credential: AgentModelServiceCredential) => void;
  onAgentModelProviderChange: (provider: AgentModelProviderCatalogItem) => void;
  onAgentModelRouteChange: (route: AgentModelRoute) => void;
  onAgentModelRouteDryRun: (routeId: string) => void;
  onArchiveChannel: (channelId: string) => void;
  onArchiveInactiveChannels: () => void;
  onCreateChannel: (input: {
    externalOrgRef?: string;
    group: ChannelCreationGroup;
    name: string;
    summary?: string;
  }) => void;
  onJoinChannel: (channelId: string) => void;
  onOpenChannel: (channelId: string) => void;
  onRestoreChannel: (channelId: string) => void;
  onToggleFollowChannel: (channelId: string) => void;
  onUpdateChannelDefaultTab: (channelId: string, tab: ChannelWorkspaceTabKey) => void;
}) {
  const [directoryFilter, setDirectoryFilter] = useState<ChannelDirectoryFilter>('active');
  const [draftGroup, setDraftGroup] = useState<ChannelCreationGroup>('domain');
  const [draftName, setDraftName] = useState('');
  const [draftExternalOrgRef, setDraftExternalOrgRef] = useState('');
  const [draftSummary, setDraftSummary] = useState('');
  const groups = buildChannelNavigationGroups(channels);
  const groupLabelByKey = new Map(channelNavigationGroupDefinitions.map((group) => [group.key, group.label]));
  const joinedCount = channels.filter((channel) => userChannelPreferences[channel.id]?.isJoined).length;
  const followedCount = channels.filter((channel) => userChannelPreferences[channel.id]?.isFollowed).length;
  const archivedCount = channels.filter((channel) => channel.status === 'Archived').length;
  const activeCount = channels.length - archivedCount;
  const archiveCandidateByChannelId = new Map(
    archiveCandidates.map((candidate) => [candidate.channel.id, candidate]),
  );
  const visibleChannels = channels.filter((channel) => {
    if (directoryFilter === 'active') {
      return channel.status !== 'Archived';
    }

    if (directoryFilter === 'archived') {
      return channel.status === 'Archived';
    }

    if (directoryFilter === 'inactive') {
      return archiveCandidateByChannelId.has(channel.id);
    }

    return true;
  });
  const trimmedDraftName = draftName.trim();
  const canCreateChannel = trimmedDraftName.length > 0;

  const handleCreateChannelSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (!canCreateChannel) {
      return;
    }

    onCreateChannel({
      externalOrgRef: draftGroup === 'external' ? draftExternalOrgRef.trim() || undefined : undefined,
      group: draftGroup,
      name: trimmedDraftName,
      summary: draftSummary.trim() || undefined,
    });
    setDraftExternalOrgRef('');
    setDraftName('');
    setDraftSummary('');
  };

  return (
    <section className="content-grid two-column channel-management-view" aria-label="频道管理工作台">
      <div className="panel">
        <PanelHeader icon={Cog} title="频道管理" detail="系统管理员维护入口" />
        <StructuredList
          items={[
            ['频道总数', `${channels.length} 个`],
            ['活跃频道', `${activeCount} 个`],
            ['归档频道', `${archivedCount} 个`],
            ['待自动归档', `${archiveCandidates.length} 个`],
            ['活跃领域频道', `${groups.domain.length} 个`],
            ['活跃部门频道', `${groups.department.length} 个`],
            ['已加入', `${joinedCount} 个`],
            ['已关注', `${followedCount} 个`],
          ]}
        />
      </div>

      <div className="panel">
        <PanelHeader icon={ShieldCheck} title="维护规则" detail="默认治理边界" />
        <div className="settings-grid">
          <article>
            <strong>领域频道</strong>
            <span>承载业务、产品、技术等长期主题，优先沉淀稳定知识和机会线索。</span>
          </article>
          <article>
            <strong>部门频道</strong>
            <span>承载职能团队职责、跨领域协作、审批支持和部门内治理沉淀。</span>
          </article>
          <article>
            <strong>管理动作</strong>
            <span>频道目录、成员、AI 角色、外部信息源和跨频道权限都需要可审计。</span>
          </article>
          <article>
            <strong>归档与恢复</strong>
            <span>90 天无更新或发言的频道自动归档；系统管理员可恢复全部频道，频道管理员可恢复自己管理的频道。</span>
          </article>
        </div>
      </div>

      <SettingsAgentModelPanel
        agentModelDryRunResults={agentModelDryRunResults}
        agentModelProviders={agentModelProviders}
        agentModelRoutes={agentModelRoutes}
        serviceCredentials={serviceCredentials}
        onAgentModelCredentialChange={onAgentModelCredentialChange}
        onAgentModelProviderChange={onAgentModelProviderChange}
        onAgentModelRouteChange={onAgentModelRouteChange}
        onAgentModelRouteDryRun={onAgentModelRouteDryRun}
      />

      <div className="panel wide">
        <PanelHeader icon={Plus} title="创建频道" detail="领域或部门工作空间" />
        <form className="channel-create-form" onSubmit={handleCreateChannelSubmit}>
          <div className="adapter-selector" role="group" aria-label="频道类型">
            <button
              className={draftGroup === 'domain' ? 'adapter-option active' : 'adapter-option'}
              onClick={() => setDraftGroup('domain')}
              type="button"
            >
              领域频道
            </button>
            <button
              className={draftGroup === 'department' ? 'adapter-option active' : 'adapter-option'}
              onClick={() => setDraftGroup('department')}
              type="button"
            >
              部门频道
            </button>
            <button
              className={draftGroup === 'external' ? 'adapter-option active' : 'adapter-option'}
              onClick={() => setDraftGroup('external')}
              type="button"
            >
              外部协作频道
            </button>
          </div>
          <div className="channel-create-grid">
            <label className="channel-create-field">
              <span>频道名称</span>
              <input
                aria-label="频道名称"
                onChange={(event) => setDraftName(event.target.value)}
                placeholder={
                  draftGroup === 'domain'
                    ? '例如：B2C业务'
                    : draftGroup === 'department'
                      ? '例如：增长策略'
                      : '例如：外部客户共创'
                }
                value={draftName}
              />
            </label>
            {draftGroup === 'external' && (
              <label className="channel-create-field">
                <span>外部组织标识</span>
                <input
                  aria-label="外部组织标识"
                  onChange={(event) => setDraftExternalOrgRef(event.target.value)}
                  placeholder="例如：customer:acme"
                  value={draftExternalOrgRef}
                />
              </label>
            )}
            <label className="channel-create-field">
              <span>频道摘要</span>
              <textarea
                aria-label="频道摘要"
                onChange={(event) => setDraftSummary(event.target.value)}
                placeholder="可留空，系统会生成默认摘要"
                rows={2}
                value={draftSummary}
              />
            </label>
          </div>
          <div className="package-actions">
            <button className="primary-action" disabled={!canCreateChannel} type="submit">
              创建并打开
              <ArrowRight size={16} aria-hidden="true" />
            </button>
          </div>
        </form>
      </div>

      <div className="panel wide">
        <PanelHeader icon={MessageSquareText} title="频道目录" detail="按频道生命周期维护" />
        <div className="directory-toolbar">
          <div className="adapter-selector" role="group" aria-label="频道目录筛选">
            {[
              { key: 'active', label: `活跃频道 ${activeCount}` },
              { key: 'archived', label: `归档频道 ${archivedCount}` },
              { key: 'inactive', label: `待自动归档 ${archiveCandidates.length}` },
              { key: 'all', label: `全部 ${channels.length}` },
            ].map((item) => (
              <button
                className={directoryFilter === item.key ? 'adapter-option active' : 'adapter-option'}
                key={item.key}
                onClick={() => setDirectoryFilter(item.key as ChannelDirectoryFilter)}
                type="button"
              >
                {item.label}
              </button>
            ))}
          </div>
          <button
            className="secondary-action"
            disabled={archiveCandidates.length === 0}
            onClick={onArchiveInactiveChannels}
            type="button"
          >
            <Archive size={16} aria-hidden="true" />
            自动归档检查
          </button>
        </div>
        <div className="channel-management-list">
          {visibleChannels.length === 0 && (
            <div className="empty-state">
              <strong>当前没有匹配频道</strong>
              <p>切换目录筛选后可以查看活跃、归档或待自动归档的频道。</p>
            </div>
          )}
          {visibleChannels.map((channel) => {
            const preference = userChannelPreferences[channel.id] ?? createDefaultChannelPreference(channel.id);
            const channelMembers = members.filter((member) => member.channelId === channel.id);
            const adminCount = channelMembers.filter((member) => member.isAdmin).length;
            const aiCount = channelMembers.filter((member) => member.kind === 'ai').length;
            const externalOrgRefs = uniqueValues([
              ...(channel.externalOrgRefs ?? []),
              ...channelMembers.map((member) => member.externalOrgRef),
            ]);
            const externalGuestCount = channelMembers.filter((member) => member.externalOrgRef).length;
            const pendingExternalGuestCount = channelMembers.filter(
              (member) => member.externalOrgRef && member.invitationStatus === 'pending',
            ).length;
            const group = resolveChannelNavigationGroup(channel);
            const archiveCandidate = archiveCandidateByChannelId.get(channel.id);
            const isArchived = channel.status === 'Archived';
            const hasExternalGovernanceContext = channel.visibility === 'external' || externalGuestCount > 0;
            const defaultPageOptions = getChannelDefaultPageOptions(channel);
            const defaultWorkspaceTab = resolveChannelDefaultWorkspaceTab(channel);

            return (
              <article
                aria-label={`频道目录：${channel.name}`}
                className={isArchived ? 'channel-management-row archived' : 'channel-management-row'}
                key={channel.id}
              >
                <div className="channel-management-main">
                  <div className="channel-management-heading">
                    <div>
                      <h3>{channel.name}</h3>
                      <p>{channel.summary}</p>
                    </div>
                    <div className="row-badges">
                      <Badge tone={group === 'department' ? 'accent' : 'positive'}>
                        {groupLabelByKey.get(group) ?? channel.type}
                      </Badge>
                      {hasExternalGovernanceContext && <Badge tone="warn">外部协作</Badge>}
                      {isArchived && <Badge tone="neutral">已归档</Badge>}
                      {archiveCandidate && <Badge tone="warn">{archiveCandidate.inactiveDays} 天未活跃</Badge>}
                    </div>
                  </div>
                  <div className="connector-job-meta">
                    <span>{channel.type}</span>
                    <span>{channel.status}</span>
                    {archiveCandidate && <span>最近活动 {archiveCandidate.lastActivityAt}</span>}
                    <span>成员 {channelMembers.length || channel.members}</span>
                    <span>管理员 {adminCount || '待指定'}</span>
                    <span>AI {aiCount}</span>
                    {externalOrgRefs.length > 0 && <span>{`外部组织 ${externalOrgRefs.join('、')}`}</span>}
                    {externalGuestCount > 0 && <span>{`外部 Guest ${externalGuestCount}`}</span>}
                    {pendingExternalGuestCount > 0 && <span>{`待确认 ${pendingExternalGuestCount}`}</span>}
                    {hasExternalGovernanceContext && <span>审计：channel.member_invited</span>}
                    <span>{formatChannelPreferenceLabel(preference)}</span>
                  </div>
                  <div className="channel-management-row-controls">
                    <label className="channel-default-page-field">
                      <span>默认页面</span>
                      <select
                        aria-label={`${channel.name} 默认页面`}
                        disabled={isArchived}
                        onChange={(event) =>
                          onUpdateChannelDefaultTab(channel.id, event.currentTarget.value as ChannelWorkspaceTabKey)
                        }
                        value={defaultWorkspaceTab}
                      >
                        {defaultPageOptions.map((tab) => (
                          <option key={tab.key} value={tab.key}>
                            {tab.label}
                          </option>
                        ))}
                      </select>
                    </label>
                  </div>
                </div>
                <div className="workflow-actions channel-management-actions">
                  <button className="secondary-action" disabled={isArchived} onClick={() => onOpenChannel(channel.id)} type="button">
                    打开频道
                  </button>
                  <button className="ghost-action" onClick={() => onToggleFollowChannel(channel.id)} type="button">
                    {preference.isFollowed ? '取消关注' : '关注'}
                  </button>
                  <button className="ghost-action" onClick={() => onJoinChannel(channel.id)} type="button">
                    {preference.isJoined ? '已加入' : '加入'}
                  </button>
                  {isArchived ? (
                    <button className="secondary-action" onClick={() => onRestoreChannel(channel.id)} type="button">
                      <RotateCcw size={16} aria-hidden="true" />
                      恢复频道
                    </button>
                  ) : (
                    <button className="ghost-action" onClick={() => onArchiveChannel(channel.id)} type="button">
                      <Archive size={16} aria-hidden="true" />
                      归档频道
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}
