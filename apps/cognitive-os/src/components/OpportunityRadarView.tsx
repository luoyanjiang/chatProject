import { useState } from 'react';
import { ChevronDown, Gauge, Pin, Search, Star, UserCheck } from 'lucide-react';
import type { Channel, Opportunity } from '../domain/types';
import type { OpportunityRadarRow, OpportunitySignalInboxRow } from '../domain/opportunityRadar';
import {
  buildChannelScopeOptions,
  createAllOrganizationScope,
  createFollowedOrganizationScope,
  createJoinedOrganizationScope,
  createSourceChannelOrganizationScope,
  type OrganizationScope,
  type UserChannelPreference,
} from '../domain/workspaceNavigation';
import { Badge, PanelHeader, StructuredList } from './commonUi';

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

const opportunityStatusLabels: Record<Opportunity['status'], string> = {
  archived: '已归档',
  dismissed: '已忽略',
  emerging: '新机会',
  in_project: '已进入项目',
  launched: '已上线',
  ready_for_project: '可立项',
  reviewing: '复盘中',
  triaged: '已分派',
  validating: '调研中',
};

export function OpportunityRadarView({
  channels,
  organizationScope,
  organizationScopeLabel,
  rows,
  selectedRow,
  signalInboxRows,
  userChannelPreferences,
  onArchive,
  onAssignOwner,
  onCreateOpportunityFromSignal,
  onCreateIdea,
  onDismiss,
  onJoinChannel,
  onOrganizationScopeChange,
  onRequestResearch,
  onSelectOpportunity,
  onToggleFollowChannel,
  onTogglePinChannel,
}: {
  channels: Channel[];
  organizationScope: OrganizationScope;
  organizationScopeLabel: string;
  rows: OpportunityRadarRow[];
  selectedRow?: OpportunityRadarRow;
  signalInboxRows: OpportunitySignalInboxRow[];
  userChannelPreferences: Record<string, UserChannelPreference>;
  onArchive: (opportunityId: string) => void;
  onAssignOwner: (opportunityId: string) => void;
  onCreateOpportunityFromSignal: (signalId: string) => void;
  onCreateIdea: (opportunityId: string) => void;
  onDismiss: (opportunityId: string) => void;
  onJoinChannel: (channelId: string) => void;
  onOrganizationScopeChange: (scope: OrganizationScope) => void;
  onRequestResearch: (opportunityId: string) => void;
  onSelectOpportunity: (opportunityId: string) => void;
  onToggleFollowChannel: (channelId: string) => void;
  onTogglePinChannel: (channelId: string) => void;
}) {
  const [statusFilter, setStatusFilter] = useState<'active' | 'validating' | 'all'>('active');
  const visibleRows = rows.filter((row) => {
    if (statusFilter === 'all') {
      return true;
    }
    if (statusFilter === 'validating') {
      return row.status === 'validating';
    }

    return !['dismissed', 'archived'].includes(row.status);
  });
  const activeRow = selectedRow && visibleRows.some((row) => row.id === selectedRow.id) ? selectedRow : undefined;

  return (
    <section className="panel full-panel">
      <PanelHeader icon={Gauge} title="机会雷达" detail="跨频道信号聚合、证据强度和下一步动作" />
      <OrganizationScopeBar
        channels={channels}
        entityCount={rows.length}
        entityLabel="个机会"
        organizationScope={organizationScope}
        organizationScopeLabel={organizationScopeLabel}
        userChannelPreferences={userChannelPreferences}
        onJoinChannel={onJoinChannel}
        onOrganizationScopeChange={onOrganizationScopeChange}
        onToggleFollowChannel={onToggleFollowChannel}
        onTogglePinChannel={onTogglePinChannel}
      />
      <div className="segmented" role="group" aria-label="机会状态筛选">
        {[
          ['active', '活跃'],
          ['validating', '调研中'],
          ['all', '全部'],
        ].map(([key, label]) => (
          <button
            className={statusFilter === key ? 'segment active' : 'segment'}
            key={key}
            onClick={() => setStatusFilter(key as typeof statusFilter)}
            type="button"
          >
            {label}
          </button>
        ))}
      </div>
      {signalInboxRows.length > 0 && (
        <section className="signal-inbox-panel" aria-label="待判断机会来源">
          <div className="section-heading compact-heading">
            <div>
              <strong>待判断机会来源</strong>
              <span>{signalInboxRows.length} 条新信息等待频道管理员判断是否形成机会</span>
            </div>
          </div>
          <div className="signal-inbox-grid">
            {signalInboxRows.slice(0, 4).map((signal) => (
              <article
                aria-label={`待判断机会来源：${signal.title}`}
                className="signal-inbox-card"
                key={signal.id}
              >
                <div>
                  <div className="signal-inbox-meta">
                    <Badge tone={signal.recommendedAction === 'request_human_review' ? 'warn' : 'accent'}>
                      {signal.signalType}
                    </Badge>
                    <Badge>{Math.round(signal.confidence * 100)}%</Badge>
                  </div>
                  <h3>{signal.title}</h3>
                  <p>{signal.summary}</p>
                  <span>
                    {signal.channelNames.join(' / ')} · {signal.sourceLabel} · 证据 {signal.evidenceCount}
                  </span>
                </div>
                <button
                  className="primary-action compact"
                  onClick={() => onCreateOpportunityFromSignal(signal.id)}
                  type="button"
                >
                  生成机会
                </button>
              </article>
            ))}
          </div>
        </section>
      )}
      <div className={activeRow ? 'opportunity-radar-layout has-selection' : 'opportunity-radar-layout'}>
        <section className="opportunity-radar-list" role="region" aria-label="待判断机会">
          {visibleRows.length === 0 ? (
            <div className="empty-state compact">
              <strong>当前范围没有机会</strong>
              <span>可以切换到全部频道，或等待每日摘要和外部扫描产生新的机会来源。</span>
            </div>
          ) : (
            visibleRows.map((row) => (
              <button
                className={activeRow?.id === row.id ? 'opportunity-row active' : 'opportunity-row'}
                key={row.id}
                onClick={() => onSelectOpportunity(row.id)}
                type="button"
              >
                <div>
                  <strong>{row.title}</strong>
                  <span>{row.channelNames.join(' / ')} · {opportunityStatusLabels[row.status]}</span>
                </div>
                <div className="opportunity-row-metrics">
                  <Badge tone={row.heatScore >= 0.8 ? 'warn' : 'accent'}>{Math.round(row.heatScore * 100)} 热度</Badge>
                  <Badge>{row.signalCount} Signal</Badge>
                </div>
              </button>
            ))
          )}
        </section>
        {activeRow && (
          <aside className="opportunity-detail" aria-label="机会详情">
            <>
              <div className="opportunity-detail-heading">
                <div>
                  <span>{activeRow.channelNames.join(' / ')}</span>
                  <h3>{activeRow.title}</h3>
                </div>
                <Badge tone={activeRow.status === 'validating' ? 'positive' : 'accent'}>
                  {opportunityStatusLabels[activeRow.status]}
                </Badge>
              </div>
              <p>{activeRow.summary}</p>
              <div className="opportunity-score-grid">
                <div>
                  <span>热度</span>
                  <strong>{Math.round(activeRow.heatScore * 100)}</strong>
                </div>
                <div>
                  <span>证据</span>
                  <strong>{Math.round(activeRow.evidenceStrength * 100)}</strong>
                </div>
                <div>
                  <span>知识支持</span>
                  <strong>{Math.round(activeRow.knowledgeSupport * 100)}</strong>
                </div>
                <div>
                  <span>业务影响</span>
                  <strong>{Math.round(activeRow.businessImpact * 100)}</strong>
                </div>
              </div>
              <StructuredList
                items={[
                  ['Owner', activeRow.ownerRole ?? '待指定'],
                  ['Signal', `${activeRow.signalCount} 条`],
                  ['证据引用', `${activeRow.evidenceCount} 条`],
                  ['本体引用', `${activeRow.ontologyRefCount} 个`],
                  ['关联 Idea', activeRow.relatedIdeaIds.length > 0 ? activeRow.relatedIdeaIds.join('、') : '未生成'],
                ]}
              />
              <section className="opportunity-related-lists" aria-label="相关 Lists 条目">
                <div className="section-heading compact-heading">
                  <div>
                    <strong>相关 Lists 条目</strong>
                    <span>从讨论、文档或机会来源写入频道 Lists 的可追踪记录</span>
                  </div>
                </div>
                <div className="opportunity-related-list-row">
                  <span>验证任务</span>
                  <strong>{activeRow.ownerRole ?? '待指定'} 负责补齐证据</strong>
                </div>
                <div className="opportunity-related-list-row">
                  <span>决策记录</span>
                  <strong>{activeRow.signalCount} 条来源待汇总为评估项</strong>
                </div>
              </section>
              {activeRow.signalSummaries.length > 0 && (
                <div className="opportunity-signal-source-list" role="group" aria-label="机会信号来源">
                  <div className="section-heading compact-heading">
                    <div>
                      <strong>信号来源</strong>
                      <span>{activeRow.signalSummaries.length} 条可追溯证据</span>
                    </div>
                  </div>
                  {activeRow.signalSummaries.slice(0, 5).map((signal) => (
                    <article className="opportunity-signal-source-row" key={signal.id}>
                      <div>
                        <div className="signal-inbox-meta">
                          <Badge tone={signal.recommendedAction === 'request_human_review' ? 'warn' : 'accent'}>
                            {signal.signalType}
                          </Badge>
                          <Badge>{Math.round(signal.confidence * 100)}%</Badge>
                        </div>
                        <strong className="opportunity-signal-source-title">{signal.title}</strong>
                        <p>{signal.summary}</p>
                        <span>
                          {signal.sourceLabel} · 证据 {signal.evidenceRefs.length}
                        </span>
                      </div>
                    </article>
                  ))}
                </div>
              )}
              <div className="section-heading compact-heading">
                <div>
                  <strong>处理动作</strong>
                  <span>选中机会后再展示，减少列表态的信息压力。</span>
                </div>
              </div>
              <div className="workflow-actions opportunity-actions">
                <button className="secondary-action" onClick={() => onAssignOwner(activeRow.id)} type="button">
                  指定 Owner
                </button>
                <button className="secondary-action" onClick={() => onRequestResearch(activeRow.id)} type="button">
                  AI 调研
                </button>
                <button className="primary-action compact" onClick={() => onCreateIdea(activeRow.id)} type="button">
                  生成 Idea
                </button>
                <button className="ghost-action" onClick={() => onDismiss(activeRow.id)} type="button">
                  忽略
                </button>
                <button className="ghost-action" onClick={() => onArchive(activeRow.id)} type="button">
                  归档
                </button>
              </div>
            </>
          </aside>
        )}
      </div>
    </section>
  );
}

