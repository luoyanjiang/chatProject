import { useState } from 'react';
import { Activity, ChevronDown, ChevronRight, RefreshCw, Search } from 'lucide-react';

import type {
  ChannelDailyInsight,
  ChannelSummarySnapshot,
  ChannelWorkspace,
  ExternalInformationSource,
  ExternalScannerJob,
} from '../domain/types';
import { Badge } from './commonUi';

type InsightPreviewItem = {
  actionLabel?: string;
  actionType?: 'scan';
  detail: string;
  id: string;
  title: string;
};

function InsightPreviewSection({
  emptyText,
  items,
  onRunScan,
  previewLimit = 2,
  title,
}: {
  emptyText: string;
  items: InsightPreviewItem[];
  onRunScan?: (sourceId: string) => void;
  previewLimit?: number;
  title: string;
}) {
  const [isExpanded, setIsExpanded] = useState(false);
  const visibleItems = isExpanded ? items : items.slice(0, previewLimit);

  return (
    <section className="channel-preview-section">
      <button
        aria-expanded={isExpanded}
        className="channel-preview-section-toggle"
        onClick={() => setIsExpanded((current) => !current)}
        type="button"
      >
        <div>
          <span>{title}</span>
          <strong>{items.length > 0 ? items[0].title : emptyText}</strong>
          <small>{items.length} 条</small>
        </div>
        {isExpanded ? <ChevronDown size={14} aria-hidden="true" /> : <ChevronRight size={14} aria-hidden="true" />}
      </button>

      {items.length === 0 ? (
        <p className="empty-note">{emptyText}</p>
      ) : (
        <div className="smart-mini-list">
          {visibleItems.map((item) => (
            <article className="smart-mini-row overview-mini-row" key={item.id}>
              <div>
                <strong>{item.title}</strong>
                <span>{item.detail}</span>
              </div>
              {item.actionLabel && item.actionType === 'scan' && onRunScan ? (
                <button className="ghost-action compact-action" onClick={() => onRunScan(item.id)} type="button">
                  {item.actionLabel}
                </button>
              ) : null}
            </article>
          ))}
        </div>
      )}

      {items.length > previewLimit && !isExpanded ? (
        <button className="side-panel-more-button" onClick={() => setIsExpanded(true)} type="button">
          ...
        </button>
      ) : null}
    </section>
  );
}

