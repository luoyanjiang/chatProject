import { buildSignalHubInboxItems } from '../components/signalHubInboxModel';
import { buildSignalHubNotificationDeliverySummary } from '../components/signalHubNotificationDeliveryModel';
import {
  buildAiEventPanelContext,
  resolveAiEventPanelState,
} from '../domain/selectors';
import type {
  AuditEvent,
  Channel,
  ChannelCanvas,
  ChannelList,
  ChannelListItem,
  ChannelMember,
  ChannelMessage,
  ChannelThread,
  ContextSignalProjection,
  Opportunity,
  Signal,
} from '../domain/types';
import type { OpportunityRadarRow } from '../domain/opportunityRadar';
import type { SignalHubSearchSubscriptionEvaluation } from '../domain/signalHubSearchSubscriptions';
import {
  buildSignalHubReadStateOverview,
  getVisibleSignalHubChannels,
} from '../domain/signalHubReadState';
import type { WorkflowOutboxItem } from '../domain/workflowOutbox';
import type { UserChannelPreference } from '../domain/workspaceNavigation';

const dedicatedInboxAuditActions = new Set<AuditEvent['action']>([
  'agent.invoked',
  'channel_artifact.governance_discovery_recorded',
  'channel_workflow.generation_candidate_created',
  'connector.blocked',
  'connector.failed',
  'connector.job_failed',
  'context_topic.subscription_error',
]);

const isDedicatedInboxAuditEvent = (event: AuditEvent | undefined) =>
  Boolean(event && dedicatedInboxAuditActions.has(event.action));

export function getVisibleReminderChannels({
  activeChannel,
  channels,
  userChannelPreferences,
}: {
  activeChannel: Channel;
  channels: Channel[];
  userChannelPreferences: Record<string, UserChannelPreference>;
}) {
  return getVisibleSignalHubChannels({
    activeChannel,
    channels,
    userChannelPreferences,
  });
}

export function useAppAiEventInboxModel({
  activeWorkflowOpportunity,
  auditEvents,
  canvases,
  channel,
  channelActor,
  channels,
  contextSignals,
  isAiEventPanelDismissed,
  isAiEventPanelOpen,
  listItems,
  lists,
  messages,
  opportunityRows,
  selectedOpportunityRow,
  searchSubscriptionEvaluations,
  signals,
  summaryUpdatedAt,
  threads,
  userChannelPreferences,
  workflowOutboxItems,
}: {
  activeWorkflowOpportunity?: Opportunity;
  auditEvents: AuditEvent[];
  canvases: ChannelCanvas[];
  channel: Channel;
  channelActor: ChannelMember | undefined;
  channels: Channel[];
  contextSignals: ContextSignalProjection[];
  isAiEventPanelDismissed: boolean;
  isAiEventPanelOpen: boolean;
  listItems: ChannelListItem[];
  lists: ChannelList[];
  messages: ChannelMessage[];
  opportunityRows: OpportunityRadarRow[];
  selectedOpportunityRow: OpportunityRadarRow | undefined;
  searchSubscriptionEvaluations: SignalHubSearchSubscriptionEvaluation[];
  signals: Signal[];
  summaryUpdatedAt: string;
  threads: ChannelThread[];
  userChannelPreferences: Record<string, UserChannelPreference>;
  workflowOutboxItems: WorkflowOutboxItem[];
}) {
  const aiEventPanelState = resolveAiEventPanelState(auditEvents, isAiEventPanelOpen, isAiEventPanelDismissed);
  const aiEventPanelContext = buildAiEventPanelContext(aiEventPanelState.latestEvent);
  const shouldShowAiEventDrawer = aiEventPanelState.isVisible && isAiEventPanelOpen;
  const shouldShowAiEventToast = aiEventPanelState.isVisible && !isAiEventPanelOpen;
  const visibleReminderChannels = getVisibleReminderChannels({
    activeChannel: channel,
    channels,
    userChannelPreferences,
  });
  const activeActorId = channelActor?.id ?? '';
  const genericAiEvent = isDedicatedInboxAuditEvent(aiEventPanelState.latestEvent)
    ? undefined
    : aiEventPanelState.latestEvent;
  const signalHubReadStateOverview = buildSignalHubReadStateOverview({
    activeActorId,
    activeChannel: channel,
    channels,
    threads,
    userChannelPreferences,
  });
  const signalHubInboxItems = buildSignalHubInboxItems({
    activeActorId,
    activeWorkflowOpportunity,
    aiEvent: genericAiEvent,
    auditEvents,
    canvases,
    channel,
    channelPreference: userChannelPreferences[channel.id],
    contextSignals,
    lists,
    listItems,
    messages,
    opportunityRows,
    selectedOpportunityRow,
    searchSubscriptionEvaluations,
    signals,
    summaryUpdatedAt,
    threads,
    visibleChannels: visibleReminderChannels,
    workflowOutboxItems,
  });
  const signalHubNotificationDeliverySummary = buildSignalHubNotificationDeliverySummary({
    inboxItems: signalHubInboxItems,
    userChannelPreferences,
  });

  return {
    aiEventPanelContext,
    aiEventPanelState,
    shouldShowAiEventDrawer,
    shouldShowAiEventToast,
    signalHubNotificationDeliverySummary,
    signalHubReadStateOverview,
    signalHubInboxItems,
  };
}
