import { useMemo, useState } from 'react';
import { ChevronDown, ChevronRight, ExternalLink } from 'lucide-react';

import { Badge } from './commonUi';
import type { AgentOutputEvaluationPayload } from './AgentOutputCard';
import { AgentOutputCard } from './AgentOutputCard';
import type { Channel, ContextSignalProjection, ContextSnapshotProjection } from '../domain/types';

type ContextSourceKey = 'jira' | 'github' | 'ontocore' | 'deliveryhub' | 'scan' | 'custom';
type ContextTimeRange = 'today' | 'week' | 'all';

const sourceLabels: Record<ContextSourceKey, string> = {
  custom: '自定义',
  deliveryhub: 'DeliveryHub',
  github: 'GitHub',
  jira: 'Jira',
  ontocore: 'OntoCore',
  scan: '外部扫描',
};

const sourceOrder: ContextSourceKey[] = ['jira', 'github', 'ontocore', 'deliveryhub', 'scan', 'custom'];

const metadataString = (record: ContextSignalProjection, key: string) => {
  const value = record.metadata?.[key];
  return typeof value === 'string' && value.trim().length > 0 ? value.trim() : undefined;
};

const resolveSignalSource = (record: ContextSignalProjection): ContextSourceKey => {
  const metadataSource = metadataString(record, 'source')?.toLowerCase();
  if (metadataSource && metadataSource in sourceLabels) {
    return metadataSource as ContextSourceKey;
  }

  const sourceRefPrefix = record.sourceRefs
    .map((sourceRef) => sourceRef.split(':')[0]?.toLowerCase())
    .find((prefix): prefix is ContextSourceKey => Boolean(prefix && prefix in sourceLabels));

  return sourceRefPrefix ?? 'custom';
};

const resolveTopicName = (record: ContextSignalProjection, channel: Channel) =>
  metadataString(record, 'topicName') ?? metadataString(record, 'topic') ?? channel.name;

const resolveSourceUrl = (record: ContextSignalProjection) =>
  metadataString(record, 'sourceUrl') ?? metadataString(record, 'url');

const resolveImportance = (record: ContextSignalProjection) => {
  const metadataImportance = metadataString(record, 'importance');
  return metadataImportance ?? record.severity;
};

const isSignalVisibleInChannel = (record: ContextSignalProjection, channelId: string) => {
  const channelRef = `channel:${channelId}`;
  return record.channelId === channelId || record.sourceRefs.includes(channelRef);
};

const isInTimeRange = (record: ContextSignalProjection, range: ContextTimeRange) => {
  if (range === 'all') {
    return true;
  }

  const createdAt = new Date(record.createdAt).getTime();
  if (!Number.isFinite(createdAt)) {
    return true;
  }

  const now = Date.now();
  const windowMs = range === 'today' ? 24 * 60 * 60 * 1000 : 7 * 24 * 60 * 60 * 1000;
  return now - createdAt <= windowMs;
};

const groupedByTopic = (records: ContextSignalProjection[], channel: Channel) => {
  const groups = new Map<string, ContextSignalProjection[]>();

  records.forEach((record) => {
    const topicName = resolveTopicName(record, channel);
    groups.set(topicName, [...(groups.get(topicName) ?? []), record]);
  });

  return [...groups.entries()]
    .map(([topicName, signals]) => ({
      topicName,
      signals: signals.sort((left, right) => right.createdAt.localeCompare(left.createdAt)),
    }))
    .sort((left, right) => right.signals.length - left.signals.length || left.topicName.localeCompare(right.topicName));
};

const snapshotVisibleInChannel = (record: ContextSnapshotProjection, channelId: string) =>
  record.channelId === channelId || record.sourceRefs.includes(`channel:${channelId}`);