export function OrganizationScopeBar({
  channels,
  entityCount,
  entityLabel,
  organizationScope,
  organizationScopeLabel,
  userChannelPreferences,
  onJoinChannel,
  onOrganizationScopeChange,
  onToggleFollowChannel,
  onTogglePinChannel,
}: {
  channels: Channel[];
  entityCount: number;
  entityLabel: string;
  organizationScope: OrganizationScope;
  organizationScopeLabel: string;
  userChannelPreferences: Record<string, UserChannelPreference>;
  onJoinChannel: (channelId: string) => void;
  onOrganizationScopeChange: (scope: OrganizationScope) => void;
  onToggleFollowChannel: (channelId: string) => void;
  onTogglePinChannel: (channelId: string) => void;
}) {
  const [isPickerOpen, setIsPickerOpen] = useState(false);
  const [scopeSearchQuery, setScopeSearchQuery] = useState('');
  const quickChannels = buildChannelScopeOptions(channels, userChannelPreferences, { limit: 3 });
  const pickerChannels = buildChannelScopeOptions(channels, userChannelPreferences, {
    searchQuery: scopeSearchQuery,
  });

  const handleScopeChange = (scope: OrganizationScope) => {
    onOrganizationScopeChange(scope);
    setIsPickerOpen(false);
  };

  return (
    <div className="organization-scope-bar" aria-label="主工作流范围">
      <button className="scope-trigger" onClick={() => setIsPickerOpen((isOpen) => !isOpen)} type="button">
        <span>当前范围</span>
        <strong>{organizationScopeLabel}</strong>
        <small>{entityCount} {entityLabel}</small>
        <ChevronDown size={16} aria-hidden="true" />
      </button>
      <div className="scope-shortcuts" role="group" aria-label="常用范围">
        <button
          className={organizationScope.kind === 'all' ? 'scope-option active' : 'scope-option'}
          onClick={() => handleScopeChange(createAllOrganizationScope())}
          type="button"
        >
          全部频道
        </button>
        <button
          className={organizationScope.kind === 'joined_channels' ? 'scope-option active' : 'scope-option'}
          onClick={() => handleScopeChange(createJoinedOrganizationScope())}
          type="button"
        >
          我的频道
        </button>
        <button
          className={organizationScope.kind === 'followed_channels' ? 'scope-option active' : 'scope-option'}
          onClick={() => handleScopeChange(createFollowedOrganizationScope())}
          type="button"
        >
          已关注
        </button>
        {quickChannels.map(({ channel }) => (
          <button
            className={
              organizationScope.kind === 'source_channel' && organizationScope.channelId === channel.id
                ? 'scope-option active'
                : 'scope-option'
            }
            key={channel.id}
            onClick={() => handleScopeChange(createSourceChannelOrganizationScope(channel.id))}
            type="button"
          >
            {channel.name}
          </button>
        ))}
        <button className="scope-option" onClick={() => setIsPickerOpen((isOpen) => !isOpen)} type="button">
          更多
          <ChevronDown size={14} aria-hidden="true" />
        </button>
      </div>
      {isPickerOpen && (
        <div className="scope-picker" aria-label="频道范围选择器">
          <label className="scope-search">
            <Search size={15} aria-hidden="true" />
            <input
              aria-label="搜索频道"
              onChange={(event) => setScopeSearchQuery(event.target.value)}
              placeholder="搜索频道名称"
              value={scopeSearchQuery}
            />
          </label>
          <div className="scope-preset-grid">
            <button className="scope-preset" onClick={() => handleScopeChange(createAllOrganizationScope())} type="button">
              <strong>全部频道</strong>
              <span>查看所有频道沉淀出的资产</span>
            </button>
            <button className="scope-preset" onClick={() => handleScopeChange(createJoinedOrganizationScope())} type="button">
              <strong>我的频道</strong>
              <span>只看已加入或管理的频道</span>
            </button>
            <button
              className="scope-preset"
              onClick={() => handleScopeChange(createFollowedOrganizationScope())}
              type="button"
            >
              <strong>已关注频道</strong>
              <span>只看主动关注的频道</span>
            </button>
          </div>
          <div className="scope-channel-results">
            {pickerChannels.map(({ channel, preference }) => (
              <div className="scope-channel-row" key={channel.id}>
                <button
                  className="scope-channel-main"
                  onClick={() => handleScopeChange(createSourceChannelOrganizationScope(channel.id))}
                  type="button"
                >
                  <strong>{channel.name}</strong>
                  <span>{channel.type} · {formatChannelPreferenceLabel(preference)}</span>
                </button>
                <div className="scope-channel-actions" aria-label={`${channel.name} 偏好`}>
                  <button
                    className={preference.isPinned ? 'channel-mini-action active' : 'channel-mini-action'}
                    onClick={() => onTogglePinChannel(channel.id)}
                    title={preference.isPinned ? '取消置顶' : '置顶频道'}
                    type="button"
                  >
                    <Pin size={13} aria-hidden="true" />
                  </button>
                  <button
                    className={preference.isFollowed ? 'channel-mini-action active' : 'channel-mini-action'}
                    onClick={() => onToggleFollowChannel(channel.id)}
                    title={preference.isFollowed ? '取消关注' : '关注频道'}
                    type="button"
                  >
                    <Star size={13} aria-hidden="true" />
                  </button>
                  <button
                    className={preference.isJoined ? 'channel-mini-action active' : 'channel-mini-action'}
                    onClick={() => onJoinChannel(channel.id)}
                    title={preference.isJoined ? '已加入' : '加入频道'}
                    type="button"
                  >
                    <UserCheck size={13} aria-hidden="true" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

