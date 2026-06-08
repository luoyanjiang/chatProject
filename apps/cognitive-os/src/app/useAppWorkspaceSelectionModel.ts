import { useMemo } from 'react';

import {
  primaryNavItems,
  workspaceFallbackLabelByView,
} from './appNavigationModel';
import { buildChannelNavigationTree, type ChannelNavigationGroupKey } from '../domain/channelNavigation';
import { findInactiveChannelCandidates } from '../domain/channelLifecycle';
import { buildKnowledgeInteractionInbox } from '../domain/knowledgeInteractionInbox';
import {
  buildOpportunityRadarRows,
  buildOpportunitySignalInboxRows,
} from '../domain/opportunityRadar';
import {
  channelWorkspaceTabs,
  createSourceChannelOrganizationScope,
  describeOrganizationScope,
  filterRowsByOrganizationScope,
  resolveChannelTabFromView,
  resolvePrimaryWorkspaceFromView,
  resolveWorkspaceViewForChannelTab,
  type ChannelWorkspaceTabKey,
  type OrganizationScope,
  type UserChannelPreference,
  type WorkspaceViewKey,
} from '../domain/workspaceNavigation';
import type {
  AuditEvent,
  Channel,
  ChannelMember,
  ChannelMessage,
  IdeaRecord,
  KnowledgeCandidate,
  KnowledgeInteractionRecord,
  Opportunity,
  Signal,
} from '../domain/types';
import type { WorkflowOutboxItem } from '../domain/workflowOutbox';

