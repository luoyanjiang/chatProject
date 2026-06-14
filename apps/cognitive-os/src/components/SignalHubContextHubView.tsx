import { ExternalLink, Network } from 'lucide-react';

import type {
  AgentRecommendationProposal,
  AgentRuntimeRun,
  AuditEvent,
  Channel,
  ContextSignalProjection,
  ContextSnapshotProjection,
} from '../domain/types';

interface SignalHubContextHubViewProps {
  agentRecommendationProposals?: AgentRecommendationProposal[];
  agentRuntimeRuns?: AgentRuntimeRun[];
  auditEvents: AuditEvent[];
  channels: Channel[];
  contextSignals: ContextSignalProjection[];
  contextSnapshots: ContextSnapshotProjection[];
  visibleChannelIds: string[];
}

interface ContextHubRecord {
  actorId: string;
  channelId?: string;
  domainName: string;
  id: string;
  kind: 'agent_output' | 'agent_recommendation' | 'signal' | 'snapshot';
  linkedRefs: string[];
  permissionScope: string[];
  sourceRecordId?: string;
  sourceSystem: string;
  sourceUrl?: string;
  sourceRefs: string[];
  summary: string;
  title: string;
  topicName: string;
  updatedAt: string;
}

interface ContextHubSubscriptionHealth {
  createdAt: string;
  error?: string;
  id: string;
  permissionScope: string[];
  sourceRecordId?: string;
  sourceRefs: string[];
  sourceSystem: string;
  summary: string;
  topicName: string;
}

const metadataString = (metadata: Record<string, unknown> | undefined, key: string) => {
  const value = metadata?.[key];
  return typeof value === 'string' && value.trim().length > 0 ? value.trim() : undefined;
};

const metadataStringArray = (metadata: Record<string, unknown> | undefined, key: string) => {
  const value = metadata?.[key];
  return Array.isArray(value) && value.every((item) => typeof item === 'string') ? value : [];
};

const channelRefsFrom = (sourceRefs: string[] = []) =>
  sourceRefs
    .filter((sourceRef) => sourceRef.startsWith('channel:'))
    .map((sourceRef) => sourceRef.slice('channel:'.length));

const refsWithMetadata = (sourceRefs: string[], metadata: Record<string, unknown> | undefined) => [
  ...sourceRefs,
  ...metadataStringArray(metadata, 'permissionScope'),
  ...metadataStringArray(metadata, 'opportunityRefs'),
  ...metadataStringArray(metadata, 'workflowRefs'),
];

const unique = (items: string[]) => Array.from(new Set(items.filter(Boolean)));

const visibleInChannels = ({
  channelId,
  metadata,
  sourceRefs,
  visibleChannelIds,
}: {
  channelId?: string;
  metadata?: Record<string, unknown>;
  sourceRefs: string[];
  visibleChannelIds: Set<string>;
}) => {
  const channelIds = unique([channelId ?? '', ...channelRefsFrom(refsWithMetadata(sourceRefs, metadata))]);
  return channelIds.length === 0 || channelIds.some((id) => visibleChannelIds.has(id));
};

const permissionScopeFrom = ({
  channelId,
  metadata,
  sourceRefs,
}: {
  channelId?: string;
  metadata?: Record<string, unknown>;
  sourceRefs: string[];
}) => {
  const explicitScope = metadataStringArray(metadata, 'permissionScope');
  if (explicitScope.length > 0) {
    return explicitScope;
  }

  return unique([channelId ?? '', ...channelRefsFrom(sourceRefs)]).map((id) => `channel:${id}`);
};

const sourceSystemFrom = (metadata: Record<string, unknown> | undefined, sourceRefs: string[]) =>
  metadataString(metadata, 'sourceSystem') ??
  metadataString(metadata, 'source') ??
  sourceRefs.find((sourceRef) => !sourceRef.startsWith('channel:'))?.split(':')[0] ??
  'Context Fabric';

