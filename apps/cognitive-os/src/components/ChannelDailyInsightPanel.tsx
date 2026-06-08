import { Activity, RefreshCw, Search } from 'lucide-react';

import type {
  ChannelDailyInsight,
  ChannelSummarySnapshot,
  ChannelWorkspace,
  ExternalInformationSource,
  ExternalScannerJob,
} from '../domain/types';
import { StructuredList } from './commonUi';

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

  return (
    <div className="daily-insight">
      <StructuredList
        items={[
          ['频道管理员', workspace.admins.map((member) => member.name).join('、') || '待指定'],
          ['AI 角色', workspace.aiParticipants.map((member) => `${member.name}(${member.role})`).join('、') || '未加入'],
          ['外部服务', 'External Scanner Service · webhook 回写'],
          [
            '外部扫描',
            insight.externalSourceCoverage
              ? `${insight.externalSourceCoverage.healthySourceCount}/${insight.externalSourceCoverage.enabledSourceCount} 健康 · 共 ${insight.externalSourceCoverage.sourceCount} 源`
              : '未配置',
          ],
          ['最近扫描', insight.externalSourceCoverage?.latestRunAt ?? '暂无'],
          ['关系结构', summary.relationships.join('；')],
          ['默会模式', summary.tacitPatterns.join('；')],
          ['场景', summary.scenarios.join('；')],
        ]}
      />
      <section className="daily-source-governance">
        <div className="source-governance-heading">
          <h4>外部信息源</h4>
          <div className="workflow-actions source-actions">
            <button className="secondary-action" onClick={onCreateDailyDiff} type="button">
              生成 Daily Diff
              <Activity size={15} aria-hidden="true" />
            </button>
            <button className="secondary-action" onClick={onCreateExternalSource} type="button">
              新增外部信息源
              <Search size={15} aria-hidden="true" />
            </button>
            <button
              className="ghost-action"
              disabled={externalSources.length === 0}
              onClick={() => onQueueExternalScanJob()}
              type="button"
            >
              创建扫描任务
              <RefreshCw size={15} aria-hidden="true" />
            </button>
          </div>
        </div>
        <div className="smart-mini-list">
          {externalSources.length === 0 && <p className="notice-text">暂无外部信息源。</p>}
          {externalSources.map((source) => {
            const latestJob = latestExternalJobBySourceId.get(source.id);

            return (
              <article className="smart-mini-row source-row" key={source.id}>
                <div>
                  <strong>{source.name}</strong>
                  <span>
                    {source.type} · {source.cadence} · {source.trustLevel} · {source.enabled ? '启用' : '停用'} · job{' '}
                    {latestJob?.status ?? '未排队'}
                  </span>
                </div>
                <button
                  className="ghost-action compact-action"
                  disabled={!source.enabled}
                  onClick={() => onQueueExternalScanJob(source.id)}
                  type="button"
                >
                  扫描
                </button>
              </article>
            );
          })}
        </div>
      </section>
      <div className="daily-insight-grid">
        <section>
          <h4>频道内摘要</h4>
          <div className="smart-mini-list">
            {insight.internalSummary.map((item) => (
              <article className="smart-mini-row" key={item}>
                <strong>{item}</strong>
                <span>internal</span>
              </article>
            ))}
          </div>
        </section>
        <section>
          <h4>外部信号</h4>
          <div className="smart-mini-list">
            {insight.externalSignals.map((signal) => (
              <article className="smart-mini-row" key={signal.id}>
                <strong>{signal.title}</strong>
                <span>
                  {signal.source} · {Math.round(signal.confidence * 100)}% · {signal.url ?? '无链接'} · {signal.summary}
                </span>
              </article>
            ))}
          </div>
        </section>
        <section>
          <h4>候选 Idea</h4>
          <div className="smart-mini-list">
            {insight.candidateIdeas.map((idea) => (
              <article className="smart-mini-row" key={idea.id}>
                <strong>{idea.title}</strong>
                <span>{Math.round(idea.confidence * 100)}% · {idea.feedbackPriority}</span>
              </article>
            ))}
          </div>
        </section>
        <section>
          <h4>变化</h4>
          <div className="smart-mini-list">
            {insight.changes.map((change) => (
              <article className="smart-mini-row" key={change.id}>
                <strong>{change.title}</strong>
                <span>{change.type} · {change.evidenceCount} 证据 · {Math.round(change.confidence * 100)}%</span>
              </article>
            ))}
          </div>
        </section>
        <section>
          <h4>推荐动作</h4>
          <div className="smart-mini-list">
            {insight.recommendedActions.map((action) => (
              <article className="smart-mini-row" key={action}>
                <strong>{action}</strong>
                <span>等待频道管理员确认</span>
              </article>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
