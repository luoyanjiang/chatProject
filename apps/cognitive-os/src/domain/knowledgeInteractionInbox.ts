import type { Channel, KnowledgeInteractionRecord, Opportunity, Signal } from './types';
import type { WorkflowOutboxItem } from './workflowOutbox';

export interface KnowledgeInteractionInboxRow {
  id: string;
  callbackKind: string;
  channelLabel: string;
  createdAt: string;
  direction: KnowledgeInteractionRecord['direction'];
  knowledgeBaseLabel: string;
  ontologyRefs: string[];
  opportunityLabel: string;
  pendingApproval: boolean;
  severity: 'neutral' | 'attention' | 'critical' | 'positive';
  signalCount: number;
  sourceRefs: string[];
  status: KnowledgeInteractionRecord['status'];
  summary: string;
  updatedAt: string;
}

const activeApprovalStatuses = new Set<WorkflowOutboxItem['status']>(['queued', 'running', 'blocked']);

const callbackIdFromInteraction = (record: KnowledgeInteractionRecord) => record.id.replace(/^knowledge-interaction-/, '');

const relatedCallbackSignals = (record: KnowledgeInteractionRecord, signals: Signal[]) => {
  const callbackId = callbackIdFromInteraction(record);

  return signals.filter(
    (signal) => signal.sourceRef.type === 'knowledge_callback' && signal.sourceRef.id === callbackId,
  );
};

const resolveSeverity = (
  record: KnowledgeInteractionRecord,
  signals: Signal[],
  pendingApproval: boolean,
): KnowledgeInteractionInboxRow['severity'] => {
  if (pendingApproval || record.status === 'failed') {
    return 'critical';
  }

  if (signals.some((signal) => signal.recommendedAction === 'request_human_review') || record.status === 'received') {
    return 'attention';
  }

  if (record.status === 'synced' || record.status === 'approved') {
    return 'positive';
  }

  return 'neutral';
};

export function buildKnowledgeInteractionInbox({
  channels,
  interactions,
  opportunities,
  outboxItems,
  signals,
}: {
  channels: Channel[];
  interactions: KnowledgeInteractionRecord[];
  opportunities: Opportunity[];
  outboxItems: WorkflowOutboxItem[];
  signals: Signal[];
}): KnowledgeInteractionInboxRow[] {
  const channelNameById = new Map(channels.map((channel) => [channel.id, channel.name]));
  const opportunityTitleById = new Map(opportunities.map((opportunity) => [opportunity.id, opportunity.title]));

  return interactions
    .map((record) => {
      const callbackSignals = relatedCallbackSignals(record, signals);
      const pendingApproval = outboxItems.some(
        (item) =>
          item.sourceType === 'KnowledgeInteractionRecord' &&
          item.sourceId === record.id &&
          activeApprovalStatuses.has(item.status),
      );

      return {
        id: record.id,
        callbackKind: callbackSignals[0]?.tags[0] ?? record.knowledgeBaseRef ?? 'knowledge_callback',
        channelLabel: record.channelId ? channelNameById.get(record.channelId) ?? record.channelId : '工作区',
        createdAt: record.createdAt,
        direction: record.direction,
        knowledgeBaseLabel: record.knowledgeBaseRef ?? 'Knowledge OS',
        ontologyRefs: record.ontologyRefs,
        opportunityLabel: record.opportunityId
          ? opportunityTitleById.get(record.opportunityId) ?? record.opportunityId
          : '未绑定机会',
        pendingApproval,
        severity: resolveSeverity(record, callbackSignals, pendingApproval),
        signalCount: callbackSignals.length,
        sourceRefs: record.sourceRefs,
        status: record.status,
        summary: record.summary,
        updatedAt: record.updatedAt,
      };
    })
    .sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt));
}