const topicNameFrom = (metadata: Record<string, unknown> | undefined, fallback: string) =>
  metadataString(metadata, 'topicName') ?? metadataString(metadata, 'topic') ?? fallback;

const domainNameFrom = (metadata: Record<string, unknown> | undefined) =>
  metadataString(metadata, 'domainName') ?? '未归类领域';

const linkedRefsFrom = (metadata: Record<string, unknown> | undefined, sourceRefs: string[]) =>
  unique([
    ...metadataStringArray(metadata, 'opportunityRefs'),
    ...metadataStringArray(metadata, 'workflowRefs'),
    ...sourceRefs.filter(
      (sourceRef) =>
        sourceRef.startsWith('opportunity:') ||
        sourceRef.startsWith('workflow:') ||
        sourceRef.startsWith('context-signal:') ||
        sourceRef.startsWith('context-snapshot:'),
    ),
  ]);

const formatContextTime = (timestamp: string) => {
  const date = new Date(timestamp);
  if (Number.isNaN(date.getTime())) {
    return timestamp;
  }

  return new Intl.DateTimeFormat('zh-CN', {
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    month: '2-digit',
  }).format(date);
};

const groupBy = <TItem,>(items: TItem[], getKey: (item: TItem) => string) => {
  const groups = new Map<string, TItem[]>();
  for (const item of items) {
    const key = getKey(item);
    groups.set(key, [...(groups.get(key) ?? []), item]);
  }

  return [...groups.entries()]
    .map(([label, records]) => ({
      label,
      records,
    }))
    .sort((left, right) => right.records.length - left.records.length || left.label.localeCompare(right.label));
};