export function useAppWorkspaceSelectionModel({
  activeChannelNavigationGroup,
  activeChannelTab,
  activeView,
  auditEvents,
  channelMemberRows,
  channelMessageRows,
  channelRows,
  fallbackChannel,
  fallbackIdea,
  ideaRows,
  knowledgeCandidates,
  knowledgeInteractionRecords,
  opportunityRows,
  organizationScope,
  selectedChannelId,
  selectedIdeaId,
  selectedOpportunityId,
  signalRows,
  userChannelPreferences,
  workflowOutboxItems,
}: {
  activeChannelNavigationGroup: ChannelNavigationGroupKey;
  activeChannelTab: ChannelWorkspaceTabKey;
  activeView: WorkspaceViewKey;
  auditEvents: AuditEvent[];
  channelMemberRows: ChannelMember[];
  channelMessageRows: ChannelMessage[];
  channelRows: Channel[];
  fallbackChannel: Channel;
  fallbackIdea: IdeaRecord;
  ideaRows: IdeaRecord[];
  knowledgeCandidates: KnowledgeCandidate[];
  knowledgeInteractionRecords: KnowledgeInteractionRecord[];
  opportunityRows: Opportunity[];
  organizationScope: OrganizationScope;
  selectedChannelId: string;
  selectedIdeaId: string;
  selectedOpportunityId?: string;
  signalRows: Signal[];
  userChannelPreferences: Record<string, UserChannelPreference>;
  workflowOutboxItems: WorkflowOutboxItem[];
}) {
  const selectedChannel = channelRows.find((channel) => channel.id === selectedChannelId) ?? channelRows[0] ?? fallbackChannel;
  const selectedIdea = ideaRows.find((idea) => idea.id === selectedIdeaId) ?? ideaRows[0] ?? fallbackIdea;
  const activePrimaryWorkspace = resolvePrimaryWorkspaceFromView(activeView);
  const isChannelPrimaryWorkspace = activePrimaryWorkspace === 'channels';
  const isChannelManagementView = activeView === 'channelManagement';
  const activeChannelTabForView =
    activeView === 'channels'
      ? activeChannelTab
      : resolveWorkspaceViewForChannelTab(activeChannelTab) === activeView
        ? activeChannelTab
        : resolveChannelTabFromView(activeView, activeChannelTab);
  const activeChannelModuleLabel =
    channelWorkspaceTabs.find((tab) => tab.key === activeChannelTabForView)?.label ?? selectedChannel.name;
  const channelNavigationTree = buildChannelNavigationTree(channelRows);
  const channelArchiveCandidates = useMemo(
    () =>
      findInactiveChannelCandidates({
        auditEvents,
        channels: channelRows,
        messages: channelMessageRows,
        now: new Date().toISOString(),
      }),
    [auditEvents, channelMessageRows, channelRows],
  );
  const channelNavigationGroup = isChannelManagementView ? 'management' : activeChannelNavigationGroup;
  const organizationScopedIdeas = filterRowsByOrganizationScope(ideaRows, organizationScope, userChannelPreferences);
  const selectedChannelScope = createSourceChannelOrganizationScope(selectedChannel.id);
  const channelScopedIdeas = filterRowsByOrganizationScope(ideaRows, selectedChannelScope, userChannelPreferences);
  const selectedChannelIdea =
    channelScopedIdeas.find((idea) => idea.id === selectedIdeaId) ?? channelScopedIdeas[0] ?? selectedIdea;
  const selectedOrganizationIdea =
    organizationScopedIdeas.find((idea) => idea.id === selectedIdeaId) ?? organizationScopedIdeas[0] ?? selectedIdea;
  const activeWorkflowIdea = isChannelPrimaryWorkspace ? selectedChannelIdea : selectedOrganizationIdea;
  const activeIdeaOwnerCandidates = channelMemberRows.filter(
    (member) =>
      member.channelId === activeWorkflowIdea.sourceChannelId &&
      member.kind === 'human' &&
      member.invitationStatus !== 'pending' &&
      member.invitationStatus !== 'rejected',
  );
  const organizationScopedKnowledgeCandidates = filterRowsByOrganizationScope(
    knowledgeCandidates,
    organizationScope,
    userChannelPreferences,
  );
  const channelScopedKnowledgeCandidates = filterRowsByOrganizationScope(
    knowledgeCandidates,
    selectedChannelScope,
    userChannelPreferences,
  );
  const scopedKnowledgeInteractionRecords = isChannelPrimaryWorkspace
    ? knowledgeInteractionRecords.filter((record) => record.channelId === selectedChannel.id)
    : knowledgeInteractionRecords;
  const knowledgeInteractionInboxRows = buildKnowledgeInteractionInbox({
    channels: channelRows,
    interactions: scopedKnowledgeInteractionRecords,
    opportunities: opportunityRows,
    outboxItems: workflowOutboxItems,
    signals: signalRows,
  });
  const organizationScopeLabel = describeOrganizationScope(organizationScope, channelRows);
  const opportunityRadarRows = buildOpportunityRadarRows({
    channels: channelRows,
    opportunities: opportunityRows,
    organizationScope,
    signals: signalRows,
    userChannelPreferences,
  });
  const opportunitySignalInboxRows = buildOpportunitySignalInboxRows({
    channels: channelRows,
    opportunities: opportunityRows,
    organizationScope,
    signals: signalRows,
    userChannelPreferences,
  });
  const selectedOpportunityRow = opportunityRadarRows.find((opportunity) => opportunity.id === selectedOpportunityId);
  const activeWorkflowOpportunity =
    opportunityRows.find((opportunity) => opportunity.relatedIdeaIds.includes(activeWorkflowIdea.id)) ??
    opportunityRows.find(
      (opportunity) =>
        opportunity.channelIds.includes(activeWorkflowIdea.sourceChannelId) &&
        !['archived', 'dismissed'].includes(opportunity.status),
    );
  const activeWorkflowSignals = signalRows.filter(
    (signal) =>
      signal.relatedIdeaIds.includes(activeWorkflowIdea.id) ||
      Boolean(activeWorkflowOpportunity?.signalIds.includes(signal.id)),
  );
  const activeWorkspaceLabel =
    isChannelManagementView
      ? '频道管理'
      : activeView === 'jobs'
        ? '后台运营'
        : activePrimaryWorkspace === 'channels'
          ? activeChannelModuleLabel
          : primaryNavItems.find((item) => item.key === activePrimaryWorkspace)?.label ??
            workspaceFallbackLabelByView[activeView] ??
            '主工作流';

  return {
    activeChannelModuleLabel,
    activeChannelTabForView,
    activeIdeaOwnerCandidates,
    activePrimaryWorkspace,
    activeWorkflowIdea,
    activeWorkflowOpportunity,
    activeWorkflowSignals,
    activeWorkspaceLabel,
    channelArchiveCandidates,
    channelNavigationGroup,
    channelNavigationTree,
    channelScopedIdeas,
    channelScopedKnowledgeCandidates,
    isChannelManagementView,
    isChannelPrimaryWorkspace,
    knowledgeInteractionInboxRows,
    opportunityRadarRows,
    opportunitySignalInboxRows,
    organizationScopedKnowledgeCandidates,
    organizationScopedIdeas,
    organizationScopeLabel,
    scopedKnowledgeInteractionRecords,
    selectedChannel,
    selectedChannelIdea,
    selectedChannelScope,
    selectedIdea,
    selectedOpportunityRow,
    selectedOrganizationIdea,
  };
}
