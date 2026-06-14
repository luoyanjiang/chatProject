export type ContextTopicType = 'domain' | 'project' | 'entity' | 'theme' | 'custom';
export type ExternalContextSource = 'jira' | 'linear' | 'github' | 'gitlab' | 'deliveryhub' | 'ontocore' | 'scan' | 'custom';
export type ContextSignalImportance = 'low' | 'medium' | 'high' | 'critical';
export type ContextSignalStatus = 'new' | 'seen' | 'linked' | 'archived';

export interface ContextEntityRef {
  id: string;
  type: 'product' | 'customer' | 'tech_stack' | 'competitor' | 'team' | 'person' | 'market' | 'custom';
  label: string;
}

export interface ContextTopic {
  id: string;
  name: string;
  type: ContextTopicType;
  entityRefs: ContextEntityRef[];
  subscriptions: string[];
  channelIds: string[];
  opportunityRefs: string[];
  ownerIds: string[];
  createdAt: string;
  updatedAt: string;
}

export interface DataSubscription {
  id: string;
  topicId: string;
  source: ExternalContextSource;
  filters: Array<{ field: string; operator: 'equals' | 'contains' | 'in'; value: string | string[] }>;
  entityIds: string[];
  eventTypes: string[];
  pollingIntervalSeconds?: number;
  webhookEndpoint?: string;
  transformName: string;
  permissionScope: string[];
  status: 'active' | 'paused' | 'error';
  lastSyncAt?: string;
  errorLog?: string;
}

export interface ContextSignal {
  id: string;
  topicId: string;
  source: ExternalContextSource;
  sourceRecordId: string;
  sourceUrl?: string;
  eventType: string;
  title: string;
  summary: string;
  rawData: Record<string, unknown>;
  entities: ContextEntityRef[];
  importance: ContextSignalImportance;
  status: ContextSignalStatus;
  linkedItems: Array<{ type: 'message' | 'document' | 'list_item' | 'opportunity' | 'thread'; id: string }>;
  receivedAt: string;
  sourceTimestamp: string;
  permissionScope: string[];
}

export interface ContextSnapshot {
  id: string;
  topicId: string;
  name: string;
  description: string;
  signalIds: string[];
  decisionRefs: string[];
  opportunityRefs: string[];
  documentRefs: string[];
  createdBy: string;
  createdAt: string;
  usageRefs: Array<{ type: 'agent_run' | 'document' | 'opportunity' | 'search_answer'; id: string }>;
}

export interface SubscriptionHealthSummary {
  topicId: string;
  active: number;
  paused: number;
  error: number;
  sources: ExternalContextSource[];
}

const importanceWeight: Record<ContextSignalImportance, number> = {
  critical: 4,
  high: 3,
  medium: 2,
  low: 1,
};

const uniqueStrings = (values: string[]) => [...new Set(values.map((value) => value.trim()).filter(Boolean))];

const uniqueContextSources = (values: ExternalContextSource[]): ExternalContextSource[] =>
  [...new Set(values)].sort((left, right) => left.localeCompare(right));

const compactId = (value: string) =>
  value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9\u4e00-\u9fa5]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'context';

const hasPermissionOverlap = (recordScope: string[], actorScope: Set<string>) => {
  if (actorScope.has('*')) {
    return true;
  }
  return recordScope.some((scope) => actorScope.has(scope));
};

export function filterContextSignalsForScope(signals: ContextSignal[], permissionScope: string[]): ContextSignal[] {
  const actorScope = new Set(uniqueStrings(permissionScope));
  if (actorScope.size === 0) {
    return [];
  }

  return signals.filter((signal) => hasPermissionOverlap(signal.permissionScope, actorScope));
}

export function buildContextSnapshot(input: {
  topic: ContextTopic;
  signals: ContextSignal[];
  permissionScope: string[];
  createdBy: string;
  now: string;
  maxSignals?: number;
  importance?: ContextSignalImportance[];
}): ContextSnapshot {
  const allowedImportance = input.importance ? new Set(input.importance) : undefined;
  const selectedSignals = filterContextSignalsForScope(input.signals, input.permissionScope)
    .filter((signal) => signal.topicId === input.topic.id)
    .filter((signal) => signal.status !== 'archived')
    .filter((signal) => !allowedImportance || allowedImportance.has(signal.importance))
    .sort(
      (left, right) =>
        importanceWeight[right.importance] - importanceWeight[left.importance] ||
        right.sourceTimestamp.localeCompare(left.sourceTimestamp) ||
        right.receivedAt.localeCompare(left.receivedAt) ||
        left.title.localeCompare(right.title, 'zh-Hans-CN'),
    )
    .slice(0, input.maxSignals ?? input.signals.length);

  const opportunityRefs = uniqueStrings([
    ...input.topic.opportunityRefs,
    ...selectedSignals.flatMap((signal) =>
      signal.linkedItems.filter((item) => item.type === 'opportunity').map((item) => item.id),
    ),
  ]);
  const documentRefs = uniqueStrings(
    selectedSignals.flatMap((signal) =>
      signal.linkedItems.filter((item) => item.type === 'document').map((item) => item.id),
    ),
  );
  const sources = uniqueStrings(selectedSignals.map((signal) => signal.source)).sort((left, right) =>
    left.localeCompare(right),
  );

  return {
    id: `context-snapshot-${compactId(`${input.topic.id}-${input.now}`)}`,
    topicId: input.topic.id,
    name: `${input.topic.name} 上下文快照`,
    description: `${input.topic.name} 汇总 ${selectedSignals.length} 条可见信号，来源：${sources.join(', ') || 'none'}。`,
    signalIds: selectedSignals.map((signal) => signal.id),
    decisionRefs: [],
    opportunityRefs,
    documentRefs,
    createdBy: input.createdBy,
    createdAt: input.now,
    usageRefs: [],
  };
}

export function linkContextSignal(
  signal: ContextSignal,
  linkedItem: ContextSignal['linkedItems'][number],
): ContextSignal {
  const linkedItems = [...signal.linkedItems];
  if (!linkedItems.some((item) => item.type === linkedItem.type && item.id === linkedItem.id)) {
    linkedItems.push(linkedItem);
  }

  return {
    ...signal,
    status: signal.status === 'archived' ? signal.status : 'linked',
    linkedItems,
  };
}

export function summarizeSubscriptionHealth(subscriptions: DataSubscription[]): SubscriptionHealthSummary[] {
  const grouped = new Map<string, SubscriptionHealthSummary>();

  subscriptions.forEach((subscription) => {
    const summary = grouped.get(subscription.topicId) ?? {
      topicId: subscription.topicId,
      active: 0,
      paused: 0,
      error: 0,
      sources: [],
    };

    summary[subscription.status] += 1;
    summary.sources = uniqueContextSources([...summary.sources, subscription.source]);
    grouped.set(subscription.topicId, summary);
  });

  return [...grouped.values()];
}