const buildContextHubRecords = ({
  agentRecommendationProposals = [],
  agentRuntimeRuns = [],
  contextSignals,
  contextSnapshots,
  visibleChannelIds,
}: {
  agentRecommendationProposals?: AgentRecommendationProposal[];
  agentRuntimeRuns?: AgentRuntimeRun[];
  contextSignals: ContextSignalProjection[];
  contextSnapshots: ContextSnapshotProjection[];
  visibleChannelIds: Set<string>;
}): ContextHubRecord[] => {
  const signalRecords = contextSignals
    .filter((record) =>
      visibleInChannels({
        channelId: record.channelId,
        metadata: record.metadata,
        sourceRefs: record.sourceRefs,
        visibleChannelIds,
      }),
    )
    .map<ContextHubRecord>((record) => ({
      actorId: record.actorId,
      channelId: record.channelId,
      domainName: domainNameFrom(record.metadata),
      id: record.id,
      kind: 'signal',
      linkedRefs: linkedRefsFrom(record.metadata, record.sourceRefs),
      permissionScope: permissionScopeFrom({
        channelId: record.channelId,
        metadata: record.metadata,
        sourceRefs: record.sourceRefs,
      }),
      sourceRecordId: metadataString(record.metadata, 'sourceRecordId'),
      sourceRefs: record.sourceRefs,
      sourceSystem: sourceSystemFrom(record.metadata, record.sourceRefs),
      sourceUrl: metadataString(record.metadata, 'sourceUrl'),
      summary: record.summary,
      title: record.title,
      topicName: topicNameFrom(record.metadata, record.title),
      updatedAt: record.createdAt,
    }));

  const snapshotRecords = contextSnapshots
    .filter((record) =>
      visibleInChannels({
        channelId: record.channelId,
        metadata: record.metadata,
        sourceRefs: record.sourceRefs,
        visibleChannelIds,
      }),
    )
    .map<ContextHubRecord>((record) => ({
      actorId: record.actorId,
      channelId: record.channelId,
      domainName: domainNameFrom(record.metadata),
      id: record.id,
      kind: 'snapshot',
      linkedRefs: linkedRefsFrom(record.metadata, [...record.sourceRefs, ...record.contextRefs]),
      permissionScope: permissionScopeFrom({
        channelId: record.channelId,
        metadata: record.metadata,
        sourceRefs: record.sourceRefs,
      }),
      sourceRecordId: metadataString(record.metadata, 'sourceRecordId'),
      sourceRefs: record.sourceRefs,
      sourceSystem: sourceSystemFrom(record.metadata, record.sourceRefs),
      sourceUrl: metadataString(record.metadata, 'sourceUrl'),
      summary: record.summary,
      title: record.title,
      topicName: topicNameFrom(record.metadata, record.title),
      updatedAt: record.createdAt,
    }));

  const agentOutputRecords = agentRuntimeRuns
    .filter((run) => !run.channelId || visibleChannelIds.has(run.channelId))
    .filter((run) =>
      run.outputRefs.some(
        (sourceRef) =>
          sourceRef.startsWith('context-signal:') ||
          sourceRef.startsWith('context-snapshot:') ||
          sourceRef.startsWith('topic:'),
      ),
    )
    .map<ContextHubRecord>((run) => ({
      actorId: run.actor,
      channelId: run.channelId,
      domainName: 'Agent 输出',
      id: run.id,
      kind: 'agent_output',
      linkedRefs: run.outputRefs,
      permissionScope: run.channelId ? [`channel:${run.channelId}`] : [],
      sourceRecordId: run.id,
      sourceRefs: run.outputRefs,
      sourceSystem: 'Agent Runtime',
      summary: run.outputSummary ?? run.status,
      title: `${run.actor} · ${run.taskKind}`,
      topicName: run.outputRefs.find((sourceRef) => sourceRef.startsWith('topic:')) ?? 'Agent 上下文输出',
      updatedAt: run.completedAt ?? run.startedAt,
    }));

  const recommendationRecords = agentRecommendationProposals
    .filter((proposal) =>
      proposal.targetScope.channelIds.length === 0 ||
      proposal.targetScope.channelIds.some((channelId) => visibleChannelIds.has(channelId)),
    )
    .map<ContextHubRecord>((proposal) => ({
      actorId: proposal.actorId,
      channelId: proposal.targetScope.channelIds.find((channelId) => visibleChannelIds.has(channelId)),
      domainName: 'Agent 推荐',
      id: proposal.id,
      kind: 'agent_recommendation',
      linkedRefs: proposal.sourceRefs,
      permissionScope: proposal.targetScope.channelIds.map((channelId) => `channel:${channelId}`),
      sourceRecordId: proposal.agentId,
      sourceRefs: proposal.sourceRefs,
      sourceSystem: 'Agent Management',
      summary: proposal.reason,
      title: `推荐 Agent：${proposal.agentId}`,
      topicName: proposal.targetScope.topicContext[0] ?? 'Agent 推荐',
      updatedAt: proposal.createdAt,
    }));

  return [...signalRecords, ...snapshotRecords, ...agentOutputRecords, ...recommendationRecords].sort((left, right) =>
    right.updatedAt.localeCompare(left.updatedAt),
  );
};

const buildSubscriptionHealth = (auditEvents: AuditEvent[], visibleChannelIds: Set<string>) =>
  auditEvents
    .filter((event) => event.action === 'context_topic.subscription_error')
    .filter((event) =>
      visibleInChannels({
        channelId: event.channelId,
        metadata: {
          permissionScope: event.permissionScope ?? [],
        },
        sourceRefs: event.sourceRefs ?? [],
        visibleChannelIds,
      }),
    )
    .map<ContextHubSubscriptionHealth>((event) => ({
      createdAt: event.createdAt,
      error: metadataString(event.metadata, 'error') ?? event.result,
      id: event.id,
      permissionScope: event.permissionScope ?? [],
      sourceRecordId: metadataString(event.metadata, 'sourceRecordId'),
      sourceRefs: event.sourceRefs ?? [],
      sourceSystem: sourceSystemFrom(event.metadata, event.sourceRefs ?? []),
      summary: event.summary,
      topicName: topicNameFrom(event.metadata, event.summary),
    }));