export function ChannelDailyInsightPanel({
  externalScannerJobs,
  externalSources,
  insight,
  summary,
  workspace,
  onCreateExternalSource,
  onCreateDailyDiff,
  onQueueExternalScanJob,
}: {
  externalScannerJobs: ExternalScannerJob[];
  externalSources: ExternalInformationSource[];
  insight: ChannelDailyInsight;
  summary: ChannelSummarySnapshot;
  workspace: ChannelWorkspace;
  onCreateDailyDiff: () => void;
  onCreateExternalSource: () => void;
  onQueueExternalScanJob: (sourceId?: string) => void;
}) {
  const latestExternalJobBySourceId = externalScannerJobs
    .filter((job) => job.channelId === workspace.channel.id)
    .sort((first, second) => second.requestedAt.localeCompare(first.requestedAt))
    .reduce<Map<string, ExternalScannerJob>>((entries, job) => {
      if (!entries.has(job.sourceId)) {
        entries.set(job.sourceId, job);
      }

      return entries;
    }, new Map());

  const summaryItems: InsightPreviewItem[] = [
    {
      detail: workspace.admins.map((member) => member.name).join('、') || '待指定',
      id: 'admins',
      title: '频道管理员',
    },
    {
      detail: workspace.aiParticipants.map((member) => `${member.name}(${member.role})`).join('、') || '未加入',
      id: 'ai-members',
      title: 'AI 协作',
    },
    {
      detail: summary.relationships.join('；') || '暂无',
      id: 'relationships',
      title: '关系结构',
    },
    {
      detail: summary.tacitPatterns.join('；') || '暂无',
      id: 'patterns',
      title: '默会模式',
    },
    {
      detail: summary.scenarios.join('；') || '暂无',
      id: 'scenarios',
      title: '场景',
    },
  ];

  const externalSourceItems: InsightPreviewItem[] = externalSources.map((source) => {
    const latestJob = latestExternalJobBySourceId.get(source.id);

    return {
      actionLabel: '扫描',
      actionType: 'scan',
      detail: `${source.type} · ${source.cadence} · ${source.trustLevel} · ${source.enabled ? '启用' : '停用'} · job ${latestJob?.status ?? '未排队'}`,
      id: source.id,
      title: source.name,
    };
  });

  const internalSummaryItems: InsightPreviewItem[] = insight.internalSummary.map((item, index) => ({
    detail: 'internal',
    id: `internal-${index}`,
    title: item,
  }));

  const externalSignalItems: InsightPreviewItem[] = insight.externalSignals.map((signal) => ({
    detail: `${signal.source} · ${Math.round(signal.confidence * 100)}% · ${signal.url ?? '无链接'} · ${signal.summary}`,
    id: signal.id,
    title: signal.title,
  }));

  const candidateIdeaItems: InsightPreviewItem[] = insight.candidateIdeas.map((idea) => ({
    detail: `${Math.round(idea.confidence * 100)}% · ${idea.feedbackPriority}`,
    id: idea.id,
    title: idea.title,
  }));

  const changeItems: InsightPreviewItem[] = insight.changes.map((change) => ({
    detail: `${change.type} · ${change.evidenceCount} 证据 · ${Math.round(change.confidence * 100)}%`,
    id: change.id,
    title: change.title,
  }));

  const actionItems: InsightPreviewItem[] = insight.recommendedActions.map((action, index) => ({
    detail: '等待频道管理员确认',
    id: `action-${index}`,
    title: action,
  }));

  return (
    <div className="daily-insight">
      <section className="channel-side-summary-card daily-insight-summary-card">
        <span>每日洞察</span>
        <strong>{insight.generatedAt.slice(0, 10)}</strong>
        <p>
          {insight.externalSourceCoverage
            ? `${insight.externalSourceCoverage.healthySourceCount}/${insight.externalSourceCoverage.enabledSourceCount} 健康 · ${insight.externalSourceCoverage.sourceCount} 个信息源`
            : '未配置外部扫描源'}
        </p>
        <div className="daily-insight-stat-strip" aria-label="每日洞察概览">
          <Badge tone="accent">{`AI ${workspace.aiParticipants.length}`}</Badge>
          <Badge tone="neutral">{`管理员 ${workspace.admins.length}`}</Badge>
          <Badge tone="neutral">{`候选 ${insight.candidateIdeas.length}`}</Badge>
          <Badge tone="neutral">{`变化 ${insight.changes.length}`}</Badge>
        </div>
        <div className="channel-side-action-strip">
          <button className="secondary-action compact-action" onClick={onCreateDailyDiff} type="button">
            生成 Daily Diff
            <Activity size={14} aria-hidden="true" />
          </button>
          <button className="ghost-action compact-action" onClick={onCreateExternalSource} type="button">
            新增信息源
            <Search size={14} aria-hidden="true" />
          </button>
          <button
            className="ghost-action compact-action"
            disabled={externalSources.length === 0}
            onClick={() => onQueueExternalScanJob()}
            type="button"
          >
            创建扫描任务
            <RefreshCw size={14} aria-hidden="true" />
          </button>
        </div>
      </section>

      <InsightPreviewSection emptyText="暂无频道摘要。" items={summaryItems} previewLimit={3} title="频道态势" />
      <InsightPreviewSection
        emptyText="暂无外部信息源。"
        items={externalSourceItems}
        onRunScan={(sourceId) => onQueueExternalScanJob(sourceId)}
        title="外部信息源"
      />

      <div className="daily-insight-grid compact-preview-grid">
        <InsightPreviewSection emptyText="暂无频道内摘要。" items={internalSummaryItems} title="频道内摘要" />
        <InsightPreviewSection emptyText="暂无外部信号。" items={externalSignalItems} title="外部信号" />
        <InsightPreviewSection emptyText="暂无候选 Idea。" items={candidateIdeaItems} title="候选 Idea" />
        <InsightPreviewSection emptyText="暂无变化。" items={changeItems} title="变化" />
        <InsightPreviewSection emptyText="暂无推荐动作。" items={actionItems} title="推荐动作" />
      </div>
    </div>
  );
}
