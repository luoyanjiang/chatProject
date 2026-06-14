import { buildSignalHubInboxItems } from '../components/signalHubInboxModel';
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
import type { WorkflowOutboxItem } from '../domain/workflowOutbox';
import type { UserChannelPreference } from '../domain/workspaceNavigation';

export function useAppAiEventInboxModel({
  activeWorkflowOpportunity,
  auditEvents,
  canvases,
  channel,
  channelActor,
  contextSignals,
  isAiEventPanelDismissed,
  isAiEventPanelOpen,
  listItems,
  lists,
  messages,
  opportunityRows,
  selectedOpportunityRow,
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
  contextSignals: ContextSignalProjection[];
  isAiEventPanelDismissed: boolean;
  isAiEventPanelOpen: boolean;
  listItems: ChannelListItem[];
  lists: ChannelList[];
  messages: ChannelMessage[];
  opportunityRows: OpportunityRadarRow[];
  selectedOpportunityRow: OpportunityRadarRow | undefined;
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
  const signalHubInboxItems = buildSignalHubInboxItems({
    activeActorId: channelActor?.id ?? '',
    activeWorkflowOpportunity,
    aiEvent: aiEventPanelState.latestEvent,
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
    signals,
    summaryUpdatedAt,
    threads,
    workflowOutboxItems,
  });

  return {
    aiEventPanelContext,
    aiEventPanelState,
    shouldShowAiEventDrawer,
    shouldShowAiEventToast,
    signalHubInboxItems,
  };
}