export function SignalHubContextHubView({
  agentRecommendationProposals,
  agentRuntimeRuns,
  auditEvents,
  channels,
  contextSignals,
  contextSnapshots,
  visibleChannelIds,
}: SignalHubContextHubViewProps) {
  const visibleChannelIdSet = new Set(visibleChannelIds);
  const channelNameById = new Map(channels.map((channel) => [channel.id, channel.name]));
  const records = buildContextHubRecords({
    agentRecommendationProposals,
    agentRuntimeRuns,
    contextSignals,
    contextSnapshots,
    visibleChannelIds: visibleChannelIdSet,
  });
  const subscriptionHealth = buildSubscriptionHealth(auditEvents, visibleChannelIdSet);
  const topicGroups = groupBy(records, (record) => record.topicName);
  const domainGroups = groupBy(records, (record) => record.domainName);
  const opportunityGroups = groupBy(
    records.flatMap((record) =>
      record.linkedRefs
        .filter((sourceRef) => sourceRef.startsWith('opportunity:'))
        .map((sourceRef) => ({ label: sourceRef, record })),
    ),
    (item) => item.label,
  );
  const actorGroups = groupBy(records, (record) => record.actorId);
  const workflowGroups = groupBy(
    records.flatMap((record) =>
      record.linkedRefs
        .filter((sourceRef) => sourceRef.startsWith('workflow:'))
        .map((sourceRef) => ({ label: sourceRef, record })),
    ),
    (item) => item.label,
  );

  return (
    <section className="signalhub-context-hub" aria-label="SignalHub Context Hub">
      <header className="signalhub-context-hub-header">
        <div>
          <span className="module-kicker">
            <Network size={14} aria-hidden="true" />
            Context Fabric
          </span>
          <h2>上下文</h2>
          <p>按权限查看 SignalHub 本地上下文投影、来源引用、关联机会、工作流和订阅健康。</p>
        </div>
        <div className="signalhub-context-hub-metrics" aria-label="Context Hub 概览">
          <span>
            <strong>{topicGroups.length}</strong>
            主题
          </span>
          <span>
            <strong>{records.length}</strong>
            投影
          </span>
          <span>
            <strong>{subscriptionHealth.length}</strong>
            异常
          </span>
        </div>
      </header>

      <div className="signalhub-context-hub-grid">
        <ContextHubRecordGroup title="主题" groups={topicGroups} channelNameById={channelNameById} />
        <ContextHubRecordGroup title="领域" groups={domainGroups} channelNameById={channelNameById} />
        <ContextHubLinkedRecordGroup title="机会" groups={opportunityGroups} channelNameById={channelNameById} />
        <ContextHubRecordGroup title="人员/角色" groups={actorGroups} channelNameById={channelNameById} />
        <ContextHubLinkedRecordGroup title="工作流" groups={workflowGroups} channelNameById={channelNameById} />
        <ContextHubSubscriptionHealthSection records={subscriptionHealth} />
      </div>
    </section>
  );
}

function ContextHubRecordGroup({
  channelNameById,
  groups,
  title,
}: {
  channelNameById: Map<string, string>;
  groups: Array<{ label: string; records: ContextHubRecord[] }>;
  title: string;
}) {
  return (
    <section className="signalhub-context-hub-section" aria-label={`Context Hub ${title}`}>
      <div className="signalhub-context-hub-section-heading">
        <h3>{title}</h3>
        <span>{groups.length}</span>
      </div>
      {groups.length === 0 ? (
        <p className="empty-note">暂无可见记录。</p>
      ) : (
        groups.map((group) => (
          <article className="signalhub-context-hub-group" key={`${title}-${group.label}`}>
            <strong>{group.label}</strong>
            <div className="signalhub-context-hub-record-list">
              {group.records.slice(0, 4).map((record) => (
                <ContextHubRecordCard channelNameById={channelNameById} key={record.id} record={record} />
              ))}
            </div>
          </article>
        ))
      )}
    </section>
  );
}

