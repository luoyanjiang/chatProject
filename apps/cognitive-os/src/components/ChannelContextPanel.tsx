import { useMemo, useState } from 'react';
import { ExternalLink } from 'lucide-react';

import { Badge } from './commonUi';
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
    (record) => record.channelId === channel.id || record.sourceRefs.includes(`channel:${channel.id}`),
  ).length;

  return (
    <section className="channel-card channel-context-panel" role="region" aria-label="频道上下文">
      <div className="channel-card-header">
        <div>
          <span>Context Fabric</span>
          <h3>频道上下文</h3>
        </div>
        <Badge tone={visibleSignals.length > 0 ? 'positive' : 'neutral'}>{visibleSignals.length} signals</Badge>
      </div>

      <div className="channel-context-actions" role="group" aria-label="频道上下文动作">
        <button type="button" onClick={() => setLocalStatus('已创建本地订阅草稿，等待频道管理员确认。')}>
          新建订阅
        </button>
        <button type="button" onClick={() => setLocalStatus('主题管理会在 Context Hub 工作台继续编辑。')}>
          管理主题
        </button>
        <button type="button" onClick={() => setLocalStatus('已准备创建 SignalHub 本地上下文快照。')}>
          创建快照
        </button>
        <button type="button" onClick={() => setLocalStatus('已把当前可见快照准备注入给 Agent。')}>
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
        {sourceOrder.map((source) => (
          <span key={source}>
            {sourceLabels[source]} {sourceCounts[source]}
          </span>
        ))}
      </div>

      {localStatus && <p className="empty-note">{localStatus}</p>}
      <p className="empty-note">已创建快照 {channelSnapshotCount} 个，SignalHub 仅保存投影与本地操作记录。</p>

      {topicGroups.length === 0 ? (
        <p className="empty-note">当前频道暂无可见上下文信号。</p>
      ) : (
        topicGroups.map((group) => (
          <article className="smart-mini-row" key={group.topicName}>
            <div>
              <span>主题</span>
              <strong>{group.topicName}</strong>
            </div>
            <div className="channel-context-signal-list">
              {group.signals.map((record) => {
                const source = resolveSignalSource(record);
                const sourceUrl = resolveSourceUrl(record);

                return (
                  <article className="smart-mini-row source-row" key={record.id}>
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
          </article>
        ))
      )}
    </section>
  );
}