export function ChannelContextPanel({
  channel,
  contextSignals,
  contextSnapshots,
}: {
  channel: Channel;
  contextSignals: ContextSignalProjection[];
  contextSnapshots: ContextSnapshotProjection[];
}) {
  const [timeRange, setTimeRange] = useState<ContextTimeRange>('all');
  const [localStatus, setLocalStatus] = useState('');
  const [isContextAgentOutputVisible, setIsContextAgentOutputVisible] = useState(false);
  const [expandedTopicNames, setExpandedTopicNames] = useState<string[]>([]);
  const visibleSignals = useMemo(
    () =>
      contextSignals
        .filter((record) => isSignalVisibleInChannel(record, channel.id))
        .filter((record) => isInTimeRange(record, timeRange)),
    [channel.id, contextSignals, timeRange],
  );
  const topicGroups = useMemo(() => groupedByTopic(visibleSignals, channel), [channel, visibleSignals]);
  const sourceCounts = useMemo(
    () =>
      visibleSignals.reduce<Record<ContextSourceKey, number>>(
        (counts, record) => ({
          ...counts,
          [resolveSignalSource(record)]: counts[resolveSignalSource(record)] + 1,
        }),
        {
          custom: 0,
          deliveryhub: 0,
          github: 0,
          jira: 0,
          ontocore: 0,
          scan: 0,
        },
      ),
    [visibleSignals],
  );
  const channelSnapshotCount = contextSnapshots.filter(
    (record) => snapshotVisibleInChannel(record, channel.id),
  ).length;
  const latestSnapshot = useMemo(
    () =>
      contextSnapshots
        .filter((record) => snapshotVisibleInChannel(record, channel.id))
        .sort((left, right) => right.createdAt.localeCompare(left.createdAt))[0],
    [channel.id, contextSnapshots],
  );
  const contextAgentOutput = useMemo(() => {
    const primaryTopic =
      latestSnapshot?.metadata && typeof latestSnapshot.metadata.topicName === 'string'
        ? latestSnapshot.metadata.topicName
        : topicGroups[0]?.topicName ?? channel.name;
    const sourceRefs = latestSnapshot
      ? [`context-snapshot:${latestSnapshot.id}`, ...latestSnapshot.sourceRefs, ...latestSnapshot.contextRefs]
      : visibleSignals.flatMap((record) => [`context-signal:${record.id}`, ...record.sourceRefs]);

    return {
      contextUsed: [
        `频道：${channel.name}`,
        `主题：${primaryTopic}`,
        latestSnapshot ? `快照：${latestSnapshot.title}` : `信号：${visibleSignals.length}`,
      ],
      content:
        latestSnapshot?.summary ??
        (visibleSignals.length > 0
          ? `已基于 ${visibleSignals.length} 条可见上下文信号生成 Agent 分析草稿。`
          : '当前频道暂无可见上下文信号，Agent 只能基于频道元数据给出空状态判断。'),
      id: `context-agent-output-${latestSnapshot?.id ?? channel.id}`,
      sourceRefs: Array.from(new Set(sourceRefs)),
      title: `${primaryTopic}上下文快照分析`,
    };
  }, [channel.id, channel.name, latestSnapshot, topicGroups, visibleSignals]);
  const handleEvaluateContextAgentOutput = (payload: AgentOutputEvaluationPayload) => {
    setLocalStatus(`已记录上下文 Agent 输出评价：${payload.adoptionStatus}`);
  };
  const handleRecommendContextAgent = () => {
    setLocalStatus('已推荐 Context Analyst Agent');
  };
  const handleSuggestContextAgentImprovement = (payload: { outputId: string; summary: string }) => {
    setLocalStatus(`已记录上下文 Agent 改进建议：${payload.summary}`);
  };
  const toggleTopicGroup = (topicName: string) => {
    setExpandedTopicNames((current) =>
      current.includes(topicName) ? current.filter((entry) => entry !== topicName) : [...current, topicName],
    );
  };
  const sourceSummary = sourceOrder.filter((source) => sourceCounts[source] > 0);

  return (
    <section className="channel-card channel-context-panel" role="region" aria-label="频道上下文">
      <div className="channel-card-header">
        <div>
          <span>Context Fabric</span>
          <h3>频道上下文</h3>
        </div>
        <Badge tone={visibleSignals.length > 0 ? 'positive' : 'neutral'}>{visibleSignals.length} signals</Badge>
      </div>

      <div className="channel-side-action-strip channel-context-actions" role="group" aria-label="频道上下文动作">
        <button className="ghost-action compact-action" type="button" onClick={() => setLocalStatus('已创建本地订阅草稿，等待频道管理员确认。')}>
          新建订阅
        </button>
        <button className="ghost-action compact-action" type="button" onClick={() => setLocalStatus('主题管理会在 Context Hub 工作台继续编辑。')}>
          管理主题
        </button>
        <button className="ghost-action compact-action" type="button" onClick={() => setLocalStatus('已准备创建 SignalHub 本地上下文快照。')}>
          创建快照
        </button>
        <button
          className="secondary-action compact-action"
          type="button"
          onClick={() => {
            setIsContextAgentOutputVisible(true);
            setLocalStatus('已把当前可见快照准备注入给 Agent。');
          }}
        >
          注入给 Agent
        </button>
      </div>

      <div className="segmented-control compact" role="group" aria-label="上下文时间范围">
        {[
          ['today', '今日'],
          ['week', '本周'],
          ['all', '全部'],
        ].map(([value, label]) => (
          <button
            className={timeRange === value ? 'active' : undefined}
            key={value}
            onClick={() => setTimeRange(value as ContextTimeRange)}
            type="button"
          >
            {label}
          </button>
        ))}
      </div>

      <div className="channel-context-source-groups" aria-label="上下文来源分组">
        {(sourceSummary.length > 0 ? sourceSummary : sourceOrder).map((source) => (
          <span className="channel-context-source-chip" key={source}>
            {sourceLabels[source]} {sourceCounts[source]}
          </span>
        ))}
      </div>

      {localStatus && <p className="empty-note">{localStatus}</p>}
      <section className="channel-side-summary-card" aria-label="上下文快照摘要">
        <span>上下文快照</span>
        <strong>{latestSnapshot?.title ?? '暂无频道快照'}</strong>
        <p>
          {`已创建快照 ${channelSnapshotCount} 个`}
          {latestSnapshot ? ` · 最近快照覆盖 ${latestSnapshot.sourceRefs.length} 个来源` : ''}
        </p>
        <small>SignalHub 仅保存投影与本地操作记录。</small>
      </section>

      {isContextAgentOutputVisible && (
        <AgentOutputCard
          actionSuggestions={[
            {
              description: '把该上下文分析转成待判断机会草稿，仍需频道负责人确认。',
              id: `${contextAgentOutput.id}-opportunity-draft`,
              label: '形成待判断机会',
              riskLevel: 'L2',
              status: 'pending_confirmation',
            },
            {
              description: '请求 Agent 继续补充反证、影响范围和后续问题。',
              id: `${contextAgentOutput.id}-follow-up-analysis`,
              label: '请求后续分析',
              riskLevel: 'L1',
              status: 'pending_confirmation',
            },
          ]}
          agent={{
            capabilities: ['上下文快照分析', '来源引用整理', '机会草稿建议'],
            dataAccessLevel: 'read_permitted',
            description: '基于 SignalHub 可见上下文投影生成可审阅分析。',
            id: 'context-analyst-agent',
            maintainerId: 'signalhub-context-fabric',
            name: 'Context Analyst Agent',
            permissionScope: contextAgentOutput.sourceRefs.filter((sourceRef) => sourceRef.startsWith('channel:')),
            source: 'internal',
            status: 'active',
            supportedActions: ['create_opportunity_draft', 'request_follow_up_analysis'],
            supportedContextTypes: ['context_snapshot', 'context_signal', 'channel'],
            supportedOutputTypes: ['context_analysis'],
            version: 'signalhub-local',
          }}
          confirmationState="pending_human_confirmation"
          contextUsed={contextAgentOutput.contextUsed}
          output={{
            content: contextAgentOutput.content,
            id: contextAgentOutput.id,
            title: contextAgentOutput.title,
          }}
          sourceRefs={contextAgentOutput.sourceRefs}
          onConfirmAction={() => setLocalStatus('已确认上下文 Agent 建议动作，等待写入人工确认流。')}
          onEvaluate={handleEvaluateContextAgentOutput}
          onRecommend={handleRecommendContextAgent}
          onSuggestImprovement={handleSuggestContextAgentImprovement}
        />
      )}

      {topicGroups.length === 0 ? (
        <p className="empty-note">当前频道暂无可见上下文信号。</p>
      ) : (
        topicGroups.map((group) => (
          <section className="channel-preview-section" key={group.topicName}>
            <button
              aria-expanded={expandedTopicNames.includes(group.topicName)}
              className="channel-preview-section-toggle"
              onClick={() => toggleTopicGroup(group.topicName)}
              type="button"
            >
              <div>
                <span>主题</span>
                <strong>{group.topicName}</strong>
                <small>{group.signals.length} 条上下文信号</small>
              </div>
              {expandedTopicNames.includes(group.topicName) ? (
                <ChevronDown size={14} aria-hidden="true" />
              ) : (
                <ChevronRight size={14} aria-hidden="true" />
              )}
            </button>
            <div className="channel-context-signal-list">
              {(expandedTopicNames.includes(group.topicName) ? group.signals : group.signals.slice(0, 2)).map((record) => {
                const source = resolveSignalSource(record);
                const sourceUrl = resolveSourceUrl(record);

                return (
                  <article className="smart-mini-row source-row channel-context-signal-row" key={record.id}>
                    <div>
                      <span>
                        {sourceLabels[source]} · {resolveImportance(record)} · {record.status}
                      </span>
                      <strong>{record.title}</strong>
                      <p>{record.summary}</p>
                      <small>{record.sourceRefs.join(' · ')}</small>
                    </div>
                    {sourceUrl && (
                      <a href={sourceUrl} rel="noreferrer" target="_blank">
                        来源
                        <ExternalLink size={13} aria-hidden="true" />
                      </a>
                    )}
                  </article>
                );
              })}
            </div>
            {group.signals.length > 2 && !expandedTopicNames.includes(group.topicName) ? (
              <button className="side-panel-more-button" onClick={() => toggleTopicGroup(group.topicName)} type="button">
                ...
              </button>
            ) : null}
          </section>
        ))
      )}
    </section>
  );
}