function ContextHubLinkedRecordGroup({
  channelNameById,
  groups,
  title,
}: {
  channelNameById: Map<string, string>;
  groups: Array<{ label: string; records: Array<{ label: string; record: ContextHubRecord }> }>;
  title: string;
}) {
  return (
    <section className="signalhub-context-hub-section" aria-label={`Context Hub ${title}`}>
      <div className="signalhub-context-hub-section-heading">
        <h3>{title}</h3>
        <span>{groups.length}</span>
      </div>
      {groups.length === 0 ? (
        <p className="empty-note">暂无可见记录。</p>
      ) : (
        groups.map((group) => (
          <article className="signalhub-context-hub-group" key={`${title}-${group.label}`}>
            <strong>{group.label}</strong>
            <div className="signalhub-context-hub-record-list">
              {group.records.slice(0, 4).map(({ record }) => (
                <ContextHubRecordCard channelNameById={channelNameById} key={`${group.label}-${record.id}`} record={record} />
              ))}
            </div>
          </article>
        ))
      )}
    </section>
  );
}

function ContextHubRecordCard({
  channelNameById,
  record,
}: {
  channelNameById: Map<string, string>;
  record: ContextHubRecord;
}) {
  return (
    <article className="signalhub-context-hub-record">
      <div>
        <span>
          {record.sourceSystem} · {record.kind} · {record.channelId ? channelNameById.get(record.channelId) ?? record.channelId : '全局'}
        </span>
        <strong>{record.title}</strong>
        <p>{record.summary}</p>
      </div>
      <ContextHubPills label="来源" values={record.sourceRefs} />
      <ContextHubPills label="权限" values={record.permissionScope} />
      <ContextHubPills label="关联" values={record.linkedRefs} />
      <div className="signalhub-context-hub-meta">
        {record.sourceRecordId && <span>{record.sourceRecordId}</span>}
        <span>{formatContextTime(record.updatedAt)}</span>
        {record.sourceUrl && (
          <a href={record.sourceUrl} rel="noreferrer" target="_blank">
            来源
            <ExternalLink size={13} aria-hidden="true" />
          </a>
        )}
      </div>
    </article>
  );
}

function ContextHubPills({ label, values }: { label: string; values: string[] }) {
  if (values.length === 0) {
    return null;
  }

  return (
    <div className="signalhub-context-hub-pills" aria-label={label}>
      {values.map((value) => (
        <span key={`${label}-${value}`}>{value}</span>
      ))}
    </div>
  );
}

function ContextHubSubscriptionHealthSection({ records }: { records: ContextHubSubscriptionHealth[] }) {
  return (
    <section className="signalhub-context-hub-section" aria-label="Context Hub 订阅健康">
      <div className="signalhub-context-hub-section-heading">
        <h3>订阅健康</h3>
        <span>{records.length}</span>
      </div>
      {records.length === 0 ? (
        <p className="empty-note">当前可见订阅没有异常。</p>
      ) : (
        records.map((record) => (
          <article className="signalhub-context-hub-record" key={record.id}>
            <div>
              <span>
                {record.sourceSystem} · {record.topicName}
              </span>
              <strong>{record.summary}</strong>
              {record.error && <p>{record.error}</p>}
            </div>
            <ContextHubPills label="权限" values={record.permissionScope} />
            <ContextHubPills label="来源" values={record.sourceRefs} />
            <div className="signalhub-context-hub-meta">
              {record.sourceRecordId && <span>{record.sourceRecordId}</span>}
              <span>{formatContextTime(record.createdAt)}</span>
            </div>
          </article>
        ))
      )}
    </section>
  );
}
